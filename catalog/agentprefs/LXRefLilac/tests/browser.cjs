'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const {resolve}=require('../adapter/core.cjs');
const url=pathToFileURL(process.argv[2]).href;
const channel=process.argv[3]||'msedge';
const screenshots=process.env.LX_SHOTS;
const axes=process.env.AXE_PATH;
const file=(name,text)=>({name,mimeType:'text/markdown',buffer:Buffer.from(text)});
const localeKey='LXRefLilac.language';
async function test(){
  const browser=await chromium.launch({channel,headless:true});
  const errors=[];
  console.log(channel,browser.version(),process.platform);
  try{
    const context=await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:900}});
    context.on('request',r=>{if(/^https?:/.test(r.url())) errors.push(r.url());});
    context.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
    let p=await context.newPage();
    const click=s=>p.locator(s).first().click();
    const text=s=>p.locator(s).first().innerText();
    const lang=()=>p.locator('html').getAttribute('lang');
    const read=async s=>{
      const done=p.waitForEvent('download');
      await click(s);
      const d=await done;
      return fs.readFileSync(await d.path(),'utf8');
    };
    const shot=async name=>{
      if(screenshots) await p.screenshot({path:path.join(screenshots,name+'.png'),animations:'disabled',fullPage:true});
    };
    async function audit(label){
      if(!axes) return;
      if(!await p.evaluate(()=>!!window.axe)) await p.evaluate(fs.readFileSync(axes,'utf8'));
      const issues=await p.evaluate(async()=>(await window.axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,4).map(n=>[n.target,n.failureSummary])]));
      assert.deepEqual(issues,[],label+' '+JSON.stringify(issues));
      console.log('axe',label,'0');
    }
    p.setDefaultTimeout(6000);
    await p.goto(url);
    assert.equal(await lang(),'en');
    assert.equal(await p.evaluate(key=>localStorage.getItem(key),localeKey),null);
    assert.ok((await text('#preview')).includes('Team playbook'));
    assert.ok((await p.locator('#tree button').count())>=5);
    await shot('en');
    await audit('en');
    const snapshot=await p.locator('body').ariaSnapshot();
    assert.match(snapshot,/button "Import files"/);
    await click('#source [data-line="4"]');
    assert.ok(await p.locator('#preview .chosen').count());
    await click('#mapTab');
    assert.ok((await text('#mapping')).includes('AGENTS.md'));
    await click('#mapping [data-out="4"]');
    await p.waitForSelector('#preview .chosen');
    assert.equal(await text('#filename'),'voice.md');
    await click('#zh');
    assert.equal(await lang(),'zh-CN');
    await click('#sample');
    await click('#mapTab');
    await shot('zh');
    await audit('zh map');
    await click('#help');
    await p.keyboard.press('Escape');
    await p.close();
    p=await context.newPage();
    p.setDefaultTimeout(7000);
    await p.goto(url);
    assert.equal(await lang(),'zh-CN');
    await p.locator('#en').focus();
    await p.keyboard.press('Enter');
    assert.equal(await lang(),'en');
    await p.evaluate(key=>localStorage.setItem(key,'fr'),localeKey);
    await p.reload();
    assert.equal(await lang(),'en');

    const files={'AGENTS.md':'# Fixture\n!include "base.md"\nTail','base.md':'## Guide\n中文\n<img src="x" onerror="throw 1">'};
    const desired=resolve({entry:'AGENTS.md',files});
    const load=async items=>{
      await p.locator('#picker').setInputFiles(items);
      await p.waitForFunction(()=>!document.querySelector('#workspace').inert);
    };
    await load([file('book.md','~~~md\n# Sample header\n- Example\n!include "ignore.md"\n~~~')]);
    assert.match(await text('#preview [data-out="2"]'),/# Sample header/);
    assert.match(await text('#preview [data-out="3"]'),/- Example/);
    await click('#add');
    await p.locator('#newName').fill('sub/topic.md');
    await click('#create');
    await p.locator('#editor').fill('Topic');
    await click('#edit');
    await click('#tree button');
    await click('#edit');
    await p.selectOption('#target','sub/topic.md');
    await click('#insert');
    await click('#edit');
    assert.match(await read('#download'),/\nTopic$/);
    p.once('dialog',async d=>d.accept());
    await click('#clear');
    const loop={
      'AGENTS.md':'# Release handbook\nKeep each release reproducible.\n\n!include "preflight.md"\n!include "handoff.md"',
      'preflight.md':'## Preflight\n- Check the change log.\n- Test the documented examples.\n\n!include "review.md"',
      'review.md':'## Review checklist\n- Review the final diff.\n- Confirm the release notes.\n\n## Shared checks\n!include "preflight.md"\n\n## Sign-off\n- Record the remaining risks.',
      'handoff.md':'## Handoff\n- Record the published version.'
    };
    await load(Object.entries(loop).map(([k,v])=>file(k,v)));
    await click('#problem button:nth-of-type(3)');
    assert.equal(await text('#filename'),'review.md');
    await shot('action');
    await click('#problem .primary');
    assert.equal(await p.locator('#editor').evaluate(e=>e.value.substring(e.selectionStart,e.selectionEnd)),'!include "preflight.md"');
    await p.keyboard.press('Backspace');
    await click('#edit');
    assert.ok((await read('#download')).includes('## Sign-off'));
    p.once('dialog',async d=>d.accept());
    await click('#clear');
    await load([file('AGENTS.md','!include "team/规则.md"'),file('rules.md','```\n!include "oops.md"\n```')]);
    assert.match(await text('#problem'),/team\/规则\.md/);
    await click('#tree .other + button');
    await click('#rename');
    await p.locator('#newName').fill('team/规则.md');
    await click('#create');
    assert.equal(await read('#download'),'```\n!include "oops.md"\n```');
    const backup=await read('#save');
    p.once('dialog',async d=>d.accept());
    await click('#clear');
    await load([file('workspace.json',backup)]);
    assert.equal(JSON.parse(await read('#json')).edges[0].to,'team/规则.md');
    await click('#edit');
    await p.locator('#editor').fill('Hidden changes');
    await click('#cancel');
    assert.deepEqual(JSON.parse(await read('#save')),JSON.parse(backup));
    await load([file('bad.md',[255,1])]);
    assert.match(await text('#toast'),/UTF-8/);
    await p.selectOption('#entry','team/规则.md');
    p.once('dialog',async d=>d.dismiss());
    await click('#clear');
    assert.equal(await p.locator('#entry').inputValue(),'team/规则.md');
    p.once('dialog',async d=>d.accept());
    await click('#clear');
    await load(Object.entries(files).map(([k,v])=>file(k,v)));
    await p.waitForSelector('#preview [data-out="5"]');
    assert.equal(await p.locator('#preview img').count(),0);
    assert.equal(await read('#download'),desired.markdown);
    assert.deepEqual(JSON.parse(await read('#json')),desired.map);
    await click('#preview [data-out="3"]');
    assert.equal(await text('#filename'),'base.md');
    assert.equal(await p.locator('#source .chosen').first().getAttribute('data-line'),'2');
    await click('#edit');
    await p.locator('#editor').fill('!include "AGENTS.md"');
    await click('#zh');
    assert.equal(await p.locator('#editor').inputValue(),'!include "AGENTS.md"');
    await click('#edit');
    assert.match(await text('#problem'),/循环/);
    assert.ok(await p.locator('#download').isDisabled());
    await audit('cycle');
    await click('#en');
    await click('#edit');
    await p.locator('#editor').fill('!include "absent.md"');
    await click('#edit');
    assert.match(await text('#problem'),/absent.md/);
    await click('#add');
    await p.locator('#newName').fill('absent.md');
    await click('#create');
    await p.locator('#editor').fill('Fixed');
    await click('#edit');
    assert.equal(await read('#download'),'# Fixture\nFixed\nTail');
    await load([file('AGENTS.md','do not overwrite')]);
    assert.match(await text('#toast'),/already|conflict/i);
    assert.equal(await read('#download'),'# Fixture\nFixed\nTail');
    let prompts=0;
    p.once('dialog',async d=>{prompts++;await d.dismiss();});
    await click('#clear');
    assert.equal(prompts,1);
    assert.equal(await read('#download'),'# Fixture\nFixed\nTail');
    p.once('dialog',async d=>d.accept());
    await click('#clear');
    assert.ok(await p.locator('#json').isDisabled());
    await audit('empty');
    await click('#sample');
    await p.selectOption('#policy','error');
    assert.match(await text('#problem'),/repeat/i);
    await p.selectOption('#policy','repeat');
    assert.ok(!await p.locator('#download').isDisabled());
    await p.selectOption('#entry','review.md');
    assert.equal(JSON.parse(await read('#json')).entry,'review.md');
    await click('#sample');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('disabled');}}));
    await p.reload();
    assert.equal(await lang(),'en');
    await click('#zh');
    assert.equal(await lang(),'zh-CN');
    await p.reload();
    assert.equal(await lang(),'en');
    for(const width of [960,1280,1440]){
      for(const zoom of [1,1.25,2]){
        // Emulate desktop zoom using the reduced CSS viewport and matching pixel ratio.
        const client=await context.newCDPSession(p);
        await client.send('Emulation.setDeviceMetricsOverride',{width:Math.floor(width/zoom),height:Math.floor(900/zoom),deviceScaleFactor:zoom,mobile:false});
        for(const id of ['en','zh']){
          await click('#'+id);
          const layout=await p.evaluate(()=>({
            width:innerWidth,full:document.documentElement.scrollWidth,
            clipped:[...document.querySelectorAll('button:not([hidden]),select')].filter(e=>e.offsetWidth&&e.scrollWidth>e.clientWidth+2).map(e=>e.id||e.innerText.slice(0,60))
          }));
          assert.equal(layout.width,Math.floor(width/zoom));
          assert.equal(layout.full,layout.width,JSON.stringify(layout));
          assert.deepEqual(layout.clipped,[],JSON.stringify(layout));
          await click('#mapTab');
          await click('#previewTab');
        }
        await client.detach();
      }
    }
    assert.deepEqual(errors,[]);
    console.log('PASS offline, downloads, trace, recovery, language, keyboard, 3 widths x 3 zoom factors x 2 languages');
  }finally{await browser.close();}
}
test().catch(e=>{console.error(e);process.exitCode=1;});
