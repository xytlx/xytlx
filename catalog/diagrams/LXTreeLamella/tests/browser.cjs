'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const file=path.resolve(process.argv[2] || 'LXTreeLamella.html');
const channel=process.argv[3] || 'msedge';
const capture=process.env.TREE_CAPTURES;
const axeFile=process.env.AXE_PATH||process.env.AXE_JS;
async function run(){
  assert.ok(fs.existsSync(file),'The offline HTML workspace is missing');
  const browser=await chromium.launch({channel,headless:true});
  try{
    const ctx=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900}});
    const errors=[];
    await ctx.route(/^https?:/,r=>{errors.push(r.request().url());return r.abort()});
    const page=await ctx.newPage();
    page.on('pageerror',err=>errors.push(err.message));
    page.setDefaultTimeout(15000);
    const el=s=>page.locator(s), click=s=>el(s).click(), input=(s,v)=>el(s).fill(v);
    const shot=async name=>{if(capture)await page.screenshot({path:path.join(capture,name+'.png')})};
    const lang=async l=>assert.equal(await el('html').getAttribute('lang'),l);
    const count=async n=>assert.equal(await el('#paper .node').count(),n);
    const check=async()=>{
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && document.querySelector('#canvas').clientWidth>240));
      if(!axeFile)return;
      if(!await page.evaluate(()=>!!window.axe))await page.addScriptTag({path:axeFile});
      const violations=await page.evaluate(async()=>(await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]));
      assert.deepEqual(violations,[]);
    };
    async function download(selector){
      await click('#export');
      const wait=page.waitForEvent('download');
      await click(selector);
      const d=await wait;
      return fs.readFileSync(await d.path(),'utf8');
    }
    await page.goto(pathToFileURL(file).href);
    await lang('en');await count(18);await check();await shot('en');
    assert.equal(await page.evaluate(()=>localStorage.length),0);
    assert.ok((await el('body').ariaSnapshot()).includes('button "Import"'));
    await click('#highlight');assert.equal(await el('#highlight').getAttribute('aria-pressed'),'false');
    await click('#highlight');
    await el('#levels').selectOption('2');await count(4);
    await input('#search','absent');assert.ok((await el('#list').innerText()).includes('No matching'));
    await input('#search','birch');await page.keyboard.press('Enter');
    assert.equal(await el('#chosen').innerText(),'Silver birch');
    await click('#plus');await click('#minus');await click('#percent');await click('#fit');
    await click('#panel');assert.ok(await el('#sidebar').isHidden());await click('#panel');
    await click('[data-select="wood"]');await click('#isolate');await count(7);
    await el('#direction').selectOption('tb');await click('[data-select="birch"]');await shot('action');
    const svg=await download('#svg');
    assert.ok(svg.includes('Silver birch')&&!svg.includes('Glasshouse')&&!svg.includes('tabindex'));
    assert.ok(!svg.includes('Garden Atlas'),'An isolated SVG must not contain any ancestor label');
    const parseSVG=markup=>page.evaluate(s=>{
      const doc=new DOMParser().parseFromString(s,'image/svg+xml');
      return [doc.querySelectorAll('parsererror,script,foreignObject').length,doc.querySelectorAll('g.node').length];
    },markup);
    assert.deepEqual(await parseSVG(svg),[0,7]);
    assert.equal(JSON.parse(await download('#json')).length,18);
    await click('#back');await count(18);
    await click('#zh');await lang('zh-CN');await check();
    await el('#direction').selectOption('lr');await click('[data-select="pond"]');await shot('zh');
    await click('[data-fold="pond"]');await count(16);
    assert.notEqual(await el('#levels').inputValue(),'0','Partial folds should allow a reset to all levels');
    await click('#en');await count(16);await click('#zh');
    await page.reload();await lang('zh-CN');await click('#en');
    const exact=await download('#json');
    await click('#import');await el('#format').selectOption('json');await input('#source',exact);await click('#apply');
    await click('#zh');assert.equal(await download('#json'),exact,'Imported content stays verbatim, even when equal to the sample');
    await click('#en');
    await click('#import');await check();
    await click('#apply');assert.ok((await el('#issue').innerText()).includes('Enter a node'));
    await click('#sample');await click('#apply');await count(18);
    await click('#import');
    await el('#format').selectOption('table');
    const data='id,parent,label\none,,First\ntwo,one,Same\nthree,one,Same\nfour,,Second';
    for(const [rows,msg] of [['a,b,A\nb,a,B','a → b → a'],['a,x,A','x'],['a,,A\na,,B','Duplicate']]){
      await input('#source','id,parent,label\n'+rows);await click('#apply');
      assert.ok((await el('#issue').innerText()).includes(msg));await count(18);
    }
    assert.equal(await el('#editor #zh').count(),1,'A draft can switch languages');
    const before=await el('#source').inputValue();await click('#zh');
    assert.equal(await el('#source').inputValue(),before);
    assert.ok((await el('#issue').innerText()).includes('重复'));await click('#en');
    await input('#source',data);await click('#apply');await count(4);
    await click('[data-select="three"]');await click('#up');
    const ids=async()=>JSON.parse(await download('#json')).map(n=>n.id);
    assert.deepEqual(await ids(),['one','three','two','four']);await click('#undo');
    assert.deepEqual(await ids(),['one','two','three','four']);
    await click('#redo');await click('#down');assert.deepEqual(await ids(),['one','two','three','four']);
    await el('#levels').selectOption('1');await count(2);
    await el('#levels').selectOption('0');await count(4);
    await click('#edit');assert.ok((await el('#source').inputValue()).includes('three'));await page.keyboard.press('Escape');
    await click('#import');
    await el('#file').setInputFiles({name:'sample.txt',mimeType:'text/plain',buffer:Buffer.from('Root\n  叶 <x> & "Z"\n  Last')});
    await page.waitForFunction(()=>document.querySelector('#source').value.includes('Last'));
    await click('#apply');await count(3);
    const escaped=await download('#svg');assert.ok(!escaped.includes('<x>')&&escaped.includes('&lt;x&gt;'));
    assert.deepEqual(await parseSVG(escaped),[0,3]);
    const saved=await download('#json');
    await click('#import');await el('#file').setInputFiles({name:'saved.json',mimeType:'application/json',buffer:Buffer.from(saved)});
    await page.waitForFunction(()=>document.getElementById('format').value==='json');
    await click('#apply');assert.equal(await download('#json'),saved);
    await click('#zh');assert.equal(await download('#json'),saved);await click('#en');
    await el('[data-select="n1"]').focus(); await page.keyboard.press('ArrowDown');await page.keyboard.press('Enter');
    assert.equal(await el('[data-select="n2"]').getAttribute('aria-pressed'),'true');
    await click('#edit');await input('#source','id,parent,label\nr,,'+'Large'.repeat(29)+'\ns,r,'+'资料'.repeat(75)+'\nt,r,Third');
    await click('#apply');await count(3);
    for(const dir of ['lr','rl','tb','bt']){
      await el('#direction').selectOption(dir);
      await el('#spacing').selectOption(dir==='bt'?'1.5':'0.66');
      assert.ok(await el('#paper .node').evaluateAll(nodes=>nodes.every(g=>{
        const rect=g.querySelector('rect').getBBox();
        return [...g.querySelectorAll('text')].every(t=>{
          const b=t.getBBox();
          return b.x>=0 && b.x+b.width<=rect.width && b.y>=0 && b.y+b.height<=rect.height;
        });
      })));
    }
    await click('#help');await check();await click('#example');await click('#apply');await count(18);
    for(const width of [960,1280,1440]){
      await page.setViewportSize({width,height:800});await check();
      await click('#zh');await check();await click('#en');
    }
    for(const zoom of [1.25,2]){
      await page.evaluate(z=>document.documentElement.style.zoom=z,zoom);
      await check();await click('#zh');await click('#en');await click('#import');await page.keyboard.press('Escape');
      assert.ok(await el('#export').evaluate(b=>b.getBoundingClientRect().right<=innerWidth));
    }
    await page.evaluate(()=>localStorage.setItem('LXTreeLamella.language','xx'));
    await page.reload();await lang('en');
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('off')}}));
    await page.reload();await lang('en');await click('#zh');await lang('zh-CN');await count(18);
    await click('#en');await lang('en');
    await click('#import');await input('#source','Root\n'.repeat(1000));await click('#apply');await count(1000);
    assert.ok((await el('#paper').boundingBox()).width>100,'Large forests open at a readable scale');
    await click('#fit');await input('#search','n999');await page.keyboard.press('Enter');
    const last=await el('[data-node="n999"]').boundingBox();
    assert.ok(last.width>100&&last.y>100&&last.y<760,'Search locates the selected node in a large forest');
    assert.deepEqual(errors,[]);
    console.log(channel,browser.version(),'offline OK',axeFile?'axe OK':'axe not configured');
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
