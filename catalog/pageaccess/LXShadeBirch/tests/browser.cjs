const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const file=pathToFileURL(path.resolve(process.argv[2])).href;
const capture=process.env.LX_SHOTS;
const channel=process.argv[3];
const storage='LXShadeBirch.language';
(async()=>{
  const profile=fs.mkdtempSync(path.join(process.env.LX_PROFILE_DIR||os.tmpdir(),'desk-'));
  const ctx=await chromium.launchPersistentContext(profile,{channel,headless:true,locale:'zh-CN',
    args:['--enable-automation','--enable-unsafe-extension-debugging','--disable-background-networking'],
    ignoreDefaultArgs:['--disable-extensions'],viewport:{width:1440,height:900}});
  try{
    ctx.setDefaultTimeout(5600);
    const cdp=await ctx.browser().newBrowserCDPSession();
    console.log(channel,(await cdp.send('Browser.getVersion')).product);
    const page=ctx.pages()[0], errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await ctx.route(/^https?:/,route=>{errors.push('unexpected request');return route.abort()});
    await ctx.setOffline(true);await page.goto(file);
    const $=q=>page.locator(q);
    const assertLang=async l=>assert.equal(await $('html').getAttribute('lang'),l);
    const clicks=async(...ids)=>{for(const id of ids)await $('#'+id).click()};
    const axe=async()=>{
      if(!process.env.LX_AXE)return;
      if(!await page.evaluate(()=>!!window.axe))await page.evaluate(fs.readFileSync(process.env.LX_AXE,'utf8'));
      const result=await page.evaluate(async()=>(await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,4).map(n=>[n.target,n.failureSummary])]));
      assert.deepEqual(result,[]);
    };
    await assertLang('en');
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),storage),null);
    assert.equal(await $('.entry').count(),5);
    const snap=async name=>{
      await page.mouse.move(5,5);
      if(capture)await page.screenshot({path:path.join(capture,name+'.png')});
    };
    assert.match(await $('body').ariaSnapshot(),/button "Save list/);
    await snap('en');await axe();
    await clicks('zh');await assertLang('zh-CN');await snap('zh');await axe();
    await clicks('guide');await $('dialog[open]').waitFor();await axe();
    await page.keyboard.press('Escape');await page.reload();await assertLang('zh-CN');
    await clicks('en','sample','fold');
    assert.equal(await $('.entry [aria-expanded=true]').count(),0);
    await $('.entry button').first().focus();await page.keyboard.press('Space');
    assert.equal(await $('.entry [aria-expanded=true]').count(),1);
    await clicks('expand');assert.equal(await $('.entry [aria-expanded=true]').count(),5);
    await clicks('fold');
    const custom='River <b>road</b> https://north.example/maps?q=secret#anchor\n[雪山](https://ice.example/c)\ninvalid';
    await $('#source').fill(custom);await $('#source').press('Control+Enter');
    await page.waitForFunction(()=>document.querySelectorAll('.entry').length===2);
    assert.doesNotMatch(await $('#index').innerHTML(),/secret|anchor|<b>road/);
    await $('.entry button').first().click();
    await clicks('zh');
    assert.equal(await $('#source').inputValue(),custom);
    assert.equal(await $('.entry [aria-expanded=true]').count(),1);
    await clicks('sample','cancel');
    assert.equal(await $('#source').inputValue(),custom);
    const download=page.waitForEvent('download');await clicks('save');
    const data=fs.readFileSync(await (await download).path(),'utf8');
    assert.equal(data,'River <b>road</b>\thttps://north.example/maps\n雪山\thttps://ice.example/c\n');
    await clicks('clear');if(await $('#confirm').isVisible())await clicks('confirm');
    assert.equal(await $('.entry').count(),0);
    await $('#source').fill('file:///no');await clicks('build');
    await $('#status.error').waitFor();assert.ok(await $('#save').isDisabled());
    await clicks('en');assert.match(await $('#status').innerText(),/HTTP/);
    await axe();
    const upload=async s=>{
      await $('#file').setInputFiles({name:'input.txt',mimeType:'text/plain',buffer:Buffer.from(s)});
      if(await $('#confirm').isVisible())await clicks('confirm');
    };
    await upload('x'.repeat(200001));await $('#status').getByText(/200,000/).waitFor();
    assert.equal(await $('#source').inputValue(),'file:///no');
    await upload(Buffer.from([0xc3,0x28]));await $('#status').getByText(/UTF-8/).waitFor();
    await upload('Title https://safe.example/item');
    await $('.entry').first().waitFor();assert.equal(await $('.entry').count(),1);
    await clicks('sample','confirm');
    await page.evaluate(key=>localStorage.setItem(key,'fr'),storage);await page.reload();await assertLang('en');
    // A disposable fixture uses Chromium's native tab zoom API. It has no site permissions.
    const helper=path.join(profile,'zoom');
    fs.mkdirSync(helper);
    fs.writeFileSync(path.join(helper,'manifest.json'),JSON.stringify({name:'Local zoom check',version:'1.0',manifest_version:3,background:{service_worker:'zoom.js'}}));
    fs.writeFileSync(path.join(helper,'zoom.js'),'chrome.runtime.onInstalled.addListener(()=>{});');
    const waiting=ctx.waitForEvent('serviceworker');
    await cdp.send('Extensions.loadUnpacked',{path:helper});
    const worker=await waiting;
    for(const [width,z] of [[960,1],[1280,1],[1440,1],[1280,1.25],[1440,2],[960,2]]){
      await page.setViewportSize({width,height:900});
      await worker.evaluate(async factor=>{
        const [tab]=await chrome.tabs.query({active:true,lastFocusedWindow:true});
        await chrome.tabs.setZoom(tab.id,factor);
      },z);
      await page.waitForFunction(expected=>Math.abs(innerWidth-expected)<3,width/z);
      for(const lang of ['zh','en']){
        await clicks(lang);
        const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
        assert.ok(overflow<2,width+' / '+z+' / '+lang+' overflow by '+overflow);
        assert.ok(await $('#save').isEnabled());
      }
    }
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('Unavailable')}}));
    await page.reload();await assertLang('en');await clicks('zh','fold','en');
    await assertLang('en');assert.equal(await $('.entry').count(),5);
    assert.deepEqual(errors,[]);
    console.log('PASS file, sample, paste, protection, export, errors, language, native zoom, keyboard, offline, axe='+!!process.env.LX_AXE);
  }finally{await ctx.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
