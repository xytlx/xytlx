'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const target=pathToFileURL(path.resolve(process.argv[2]||'LXCacheRipple.html')).href;
const channel=process.argv[3]||'msedge';
const shots=process.env.SHOTS;
const key='LXCacheRipple.language';
(async()=>{
 const browser=await chromium.launch({channel,headless:true});
 const errors=[],network=[];
 console.log(process.platform,channel,browser.version());
 try{
  const context=await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:1080}});
  await context.route(/^https?:/,r=>{network.push(r.request().url());return r.abort()});
  if(process.env.AXE_PATH)await context.addInitScript({path:process.env.AXE_PATH});
  const page=await context.newPage();
  page.setDefaultTimeout(4800);
  page.on('pageerror',e=>errors.push(e.message));
  const $=x=>page.locator(x);
  const lang=()=>page.locator('html').getAttribute('lang');
  const text=x=>$(x).innerText();
  async function shot(name){
    if(shots)await page.screenshot({path:path.join(shots,name+'.png'),animations:'disabled'});
  }
  async function audit(label){
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    assert.ok(overflow<=1,label+' overflow '+overflow);
    if(process.env.AXE_PATH){
      const issues=await page.evaluate(async()=>(await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]));
      assert.deepEqual(issues,[],label+' '+JSON.stringify(issues));
    }
    console.log('OK',label);
  }
  await page.goto(target);
  await $('#import').waitFor();
  assert.equal(await lang(),'en');
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);
  assert.equal(await $('.entry').count(),6);
  assert.match(await text('#path'),/messages/);
  assert.equal(await text('#prefix'),'566');
  assert.equal(await text('#readB'),'1,664');
  assert.match(await page.locator('main').ariaSnapshot(),/complementary "Evidence"/);
  await shot('en');await audit('demo');
  await $('.block').nth(1).click();
  assert.equal(await text('#path'),'/system/1');
  await $('#jump').click();
  assert.equal(await text('#path'),'/messages/0/content');
  await $('#changes').check();
  assert.ok(await $('.block').count()<5);
  await $('#changes').uncheck();
  await $('#edit').click();
  const original=await $('#input').inputValue();
  assert.ok(original.includes('K-42'));
  await $('#input').fill(original.replace('K-42','K-17'));
  await $('#apply').click();
  await $('#reset').waitFor({state:'visible'});
  assert.match(await text('#trialInfo'),/\+309/);
  assert.equal(await text('#prefix'),'875');assert.equal(await text('#readB'),'1,664');
  await page.mouse.move(0,0);
  await shot('action');await audit('trial');
  await $('#zh').click();
  assert.equal(await lang(),'zh-CN');
  assert.ok(await $('#reset').isVisible());
  await $('#reset').click();
  await $('#right').selectOption('3');
  await $('#left').selectOption('2');
  await $('#ttl').selectOption('3600');
  assert.match(await text('#kind'),/顺序/);
  await page.mouse.move(0,0);
  await shot('zh');await audit('Chinese');
  await $('#swap').click();
  assert.match(await text('#window'),/逆序/);
  await page.reload();assert.equal(await lang(),'zh-CN');
  await $('#en').click();await page.reload();assert.equal(await lang(),'en');
  await page.evaluate(k=>localStorage.setItem(k,'other'),key);
  await page.reload();assert.equal(await lang(),'en');
  await $('#import').focus();await page.keyboard.press('Enter');
  await $('#file').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from([255,255])});
  await $('#error').waitFor({state:'visible'});assert.match(await text('#error'),/UTF-8/);
  await $('#input').fill('');await $('#apply').click();
  await page.waitForFunction(()=>document.querySelector('#error').textContent.includes('Paste'));
  await $('#input').fill('{}');await $('#apply').click();
  await page.waitForFunction(()=>document.querySelector('#error').textContent.includes('request'));
  await $('#dialogZh').click();assert.equal(await $('#input').inputValue(),'{}');
  await page.keyboard.press('Escape');
  assert.equal(await $('.entry').count(),6);
  await $('#en').click();
  await $('#import').click();
  const requests=[
    {system:'🚤海',tools:[{name:'secret',x:1}],timestamp:'2026-01-01T10:00:00Z'},
    {system:'🚤海',tools:[{name:'secret',x:2}],timestamp:'2026-01-01T10:05:00Z',usage:{cache_read_input_tokens:0}}
  ];
  const raw=requests.map(x=>JSON.stringify(x)).join('\n');
  await $('#file').setInputFiles({name:'synthetic.jsonl',mimeType:'text/plain',buffer:Buffer.from(raw)});
  await page.waitForFunction(v=>document.getElementById('input').value===v,raw);
  await $('#apply').click();await $('#dialog').waitFor({state:'hidden'});
  assert.equal(await text('#path'),'/tools/0/x');
  assert.match(await text('#observed'),/Unknown/);
  assert.equal(await $('#readB').innerText(),'0');
  await $('#ttl').selectOption('300');
  assert.match(await text('#window'),/Outside/);
  const downloading=page.waitForEvent('download');
  await $('#export').click();
  const download=await downloading;
  const report=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
  assert.deepEqual(report,{requests:[1,2],firstByte:Buffer.byteLength('{"system":"🚤海","tools":[{"name":"secret","x":'),blocks:[2]});
  await $('#import').click();await $('#input').fill(JSON.stringify([{system:'<i>text</i>'},{system:'<b>text</b>'}]));
  await $('#apply').click();await $('#dialog').waitFor({state:'hidden'});
  assert.ok((await text('#details')).includes('<'));
  await $('#import').click();
  await $('#file').setInputFiles(requests.map((r,i)=>({name:'Case-'+i+'.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(r,null,2))})));
  await page.waitForFunction(()=>document.getElementById('fileName').innerText.includes('Case-1'));
  await $('#apply').click();await $('#dialog').waitFor({state:'hidden'});
  assert.equal(await text('#path'),'/tools/0/x');
  assert.match(await text('#source'),/Case-0/);
  await $('#full').click();
  assert.match(await text('#guide'),/secret/);
  await page.keyboard.press('Escape');
  await $('#import').click();await $('#input').fill('[{"system":"同"},{"system":"同"}]');
  await $('#apply').click();await $('#dialog').waitFor({state:'hidden'});
  await $('#changes').check();assert.equal(await $('.block').count(),0);
  await $('#changes').uncheck();await $('#edit').click();
  await $('#input').fill('!');await $('#apply').click();
  await $('#error').waitFor({state:'visible'});await page.keyboard.press('Escape');
  assert.match(await text('#kind'),/Identical/);
  await $('#import').click();
  const long='multi_'.repeat(400);
  await $('#input').fill(JSON.stringify([{tools:[{[long]:'甲'.repeat(8000)}]},{tools:[{[long]:'乙'.repeat(8000)}]}]));
  await $('#apply').click();await $('#dialog').waitFor({state:'hidden'});
  await audit('long field and values');assert.ok((await text('#path')).includes(long));
  await $('#sample').click();await $('#dialog').waitFor({state:'visible'});await $('#apply').click();
  await $('#dialog').waitFor({state:'hidden'});
  await $('#help').click();await $('#dialog').waitFor({state:'visible'});
  await audit('guide');await page.keyboard.press('Escape');
  const cdp=await context.newCDPSession(page);
  for(const [w,z] of [[960,1],[1280,1],[1440,1.25],[1440,2]]){
    // Match the desktop CSS viewport and device pixel ratio at each zoom.
    await cdp.send('Emulation.setDeviceMetricsOverride',{width:Math.floor(w/z),height:Math.floor(900/z),deviceScaleFactor:z,mobile:false});
    assert.deepEqual(await page.evaluate(()=>[innerWidth,devicePixelRatio]),[Math.floor(w/z),z]);
    for(const id of ['en','zh']){
      await $('#'+id).click();
      await audit(w+' '+z+'x '+id);
      await $('#edit').click();
      assert.ok((await $('#apply').boundingBox()).width>50);
      assert.ok(await $('#apply').isVisible());
      await page.keyboard.press('Escape');
    }
  }
  await context.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('disabled')}}));
  await page.reload();assert.equal(await lang(),'en');
  await $('#zh').click();assert.equal(await lang(),'zh-CN');
  await page.reload();assert.equal(await lang(),'en');
  assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
  console.log('PASS offline journey',process.env.AXE_PATH?'with axe':'without optional axe');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
