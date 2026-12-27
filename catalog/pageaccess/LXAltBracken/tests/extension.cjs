const {chromium}=require('playwright');
const path=require('node:path'), fs=require('node:fs'), os=require('node:os');
const assert=require('node:assert/strict');
const [, , folder, channel='msedge']=process.argv;
(async()=>{
  assert.ok(fs.existsSync(path.join(folder,'manifest.json')),'Unpacked browser extension required');
  const profile=fs.mkdtempSync(path.join(process.env.PROFILE_ROOT||os.tmpdir(),'alt-reader-'));
  const ctx=await chromium.launchPersistentContext(profile,{channel,headless:true,locale:'zh-CN',
    args:['--enable-unsafe-extension-debugging','--no-first-run','--disable-background-networking'],
    ignoreDefaultArgs:['--disable-extensions'],viewport:{width:1440,height:900}});
  try{
    ctx.setDefaultTimeout(6500);
    const p=ctx.pages()[0],browser=ctx.browser();
    console.log(channel,browser.version());
    const cdp=await browser.newBrowserCDPSession();
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:path.resolve(folder)});
    const sw=ctx.serviceWorkers().find(w=>w.url().includes(id))||await ctx.waitForEvent('serviceworker',{predicate:w=>w.url().includes(id)});
    const blocked=[];
    const body=require('./fixture.cjs')();
    await ctx.route('**/*',r=>{
      if(r.request().url()==='https://example.invalid/')return r.fulfill({body,contentType:'text/html'});
      blocked.push(r.request().url());return r.abort();
    });
    await ctx.setOffline(true);
    const other=await ctx.newPage();
    await other.goto('https://example.invalid/#other');
    await p.goto('https://example.invalid/'); await p.bringToFront();
    const act=async()=>{
      const {targetInfos}=await cdp.send('Target.getTargets',{filter:[{type:'tab'}]});
      const targetInfo=targetInfos.find(t=>t.url===p.url());
      assert.ok(targetInfo,'Tab target required');
      await cdp.send('Extensions.triggerAction',{id,targetId:targetInfo.targetId});
    };
    const q=sel=>p.locator(sel), host=q('[data-lx-reader]');
    assert.equal(await host.count(),0);
    await q('#home').focus();
    const before=await q('#second').getAttribute('style');
    await act(); await host.waitFor();
    assert.equal(await host.getAttribute('lang'),'en');
    assert.equal(await other.locator('[data-lx-reader]').count(),0);
    await q('#mode').selectOption('any');
    await q('#second').waitFor({state:'hidden'});
    assert.equal(await q('[data-lx-gap]').count(),2);
    assert.match(await host.locator('#rows').innerText(),/reservoir/);
    if(process.env.CAPTURE_DIR)await p.screenshot({path:path.join(process.env.CAPTURE_DIR,'action.png')});
    await q('[data-lx-gap] button').first().click();
    assert.ok(await q('#second').isVisible());
    await q('#zh').click(); assert.equal(await host.getAttribute('lang'),'zh-CN');
    await q('#mode').selectOption('all'); assert.equal(await q('[data-lx-gap]').count(),1);
    await q('#mode').selectOption('off'); assert.equal(await q('[data-lx-gap]').count(),0);
    await p.evaluate(()=>document.querySelector('#second img').alt='New text');
    await host.getByText('New text',{exact:true}).waitFor();
    await q('#pause').click();
    await p.evaluate(()=>document.querySelector('main').insertAdjacentHTML('beforeend','<article id="added"><img alt="Added"></article>'));
    await q('#en').click(); assert.doesNotMatch(await host.locator('#rows').innerText(),/Added/);
    await q('#pause').click(); await host.getByText('Added',{exact:true}).waitFor();
    await q('#scope').selectOption('section');
    await q('#mode').selectOption('any'); await q('#extra').waitFor({state:'hidden'});
    await q('#zh').click(); await q('#close').click();
    assert.equal(await host.count(),0);
    assert.equal(await q('[data-lx-gap]').count(),0);
    assert.equal(await q('#second').getAttribute('style'),before);
    assert.ok(await q('#extra').isVisible());
    assert.equal(await p.evaluate(()=>document.activeElement.id),'home');
    await act(); await host.waitFor(); assert.equal(await host.getAttribute('lang'),'zh-CN');
    await q('#en').click(); await act(); await host.waitFor({state:'detached'});
    await p.goto('chrome://version/'); await act();
    await p.waitForFunction(()=>document.readyState==='complete');
    await require('node:timers/promises').setImmediate();
    const until=Date.now()+5000;
    let msg='';
    while(Date.now()<until){
      msg=await sw.evaluate(async()=>{
        const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
        return chrome.action.getTitle({tabId:tab.id});
      });
      if(msg.includes('HTTPS'))break;
    }
    assert.match(msg,/HTTPS/);
    await p.goto('https://example.invalid/'); await act(); await host.waitFor();
    assert.equal(await other.locator('[data-lx-reader]').count(),0);
    await q('#move').click();
    assert.equal((await host.boundingBox()).x,18);
    await p.evaluate(()=>document.querySelector('main').insertAdjacentHTML('beforeend',
      '<article id="strong" style="display:block!important"><img></article>'+
      '<article id="safety"><div role="img"></div></article>'+
      '<article id="dynamic"><img alt="was here" aria-describedby="label"></article>'+
      '<p id="label">Before update</p>'));
    await host.getByText('Before update',{exact:true}).waitFor();
    await p.evaluate(()=>document.querySelector('#label').textContent='After update');
    await host.getByText('After update',{exact:true}).waitFor();
    await q('#mode').selectOption('any');
    assert.equal(await q('[data-lx-gap]').count(),2,'Ambiguous names and forced-visible entries must stay unfolded');
    assert.ok(await q('#strong').isVisible()&&await q('#safety').isVisible());
    await q('#mode').selectOption('off');
    await q('#scope').selectOption('article');
    await q('#zh').click();
    for(const zoom of [1.25,2,1]){
      await sw.evaluate(async z=>{const [tab]=await chrome.tabs.query({active:true,currentWindow:true});await chrome.tabs.setZoom(tab.id,z)},zoom);
      await p.waitForFunction(z=>Math.abs(devicePixelRatio-z)<0.02,zoom);
      assert.ok(await host.evaluate(n=>{
        const r=n.shadowRoot.querySelector('section');
        return r.scrollWidth<=r.clientWidth+1&&r.getBoundingClientRect().right<=innerWidth;
      }),'Panel overflow at zoom '+zoom);
    }
    await q('#close').click();
    await sw.evaluate(async()=>chrome.storage.local.set({lang:'unsupported'}));
    await act();await host.waitFor();
    assert.equal(await host.getAttribute('lang'),'en');
    await q('#close').click();
    // Simulate only a storage outage in the disposable isolated world, after real action tests.
    await sw.evaluate(async()=>{
      const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
      const [result]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:()=>{
        Object.defineProperty(globalThis,'chrome',{value:{},configurable:true});
        return !globalThis.chrome.storage;
      }});
      if(!result.result)throw Error('Storage denial setup failed');
    });
    await act();await host.waitFor();
    await q('#zh').click();assert.equal(await host.getAttribute('lang'),'zh-CN');
    await q('#warn:not(:empty)').waitFor();
    await q('#mode').focus();await p.keyboard.press('Escape');await host.waitFor({state:'detached'});
    assert.deepEqual(blocked,[]);
    console.log('PASS MV3 action, isolation, reversible filtering, dynamic content, focus, language, restricted page and recovery');
  }finally{await ctx.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
