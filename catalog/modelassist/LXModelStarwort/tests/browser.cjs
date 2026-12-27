'use strict';
// Run on the standalone HTML, including a release copy.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const file=process.argv[2],channel=process.argv[3]||'msedge';
const pictures=process.env.LX_SHOTS;
const url=pathToFileURL(file).href;
const logs=[],traffic=[];
async function check(page) {
  const dims=await page.evaluate(()=>[document.body.scrollWidth,document.documentElement.clientWidth]);
  assert.ok(dims[0]<=dims[1]+1,'overflow '+dims.join('/'));
  const tree=await page.locator('body').ariaSnapshot();
  assert.match(tree,/button "English"/);
  assert.match(tree,/button "简体中文"/);
  if(process.env.LX_AXE){
    if(!await page.evaluate(()=>!!window.axe)) await page.evaluate(fs.readFileSync(process.env.LX_AXE,'utf8'));
    const errors=await page.evaluate(async()=>(await window.axe.run()).violations.map(v=>
      [v.id,v.nodes.slice(0,6).map(n=>[n.target,n.failureSummary])]));
    assert.deepEqual(errors,[]);
  }
}
async function main(){
  assert.ok(fs.existsSync(file),'Offline release needs a double-clickable file');
  const browser=await chromium.launch({channel,headless:true});
  console.log(channel,browser.version(),process.platform,require('node:os').release());
  async function open(width=1440,scale=1,block=false) {
    const ctx=await browser.newContext({locale:'zh-CN',offline:true,
      viewport:{width:Math.floor(width/scale),height:Math.floor(1024/scale)},deviceScaleFactor:scale});
    if(block) await ctx.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}}));
    const p=await ctx.newPage();
    p.setDefaultTimeout(4500);
    p.on('pageerror',e=>logs.push(e.message));
    p.on('request',r=>{if(/^https?:/.test(r.url()))traffic.push(r.url())});
    await p.goto(url);
    assert.match(await p.title(),/LXModelStarwort/);
    assert.equal(await p.locator('html').getAttribute('lang'),'en');
    return p;
  }
  try {
    const p=await open();
    const click=id=>p.locator('#'+id).click();
    const val=id=>p.locator('#'+id).inputValue();
    const fill=(id,v)=>p.locator('#'+id).fill(v);
    const pick=(id,v)=>p.locator('#'+id).selectOption(v);
    async function shot(id){
      if(pictures) {
        await p.mouse.move(1,1);
        await p.screenshot({path:require('node:path').join(pictures,id+'.png'),animations:'disabled'});
      }
    }
    assert.equal(await p.locator('[data-row]').count(),3);
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    await check(p);await shot('en');
    const first=await p.locator('#reading').innerText();
    await p.locator('#range').press('ArrowRight');
    assert.notEqual(await val('context'),'8192');
    await fill('context','131072');
    const scaleBefore=await p.locator('#range').getAttribute('max');
    await p.locator('#range').press('Home');
    assert.equal(await p.locator('#range').getAttribute('max'),scaleBefore,'A slider gesture must keep its scale');
    await fill('context','32768');
    await click('more');
    assert.equal(await val('sessions'),'3');
    assert.notEqual(await p.locator('#reading').innerText(),first);
    assert.ok(await p.locator('#reading .gap').count());
    await click('math');await check(p);await shot('action');
    await click('zh');assert.equal(await val('context'),'32768');
    assert.equal(await p.locator('html').getAttribute('lang'),'zh-CN');
    await click('math');
    await p.locator('[data-row="1"]').click();await check(p);await shot('zh');
    await p.reload();assert.equal(await p.locator('html').getAttribute('lang'),'zh-CN');
    await p.locator('#en').press('Enter');assert.equal(await p.locator('html').getAttribute('lang'),'en');
    await click('help');assert.ok(await p.locator('dialog[open]').count());await p.keyboard.press('Escape');
    await click('new');await check(p);
    assert.equal(await p.locator('[data-row]').count(),1);
    assert.ok(await p.locator('#export').isDisabled());
    await fill('name','<img src=x> Forest 森');
    await pick('mode','split');await pick('unit','GiB');await pick('weightKind','bytes');
    await pick('cacheKind','measured');
    const entries={budget:'8',fixed:'1',reserve:'1',weightBytes:'4294967296',measuredBytes:'1073741824',
      tokens:'4096',measuredSessions:'2',sessions:'2',context:'4096',uncertainty:'0',cpuBudget:'3',
      cpuFixed:'0.5',cpuReserve:'0.5',weightPercent:'50',cachePercent:'25'};
    for(const [key,v] of Object.entries(entries)) await fill(key,v);
    assert.equal(await p.locator('#reading .pool').count(),2);
    assert.ok(await p.locator('#reading .gap').count());
    assert.equal(await p.locator('#reading img').count(),0);
    await click('zh');assert.equal(await val('name'),'<img src=x> Forest 森');
    await check(p);
    await fill('cpuBudget','4');await fill('sessions','0');await check(p);
    assert.ok(await p.locator('#export').isDisabled());
    await click('en');assert.equal(await val('sessions'),'0');
    await fill('sessions','2');await click('duplicate');
    await fill('name','Second');await pick('weightKind','params');
    await fill('parameters','8000000000');await fill('bits','4');
    await pick('cacheKind','rate');await fill('bytesPerToken','131072');
    await click('remove');await p.keyboard.press('Escape');assert.equal(await val('name'),'Second');
    await click('example');await click('cancel');assert.equal(await val('name'),'Second');
    const pending=p.waitForEvent('download');await click('export');
    const download=await pending;
    const content=fs.readFileSync(await download.path(),'utf8'),saved=JSON.parse(content);
    assert.equal(saved.cases.length,2);
    assert.equal(saved.results[0].remainingBytes,805306368);
    assert.equal(saved.results[1].weightBytes,4000000000);
    assert.deepEqual(saved.results,require('../adapter/core.cjs').compare({cases:saved.cases}).results);
    await click('remove');await click('confirm');
    assert.equal(await p.locator('[data-row]').count(),1);
    async function load(text){
      await p.locator('#file').setInputFiles({name:'cases.json',mimeType:'application/json',buffer:Buffer.from(text)});
    }
    await load('{');await p.locator('#notice:not(:empty)').waitFor();
    assert.equal(await val('name'),'<img src=x> Forest 森');
    await load(content);await click('confirm');assert.equal(await p.locator('[data-row]').count(),2);
    await click('example');await click('confirm');assert.equal(await val('context'),'8192');
    await p.evaluate(()=>localStorage.setItem('LXModelStarwort.lang','invalid'));
    await p.reload();assert.equal(await p.locator('html').getAttribute('lang'),'en');
    await p.context().close();
    for(const [width,scale] of [[960,1],[1280,1],[1440,1.25],[1440,2]]) {
      const q=await open(width,scale,true);
      await check(q);
      await q.locator('#zh').press('Space');
      assert.equal(await q.locator('html').getAttribute('lang'),'zh-CN');
      await check(q);
      await q.locator('#range').press('End');
      await q.locator('#en').click();
      assert.equal(await q.locator('html').getAttribute('lang'),'en');
      await q.context().close();
      console.log('desktop',width,scale,'OK');
    }
    assert.deepEqual(logs,[]);assert.deepEqual(traffic,[]);
    console.log('PASS offline, round trip, real forms, languages, storage, recovery, keyboard, layout. axe:',!!process.env.LX_AXE);
  } finally {await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
