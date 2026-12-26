const {chromium} = require('playwright');
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const dir = path.resolve(process.argv[2]||'extension'),channel=process.argv[3]||'chrome';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,label){
  for(let i=0;i<100;i++){const value=await fn();if(value)return value;await wait(50)}
  throw Error('Timed out: '+label);
}
// Interact with the actual toolbar target, which is separate from normal web tabs.
async function panel(cdp,id){
  const popup=await until(async()=>(await cdp.send('Target.getTargets')).targetInfos.find(t=>t.url==='chrome-extension://'+id+'/popup.html'),'popup');
  const {sessionId}=await cdp.send('Target.attachToTarget',{targetId:popup.targetId});
  let serial=0;
  function send(method,params={}){
    const seq=++serial;
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>finish(Error(method)),4500);
      function finish(e,v){clearTimeout(timer);cdp.off('Target.receivedMessageFromTarget',onReply);if(e)reject(e);else resolve(v)}
      function onReply(m){
        if(m.sessionId!==sessionId)return;
        const result=JSON.parse(m.message);
        if(result.id===seq)finish(result.error,result.result);
      }
      cdp.on('Target.receivedMessageFromTarget',onReply);
      cdp.send('Target.sendMessageToTarget',{sessionId,message:JSON.stringify({id:seq,method,params})}).catch(finish);
    });
  }
  async function js(expression){
    const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
    if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||'Popup error');
    return r.result.value;
  }
  const el=s=>'document.querySelector('+JSON.stringify(s)+')';
  await until(()=>js('document.body?.dataset.ready==="yes"'),'ready');
  return {js,send,click:s=>js(el(s)+'.click()'),fill:async(s,text)=>{
    await js(el(s)+'.focus();'+el(s)+'.select()');await send('Input.insertText',{text});
  },key:async (key,code,modifiers=0)=>{
    await send('Input.dispatchKeyEvent',{type:'keyDown',key,code:key,windowsVirtualKeyCode:code,modifiers});
  }};
}
async function run(){
  assert.ok(fs.existsSync(path.join(dir,'manifest.json')),'unpacked MV3 build required');
  const ctx=await chromium.launchPersistentContext('',{channel,headless:true,offline:true,locale:'zh-CN',
    ignoreDefaultArgs:['--disable-extensions'],args:['--window-size=1600,1200','--enable-extensions','--enable-unsafe-extension-debugging']});
  try{
    const browser=ctx.browser(),cdp=await browser.newBrowserCDPSession();
    console.log(channel,browser.version());
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:dir});
    const sw=await until(()=>ctx.serviceWorkers().find(s=>s.url().includes(id)),'worker');
    const api=(fn,arg)=>sw.evaluate(fn,arg);
    const shortcut=await api(async()=>(await chrome.commands.getAll()).find(c=>c.name==='_execute_action'));
    console.log('command',shortcut);
    assert.equal(shortcut.shortcut,'Alt+Shift+G');
    const html='<main>Offline test <input value="untouched"></main>';
    await ctx.route('https://fixture.invalid/**',route=>route.fulfill({contentType:'text/html',body:html}));
    const page=ctx.pages()[0];await page.goto('https://fixture.invalid/start');
    const windowId=await api(async()=>(await chrome.windows.getLastFocused()).id);
    for(let i=1;i<=11;i++){
      const tab=await ctx.newPage();await tab.goto('https://fixture.invalid/'+i);
    }
    const setup=await api(async w=>{
      const a=await chrome.tabs.query({windowId:w});
      await chrome.tabs.update(a[0].id,{pinned:true});

      const ids=a.map(t=>t.id);
      const groups=[];
      for(const [title,color,first,n] of [['Research','purple',3,3],['Design studio','blue',6,2],['Reading list','green',8,2],['Travel','orange',10,2]]){
        const g=await chrome.tabs.group({tabIds:ids.slice(first,first+n),createProperties:{windowId:w}});
        await chrome.tabGroups.update(g,{title,color});groups.push(g);
      }
      const other=await chrome.windows.create({focused:false,url:'about:blank'});
      const remote=await chrome.tabs.group({tabIds:[other.tabs[0].id],createProperties:{windowId:other.id}});
      await chrome.tabGroups.update(remote,{title:'Private window',color:'cyan'});
      await chrome.windows.update(w,{focused:true});
      await chrome.tabs.highlight({windowId:w,tabs:[1,2]});
      await chrome.tabGroups.update(groups[2],{collapsed:true});
      return {ids,groups,remote};
    },windowId);
    const read=()=>api(async w=>{
      const tabs=await chrome.tabs.query({windowId:w}),groups=await chrome.tabGroups.query({windowId:w});
      return {ids:tabs.map(t=>t.id),tabs:tabs.map(t=>[t.id,t.groupId,t.pinned]),groups:groups.map(g=>[g.id,g.title,g.color,g.collapsed]).sort(),active:tabs.find(t=>t.active).id};
    },windowId);
    // The toolbar belongs to the focused window. Let background fixture loading
    // finish before triggering the action so no pending focus change dismisses it.
    await Promise.all(ctx.pages().map(p=>p.waitForLoadState('load')));
    await ctx.pages().find(p=>p.url()==='https://fixture.invalid/1').bringToFront();
    await wait(500);
    await api(w=>chrome.tabs.highlight({windowId:w,tabs:[1,2]}),windowId);
    await until(async()=>await api(async w=>(await chrome.tabs.query({windowId:w,highlighted:true})).length===2,windowId),'two highlights');
    const before=await read();
    assert.equal(before.active,setup.ids[1]);
    const targets=async()=> (await cdp.send('Target.getTargets')).targetInfos;
    async function open(suffix='1'){
      const active=ctx.pages().find(p=>p.url()===('https://fixture.invalid/'+suffix));
      const target=await until(async()=>(await cdp.send('Target.getTargets',{filter:[{type:'tab'}]})).targetInfos.find(t=>t.url===active?.url()),'fixture');
      await cdp.send('Extensions.triggerAction',{id,targetId:target.targetId});
      return panel(cdp,id);
    }
    let ui=await open();
    async function dismiss(){
      const closed=async()=>!(await targets()).some(t=>t.url.endsWith('/popup.html'));
      if(!await closed())await ui.js('setTimeout(()=>window.close(),30)');
      await until(closed,'close');
    }
    async function select(indices,suffix='1'){
      await dismiss();
      await api(({w,tabs})=>chrome.tabs.highlight({windowId:w,tabs}),{w:windowId,tabs:indices});
      ui=await open(suffix);
    }
    const ready=async()=>{await until(()=>ui.js('document.body.dataset.ready==="yes"'),'idle')};
    const check=async(rx)=>{
      await ready();const s=await ui.js('document.querySelector("#status").textContent');console.log(s);assert.match(s,rx);
    };
    const click=async s=>{await ui.click(s);await ready()};
    const query=text=>ui.fill('#query',text);
    const original=await page.locator('body').innerHTML();
    assert.equal(await ui.js('document.documentElement.lang'),'en');
    assert.equal(await ui.js('document.querySelectorAll(".row").length'),4);
    assert.equal(await ui.js('document.querySelector("#selection").textContent'),'2 selected');
    assert.equal(await ui.js('document.body.innerText.includes("Private window")'),false);
    console.log(await ui.js('[innerWidth,innerHeight,document.body.scrollWidth,document.body.scrollHeight]'));
    assert.ok(await ui.js('document.body.scrollWidth<=innerWidth && document.body.scrollHeight<=600'));
    await query('design');await ui.key('Enter',13,8);await check(/Added/);
    let current=await read(); for(const t of setup.ids.slice(1,3))assert.equal(current.tabs.find(a=>a[0]===t)[1],setup.groups[1]);
    if(process.env.SHOTS){
      await wait(300);
      const {data}=await ui.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:await ui.js('({x:0,y:0,width:document.body.offsetWidth,height:document.body.scrollHeight,scale:2})')});
      fs.writeFileSync(path.join(process.env.SHOTS,'action.png'),Buffer.from(data,'base64'));
    }
    await click('#undo');await check(/Undone/);assert.deepEqual(await read(),before);
    await query('research');await ui.key('F2',113);await ui.fill('#name','Archive notes');
    await ui.click('[value="pink"]');await click('#save');await check(/Updated/);
    assert.ok((await read()).groups.some(g=>g[1]==='Archive notes'&&g[2]==='pink'));
    await click('#undo');assert.deepEqual(await read(),before);
    await query('Research');await ui.key('Home',36);await ui.key('ArrowLeft',37);await check(/Collapsed/);
    assert.ok((await read()).groups.some(g=>g[1]==='Research'&&g[3]));
    await ui.key('End',35);await ui.key('ArrowRight',39);await check(/Expanded/);assert.deepEqual(await read(),before);
    await click('#new');await ui.fill('#name','Atlas');await click('#save');await check(/Created/);
    assert.equal((await read()).groups.length,5);
    await click('#zh');assert.equal(await ui.js('document.documentElement.lang'),'zh-CN');
    await ui.js('setTimeout(()=>window.close(),30)');
    await until(async()=>!(await targets()).some(t=>t.url.endsWith('/popup.html')),'close');
    ui=await open();assert.equal(await ui.js('document.documentElement.lang'),'zh-CN');
    await click('#en');await click('#undo');await check(/Undone/);assert.deepEqual(await read(),before);
    const refresh=()=>click('#refresh');
    await select([1,0]);
    await query('Research');await ui.key('Enter',13,8);await check(/pinned/i);
    assert.deepEqual((await read()).tabs,before.tabs);
    await select([1,3,4,5,7]);
    await query('Travel');await ui.key('Enter',13,8);await check(/Added/);
    assert.equal((await read()).groups.length,3);
    await click('#undo');await check(/Undone/);
    const restored=await read();
    const mapping=s=>s.tabs.map(([tab,g,pin])=>[tab,s.groups.find(x=>x[0]===g)?.slice(1),pin]).sort((a,b)=>a[0]-b[0]);
    assert.deepEqual(mapping(restored),mapping(before));
    setup.groups[0]=restored.groups.find(g=>g[1]==='Research')[0];
    const positions=setup.ids.slice(1,3).map(id=>restored.ids.indexOf(id));
    await select(positions);
    const valid=await read();
    await api(g=>chrome.tabGroups.update(g,{title:'Changed elsewhere'}),setup.groups[0]);
    await query('Design');await ui.key('Enter',13,8);await check(/changed/i);
    assert.deepEqual((await read()).tabs,valid.tabs);
    await refresh();await query('Design');await ui.key('Enter',13,8);await check(/Added/);
    await api(g=>chrome.tabGroups.update(g,{color:'red'}),setup.groups[1]);
    await click('#undo');await check(/changed/i);
    assert.equal((await read()).groups.find(g=>g[0]===setup.groups[1])[2],'red');
    await refresh();
    await api(id=>chrome.tabs.remove(id),setup.ids[11]);
    await query('Reading');await ui.key('Enter',13,8);await check(/changed/i);
    await refresh();await query('Reading');await ui.key('Enter',13);
    await until(async()=> (await read()).active===setup.ids[8],'jump to collapsed group');
    assert.equal((await read()).groups.find(g=>g[0]===setup.groups[2])[3],false);
    assert.equal((await read()).tabs.length,before.tabs.length-1);
    assert.equal(await api(async id=>(await chrome.tabGroups.get(id)).title,setup.remote),'Private window');
    assert.equal(await page.locator('body').innerHTML(),original);
    // Internal browser page, set up in this empty profile. No host or scripting permission.
    await wait(300);await dismiss();
    const restricted=await ctx.newPage();
    const url=channel==='msedge'?'edge://extensions/':'chrome://extensions/';
    await restricted.goto(url);
    const restrictedTarget=await until(async()=>(await cdp.send('Target.getTargets',{filter:[{type:'tab'}]})).targetInfos.find(t=>t.url===restricted.url()),'restricted target');
    await cdp.send('Extensions.triggerAction',{id,targetId:restrictedTarget.targetId});
    ui=await panel(cdp,id);
    assert.equal(await ui.js('typeof chrome.scripting'),'undefined');
    assert.equal(await ui.js('document.querySelectorAll(".row").length'),4);
    await api(g=>chrome.tabGroups.update(g,{title:'Moved elsewhere'}),setup.groups[0]);
    await query('Travel');await ui.key('Enter',13,8);await check(/changed/i);
    assert.equal(restricted.url(),url);
    await ui.js('localStorage.setItem("LXTabCorsage.lang","invalid")');
    await dismiss();
    // A second temporary window starts without any native groups.
    const [emptyPage]=await Promise.all([
      ctx.waitForEvent('page',{timeout:6000}),
      api(()=>chrome.windows.create({url:'about:blank',focused:true}))
    ]);
    await emptyPage.goto('https://fixture.invalid/empty');await emptyPage.bringToFront();
    ui=await open('empty');
    assert.equal(await ui.js('document.documentElement.lang'),'en');
    assert.equal(await ui.js('document.querySelectorAll(".row").length'),0);
    assert.ok(await ui.js('document.querySelector(".empty").textContent.includes("New group")'));
    await ui.js('void Object.defineProperty(window,"localStorage",{get(){throw Error("denied")}})');
    await click('#zh');assert.equal(await ui.js('document.documentElement.lang'),'zh-CN');
    await click('#en');
    await ui.send('Input.dispatchKeyEvent',{type:'keyDown',key:'n',code:'KeyN',windowsVirtualKeyCode:78,modifiers:1});await ui.fill('#name','First group');await click('#save');await check(/Created/);
    await click('#undo');await check(/Undone/);
    assert.equal(await ui.js('document.querySelectorAll(".row").length'),0);
    console.log('PASS empty window, invalid and unavailable local preferences');
    console.log('PASS restricted-page isolation and stale action rejection');
    console.log('PASS native moves, edit, collapse, undo across reopen, stale tab/group, pin, jump, window and page isolation');
  }finally{await ctx.close()}
}
// A toolbar target can be dismissed by the browser as focus changes. Re-run
// from a new profile once on CDP target loss only. Never retry an assertion.
async function test(){
  try{await run()}catch(e){
    if(!/No session with given id|Session closed|Target closed/.test(e.message||''))throw e;
    console.warn('Toolbar target dismissed by the browser. Repeating the complete isolated run once.');
    await run();
  }
}
test().catch(e=>{console.error(e);process.exitCode=1});
