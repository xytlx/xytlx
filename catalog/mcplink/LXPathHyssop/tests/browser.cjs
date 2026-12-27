'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const os = require('node:os');
const {chromium} = require('playwright');
const pageURL=pathToFileURL(path.resolve(process.argv[2]||'LXPathHyssop.html')).href;
const channel=process.argv[3]||'msedge';
const shots=process.env.SHOTS;
const axe=process.env.AXE_FILE;
const example={command:'fern',platform:'posix',terminal:'/fern lab:/sys',assistant:'/sys',files:['/fern lab/fern']};
async function nativeZoom(zoom) {
  // A fresh Chromium test profile keeps zoom and preferences away from the user's profile.
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hyssop-zoom-'));
  fs.mkdirSync(path.join(dir,'Default'));
  const settings={partition:{default_zoom_level:{x:Math.log(zoom)/Math.log(1.2)}}};
  fs.writeFileSync(path.join(dir,'Default','Preferences'),JSON.stringify(settings));
  const context=await chromium.launchPersistentContext(dir,{
    channel,headless:true,offline:true,viewport:null,args:['--window-size=1440,900']
  });
  try {
    const p=context.pages()[0];
    await p.goto(pageURL);
    const [physical,css,dpr]=await p.evaluate(()=>[outerWidth,innerWidth,devicePixelRatio]);
    console.log('Native zoom',zoom,physical,css,dpr);
    assert.ok(Math.abs(physical/css-zoom)<0.12);
    for(const id of ['en','zh']) {
      await p.locator('#'+id).click();
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await p.locator('#align').click();
      assert.equal(await p.locator('#assistantHit').innerText(),'/opt/node/bin/npx');
      await p.locator('#undo').click();
    }
  } finally { await context.close(); }
}
async function check() {
  const browser=await chromium.launch({channel,headless:true});
  try {
    const context=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900}});
    const p=await context.newPage();
    p.setDefaultTimeout(5500);
    const faults=[];
    p.on('pageerror',e=>faults.push(e.message));
    p.on('request',r=>{if (/^https?:/.test(r.url())) faults.push('network');});
    const el=id=>p.locator('#'+id);
    const click=id=>el(id).click();
    const value=id=>el(id).inputValue();
    const hit=id=>el(id).innerText();
    const load=async data=>{
      await el('file').setInputFiles({name:'case.json',mimeType:'application/json',buffer:Buffer.from(data)});
    };
    async function shot(name) {
      await p.evaluate(()=>document.fonts.ready);
      await p.mouse.move(1,1);
      await p.evaluate(async()=>Promise.all(document.getAnimations().map(a=>a.finished.catch(()=>{}))));
      if(shots) await p.screenshot({path:path.join(shots,name+'.png')});
    }
    async function audit(label) {
      if(axe) {
        await p.addScriptTag({path:axe});
        const errors=await p.evaluate(async ()=>{
          const result=await window.axe.run();
          return result.violations.map(v=>[v.id,v.nodes.slice(0,3).map(x=>[x.target,x.failureSummary])]);
        });
        assert.deepEqual(errors,[],label+' '+JSON.stringify(errors));
      }
      assert.ok((await p.locator('body').ariaSnapshot()).includes('LXPathHyssop'));
    }
    const lang=()=>el('root').getAttribute('lang');
    await p.goto(pageURL);
    assert.equal(await lang(),'en');
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    assert.equal(await hit('terminalHit'),'/opt/node/bin/npx');
    assert.equal(await hit('assistantHit'),'/opt/shims/npx');
    await shot('en');
    await audit('first');
    await el('sample').selectOption('windows');
    assert.match(await hit('assistantHit'),/no listed match/i);
    await el('ext').fill('.EXE');
    await click('compare');
    assert.match(await hit('terminalHit'),/no listed match/i);
    await click('details');
    assert.match(await hit('result'),/Skipped by PATHEXT/);
    await click('paths');
    p.once('dialog',d=>d.accept());
    await el('sample').selectOption('windows');
    await click('align');
    assert.match(await hit('assistantHit'),/npx\.cmd/i);
    assert.match(await hit('history'),/No listed match/i);
    assert.equal(await hit('terminalHit'),await hit('assistantHit'));
    await shot('action');
    await click('adjust');
    await el('draft').fill('"unpaired');
    await click('apply');
    assert.match(await hit('problem'),/quotes/);
    await el('draft').fill('C:\\Tools');
    await click('apply');
    assert.match(await hit('assistantHit'),/no listed match/i);
    await click('undo');
    assert.match(await hit('assistantHit'),/npx\.cmd/i);
    await click('undo');
    assert.match(await hit('assistantHit'),/no listed match/i);
    await el('sample').selectOption('session');
    await el('zh').focus();
    await p.keyboard.press('Enter');
    assert.equal(await lang(),'zh-CN');
    assert.match(await hit('result'),/临时|会话/);
    await el('zh').evaluate(b=>b.blur());
    await shot('zh');
    assert.doesNotMatch(await hit('assistantHit'),/需要文件清单/);
    await audit('Chinese');
    await p.reload();
    assert.equal(await lang(),'zh-CN');
    await click('en');
    await p.locator('[data-move="2"]').click();
    assert.equal(await hit('assistantHit'),'/opt/shims/npx');
    await click('undo');
    await click('clear');
    assert.equal(await value('command'),'');
    await click('compare');
    assert.match(await hit('error'),/name/i);
    await load('{');
    await el('error').filter({hasText:'JSON'}).waitFor();
    await load(JSON.stringify(example));
    await el('terminalHit').filter({hasText:'fern'}).waitFor();
    assert.equal(await value('terminal'),example.terminal);
    await click('align');
    await click('zh');
    assert.equal(await hit('assistantHit'),example.files[0]);
    assert.equal(await value('assistant'),example.assistant);
    await click('en');
    await click('export');
    const downloading=p.waitForEvent('download');
    await click('report');
    const report=fs.readFileSync(await (await downloading).path(),'utf8');
    assert.doesNotMatch(report,/fern|sys/);
    assert.equal(JSON.parse(report).after.outcome,'same');
    await click('export');
    const saving=p.waitForEvent('download');
    await click('save');
    const saved=JSON.parse(fs.readFileSync(await (await saving).path(),'utf8'));
    assert.equal(saved.assistant,'/sys');
    assert.ok(saved.trial.startsWith('/fern lab'));
    await click('export');
    await el('mask').uncheck();
    const opened=p.waitForEvent('download');
    await click('report');
    const raw=JSON.parse(fs.readFileSync(await (await opened).path(),'utf8'));
    assert.equal(raw.after.assistant.hit,'/fern lab/fern');
    await el('terminal').fill('/custom:/sys');
    p.once('dialog',d=>d.dismiss());
    await click('clear');
    assert.equal(await value('terminal'),'/custom:/sys');
    await el('terminal').fill('/<img onerror=alert(1)>:/$FOO:/tmp:/tmp');
    await el('files').fill('invalid');
    await click('compare');
    assert.match(await hit('error'),/absolute/);
    await el('files').fill('/tmp/fern');
    let confirmation='';
    p.once('dialog',d=>{confirmation=d.message();return d.accept();});
    await el('files').press('Control+Enter');
    assert.match(confirmation,/discard the preview/i);
    await el('terminalHit').filter({hasText:'fern'}).waitFor();
    assert.equal(await p.locator('#result img').count(),0);
    await click('details');
    assert.match(await hit('result'),/repeat|duplicate/i);
    await click('paths');
    await click('help');
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('dialog[open]').count(),0);
    await el('terminal').fill('/'+('a'.repeat(400))+':/tmp');
    await click('compare');
    for(const [width,zoom] of [[1440,1],[1280,1],[960,1],[1280,1.25],[1440,2]]) {
      await p.setViewportSize({width:Math.floor(width/zoom),height:Math.floor(900/zoom)});
      for(const l of ['zh','en']) {
        await click(l);
        const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
        assert.ok(overflow<=1,'overflow '+width+' / '+zoom+' / '+overflow);
        assert.ok(await el('compare').isEnabled());
      }
    }
    await p.evaluate(()=>localStorage.setItem('LXPathHyssop.lang','xx'));
    await p.reload();
    assert.equal(await lang(),'en');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('disabled')}}));
    await p.reload();
    await click('zh');
    assert.equal(await lang(),'zh-CN');
    await click('align');
    assert.equal(await hit('assistantHit'),'/opt/node/bin/npx');
    await click('en');
    await click('adjust');
    await el('draft').fill('/private:/sys');
    await click('apply');
    p.once('dialog',d=>d.dismiss());
    await click('clear');
    assert.equal(await value('command'),'npx','protect a custom trial even on a sample');
    assert.deepEqual(faults,[]);
    console.log(channel,browser.version(),'PASS file, offline, samples, trial/undo, i18n, storage, keyboard, error recovery, import/export, desktop widths and 125/200% equivalent reflow, axe='+!!axe);
  } finally { await browser.close(); }
}
check().then(()=>nativeZoom(1.25)).then(()=>nativeZoom(2)).catch(e=>{console.error(e);process.exitCode=1;});
