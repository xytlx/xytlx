'use strict';
const {chromium} = require('playwright');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const [dir,channel='chrome']=process.argv.slice(2);
assert.ok(fs.existsSync(path.join(dir,'manifest.json')),'Unpacked extension required');
const fixture = fs.readFileSync(path.join(__dirname,'feed.html'),'utf8');
(async()=>{
  const profile=fs.mkdtempSync(path.join(process.env.ORIEL_QA || os.tmpdir(),'oriel-'));
  const c=await chromium.launchPersistentContext(profile,{
    channel, headless:true, locale:'zh-CN', viewport:{width:1440,height:900},
    ignoreDefaultArgs:['--disable-extensions'],
    args:['--enable-unsafe-extension-debugging','--disable-background-networking','--no-first-run']
  });
  try {
    c.setDefaultTimeout(30000);
    c.setDefaultNavigationTimeout(60000);
    const browser=c.browser();
    const dev=await browser.newBrowserCDPSession();
    const {id}=await dev.send('Extensions.loadUnpacked',{path:path.resolve(dir)});
    const worker=c.serviceWorkers().find(w=>w.url().includes(id)) ||
      await c.waitForEvent('serviceworker',{predicate:w=>w.url().includes(id)});
    const calls=[];
    await c.route('**/*',async route=>{
      if(/^https:\/\/feed\.test\/[ab]$/.test(route.request().url())) return route.fulfill({contentType:'text/html',body:fixture});
      calls.push(route.request().url()); await route.abort();
    });
    const trigger=async page=>{
      await page.bringToFront();
      const {targetInfos}=await dev.send('Target.getTargets',{filter:[{type:'tab'}]});
      const tab=targetInfos.find(item=>item.url===page.url());
      assert.ok(tab,'Expected a tab for the synthetic URL');
      const {targetId}=tab;
      await dev.send('Extensions.triggerAction',{id,targetId});
    };
    const a=await c.newPage(), b=await c.newPage();
    await a.goto('https://feed.test/a');await b.goto('https://feed.test/b');
    await c.setOffline(true);
    const panel=a.locator('lx-channel-oriel');
    const visible=()=>a.locator('article:visible').count();
    const click=s=>panel.locator(s).click();
    assert.equal(await panel.count(),0);
    const original=await a.locator('main').innerHTML();
    await trigger(a);
    await panel.locator('#en').waitFor();
    assert.equal(await panel.locator('#en').getAttribute('aria-pressed'),'true');
    assert.match(await panel.ariaSnapshot(),/button "English"/);
    const side=await panel.locator('aside').boundingBox();
    assert.ok(side.x>900 && side.x+side.width<=1440);
    await click('#side');
    assert.ok((await panel.locator('aside').boundingBox()).x<50);
    await click('#side'); await click('#min'); await click('#max');
    for(const zoom of [1.25,2,1]){
      await worker.evaluate(async z=>{
        const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
        await chrome.tabs.setZoom(tab.id,z);
      },zoom);
      await a.waitForFunction(z=>Math.abs(devicePixelRatio-z)<0.03,zoom);
      const box=await panel.locator('aside').boundingBox();
      assert.ok(await a.evaluate(b=>b.x>=0 && b.x+b.width<=innerWidth+1 && b.y+b.height<=innerHeight+1,box));
    }
    assert.equal(await b.locator('lx-channel-oriel').count(),0);
    await click('[data-value="en"]');
    await a.locator('article[lang="fr"]').waitFor({state:'hidden'});
    assert.equal(await visible(),5);
    if(process.env.ORIEL_SHOTS) await a.screenshot({path:path.join(process.env.ORIEL_SHOTS,'action.png')});
    await click('[data-kind="unknown"]');await click('[data-kind="mixed"]');
    assert.equal(await visible(),2);
    await a.locator('lx-oriel-row button').first().click();
    assert.equal(await visible(),3);
    await click('[data-mode="exact"]');await click('[data-value="en-US"]');
    assert.equal(await visible(),1);
    await panel.locator('[data-value="en-US"]').focus();
    await a.evaluate(()=>document.querySelector('main').insertAdjacentHTML('beforeend','<article id="new" lang="DE"><p>Neu</p></article>'));
    await a.locator('#new').waitFor({state:'hidden'});
    assert.equal(await panel.evaluate(el=>el.shadowRoot.activeElement?.dataset.value),'en-US');
    await a.locator('#new').evaluate(el=>el.lang='EN-us');
    await a.locator('#new').waitFor({state:'visible'});
    await click('#zh');assert.equal(await visible(),2);
    await a.locator('#new').evaluate(el=>el.firstChild.setAttribute('lang',''));
    await a.locator('#new').waitFor({state:'hidden'});
    await a.locator('#new').evaluate(el=>el.firstChild.removeAttribute('lang'));
    await a.locator('#new').waitFor({state:'visible'});
    await trigger(a);await panel.locator('#zh[aria-pressed="true"]').waitFor();
    assert.equal(await panel.count(),1);
    await click('#reset');assert.equal(await visible(),9);
    await a.locator('#new').evaluate(e=>e.remove());
    await click('[data-value="fr"]');await click('#stop');
    await panel.waitFor({state:'detached'});
    assert.equal(await a.locator('main').innerHTML(),original);
    assert.equal(await b.locator('main').innerHTML(),original);
    await trigger(b);
    const second=b.locator('lx-channel-oriel');
    await second.locator('#zh[aria-pressed="true"]').waitFor();
    await second.locator('#en').click();await second.locator('#stop').click();
    await b.locator('main').evaluate(el=>el.replaceChildren());
    await trigger(b);await second.getByText(/No posts found/).waitFor();
    await b.locator('main').evaluate(el=>el.insertAdjacentHTML('beforeend','<div role="article" lang="es"><p>hola</p></div>'));
    await second.locator('[data-value="es"]').waitFor();
    await second.locator('#stop').click();
    const locked=await c.newPage();
    await locked.goto('chrome://version/',{waitUntil:'domcontentloaded'});
    await trigger(locked);
    await worker.evaluate(async()=>{
      const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
      const end=Date.now()+5000;
      while(Date.now()<end){
        if((await chrome.action.getBadgeText({tabId:tab.id}))==='!' &&
          (await chrome.action.getTitle({tabId:tab.id})).includes('HTTP')) return;
      }
      throw Error('Missing restricted-page badge or title');
    });
    await trigger(a);
    await panel.locator('#en').waitFor();
    await click('#stop');
    assert.deepEqual(await worker.evaluate(()=>chrome.storage.local.get(null)),{ui:'en'});
    await worker.evaluate(()=>chrome.storage.local.set({ui:'invalid'}));
    await trigger(a);await panel.locator('#en[aria-pressed="true"]').waitFor();
    await click('#stop');
    assert.deepEqual(calls,[]);
    console.log(channel,browser.version(),'unpacked MV3 PASS');
  } finally {await c.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
