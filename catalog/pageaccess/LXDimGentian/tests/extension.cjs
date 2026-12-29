const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'), os=require('node:os'), path=require('node:path');
const dir=path.resolve(process.argv[2]||'extension'), channel=process.argv[3]||'chrome';
const plates=require('../web/art.cjs');
const fixture=fs.readFileSync(path.join(__dirname,'page.html'),'utf8').replace('demo-alpine',plates[0]).replace('demo-wave',plates[1]);
const base='https://dim.example.test/';
async function run(){
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'gentian-test-'));
  let ctx;
  try{
    ctx=await chromium.launchPersistentContext(profile,{channel,headless:true,offline:true,locale:'zh-CN',
      viewport:{width:1440,height:900},ignoreDefaultArgs:['--disable-extensions'],
      args:['--enable-extensions','--enable-unsafe-extension-debugging','--disable-background-networking']});
    console.log(process.platform,os.release(),channel,ctx.browser().version());
    const cdp=await ctx.browser().newBrowserCDPSession(), bad=[];
    await cdp.send('Target.setDiscoverTargets',{discover:true});
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:dir});
    // An unpacked installation may return its id before the action listener is registered.
    const owns=w=>w.url()==='chrome-extension://'+id+'/worker.js';
    const installed=ctx.serviceWorkers().find(owns)||await ctx.waitForEvent('serviceworker',{predicate:owns,timeout:60000});
    assert.ok(await installed.evaluate(()=>chrome.action.onClicked.hasListeners()));
    await ctx.route('**/*',r=>{
      if(r.request().url().startsWith(base))return r.fulfill({contentType:'text/html; charset=utf-8',body:fixture});
      bad.push(r.request().resourceType());return r.abort();
    });
    const other=ctx.pages()[0];await other.goto(base+'untouched');const original=await other.content();
    const page=await ctx.newPage();page.setDefaultTimeout(35000);
    await page.goto(base+'preview');
    const panel=page.locator('[data-lxdg-panel]');
    const by=id=>panel.locator('#'+id);
    const css=(sel,k='filter')=>page.locator(sel).evaluate((el,k)=>getComputedStyle(el)[k],k);
    const before=await page.content(), ink=await css('#caption','color'), sky=await css('#sky','backgroundColor');
    async function open(){
      await page.bringToFront();
      const list=await cdp.send('Target.getTargets',{filter:[{type:'tab'}]});
      const t=list.targetInfos.find(t=>t.url===page.url());assert.ok(t);
      await cdp.send('Extensions.triggerAction',{id,targetId:t.targetId});
      try{await panel.waitFor()}catch(error){
        for(const w of ctx.serviceWorkers())if(w.url().includes(id)){
          console.error('Worker state',await w.evaluate(async()=>{
            const tabs=await chrome.tabs.query({active:true,currentWindow:true});
            const tabId=tabs[0]?.id;
            return [await chrome.action.getBadgeText({tabId}),await chrome.action.getTitle({tabId}),!!tabs[0]?.url];
          }));
        }
        throw error;
      }
      await by('start').waitFor({state:'attached'});
    }
    await open();
    console.log('Panel attached');
    assert.equal(await panel.getAttribute('lang'),'en');
    assert.equal(await css('#photo'),'contrast(1.1)');
    await by('start').click();
    assert.match(await css('#photo'),/contrast\(1.1\) brightness\(0.6\)/);
    assert.equal(await css('#sky','backgroundColor'),sky);
    await by('images').press('Home');await by('images').press('ArrowRight');
    assert.match(await css('#photo'),/brightness\(0.11\)/);
    await by('images').press('End');
    assert.equal(await css('#photo'),'contrast(1.1)');
    await by('images').press('Home');
    for(let i=0;i<5;i++)await by('images').press('PageUp');
    await by('exclude').click();await page.locator('#chart').click();
    assert.equal(await css('#chart'),'none');assert.equal(page.url(),base+'preview');
    await page.evaluate(()=>{document.querySelector('#other').style.backgroundImage='url("'+document.querySelector('#photo').src+'")'});
    await by('selectBg').click();await page.locator('#other').click();
    assert.equal(await css('#other','backgroundBlendMode'),'multiply');
    await by('selectBg').click();await page.locator('#other').click();
    await page.evaluate(()=>document.querySelector('#other').removeAttribute('style'));
    await by('selectBg').click();await page.locator('#caption').click();
    assert.notEqual(await css('#sky','backgroundColor'),sky);
    await by('backs').press('Home');
    assert.equal(await css('#sky','backgroundColor'),'rgb(26, 26, 26)');
    assert.equal(await css('#caption','color'),ink);assert.equal(await css('#sky'),'none');
    assert.equal(await css('#other','backgroundBlendMode'),'normal');
    assert.equal(await css('video'),'none');
    await by('backs').press('PageUp');await by('backs').press('PageUp');await by('backs').press('PageUp');
    if(process.env.LX_SHOTS)await page.screenshot({path:path.join(process.env.LX_SHOTS,'action.png')});
    await by('selectBg').click();await page.locator('#sky').click();
    assert.equal(await css('#sky','backgroundColor'),sky);
    await by('selectBg').click();await page.locator('#caption').click();
    await by('exclude').click();await page.locator('#chart').click();
    assert.match(await css('#chart'),/brightness/);
    await by('exclude').click();await page.locator('#chart').click();
    await by('zh').click();assert.equal(await panel.getAttribute('lang'),'zh-CN');
    assert.equal(await by('images').inputValue(),'55');
    await by('compare').click();assert.equal(await css('#photo'),'contrast(1.1)');assert.equal(await css('#sky','backgroundColor'),sky);
    await by('compare').click();
    await by('hover').check();await page.locator('#photo').hover();assert.equal(await css('#photo'),'contrast(1.1)');
    await by('images').hover();assert.match(await css('#photo'),/brightness\(0.55\)/);
    await by('exclude').click();await page.keyboard.press('Escape');
    await by('minimize').click();await open();assert.equal(await panel.count(),1);
    await by('undo').click();await panel.waitFor({state:'detached'});
    assert.equal(await page.content(),before);assert.equal(await page.evaluate(()=>document.adoptedStyleSheets.length),0);
    assert.equal(await other.content(),original);
    await open();assert.equal(await panel.getAttribute('lang'),'zh-CN');
    await by('en').click();await by('start').click();
    await page.evaluate(()=>{const x=document.querySelector('#photo').cloneNode();x.id='extra';document.body.append(x)});
    await by('rescan').click();assert.match(await css('#extra'),/brightness/);
    await by('exclude').click();await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowRight');await page.keyboard.press('Enter');
    assert.equal(await css('#chart'),'none');
    // A page may clone a marked image before the next manual scan.
    await page.evaluate(()=>{
      const x=document.querySelector('#extra').cloneNode();x.id='late';document.body.append(x);
      document.querySelector('#extra').style.filter='grayscale(0.5)';
    });
    await by('undo').click();
    assert.equal(await page.evaluate(()=>[...document.querySelectorAll('*')].some(el=>el.getAttributeNames().some(n=>n.startsWith('data-dg-')))),false);
    assert.equal(await css('#extra'),'grayscale(0.5)');
    const worker=ctx.serviceWorkers().find(w=>w.url().includes(id));
    if(worker){
      assert.deepEqual(await worker.evaluate(()=>chrome.storage.local.get(null)),{lang:'en'});
      await worker.evaluate(()=>chrome.storage.local.set({lang:'invalid'}));
    }
    await page.evaluate(()=>document.body.replaceChildren());
    await open();await by('start').click();assert.match(await by('status').innerText(),/No images/);
    await by('undo').click();
    assert.deepEqual(bad,[]);
    console.log('PASS actual action, two tabs, both languages, image and background, revert, hover, keyboard, rescan, empty page');
  }finally{
    if(ctx)await ctx.close();
    fs.rmSync(profile,{recursive:true,force:true,maxRetries:6,retryDelay:300});
  }
}
run().catch(e=>{console.error(e);process.exitCode=1});
