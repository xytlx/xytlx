'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const [html,channel='msedge']=process.argv.slice(2);
const {SPRIG_SHOTS,SPRIG_AXE}=process.env;
const sample={name:'Local check',cases:[{id:'X',title:'<img src=x> 记录',rules:[{kind:'require',tool:'read'}]}],
  baseline:{X:[{tool:'read'}]},candidate:{X:[{tool:'list'}]}};
async function test(){
  assert.ok(fs.existsSync(html),'a standalone HTML release should exist');
  const browser=await chromium.launch({channel,headless:true});
  console.log(channel,browser.version(),process.platform,require('node:os').release());
  const errors=[],network=[];
  try{
    const ctx=await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:984},acceptDownloads:true});
    await ctx.route(/^https?:/,route=>{network.push(route.request().url());return route.abort();});
    const page=await ctx.newPage();
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(7000);
    const el=s=>page.locator(s), click=s=>el(s).click(), fill=(s,v)=>el(s).fill(v);
    const text=s=>el(s).innerText();
    const shot=async name=>{
      await page.waitForFunction(()=>!document.querySelector('#notice').textContent);
      if(SPRIG_SHOTS) await page.screenshot({path:path.join(SPRIG_SHOTS,name+'.png'),animations:'disabled'});
    };
    const audit=async name=>{
      if(!SPRIG_AXE)return;
      if(!await page.evaluate(()=>!!window.axe)) await page.evaluate(fs.readFileSync(SPRIG_AXE,'utf8'));
      const issues=await page.evaluate(async()=> (await window.axe.run()).violations.map(x=>[x.id,x.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]));
      console.log(name,JSON.stringify(issues));
      assert.equal(issues.length,0);
    };
    const fit=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
    const lang=()=>el('html').getAttribute('lang');
    const download=async button=>{
      const p=page.waitForEvent('download');
      await click(button);
      return JSON.parse(fs.readFileSync(await (await p).path(),'utf8'));
    };
    await page.goto(pathToFileURL(path.resolve(html)).href);
    assert.equal(await lang(),'en');assert.equal(await el('#rows button').count(),8);
    assert.match(await text('#detail'),/express/);
    await fit(); await shot('en'); await audit('home');
    await click('[data-filter="regression"]');assert.equal(await el('#rows button').count(),2);
    await click('[data-filter="regression"]');await fill('#query','CS-05');
    assert.equal(await el('#rows button').count(),1);await fill('#query','');
    await click('[data-side="baseline"][data-i="0"]');
    assert.match(await text('#detail'),/All checks passed/);
    await click('[data-version="candidate"]');
    assert.match(await text('#detail'),/First deviation/);
    await click('#rules');
    await fill('[data-field="value"]','"express"');
    await click('#zh');assert.equal(await lang(),'zh-CN');
    assert.equal(await el('[data-field="value"]').inputValue(),'"express"');
    await click('#en');await click('#apply');
    assert.match(await text('#rows button:first-child'),/Fail\s+Pass\s+Improved/);
    await click('#rules');await shot('action');await audit('editor');
    await click('#evidence');
    await click('#rows button:nth-child(5)');await el('#zh').focus();await page.keyboard.press('Enter');
    assert.equal(await lang(),'zh-CN');assert.match(await text('#detail'),/偏离/);
    await click('#zh');await shot('zh');await audit('Chinese');
    await click('#new');await page.keyboard.press('Escape');
    assert.equal(await el('#rows button').count(),8);
    await click('#export');const saved=await download('#suiteOut');
    assert.equal(saved.cases[0].rules.find(r=>r.kind==='arg').value,'express');
    await page.reload();assert.equal(await lang(),'zh-CN');
    await click('#en');
    const cdp=await ctx.newCDPSession(page);
    for(const width of [960,1280,1440]){
      for(const zoom of [1,1.25,2]){
        const widthCss=Math.floor(width/zoom);
        await page.setViewportSize({width:widthCss,height:Math.floor(940/zoom)});
        await cdp.send('Emulation.setDeviceMetricsOverride',{width:widthCss,height:Math.floor(940/zoom),
          deviceScaleFactor:zoom,mobile:false,screenWidth:width,screenHeight:940});
        assert.equal(await page.evaluate(()=>devicePixelRatio),zoom);
        await fit();await click('#zh');await fit();await click('#en');await fit();
        assert.ok(await el('#run').isVisible());
      }
    }
    await cdp.send('Emulation.clearDeviceMetricsOverride');
    await page.setViewportSize({width:1280,height:900});
    await click('#import');await el('#part').selectOption('cases');
    await fill('#json',JSON.stringify(sample.cases));await click('#accept');
    await click('#export');const partial=await download('#suiteOut');
    assert.deepEqual(partial.baseline,{},'split import must not inherit demo data');
    assert.deepEqual(partial.candidate,{});
    await click('#example');if(await el('#confirm').isVisible())await click('#confirm');
    await click('#guide');await audit('guide');await page.keyboard.press('Escape');
    await click('#import');await fill('#json','{');await click('#accept');
    assert.match(await text('#problem'),/JSON/);assert.equal(await el('#json').inputValue(),'{');
    await el('#file').setInputFiles({name:'test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(sample))});
    await page.waitForFunction(()=>document.querySelector('#json').value.includes('Local check'));
    await click('#accept');assert.equal(await el('#rows button').count(),1);
    assert.equal(await el('main img').count(),0);
    await click('#export');const report=await download('#reportOut');
    assert.equal(report.language,'en');assert.equal(report.labels.regression,'Regression');
    assert.equal(report.summary.regression,1);assert.equal(report.cases[0].candidate.first.index,2);
    await click('#import');await el('#part').selectOption('candidate');
    await fill('#json','{"X":[{"tool":"read"}]}');await click('#accept');
    await click('#cancel');assert.ok((await el('#json').inputValue()).includes('read'));
    await click('#accept');await click('#confirm');assert.match(await text('#rows'),/Stable/);
    await click('#new');await click('#confirm');assert.equal(await el('#rows button').count(),0);
    await click('#add');await fill('#caseId','local');await fill('#caseTitle','Fresh case');await click('#accept');
    await click('#rules');await fill('[data-field="tool"]','read');await click('#apply');
    await click('#events');await fill('#baseline','[]');await fill('#candidate','[{"tool":"read"}]');await click('#apply');
    assert.match(await text('#rows'),/Improved/);
    await click('#run');await page.waitForFunction(()=>!document.querySelector('#run').disabled);
    await click('#export');const fresh=await download('#suiteOut');
    assert.equal(fresh.candidate.local[0].tool,'read');
    await click('#example');if(await el('#confirm').isVisible()) await click('#confirm');
    assert.equal(await el('#rows button').count(),8);
    await click('#import');
    const big={...sample,cases:[{id:'X',title:'Z'.repeat(99),rules:[{kind:'wrong'}]}],
      candidate:{X:[{tool:'read',args:{notes:'x'.repeat(1048240)}}]}};
    const bulk=JSON.stringify(big);assert.ok(Buffer.byteLength(bulk)<=1048576);
    await el('#file').setInputFiles({name:'big.json',mimeType:'application/json',buffer:Buffer.from(bulk)});
    await page.waitForFunction(()=>document.querySelector('#json').value.length>1000000);
    await click('#accept');assert.match(await text('#rows'),/Invalid/);await fit();
    await click('#export');const p=page.waitForEvent('download');await click('#suiteOut');
    assert.ok(fs.statSync(await (await p).path()).size<=1048576,'suite should reimport within 1 MiB');
    await click('#rules');await el('[data-field="kind"]').selectOption('require');
    await fill('[data-field="tool"]','read');await click('#apply');
    assert.match(await text('#rows'),/Stable/);
    await click('#zh');await click('#export');const cn=await download('#reportOut');
    assert.equal(cn.labels.stable,'持续通过');
    await click('#example');await click('#confirm');
    await click('#en');await click('#events');await fill('#candidate','{');
    await click('#apply');assert.match(await text('#editorError'),/JSON/);
    await click('#discard');await click('#confirm');
    await click('#rules');await click('#delete');await click('#cancel');
    assert.equal(await el('#rows button').count(),8);
    await click('#delete');await click('#confirm');assert.equal(await el('#rows button').count(),7);
    await click('#example');await click('#confirm');
    await page.evaluate(()=>localStorage.setItem('LXEvalSprig.lang','fr'));
    await page.reload();assert.equal(await lang(),'en');
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked');}}));
    await page.reload();await click('#zh');assert.equal(await lang(),'zh-CN');
    await page.reload();assert.equal(await lang(),'en');
    assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
    console.log('PASS file, edit, import, recovery, exports, keyboard, locale, storage, offline, desktop reflow');
  }finally{await browser.close();}
}
test().catch(e=>{console.error(e);process.exitCode=1;});
