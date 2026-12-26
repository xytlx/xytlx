const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
const {snapshot,audit,fits}=require('./common.cjs');
const channel=process.argv[3]||'chrome';
const url=pathToFileURL(path.resolve(process.argv[2]||'LXFocusPrism.html')).href;
async function run(){
  const ctx=await chromium.launchPersistentContext('',{
    channel,headless:true,offline:true,locale:'zh-CN',viewport:{width:1440,height:900},
    ignoreDefaultArgs:['--disable-extensions'],args:['--enable-extensions','--enable-unsafe-extension-debugging']
  });
  const browser=ctx.browser();
  console.log(channel,browser.version());
  try{
    const bad=[];
    ctx.on('page',page=>page.on('pageerror',e=>bad.push(e.message)));
    await ctx.route(/^https?:/,route=>{bad.push('web request');return route.abort();});
    ctx.setDefaultTimeout(20000);
    let page=await ctx.newPage();
    const load=async()=>{await page.goto(url);await page.waitForSelector('body[data-ready]');};
    const lang=()=>page.getAttribute('html','lang');
    await load();
    assert.equal(await lang(),'en');
    assert.equal(await page.evaluate(()=>localStorage.length),0);
    await fits(page);await snapshot(page,'en');await audit(page);
    await page.locator('#setup').press('Enter');
    assert.ok(await page.locator('dialog[open]').isVisible());
    await audit(page);
    await page.keyboard.press('Escape');
    await page.click('#zh');
    await snapshot(page,'zh');await audit(page);
    await page.close();page=await ctx.newPage();await load();
    assert.equal(await lang(),'zh-CN');
    await page.click('#en');
    await page.locator('#toc button').nth(2).press('Enter');
    assert.ok(await page.evaluate(()=>scrollY>100));
    await page.locator('#toc button').first().click();
    await page.click('#isolate');
    assert.ok(await page.locator('#notice').isVisible());
    const snippet=await page.locator('article p').first().evaluate(p=>{
      const r=document.createRange();r.selectNodeContents(p);
      const s=getSelection();s.removeAllRanges();s.addRange(r);
      return s.toString();
    });
    await page.click('#isolate');
    assert.equal((await page.locator('article').innerText()).trim(),snippet.trim());
    await page.click('#back');
    assert.ok(await page.locator('article p').count()>3);
    await page.click('#open');
    await page.click('#read');
    assert.ok(await page.locator('#problem').isVisible());
    const value='# 岛 / Island\n## Title\n<svg onload=alert(1)> link\n- path\n'+ 'W'.repeat(220);
    await audit(page);
    await page.fill('#draft',value);
    await page.keyboard.press('Escape');
    await page.click('#zh');await page.click('#open');
    assert.equal(await page.inputValue('#draft'),value);
    await page.click('#read');
    assert.equal(await page.locator('article h1').innerText(),'岛 / Island');
    assert.equal(await page.locator('article svg,article a').count(),0);
    await page.selectOption('#family','sans');
    for(const id of ['size','spacing','width']){
      const el=page.locator('#'+id);const old=await el.inputValue();
      await el.press('ArrowRight'); assert.notEqual(await el.inputValue(),old);
    }
    await page.click('#dark');await page.click('#en');
    assert.equal(await page.inputValue('#family'),'sans');
    assert.match(await page.locator('article').innerText(),/<svg onload/);
    await audit(page);
    // Only the test driver asks Chromium to change actual tab zoom in this disposable profile.
    const cdp=await browser.newBrowserCDPSession();
    await cdp.send('Extensions.loadUnpacked',{path:path.resolve(__dirname,'../extension')});
    const worker=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker');
    await page.bringToFront();
    for(const width of [960,1280,1440]){
      await page.setViewportSize({width,height:880});
      for(const zoom of [1,1.25,2]){
        await worker.evaluate(async x=>{
          const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
          await chrome.tabs.setZoom(tab.id,x);
        },zoom);
        await page.waitForFunction(w=>Math.abs(innerWidth-w)<2,width/zoom);
        await fits(page);
        await page.click('#zh');await fits(page);
        await page.click('#en');
      }
    }
    await worker.evaluate(async()=>{const [tab]=await chrome.tabs.query({active:true,currentWindow:true});await chrome.tabs.setZoom(tab.id,1);});
    await page.waitForFunction(()=>innerWidth===1440);
    await page.setViewportSize({width:960,height:880});
    for(const zoom of [1.25,2,1]){
      await page.evaluate(x=>document.documentElement.style.zoom=x,zoom);
      await fits(page);
    }
    await page.setViewportSize({width:1440,height:900});
    await page.click('#reset');
    assert.equal(await page.inputValue('#size'),'20');
    await page.click('#open');
    const file=(name,data)=>page.setInputFiles('#file',{name,mimeType:'text/plain',buffer:Buffer.from(data)});
    for(const [name,data] of [['bad.html','xx'],['empty.txt',' '],['bad.txt',[255,255]],['big.txt','x'.repeat(1048577)]]){
      await file(name,data);
      await page.waitForFunction(()=>document.getElementById('problem').textContent && !document.getElementById('read').disabled);
      assert.equal(await page.inputValue('#draft'),value);
    }
    await file('合成笔记.txt','## Tide\nOne two three\nplain');
    await page.locator('article h2').filter({hasText:'Tide'}).waitFor();
    assert.equal(await page.locator('#mode').innerText(),'合成笔记.txt');
    assert.match(await page.locator('article').innerText(),/One two/);
    await page.click('#sample');
    assert.ok(await page.locator('#toc button').count()>=4);
    await page.evaluate(()=>localStorage.setItem('LXFocusPrism.language','fr'));
    await load();assert.equal(await lang(),'en');
    await ctx.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('unavailable');}}));
    await load();assert.equal(await lang(),'en');
    await page.click('#zh');assert.equal(await lang(),'zh-CN');
    await page.click('#en');assert.deepEqual(bad,[]);
    console.log('PASS offline, sample, selection, file, paste, locale, disabled storage, keyboard, desktop widths 960/1280/1440 tab zoom 100/125/200% + CSS zoom, zero web requests');
  }finally{await ctx.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
