'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {fixtures}=require('../adapter/core.cjs');
const [target,channel='msedge']=process.argv.slice(2);
const url=pathToFileURL(target).href;
const pictures=process.env.CHIVE_SHOTS;
const axePath=process.env.AXE_PATH||process.env.AXE_JS;
async function run(){
  assert.ok(fs.existsSync(target),'offline page is required');
  const browser=await chromium.launch({channel,headless:true});
  try{
    const ctx=await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:900}});
    const net=[],errors=[];
    ctx.on('request',r=>{if(/^https?:/.test(r.url()))net.push(r.url())});
    const p=await ctx.newPage();
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(7000);
    const el=s=>p.locator('#'+s),click=s=>el(s).click();
    const lang=()=>p.locator('html').getAttribute('lang');
    const shot=async name=>{
      if(pictures) await p.screenshot({path:path.join(pictures,name+'.png'),animations:'disabled'});
    };
    const audit=async label=>{
      if(!axePath) return;
      // Runtime-only test dependency, evaluated in the isolated test tab.
      await p.evaluate(fs.readFileSync(axePath,'utf8'));
      const violations=await p.evaluate(async()=> (await window.axe.run()).violations.map(x=>[x.id,x.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]));
      assert.deepEqual(violations,[],label+' '+JSON.stringify(violations));
    };
    const fit=async()=>{
      const issues=await p.evaluate(()=>[...document.querySelectorAll('html,button,h1,h2,select,.panel,.summary')].filter(x=>x.clientWidth&&x.scrollWidth>x.clientWidth+2).map(x=>[x.id||x.tagName,x.clientWidth,x.scrollWidth]));
      assert.deepEqual(issues,[]);
    };
    const state=async value=>p.locator('#summary[data-state="'+value+'"]').waitFor();
    await p.goto(url);
    assert.equal(await lang(),'en');assert.equal(await p.evaluate(()=>localStorage.length),0);
    await state('error');assert.match(await el('summary').innerText(),/ID type mismatch/);
    await fit();await shot('en');await audit('english');
    assert.match(await p.locator('body').ariaSnapshot(),/Handshake/);
    await click('previous');assert.equal(await p.locator('.event[aria-pressed=true]').getAttribute('data-line'),'3');
    await el('next').press('Enter');await el('details').press('Enter');
    await p.locator('dialog[open]').waitFor();await p.keyboard.press('Escape');
    await el('sample').selectOption('log'); await state('error');
    await click('details'); await p.locator('dialog[open]').waitFor();
    await shot('action');await audit('advice');await p.keyboard.press('Escape');
    await el('sample').selectOption('good');await state('ok');await click('zh');assert.equal(await lang(),'zh-CN');
    await fit();await shot('zh');await audit('chinese');
    await p.reload();assert.equal(await lang(),'zh-CN');
    await click('en');await click('edit');
    const input=el('source');
    const personal=fixtures.good.replace('Orbit','DATA-DO-NOT-ECHO');
    await input.fill(personal);await click('zh');
    assert.equal(await input.inputValue(),personal);
    await input.press('Control+Enter');await state('ok');
    await click('en');assert.equal(await input.inputValue(),personal);
    const [dl]=await Promise.all([p.waitForEvent('download'),click('export')]);
    const raw=fs.readFileSync(await dl.path(),'utf8');assert.doesNotMatch(raw,/DATA-DO-NOT-ECHO/);
    assert.equal(JSON.parse(raw).status,'ok');
    p.once('dialog',d=>d.dismiss());await click('clear');
    assert.equal(await input.inputValue(),personal);
    p.once('dialog',d=>d.accept());await click('clear');assert.equal(await input.inputValue(),'');
    await click('run'); await state('empty');
    await input.fill('S> <img src=x onerror="throw 42">');
    await click('run');await state('error');assert.equal(await p.locator('#rows img').count(),0);
    p.once('dialog',d=>d.accept());await el('sample').selectOption('partial');await state('incomplete');
    const upload=async buffer=>el('file').setInputFiles({name:'测试数据.txt',mimeType:'text/plain',buffer});
    await upload(Buffer.alloc(262145,65));await el('feedback').filter({hasText:'256'}).waitFor();
    assert.equal(await input.inputValue(),fixtures.partial);
    await upload(Buffer.from(personal));await state('ok');assert.equal(await input.inputValue(),personal);
    await click('play');await p.locator('.event[data-line="1"][aria-pressed=true]').waitFor();await click('play');
    await click('help');await p.locator('dialog[open]').waitFor();await p.keyboard.press('Escape');
    for(const width of [960,1280,1440]){
      await p.setViewportSize({width,height:900});
      for(const zoom of [1,1.25,2]){
        await p.evaluate(z=>document.documentElement.style.zoom=String(z),zoom);
        for(const language of ['en','zh']){await click(language);await fit();}
      }
    }
    await p.evaluate(()=>localStorage.setItem('LXSignalChive.lang','unknown'));
    await p.reload();assert.equal(await lang(),'en');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}}));
    await p.reload();await click('zh');assert.equal(await lang(),'zh-CN');
    await click('en');assert.equal(await lang(),'en');
    await el('sample').selectOption('version');await state('warning');
    await click('previous');const step=await p.locator('.event[aria-pressed=true]').getAttribute('data-line');
    await click('zh');assert.equal(await p.locator('.event[aria-pressed=true]').getAttribute('data-line'),step);
    await click('en');
    await el('sample').selectOption('early');await state('error');
    assert.equal(await p.evaluate(()=>document.querySelector('#summary').innerText.includes('before ready')),true);
    assert.deepEqual(errors,[]);assert.deepEqual(net,[]);
    console.log(JSON.stringify({channel,version:browser.version(),offline:true,network:net.length,widths:[960,1280,1440],cssZoom:[1,1.25,2],axe:axePath?'3 states clean':'not supplied',passed:true}));
  }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1});
