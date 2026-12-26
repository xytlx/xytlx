'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const folder = path.resolve(process.argv[2]||'extension');
const channel = process.argv[3]||'chrome';
async function poll(read, label) {
  for(let i=0;i<120;i++) {
    const value = await read();
    if(value) return value;
    await new Promise(done=>setTimeout(done,60));
  }
  throw Error('Timed out waiting for '+label);
}
// Toolbar popups are separate browser targets. Use the browser transport for real input.
async function connect(cdp,targetId) {
  const {sessionId} = await cdp.send('Target.attachToTarget',{targetId,flatten:false});
  let serial=0;
  const pending = new Map();
  function receive(event) {
    if(event.sessionId!==sessionId) return;
    const msg=JSON.parse(event.message);
    const call=pending.get(msg.id);
    if(!call) return;
    pending.delete(msg.id);
    clearTimeout(call.timer);
    if(msg.error) call.reject(Error(msg.error.message));
    else call.resolve(msg.result);
  }
  cdp.on('Target.receivedMessageFromTarget',receive);
  function request(method,params={}) {
    const id=++serial;
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error(method+' expired')),6000);
      pending.set(id,{resolve,reject,timer});
      cdp.send('Target.sendMessageToTarget',{sessionId,message:JSON.stringify({id,method,params})}).catch(reject);
    });
  }
  async function read(expression) {
    const data=await request('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
    if(data.exceptionDetails) throw Error(data.exceptionDetails.exception?.description||data.exceptionDetails.text);
    return data.result.value;
  }
  return {read,request,detach:()=>cdp.off('Target.receivedMessageFromTarget',receive),
    async key(key) {
      const code={Enter:13,Escape:27,ArrowUp:38,ArrowDown:40}[key];
      await request('Input.dispatchKeyEvent',{key,code:key,type:'keyDown',windowsVirtualKeyCode:code}).catch(e=>{
        if(!['Enter','Escape'].includes(key)) throw e;
      });
    },
    async type(text) {
      await read('document.querySelector("#query").select()');
      await request('Input.insertText',{text});
    }
  };
}
async function run() {
  const m = JSON.parse(fs.readFileSync(path.join(folder,'manifest.json'),'utf8'));
  assert.equal(m.manifest_version,3);
  assert.deepEqual(m.permissions,['tabs']);
  assert.equal(m.incognito,'not_allowed');
  for(const field of ['content_scripts','background','host_permissions','optional_permissions']) assert.ok(!m[field]);
  const ctx=await chromium.launchPersistentContext('',{channel,locale:'zh-CN',offline:true,headless:true,
    ignoreDefaultArgs:['--disable-extensions'],args:['--enable-extensions','--enable-unsafe-extension-debugging']});
  try {
    const b=ctx.browser();
    console.log(channel,b.version());
    const cdp=await b.newBrowserCDPSession();
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:folder});
    const base='chrome-extension://'+id+'/popup.html';
    const sites = { chart:'Coastal Atlas', layer:'Current studies', board:'Project board',
      wave:'Wave archive', signal:'Signal studio', notes:'Field notes', sound:'Sound library' };
    const url=name=>'https://'+name+'.example/sample?excluded_path';
    await ctx.route(/^https?:/, route=>{
      const name=new URL(route.request().url()).hostname.split('.')[0];
      return sites[name] ? route.fulfill({contentType:'text/html',body:'<title>'+sites[name]+'</title><main>Fixture only</main>'}) : route.abort();
    });
    const origin=ctx.pages()[0];
    await origin.goto(url('notes'));
    // A separate controller in this temporary profile observes the activation and window focus.
    const controller=await ctx.newPage();
    await controller.goto(base);
    const state=()=>controller.evaluate(async()=> (await chrome.windows.getAll({populate:true,windowTypes:['normal']}))
      .map(w=>({win:w.id,focus:w.focused,active:w.tabs.find(t=>t.active)?.id,ids:w.tabs.map(t=>t.id)})));
    // Attach routing before navigation. A browser-created tab's initial request can
    // precede Playwright attachment and end up on the browser's offline error page.
    const [chart]=await Promise.all([ctx.waitForEvent('page'),controller.evaluate(async()=>{
      await chrome.windows.create({url:'about:blank',focused:false});
    })]);
    await chart.goto(url('chart'));
    const data=await controller.evaluate(async sites=>{
      const first=await chrome.windows.getCurrent();
      const current=(await chrome.tabs.query({url:sites.notes}))[0];
      const [target]=await chrome.tabs.query({url:sites.chart});
      await chrome.tabs.update(target.id,{pinned:true});
      return {target:target.id,current:current.id,win:target.windowId,first:first.id};
    },Object.fromEntries(Object.keys(sites).map(name=>[name,url(name)])));
    for (const name of ['wave','layer','signal','sound','board']) {
      const win=['wave','layer'].includes(name)?data.first:data.win;
      const [page]=await Promise.all([ctx.waitForEvent('page'),controller.evaluate(async({win,name})=>{
        const tab=await chrome.tabs.create({url:'about:blank',windowId:win,active:true});
        if(name==='signal') await chrome.tabs.update(tab.id,{muted:true});
      },{win,name})]);
      await page.goto(url(name));
      assert.equal(await page.title(),sites[name]);
    }
    await controller.evaluate(async data=>{
      await chrome.tabs.update(data.current,{active:true});
      await chrome.windows.update(data.first,{focused:true});
    },data);
    await poll(()=>controller.evaluate(async titles=> (await chrome.tabs.query({})).filter(t=>titles.includes(t.title)&&t.status==='complete').length===7,Object.values(sites)),'fixture titles');
    const info=async()=> (await cdp.send('Target.getTargets')).targetInfos;
    const helper=(await info()).find(t=>t.url===base);
    async function open(page=origin) {
      await page.bringToFront();
      const target=(await cdp.send('Target.getTargets',{filter:[{type:'tab'}]})).targetInfos.find(t=>t.url===page.url());
      await cdp.send('Extensions.triggerAction',{id,targetId:target.targetId});
      const popup=await poll(async()=>(await info()).find(t=>t.url===base&&t.targetId!==helper.targetId),'action popup');
      const ui=await connect(cdp,popup.targetId);
      await poll(()=>ui.read('document.body?.dataset.ready==="yes"'),'popup data');
      ui.closed=async()=>{
        await poll(async()=>!(await info()).some(t=>t.targetId===popup.targetId),'popup dismissed');
        ui.detach();
      };
      return ui;
    }
    let ui=await open();
    const before=await state();
    assert.equal(await ui.read('document.documentElement.lang'),'en');
    const shortcut=await ui.read('chrome.commands.getAll().then(list=>list.find(c=>c.name==="_execute_action")?.shortcut)');
    assert.ok(shortcut);
    console.log('Registered action',shortcut);
    assert.equal(await ui.read('document.activeElement.id'),'query');
    assert.equal(await ui.read('document.querySelectorAll("[role=option]").length'),7);
    assert.equal(await ui.read('document.querySelector(".current .rowTitle").textContent'),'Field notes');
    assert.equal(await ui.read('document.querySelector("#results").lastElementChild.classList.contains("current")'),true);
    assert.equal(await ui.read('document.querySelectorAll(".muted").length>0'),true);
    assert.equal(await ui.read('document.body.innerText.includes("excluded_path")'),false);
    assert.ok(await ui.read('document.body.scrollWidth<=800 && document.body.scrollHeight<=600'));
    assert.ok(await ui.read('document.querySelector("footer").getBoundingClientRect().bottom <= innerHeight'));
    const initial=await ui.read('document.querySelector("#title").textContent');
    await ui.key('ArrowUp');
    await ui.key('ArrowDown');
    assert.equal(await ui.read('document.querySelector("#title").textContent'),initial);
    await ui.read('document.querySelector("#zh").click()');
    await ui.key('Escape');
    await ui.closed();
    assert.deepEqual(await state(),before);
    ui=await open();
    assert.equal(await ui.read('document.documentElement.lang'),'zh-CN');
    await ui.read('document.querySelector("#en").click()');
    await ui.type('archive');
    assert.equal(await ui.read('document.querySelector("#title").textContent'),'Wave archive');
    await controller.evaluate(async()=>{const [t]=await chrome.tabs.query({url:'https://wave.example/*'});await chrome.tabs.remove(t.id);});
    await ui.key('Enter');
    await poll(()=>ui.read('document.querySelector("#notice").textContent.includes("changed")'),'stale warning');
    assert.equal((await state()).find(w=>w.focus).active,data.current);
    await ui.key('Escape');
    await ui.closed();
    const blank=await ctx.newPage();
    ui=await open(blank);
    assert.match(await ui.read('document.querySelector("#notice").textContent'),/web tabs/i);
    assert.equal(await ui.read('document.querySelectorAll("[role=option]").length'),6);
    await ui.key('Escape');
    await ui.closed();
    await blank.close();
    ui=await open();
    const prev=await state();
    await ui.type('s');
    assert.equal(await ui.read('document.querySelectorAll("[role=option]").length'),5);
    for(let i=0;i<7 && await ui.read('document.querySelector("#title").textContent')!=='Coastal Atlas';i++) await ui.key('ArrowDown');
    assert.equal(await ui.read('document.querySelector("#title").textContent'),'Coastal Atlas');
    assert.equal(await ui.read('document.querySelector("#host").textContent'),'chart.example');
    assert.ok(await ui.read('document.querySelector("#pin").textContent.includes("Pinned")'));
    if(process.env.SHOAL_SHOTS) {
      const size=await ui.read('({width:innerWidth,height:innerHeight})');
      const shot=await ui.request('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
      fs.writeFileSync(path.join(process.env.SHOAL_SHOTS,'action.png'),Buffer.from(shot.data,'base64'));
      console.log('Popup CSS pixels',size);
    }
    await ui.key('Enter');
    await ui.closed();
    const after=await state();
    assert.equal(prev.find(w=>w.win===data.win).focus,false);
    assert.equal(after.find(w=>w.win===data.win).focus,true);
    assert.equal(after.find(w=>w.win===data.win).active,data.target);
    assert.equal(await controller.evaluate(async()=>(await chrome.windows.getLastFocused()).id),data.win);
    assert.deepEqual(after.map(w=>w.ids),prev.map(w=>w.ids));
    assert.equal(after.find(w=>w.win!==data.win).active,data.current);
    assert.equal(await origin.locator('main').textContent(),'Fixture only');
    assert.deepEqual(await controller.evaluate(()=>Object.keys(localStorage)),['LXWindowShoal.language']);
    await controller.evaluate(()=>localStorage.setItem('LXWindowShoal.language','xx'));
    ui=await open();
    assert.equal(await ui.read('document.documentElement.lang'),'en');
    await ui.key('Escape');
    await ui.closed();
    await controller.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('Access blocked');}}));
    await controller.reload();
    await controller.waitForSelector('body[data-ready="yes"]');
    assert.equal(await controller.getAttribute('html','lang'),'en');
    await controller.fill('#query','coastal');
    await controller.click('#zh');
    assert.equal(await controller.getAttribute('html','lang'),'zh-CN');
    assert.equal(await controller.inputValue('#query'),'coastal');
    assert.equal(await controller.textContent('#title'),'Coastal Atlas');
    console.log('MV3 action, eligibility, cross-window focus, order, pin, mute, stale selection and cancel OK');
  } finally { await ctx.close(); }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
