const {chromium}=require('playwright');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const assert=require('node:assert/strict');
const dir=path.resolve(process.argv[2]||'extension'),channel=process.argv[3]||'chrome';
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'myosotis-'));
(async()=>{
  const ctx=await chromium.launchPersistentContext(profile,{channel,headless:true,offline:true,locale:'zh-CN',
    ignoreDefaultArgs:['--disable-extensions'],args:['--enable-extensions','--enable-unsafe-extension-debugging','--disable-background-networking']});
  try{
    const cdp=await ctx.browser().newBrowserCDPSession();
    console.log(os.platform(),os.release(),channel,ctx.browser().version());
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:dir});
    // Wait for the installed worker's toolbar listener before the first genuine click.
    const worker=ctx.serviceWorkers().find(sw=>sw.url().startsWith('chrome-extension://'+id+'/')) ||
      await ctx.waitForEvent('serviceworker',{predicate:sw=>sw.url().startsWith('chrome-extension://'+id+'/'),timeout:45000});
    assert.ok(await worker.evaluate(()=>chrome.action.onClicked.hasListeners()));
    console.log('action listener ready');
    const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json')));
    assert.deepEqual(manifest.permissions.sort(),['activeTab','scripting']);assert.ok(!manifest.host_permissions);
    const page=ctx.pages()[0]||await ctx.newPage();
    const media=fs.readFileSync(path.join(__dirname,'clock.webm')).toString('base64');
    await page.route('https://media.invalid/**',r=>r.fulfill({contentType:'text/html',body:'<video></video><video controls muted></video><div></div>'}));
    await page.goto('https://media.invalid/own');
    await page.evaluate(data=>{
      const v=document.querySelectorAll('video')[1];v.id='target';
      v.src=URL.createObjectURL(new Blob([Uint8Array.from(atob(data),x=>x.charCodeAt(0))],{type:'video/webm'}));
    },media);
    await page.waitForFunction(()=>document.querySelector('#target').readyState>=2);
    const open=async()=>{
      await page.bringToFront();
      const tabs=await cdp.send('Target.getTargets',{filter:[{type:'tab'}]});
      const t=tabs.targetInfos.find(t=>t.url===page.url());
      assert.ok(t,'active media tab missing');
      const [win]=await Promise.all([ctx.waitForEvent('page',{timeout:45000}),
        cdp.send('Extensions.triggerAction',{id,targetId:t.targetId})]);
      win.setDefaultTimeout(45000);await win.waitForURL('chrome-extension://'+id+'/**');
      return win;
    };
    let w=await open();console.log('toolbar window open');
    await w.setViewportSize({width:570,height:760});
    await w.waitForSelector('#edit:enabled');
    assert.ok(await w.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.equal(await w.locator('html').getAttribute('lang'),'en');
    await w.click('#zh');await w.click('#edit');await w.fill('#draft','1 4 once\n6 9 always');
    await w.click('#apply');await w.click('#toggle');
    await w.waitForSelector('#toggle[aria-checked="true"]');
    if(process.env.LX_SCREEN_DIR)await w.screenshot({path:path.join(process.env.LX_SCREEN_DIR,'control-'+channel+'.png'),fullPage:true});
    await w.close();
    console.log('enabled');const seek=async t=>page.locator('#target').evaluate(async(v,t)=>{v.currentTime=t; await v.play()},t);
    const reached=async t=>{
      await page.waitForFunction(t=>document.querySelector('#target').currentTime>=t,t,{timeout:2400});
      return page.locator('#target').evaluate(v=>{v.pause();return v.currentTime});
    };
    await seek(1.1);await reached(4);
    await seek(1.1);assert.ok(await reached(1.4)<3);
    await seek(6.1);await reached(9);
    console.log('once and always ok');w=await open();await w.waitForSelector('#restore:enabled');
    assert.equal(await w.locator('html').getAttribute('lang'),'zh-CN');
    await w.click('#en');await w.click('#restore');
    await page.waitForFunction(()=>document.querySelector('#target').currentTime<7);console.log('restored');
    await seek(6.1);assert.ok(await reached(6.4)<8);
    console.log('pass through ok');await seek(10);await reached(10.3);await seek(6.5);await reached(9);
    console.log('repeat ok');await w.click('#toggle');await w.waitForSelector('#toggle[aria-checked="false"]');
    await seek(6.1);assert.ok(await reached(6.4)<8);
    console.log('off ok');w.once('dialog',d=>d.accept());await w.click('#detach');await w.waitForSelector('#toggle:disabled');
    console.log('detached');await w.close();w=await open();await w.waitForSelector('#edit:enabled');
    assert.equal(await w.locator('#saved').innerText(),'00:00');
    await w.evaluate(()=>localStorage.setItem('LXSkipMyosotis.language','unsupported'));
    await w.reload();await w.waitForSelector('#edit:enabled');
    assert.equal(await w.locator('html').getAttribute('lang'),'en');
    await w.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('denied')}}));
    await w.reload();await w.waitForSelector('#edit:enabled');
    await w.click('#zh');assert.equal(await w.locator('html').getAttribute('lang'),'zh-CN');
    await w.click('#en');
    await page.locator('#target').evaluate(v=>v.remove());
    await w.waitForSelector('#edit:disabled');
    assert.match(await w.locator('#notice').innerText(),/changed or was removed/);
    await w.click('#scan');
    await w.waitForFunction(()=>document.querySelector('#notice').innerText.includes('No usable video'));
    console.log('PASS activeTab, real playback, once, repeat, restore, off, detach and loss');
  }finally{
    await ctx.close();
    fs.rmSync(profile,{recursive:true,force:true,maxRetries:5,retryDelay:150});
  }
})().catch(e=>{console.error(e);process.exitCode=1});
