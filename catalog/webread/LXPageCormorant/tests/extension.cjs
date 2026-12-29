'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'), path=require('node:path'), os=require('node:os');
const assert=require('node:assert/strict');
const dir=path.resolve(process.argv[2]||'extension'), channel=process.argv[3]||'chrome';
const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json')));
assert.deepEqual(manifest.permissions.slice().sort(),['activeTab','scripting','storage']);
assert.ok(!manifest.content_scripts && !manifest.host_permissions);
const titles=['At the harbor gate','Soundings in the channel','The last buoy','Beyond the breakwater',
  'Tide pools at dawn','A line of cormorants','A turn in the trail','The signal house',
  'Through the inlet','Shelter from the wind','An empty jetty','After high water'];
const notes=['A deep pool below the ledge still holds the color of the sky.',
  'Five birds lift from the water in a single sweep toward the reef.',
  'A ribbon of shells marks the path down to the beach.',
  'The old shutters open toward a narrow patch of sea.'];
const fixture = `<!doctype html><meta charset="utf-8"><title>Harbor journal</title>
<style>body{background:#f3f7fb;color:#132e4a;font:17px Segoe UI,sans-serif;margin:0}
header{background:#102b45;color:white;letter-spacing:3px;padding:22px 8%;font-size:14px}
main{margin:46px 0 70px 8%;width:58%}h1{font:42px Georgia;margin:0 0 10px}p{color:#44607a}
article{background:white;border-bottom:1px solid #d7e2ed;padding:23px 30px;line-height:1.65}
b{display:block;font-size:21px}span{color:#076758;font-weight:600;font-size:14px}
section{margin-top:32px;border-top:3px solid #147766}</style>
<header>FIELD JOURNAL &nbsp; / &nbsp; COAST</header><main><h1>Along the headland</h1>
<p>Walking notes from the sheltered side of the bay</p><section id="feed">`+
titles.map((title,i)=>`<article style="padding-left:32px"><span>ENTRY ${String(i+1).padStart(2,'0')}</span><b>${title}</b>${notes[i%4]}</article>`).join('')+'</section></main>';

async function run(){
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'lxpc-ext-'));
  let context;
  try {
    context=await chromium.launchPersistentContext(profile,{channel,headless:true,locale:'zh-CN',offline:true,
      viewport:{width:1440,height:900},ignoreDefaultArgs:['--disable-extensions'],
      args:['--enable-extensions','--enable-unsafe-extension-debugging','--disable-background-networking']});
    const page=context.pages()[0] || await context.newPage();
    page.setDefaultTimeout(45000);
    const cdp=await context.browser().newBrowserCDPSession();
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:dir});
    const isWorker=w=>w.url()==='chrome-extension://'+id+'/worker.js';
    const worker=context.serviceWorkers().find(isWorker) ||
      await context.waitForEvent('serviceworker',{predicate:isWorker,timeout:45000});
    assert.ok(await worker.evaluate(()=>chrome.action.onClicked.hasListeners()),'Action handler ready');
    const requests=[];
    await context.route('**/*',route=>{
      if(route.request().isNavigationRequest())return route.fulfill({contentType:'text/html',body:fixture});
      requests.push(route.request().url());
      return route.abort();
    });
    await page.goto('https://journal.invalid/reading');
    await page.bringToFront();
    const tab=(await cdp.send('Target.getTargets',{filter:[{type:'tab'}]})).targetInfos.find(t=>t.url===page.url());
    assert.ok(tab);
    const panel=page.locator('#lxpc-panel'), field=id=>panel.locator('#'+id);
    const activate=async()=>{
      await cdp.send('Extensions.triggerAction',{id,targetId:tab.targetId});
      await field('pick').waitFor();
    };
    const choose=async()=>{
      await field('pick').click();
      await page.locator('#feed article b').first().click();
    };
    const visible=()=>page.locator('#feed article:visible b').allTextContents();
    await page.evaluate(()=>{
      window.clicks=0;
      window.original=document.querySelector('article');
      original.addEventListener('click',()=>window.clicks++);
    });
    await activate();
    assert.equal(await field('pick').innerText(),'Choose a list');
    await field('size').fill('4');
    await choose();
    assert.equal(await page.evaluate(()=>clicks),0);
    assert.deepEqual(await visible(),titles);
    await field('start').click();
    assert.deepEqual(await visible(),titles.slice(0,4));
    await field('next').click();
    assert.deepEqual(await visible(),titles.slice(4,8));
    await page.evaluate(()=>{
      for(const [place,text] of [['prepend','Fresh entry'],['append','Evening note']]){
        const item=document.createElement('article'), b=document.createElement('b');
        b.textContent=text; item.append(b); document.querySelector('#feed')[place](item);
      }
    });
    await field('accept').waitFor();
    assert.match(await field('accept').innerText(),/2/);
    assert.deepEqual(await visible(),titles.slice(4,8));
    if(process.env.LX_SHOTS)await page.screenshot({path:path.join(process.env.LX_SHOTS,'action.png')});
    await field('zh').click();
    assert.match(await field('restore').innerText(),/恢复/);
    await field('jump').fill('7');await field('go').click();
    assert.match(await field('notice').innerText(),/页/);
    await field('accept').click();
    assert.deepEqual(await visible(),titles.slice(3,7));
    await field('jump').fill('4');await field('jump').press('Enter');
    assert.deepEqual(await visible(),[titles[11],'Evening note']);
    assert.ok(await field('next').isDisabled());
    await field('prev').click();
    assert.deepEqual(await visible(),titles.slice(7,11));
    await field('restore').click();
    await panel.waitFor({state:'detached'});
    assert.equal((await visible()).length,14);
    await page.locator('#feed article').nth(1).click();
    assert.ok(await page.evaluate(()=>original===document.querySelectorAll('article')[1] && clicks===1 &&
      original.getAttribute('style')==='padding-left:32px' && original.attributes.length===1));
    await activate();
    assert.match(await field('pick').innerText(),/选择/);
    await field('en').click();
    await page.locator('#feed').evaluate(e=>e.className='ReactVirtualized__Grid');
    await choose();
    assert.match(await field('notice').innerText(),/virtual/i);
    assert.equal((await visible()).length,14);
    await page.keyboard.press('Escape');
    await page.locator('#feed').evaluate(e=>e.className='');
    await panel.waitFor({state:'detached'});
    await activate();
    await field('size').fill('2');await choose();await field('start').click();
    await page.locator('article').first().evaluate(x=>x.remove());
    await field('pick').waitFor();
    assert.equal((await visible()).length,13);
    assert.match(await field('notice').innerText(),/changed/i);
    await choose();await field('start').click();
    await page.locator('article b').first().evaluate(x=>x.textContent='Recycled');
    await field('pick').waitFor();
    assert.equal((await visible()).length,13);
    await page.keyboard.press('Escape');
    await panel.waitFor({state:'detached'});
    await activate();
    await field('size').fill('0');
    await field('pick').click();await field('cycle').press('Enter');
    await field('start').press('Enter');
    assert.match(await field('notice').innerText(),/100/);
    await field('size').fill('3');await field('start').press('Enter');
    assert.equal((await visible()).length,3);
    await field('size').fill('5');await field('apply').click();
    assert.equal((await visible()).length,5);
    await field('move').click();
    assert.ok((await panel.boundingBox()).x<100);
    await page.keyboard.press('Escape');
    await panel.waitFor({state:'detached'});
    assert.equal((await visible()).length,13);
    await page.locator('article').nth(2).evaluate(x=>x.style.position='absolute');
    await activate();await choose();
    assert.match(await field('notice').innerText(),/virtual/i);
    await page.keyboard.press('Escape');
    await panel.waitFor({state:'detached'});
    await worker.evaluate(()=>chrome.storage.local.set({language:'invalid'}));
    await activate();
    assert.equal(await field('pick').innerText(),'Choose a list');
    await page.keyboard.press('Escape');
    await panel.waitFor({state:'detached'});
    assert.deepEqual(requests,[]);
    console.log(channel,context.browser().version(),'MV3 temporary action, stable pages, queue, restore, language, virtual and recycling checks passed');
  } finally {
    if(context)await context.close();
    fs.rmSync(profile,{recursive:true,force:true,maxRetries:5,retryDelay:200});
  }
}
run().catch(error=>{console.error(error);process.exitCode=1});
