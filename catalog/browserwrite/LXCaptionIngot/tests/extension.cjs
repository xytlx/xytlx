'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]);
const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json')));
assert.equal(manifest.manifest_version,3);
assert.deepEqual(manifest.permissions.sort(),['activeTab','scripting']);
assert.ok(!manifest.content_scripts && !manifest.host_permissions && !manifest.commands);
assert.equal(manifest.action.default_title,'LXCaptionIngot');
const channel=process.argv[3]||'chrome';
const fixture='<!DOCTYPE html><title>Notes</title><form><textarea id="note" rows="10" cols="80">StartEnd</textarea><textarea id="other">untouched</textarea><input><button>Save</button></form>';
(async()=>{
  const ctx=await chromium.launchPersistentContext('',{
    channel,headless:true,locale:'zh-CN',viewport:{width:1440,height:900},
    ignoreDefaultArgs:['--disable-extensions'],args:['--enable-unsafe-extension-debugging','--no-first-run','--disable-background-networking']
  });
  try {
    ctx.setDefaultTimeout(35000);
    const browser=ctx.browser();
    const cdp=await browser.newBrowserCDPSession();
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:root});
    console.log(browser.version(),channel,'installed',id);
    const worker=ctx.serviceWorkers().find(w=>w.url().startsWith('chrome-extension://'+id+'/')) ||
      await ctx.waitForEvent('serviceworker',w=>w.url().startsWith('chrome-extension://'+id+'/'));
    assert.ok(await worker.evaluate(()=>chrome.action.onClicked.hasListeners()));
    const requests=[];
    await ctx.route('**/*',async route=>{
      const url=route.request().url();
      if(/^https:\/\/notes\.test\/(one|two|three)$/.test(url)) return route.fulfill({contentType:'text/html',body:fixture});
      if(/^https?:/.test(url)){requests.push(url);return route.abort();}
      return route.continue();
    });
    await ctx.setOffline(true);
    const note=ctx.pages()[0];
    await note.goto('https://notes.test/one');
    await note.evaluate(()=>{window.submits=0;document.querySelector('form').onsubmit=e=>{e.preventDefault();window.submits++}});
    async function invoke(page){
      await page.bringToFront();
      await page.waitForFunction(()=>document.readyState==='complete' && document.visibilityState==='visible' && document.hasFocus());
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      const result=await cdp.send('Target.getTargets',{filter:[{type:'tab'}]});
      const targetInfo=result.targetInfos.find(x=>x.url===page.url());
      assert.ok(targetInfo,JSON.stringify(result));
      const [board]=await Promise.all([ctx.waitForEvent('page'),cdp.send('Extensions.triggerAction',{id,targetId:targetInfo.targetId})]);
      await board.waitForURL('chrome-extension://'+id+'/workbench.html**');
      await board.waitForLoadState();
      const info=await board.evaluate(()=>location.hash ? JSON.parse(decodeURIComponent(location.hash.slice(1))) : {});
      console.log('action',info.error||info.origin);
      return board;
    }
    await note.locator('#note').focus();
    await note.locator('#note').evaluate(el=>el.setSelectionRange(5,5));
    const board=await invoke(note);
    assert.match(await board.title(),/LXCaptionIngot/);
    assert.equal(await board.locator('html').getAttribute('lang'),'en');
    await board.locator('#sample').click();
    await board.waitForSelector('.frame');
    await board.locator('#title').fill('Lakeside');
    await board.locator('.frame input').nth(0).fill('Blue hour');
    await board.locator('.frame input').nth(1).fill('Golden light');
    await board.locator('.frame input').nth(2).fill('Moonrise');
    const links=(await board.locator('.link code').allTextContents()).join('\n\n');
    assert.equal(await note.inputValue('#note'),'StartEnd');
    assert.equal(await board.locator('#insert').isVisible(),true);
    await board.locator('#insert').click();
    await board.waitForSelector('#insert',{state:'hidden'});
    console.log(await board.locator('#where').innerText());
    assert.equal(await note.inputValue('#note'),'Start\n\n'+links+'\n\nEnd');
    assert.equal(await note.inputValue('#other'),'untouched');
    assert.equal(await note.evaluate(()=>window.submits),0);
    if(process.env.SHOTS) await board.screenshot({path:path.join(process.env.SHOTS,'action.png'),fullPage:true});
    const zoomCheck=async page=>{
      for(const factor of [1.25,2,1]){
        await page.evaluate(async value=>chrome.tabs.setZoom((await chrome.tabs.getCurrent()).id,value),factor);
        await page.waitForFunction(value=>Math.abs(devicePixelRatio-value)<0.02,factor);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
      }
    };
    await zoomCheck(board);
    console.log('Zoom 125% and 200% verified');
    await board.locator('#zh').click();
    const original=await note.inputValue('#note');
    const other=await ctx.newPage();
    await other.goto('https://notes.test/two');
    await other.locator('#note').focus();
    const second=await invoke(other);
    assert.equal(await second.locator('html').getAttribute('lang'),'zh-CN');
    await second.locator('#en').click();
    await board.waitForSelector('html[lang=en]');
    await board.close();
    const sample=async page=>{
      await page.locator('#sample').click();
      await page.waitForSelector('.frame');
    };
    const insert=async page=>{
      await page.locator('#insert').click();
      await page.waitForSelector('#insert',{state:'hidden'});
      return page.innerText('#where');
    };
    await sample(second);
    await note.bringToFront();
    await second.bringToFront();
    assert.match(await insert(second),/changed/);
    assert.equal(await note.inputValue('#note'),original);
    assert.equal(await other.inputValue('#note'),'StartEnd');
    await second.close();
    await other.bringToFront();
    await other.locator('#note').selectText();
    const selected=await invoke(other);
    assert.match(await selected.innerText('#where'),/Selected text/);
    assert.equal(await selected.isVisible('#insert'),false);
    await selected.close();
    await other.locator('input').focus();
    const single=await invoke(other);
    assert.match(await single.innerText('#where'),/focus/);
    await single.close();
    await other.locator('#note').evaluate(el=>{el.focus();el.setSelectionRange(2,2);});
    const moved=await invoke(other);
    await sample(moved);
    await other.locator('#note').evaluate(el=>el.setSelectionRange(0,0));
    assert.match(await insert(moved),/changed/);
    await moved.close();
    await other.locator('#note').evaluate(el=>{el.focus();el.maxLength=10;});
    const short=await invoke(other);
    await sample(short);
    assert.match(await insert(short),/space/);
    await short.close();
    assert.equal(await other.inputValue('#note'),'StartEnd');
    const stale=await invoke(other);
    await sample(stale);
    await other.goto('https://notes.test/three');
    assert.match(await insert(stale),/changed/);
    assert.equal(await other.inputValue('#note'),'StartEnd');
    await stale.close();
    const blank=await ctx.newPage();
    await blank.goto('about:blank');
    const limited=await invoke(blank);
    assert.match(await limited.innerText('#where'),/Protected/);
    await sample(limited);
    assert.ok(await limited.isEnabled('#save'));
    assert.ok(await limited.isHidden('#insert'));
    const [dl]=await Promise.all([limited.waitForEvent('download'),limited.locator('#save').click()]);
    assert.equal(fs.readFileSync(await dl.path()).readUInt32LE(0),0x04034b50);
    await limited.close();
    await other.bringToFront();
    await other.locator('#note').focus();
    const recovery=await invoke(other);
    await sample(recovery);
    assert.match(await insert(recovery),/Inserted/);
    assert.equal(await other.inputValue('#other'),'untouched');
    assert.equal(await note.inputValue('#note'),original);
    assert.equal(await note.evaluate(()=>window.submits),0);
    assert.deepEqual(requests,[]);
    console.log('PASS real action, insertion, language sync, tab isolation, selection, focus, length, navigation, restricted page, ZIP and recovery');
  }finally{await ctx.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
