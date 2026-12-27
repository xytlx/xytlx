'use strict';
const assert = require('node:assert/strict');
const {chromium}=require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const file = process.argv[2], channel = process.argv[3] || 'chrome';
const shots=process.env.SCREEN_DIR;
const axe=process.env.AXE_JS || process.env.AXE_PATH;
const url=pathToFileURL(path.resolve(file)).href;
const key='LXTagFennelflower.language';
async function checkAccess(page) {
  if (!axe) return;
  await page.evaluate(fs.readFileSync(axe,'utf8'));
  const result=await page.evaluate(async()=> (await axe.run()).violations.map(v=>
    [v.id,...v.nodes.slice(0,2).map(x=>x.target+' '+x.failureSummary)]));
  assert.deepEqual(result,[]);
}
async function run(){
  assert.ok(fs.existsSync(file),'missing usable offline page');
  const b=await chromium.launch({channel,headless:true});
  try {
    console.log(channel,b.version(),process.platform);
    const requests=[],errors=[];
    const ctx=await b.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900}});
    await ctx.route(/^https?:/,r=>{requests.push(r.request().url());return r.abort()});
    let p=await ctx.newPage();
    p.setDefaultTimeout(5000);
    p.on('pageerror',e=>errors.push(e.message));
    const lang=()=>p.getAttribute('html','lang');
    const count=()=>p.locator('#hits .post').count();
    const click=s=>p.locator(s).first().click();
    const input='#raw';
    const shot=async name=>{
      if(shots) await p.screenshot({path:path.join(shots,name+'.png'),animations:'disabled'});
    };
    const layout=async()=>{
      const size=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
      assert.ok(size[0]<=size[1],size.join('/'));
    };
    await p.goto(url);
    assert.match(await p.title(),/LXTagFennelflower/);
    assert.equal(await lang(),'en');
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    assert.ok(await count()>=6);
    await layout();
    await shot('en');
    await checkAccess(p);
    assert.match(await p.locator('body').ariaSnapshot(),/heading.*Hashtag/i);
    await click('#guide'); await p.waitForSelector('dialog[open]');
    await p.keyboard.press('Escape');
    await p.locator('#import').press('Enter');
    await p.fill(input,'no topics');
    await click('#apply'); await p.waitForSelector('#error:not(:empty)');
    assert.equal(await p.inputValue(input),'no topics');
    await checkAccess(p);
    const raw='my sentence #Sea #鸟 #River #sea\n<em>sample</em> #Sea\n#River #鸟\n#Night';
    await p.fill(input,raw);
    await click('#editZh');assert.equal(await p.inputValue(input),raw);await click('#editEn');
    await click('#apply');
    await p.waitForSelector('#tags [data-key="sea"]');
    assert.equal(await p.locator('.post p').first().textContent(),'my sentence');
    await p.fill('#search','sea');assert.equal(await p.locator('.topic').count(),1);
    await click('#reset');await click('#pairTab');
    assert.equal(await p.locator('.pair meter').first().getAttribute('value'),'2');
    await click('.pair');
    assert.equal(await count(),2);
    await click('#gridTab');await click('#reset');
    await p.locator('#tags [data-key="sea"]').press('Space');
    await click('#tags [data-key="鸟"]');
    assert.equal(await count(),1);
    await click('#any'); assert.equal(await count(),3);
    await click('#zh'); assert.equal(await lang(),'zh-CN'); assert.equal(await count(),3);
    assert.equal(await p.locator('#hits em').count(),0);
    await click('#import'); assert.equal(await p.inputValue(input),raw);
    await p.keyboard.press('Escape');
    await click('#en'); await click('#all');
    assert.equal(await count(),1);
    await click('#reset');
    const before=p.waitForEvent('download');
    await click('#save');
    const data=fs.readFileSync(await (await before).path(),'utf8');
    assert.doesNotMatch(data,/sentence|sample|<em>/);
    assert.equal(JSON.parse(data).posts,4);
    p.once('dialog',d=>d.dismiss()); await click('#wipe'); assert.equal(await count(),4);
    p.once('dialog',d=>d.accept()); await click('#wipe'); assert.equal(await count(),0);
    await checkAccess(p);
    await click('#import');
    const upload=(buffer)=>p.setInputFiles('#file',{name:'notes.txt',mimeType:'text/plain',buffer});
    await upload(Buffer.from([255,253])); await p.waitForSelector('#error:not(:empty)');
    await upload(Buffer.from('#'+ 'p'.repeat(62)+' #Forest\n#Morning #forest'));
    await p.waitForFunction(()=>document.getElementById('raw').value.includes('Forest'));
    await click('#apply'); await p.waitForSelector('#tags [data-key="forest"]');
    assert.equal(await count(),2);
    for(const width of [960,1280,1440]) for(const scale of [1,1.25,2]){
      await p.setViewportSize({width:Math.floor(width/scale),height:Math.floor(900/scale)});
      assert.equal(await p.evaluate(()=>document.body.style.zoom),'');
      await layout(); await click('#zh'); await layout(); await click('#en');
    }
    await p.setViewportSize({width:1440,height:900});
    for(const z of [1.25,2]){
      await p.evaluate(z=>{document.body.style.zoom=String(z)},z);
      await layout();
    }
    await p.evaluate(()=>{document.body.style.zoom=''});
    p.once('dialog',d=>d.accept()); await click('#sample');
    await click('#matrix button[data-b]:not(:disabled)');
    const n=await p.locator('#matrix button[data-b][aria-pressed=true]').first().textContent();
    assert.equal(await count(),Number(n));
    await click('#zh'); await click('#pairTab'); await p.evaluate(()=>scrollTo(0,0));
    await shot('zh'); await checkAccess(p);
    await click('#hits .post button');
    await p.waitForSelector('dialog[open]');
    await p.keyboard.press('Escape');
    assert.deepEqual(await p.evaluate(()=>Object.keys(localStorage)),[key]);
    await p.close(); p=await ctx.newPage(); await p.goto(url);
    assert.equal(await lang(),'zh-CN');
    await p.evaluate(k=>localStorage.setItem(k,'xx'),key);
    await p.reload(); assert.equal(await lang(),'en');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}}));
    await p.reload(); await click('#zh'); assert.equal(await lang(),'zh-CN');
    await click('#en'); assert.equal(await lang(),'en');
    assert.deepEqual(errors,[]); assert.deepEqual(requests,[]);
    console.log('PASS offline tools, EN/ZH, keyboard, file, errors, recovery, stats, storage, widths and zoom',axe?'axe checked':'axe unavailable');
  } finally {await b.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
