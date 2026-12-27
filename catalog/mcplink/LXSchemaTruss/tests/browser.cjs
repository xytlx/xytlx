'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const [file,channel='msedge']=process.argv.slice(2);
assert.ok(file && fs.existsSync(file),'Pass the built HTML file');
const url=pathToFileURL(path.resolve(file)).href;
const out=process.env.TRUSS_SHOTS;
const axe=process.env.TRUSS_AXE;
const failed=[];
(async()=>{
  const browser=await chromium.launch({channel,headless:true});
  try {
    const context=await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:900}});
    await context.route(/^https?:/,route=>{failed.push('network request');return route.abort();});
    const page=await context.newPage();
    page.setDefaultTimeout(5500);
    page.on('pageerror',err=>failed.push(err.message));
    const el=s=>page.locator(s);
    const click=s=>el(s).click();
    const language=async l=>assert.equal(await el('html').getAttribute('lang'),l);
    const shot=async name=>{
      if(out) await page.screenshot({path:path.join(out,name+'.png'),animations:'disabled'});
    };
    async function checkAxe(state) {
      if(!axe) return;
      if(!await page.evaluate(()=>!!window.axe)) {
        await page.evaluate(fs.readFileSync(axe,'utf8'));
      }
      const issues=await page.evaluate(async()=> (await window.axe.run()).violations.map(v=>
        [v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]));
      console.log(state,'axe',JSON.stringify(issues));
      if(issues.length) failed.push(state+' axe');
    }
    async function layout(width,zoom) {
      // Chromium desktop zoom changes the effective CSS viewport and device pixel ratio.
      const cdp=await context.newCDPSession(page);
      await cdp.send('Emulation.setDeviceMetricsOverride',{width:Math.floor(width/zoom),height:Math.floor(900/zoom),deviceScaleFactor:zoom,mobile:false});
      const dims=await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth,devicePixelRatio]);
      assert.deepEqual(dims,[Math.floor(width/zoom),Math.floor(width/zoom),zoom]);
    assert.ok(await el('.quota').evaluate(n=>{
      const box=n.getBoundingClientRect(), axis=n.parentElement.getBoundingClientRect();
      return box.height<=axis.height && box.left>=axis.left-1 && box.right<=axis.right+1;
    }), 'Limit label stays on the scale');
      for(const id of ['#en','#zh','#edit','#export','#budget','#keep']) assert.ok(await el(id).isVisible());
      await cdp.send('Emulation.clearDeviceMetricsOverride');
      await cdp.detach();
    }
    async function download() {
      const got=page.waitForEvent('download');
      await click('#export');
      const dl=await got;
      return JSON.parse(fs.readFileSync(await dl.path(),'utf8'));
    }
    await page.goto(url);
    await language('en');
    assert.ok((await el('#rows tr').count())>=10);
    assert.equal(await page.evaluate(()=>localStorage.length),0);
    const tracks=await page.evaluate(()=>Array.from(document.querySelectorAll('.track'),el=>{
      const src=el.previousElementSibling, units=el.nextElementSibling;
      return src.offsetTop===el.offsetTop && el.offsetWidth>src.offsetWidth && units.offsetLeft>el.offsetLeft;
    }));
    assert.deepEqual(tracks,[true,true,true,true]);
    await shot('en');
    await checkAxe('en');
    for (const width of [960,1280,1440]) for(const z of [1,1.25,2]) await layout(width,z);
    await click('#sample');
    await el('#budget').fill('1850');
    await el('#keep').fill('24');
    await click('[data-down="0"]');
    await click('[data-filter="missing"]');
    await el('#rows button').first().click();
    await shot('action');
    const exported=await download();
    assert.equal(exported.report.budget,1850);
    assert.equal(exported.report.keep,24);
    assert.ok(exported.report.summary.missing>0 && exported.report.firstOver);
    assert.equal(exported.sample,true);
    const selected=await el('#inspector h3').innerText();
    await el('#zh').focus();
    await page.keyboard.press('Enter');
    await language('zh-CN');
    assert.equal(await el('#inspector h3').innerText(),selected);
    assert.equal(await el('#keep').inputValue(),'24');
    await click('[data-filter="changed"]');
    await el('#rows button').last().click();
    await el('#budget').fill('4800');
    assert.ok(await el('.quota').evaluate(n=>n.offsetHeight<=n.parentElement.offsetHeight),
      'The limit label must fit the axis when budget exceeds tool size');
    await shot('zh');
    await checkAxe('zh');
    for (const width of [960,1280,1440]) for(const z of [1,1.25,2]) await layout(width,z);
    await page.reload();
    await language('zh-CN');
    await click('#en');
    await click('#help');
    await page.keyboard.press('Escape');
    await click('#edit');
    await click('#blank');
    await el('#sourceName').fill('lab');
    await el('#reported').fill('oops');
    await el('#visible').fill('[]');
    await click('#apply');
    assert.ok((await el('#problem').textContent()).length);
    assert.equal(await el('#reported').inputValue(),'oops');
    await checkAxe('editor');
    const name='<img src=x onerror=alert(1)>'+ '界'.repeat(75);
    const raw=JSON.stringify({result:{tools:[{name,description:'😃',inputSchema:{type:'object'}}]}});
    page.once('dialog',d=>d.accept());
    await el('#readA').setInputFiles({name:'lab.json',mimeType:'application/json',buffer:Buffer.from(raw)});
    await page.waitForFunction(v=>document.querySelector('#reported').value===v,raw);
    await click('#add');
    await el('#sourceName').fill('other');
    await el('#reported').fill('{"tools":[],"nextCursor":"second"}');
    await click('#apply');
    assert.match(await el('#problem').innerText(),/pages/);
    await el('#sourceName').fill('field');
    await el('#reported').fill('[{"name":"one"}]');
    await el('#visible').fill('["one","plus"]');
    await click('#apply');
    await el('#editor').waitFor({state:'hidden'});
    assert.equal(await el('#rows img').count(),0);
    const custom=await download();
    assert.equal(custom.sample,false);
    assert.equal(custom.report.rows[0].name,name);
    assert.equal(custom.report.summary.added,1);
    assert.equal(custom.report.summary.missing,1);
    assert.equal(custom.report.summary.unknown,1);
    await layout(960,2);
    page.once('dialog',d=>d.dismiss());
    await click('#sample');
    assert.equal((await download()).sample,false);
    await click('#edit');
    await el('#reported').fill('[{"name":"draft"}]');
    page.once('dialog',d=>d.dismiss());
    await page.keyboard.press('Escape');
    assert.equal(await el('#reported').inputValue(),'[{"name":"draft"}]');
    page.once('dialog',d=>d.accept());
    await click('#cancel');
    assert.equal((await download()).report.rows[0].name,name);
    await el('#budget').fill('-1');
    assert.ok(await el('#export').isDisabled());
    await el('#budget').fill('0');
    assert.equal((await download()).report.summary.fit,0);
    await click('#edit');
    page.once('dialog',d=>d.accept());
    await click('#blank');
    await el('#sourceName').fill('empty');
    await click('#apply');
    assert.equal((await download()).report.rows.length,0);
    await click('#edit');
    const large=JSON.stringify([{name:'huge',description:'a'.repeat(1048470)}]);
    await el('#reported').fill(large);
    await click('#apply');
    assert.ok(await el('#editor').isVisible());
    assert.match(await el('#problem').textContent(),/1 MiB/);
    page.once('dialog',d=>d.accept());
    await click('#cancel');
    await click('#reset');
    assert.equal((await download()).report.rows.length,0);
    await page.evaluate(()=>localStorage.setItem('LXSchemaTruss.lang','fr'));
    await page.reload();
    await language('en');
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked');}}));
    await page.reload();
    await language('en');
    await click('#zh');
    await language('zh-CN');
    await click('#en');
    await language('en');
    assert.deepEqual(failed,[]);
    console.log(JSON.stringify({channel,version:browser.version(),platform:process.platform,node:process.version,
      widths:[960,1280,1440],effectiveZoom:[1,1.25,2],offline:true,externalRequests:0,axe:!!axe}));
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
