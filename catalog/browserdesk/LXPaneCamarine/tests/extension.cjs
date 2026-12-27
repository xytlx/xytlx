'use strict';
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const root = path.resolve(process.argv[2] || 'extension');
const channel = process.argv[3] || 'chrome';
const first = 'https://field.test/harbor';
const second = 'https://atlas.test/coast';
const pause = () => new Promise(resolve => setTimeout(resolve, 65));
async function until(fn, what) {
  const deadline = Date.now()+12000;
  let last;
  do {
    try { last = await fn(); if (last) return last; } catch(e) { last=e.message; }
    await pause();
  } while(Date.now()<deadline);
  throw new Error('Timeout: '+what+' ('+last+')');
}
// The action popup may be an "other" target. Drive its actual DOM via a CDP child session.
async function attach(cdp, targetId) {
  const {sessionId} = await cdp.send('Target.attachToTarget',{targetId,flatten:false});
  let count=0;
  const pending=new Map();
  function receive(e) {
    if(e.sessionId!==sessionId) return;
    const msg=JSON.parse(e.message);
    pending.get(msg.id)?.(msg);
  }
  cdp.on('Target.receivedMessageFromTarget', receive);
  async function send(method,params={}) {
    const id=++count;
    let clock;
    const reply = new Promise((resolve,reject)=>{
      clock=setTimeout(()=>{pending.delete(id);reject(Error('Popup disconnected'));},3000);
      pending.set(id,msg=>{clearTimeout(clock);pending.delete(id);
        if(msg.error) reject(Error(msg.error.message)); else resolve(msg.result);});
    });
    try {
      const [value]=await Promise.all([reply,cdp.send('Target.sendMessageToTarget',{
        sessionId,message:JSON.stringify({method,params,id})
      })]);
      return value;
    } finally {
      clearTimeout(clock);
      pending.delete(id);
    }
  }
  async function evaluate(expression) {
    const res=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});
    if(res.exceptionDetails) throw Error(res.exceptionDetails.exception?.description);
    return res.result.value;
  }
  const elem = id => 'document.getElementById('+JSON.stringify(id)+')';
  return {
    evaluate,send,
    value: (id,v)=>evaluate('(()=>{const e='+elem(id)+';e.value='+JSON.stringify(v)+';e.dispatchEvent(new Event("input",{bubbles:true}));})()'),
    click: id=>evaluate(elem(id)+'.click()'),
    text: id=>evaluate(elem(id)+'.textContent'),
    show: id=>until(()=>evaluate('!!'+elem(id)+'?.getClientRects().length'),id),
    async close() {

      if ((await cdp.send('Target.getTargets')).targetInfos.some(t=>t.targetId===targetId)){
        await cdp.send('Target.closeTarget',{targetId}).catch(()=>{});
        await until(async()=>!(await cdp.send('Target.getTargets')).targetInfos.some(t=>t.targetId===targetId),'dismiss popup');
      }
      cdp.off('Target.receivedMessageFromTarget',receive);
    }
  };
}
async function run(){
  assert.ok(fs.existsSync(path.join(root,'manifest.json')),'Unpacked MV3 manifest required');
  const profile=fs.mkdtempSync(path.join(process.env.PANE_PROFILES || os.tmpdir(),'camarine-'));
  const context=await chromium.launchPersistentContext(profile,{channel,chromiumSandbox:true,headless:!process.env.PANE_HEADED,
    viewport:null,locale:'zh-CN',ignoreDefaultArgs:['--disable-extensions','--enable-automation'],
    args:['--enable-unsafe-extension-debugging','--screen-info={1440x900}','--disable-background-networking','--disable-sync','--no-first-run']});
  try{
    const cdp=await context.browser().newBrowserCDPSession();
    console.log(channel,context.browser().version());
    const page=context.pages()[0];
    await context.route('**/*',async route=>{
      const url=route.request().url();
      if (![first,second].includes(url)) return route.abort();
      const body=require('./sites.cjs')(url===first?0:1);
      return route.fulfill({contentType:'text/html',body});
    });
    await context.setOffline(true);
    await page.goto(first);
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:root});
    const base='chrome-extension://'+id+'/';
    const worker=await until(()=>context.serviceWorkers().find(w=>w.url()===base+'worker.js'),'worker');
    const all=()=>worker.evaluate(()=>chrome.windows.getAll());
    const active=()=>worker.evaluate(async()=> (await chrome.tabs.query({active:true,lastFocusedWindow:true}))[0]);
    const [initial]=await all();
    await worker.evaluate(id=>chrome.windows.update(id,{state:'normal'}),initial.id);
    await worker.evaluate(id=>chrome.windows.update(id,{left:36,top:44,width:1080,height:710}),initial.id);
    const [original]=await all();
    const src=await active();
    const rect=({left,top,width,height})=>({left,top,width,height});
    const getLeft=async()=> (await all()).find(w=>w.id===original.id);
    async function open(on=page){
      await on.bringToFront();
      const {targetInfos}=await cdp.send('Target.getTargets',{filter:[{type:'tab'}]});
      const target=targetInfos.find(x=>x.url===on.url() && x.embedderData.tabActive);
      await cdp.send('Extensions.triggerAction',{id,targetId:target.targetId});
      const t=await until(async()=> (await cdp.send('Target.getTargets')).targetInfos.find(t=>t.url===base+'popup.html'),'toolbar popup');
      const a=await attach(cdp,t.targetId);
      await until(()=>a.evaluate('document.body?.dataset.ready==="true"'),'popup ready');
      console.log('Popup',await a.text('heading'));
      return a;
    }
    const other=await context.newPage();
    await other.goto('chrome://extensions/');
    const restricted=other.url();
    console.log('Restricted page',restricted);
    let a=await open(other);
    assert.match(await a.text('message'),/regular|HTTP/i);
    await a.close();
    await page.bringToFront();
    a=await open();
    assert.equal(await a.evaluate('document.documentElement.lang'),'en');
    assert.match(await a.text('source'),/field.test/);
    assert.ok(await a.evaluate('document.getElementById("zh").offsetHeight<43'), 'Language switch fits');
    assert.ok(await a.evaluate('document.body.scrollWidth <= innerWidth'), 'Popup fits');
    assert.equal(await a.evaluate('document.title'),'LXPaneCamarine');
    await a.evaluate('chrome.storage.local.set({language:"invalid"})');
    await a.close();
    a=await open();
    assert.equal(await a.evaluate('document.documentElement.lang'),'en');
    await a.value('link','file:///no');
    await a.click('start');
    assert.match(await a.text('message'),/https/i);
    assert.equal((await all()).length,1);
    await a.value('link',second);
    await a.value('ratio','55');
    await a.click('zh');
    assert.equal(await a.evaluate('document.documentElement.lang'),'zh-CN');
    assert.equal(await a.evaluate('document.querySelector("#link").value'),second);
    assert.match(await a.text('target'),/atlas.test/);
    assert.equal((await all()).length,1);
    const area=await a.evaluate('({width:screen.availWidth,height:screen.availHeight,left:screen.availLeft,top:screen.availTop})');
    console.log('Area',area);
    await a.click('start');
    const right=await until(()=>context.pages().find(p=>p.url()===second),'right page');
    await right.waitForLoadState();
    await a.close();
    const session=()=>worker.evaluate(async()=> (await chrome.storage.session.get('pair')).pair);
    const saved=await until(async()=>{const s=await session();return s?.rightId && s;},'pair');
    assert.ok(!JSON.stringify(saved).includes('.test'));
    const leftWin=await getLeft(),rightWin=(await all()).find(w=>w.id===saved.rightId);
    console.log('Placed',rect(leftWin),rect(rightWin));
    assert.equal((await all()).length,2);
    assert.ok(Math.abs(leftWin.left-area.left)<=10 && Math.abs(rightWin.left-leftWin.left-leftWin.width)<=12);
    assert.ok(Math.abs(leftWin.width/area.width-.55)<.035);
    assert.ok(Math.abs(rightWin.left+rightWin.width-area.left-area.width)<12);
    assert.equal(page.url(),first);
    assert.equal((await worker.evaluate(id=>chrome.tabs.get(id),src.id)).windowId,original.id);
    assert.equal(other.url(),restricted);
    await other.close();
    a=await open(right);
    assert.equal(await a.evaluate('document.documentElement.lang'),'zh-CN');
    await a.click('en');
    await a.show('restore');
    await a.click('restore');
    await until(async()=>!(await session()),'restored');
    await a.close();
    assert.deepEqual(rect(await getLeft()),rect(original));
    assert.equal((await all()).length,2);
    await right.close();
    await worker.evaluate(id=>chrome.windows.update(id,{state:'maximized'}),original.id);
    await until(async()=>(await getLeft()).state==='maximized','maximize');
    a=await open();
    await a.value('link',second);
    await a.click('start');
    await until(async()=> (await session())?.rightId,'next pair');
    await a.close();
    const right2=await until(()=>context.pages().find(p=>p.url()===second),'second right page');
    await right2.close();
    const moved=await worker.evaluate(id=>chrome.windows.update(id,{left:74,width:670}),original.id);
    a=await open();
    await a.show('force');
    assert.match(await a.text('message'),/moved/);
    assert.equal((await getLeft()).width,moved.width);
    await a.click('force');
    await until(async()=>!(await session()) && (await getLeft()).state==='maximized','confirmed restore');
    await a.close();
    assert.equal((await all()).length,1);
    await worker.evaluate(id=>chrome.windows.update(id,{state:'normal'}),original.id);
    assert.deepEqual(rect(await getLeft()),rect(original));
    console.log('PASS action, isolation, ratio, languages, guarded restore, maximize');
  }finally{await context.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
