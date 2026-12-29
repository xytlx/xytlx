'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const assert=require('node:assert/strict');
const dir=path.resolve(process.argv[2]||'extension');
const channel=process.argv[3]||'chrome';
const fixture='https://github.com/stars/fixture';
const other='https://links.invalid/list';
const source='<main><h3><a href="/orchard/river?token=discard">one</a></h3>'+
 '<h3><a href="/orchard/river">one</a></h3><h3><a href="/orchard/lake">two</a></h3>'+
 '<a href="/topics/waves">ignore</a><a href="/orchard/ocean/issues">not root</a>'+
 '<div hidden><a href="/hidden/planet">hidden</a></div><details><summary>closed</summary><a href="/secret/test">x</a></details>'+
 '<a style="opacity:0" href="/ghost/data">hidden</a><a href="/one">owner</a>'+
 '<input value="never-read"><a href="https://links.invalid/fake/link">other</a></main>';
async function main(){
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'phacelia-'));
 const ctx=await chromium.launchPersistentContext(profile,{channel,headless:true,offline:true,locale:'zh-CN',
  viewport:{width:1440,height:900},ignoreDefaultArgs:['--disable-extensions'],
  args:['--enable-extensions','--enable-unsafe-extension-debugging','--disable-background-networking']});
 try {
  console.log(os.platform(),os.release(),channel,ctx.browser().version());
  ctx.setDefaultTimeout(30000);
  const cdp=await ctx.browser().newBrowserCDPSession();
  const {id}=await cdp.send('Extensions.loadUnpacked',{path:dir});
  const net=[],errors=[];
  const workerUrl='chrome-extension://'+id+'/worker.js';
  const ready=ctx.serviceWorkers().find(w=>w.url()===workerUrl) ||
    await ctx.waitForEvent('serviceworker',w=>w.url()===workerUrl);
  assert.ok(await ready.evaluate(()=>chrome.action.onClicked.hasListeners()),'action ready');
  console.log('MV3 worker registered');
  await ctx.route('**/*',r=>{
   const url=r.request().url();
   if(url===fixture || url===other)return r.fulfill({contentType:'text/html',body:url===fixture?source:'<a href="https://github.com/orchard/sun">sun</a>'});
   if(url.startsWith('chrome-extension://'))return r.continue();
   net.push(url);return r.abort();
  });
  const page=ctx.pages()[0];await page.goto(fixture);
  const before=await page.content();
  async function open(){
   await page.bringToFront();
   const targets=(await cdp.send('Target.getTargets',{filter:[{type:'tab'}]})).targetInfos;
   const {targetId}=targets.find(t=>t.url===page.url());
   console.log('Toolbar test',page.url()===fixture?'stars':page.url()===other?'links':'restricted');
   const [ui]=await Promise.all([
     ctx.waitForEvent('page',{timeout:60000}),
     cdp.send('Extensions.triggerAction',{id,targetId})
   ]);ui.on('pageerror',e=>errors.push(e.message));
   await ui.waitForURL('chrome-extension://'+id+'/index.html?from=*');
   await ui.waitForSelector('#scan');return ui;
  }
  let p=await open();
  const click=s=>p.locator(s).click();
  const lang=()=>p.locator('html').getAttribute('lang');
  assert.equal(await lang(),'en');assert.equal(await p.evaluate(()=>localStorage.length),0);
  assert.ok(!await p.isVisible('#importer'));await click('#scan');
  await p.waitForSelector('#candidates input');
  assert.equal(await p.locator('#candidates input').count(),2);
  assert.equal(await p.evaluate(()=>localStorage.length),0);
  await p.locator('#candidates input').last().uncheck();
  await click('#commit');assert.equal(await p.locator('#rows .repo').count(),1);
  await click('#rows .edit');await p.fill('#tags','Lake, 数据');await click('#apply');
  await click('#zh');assert.equal(await lang(),'zh-CN');
  assert.doesNotMatch(await p.evaluate(()=>JSON.stringify(localStorage)),/discard|secret|hidden|ghost|lake\?|never-read|\/lake|fixture/i);
  assert.equal(await page.content(),before);
  await p.close();p=await open();assert.equal(await lang(),'zh-CN');
  await click('#scan');await click('#commit');await click('#en');
  assert.equal(await p.locator('#rows .repo').count(),2);
  await click('#facets [data-tag="Lake"]');assert.equal(await p.locator('#rows .repo').count(),1);
  assert.equal(await p.getAttribute('#rows a','href'),'https://github.com/orchard/river');
  await p.close();await page.goto(other);p=await open();await click('#scan');await click('#commit');
  assert.equal(await p.locator('#rows .repo').count(),3);
  await p.close();await page.goto('chrome://version/');p=await open();await click('#scan');
  await p.waitForSelector('#problem:not(:empty)');
  assert.ok(await p.locator('#input').isVisible());
  assert.deepEqual(net,[]);assert.deepEqual(errors,[]);
  console.log('PASS MV3 real action grant, explicit review, visible links only, selection, no page changes, bilingual reopen, other site, protected page');
 }finally{await ctx.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
