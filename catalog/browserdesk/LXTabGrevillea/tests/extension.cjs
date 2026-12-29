'use strict';
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const dir = path.resolve(process.argv[2] || 'extension');
const channel = process.argv[3] || 'chrome';
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'grevillea-'));
async function waitFor(fn,what) {
  const end=Date.now()+20000;
  do {
    const x=await fn();
    if(x) return x;
    await new Promise(r=>setTimeout(r,60));
  } while(Date.now()<end);
  throw Error('Timed out waiting for '+what);
}
// Trigger a real toolbar grant. The unmodified extension runs in a throwaway profile.
async function popup(cdp,id,page,act) {
  await page.bringToFront();
  const target=async type=>(await cdp.send('Target.getTargets',{filter:[{type}]})).targetInfos;
  const tab=(await target('tab')).find(t=>t.url===page.url());
  await cdp.send('Extensions.triggerAction',{id,targetId:tab.targetId});
  const url='chrome-extension://'+id+'/popup.html';
  const lookup=async()=>(await cdp.send('Target.getTargets')).targetInfos.find(t=>t.url===url);
  const p=await waitFor(lookup,'action');
  const {sessionId}=await cdp.send('Target.attachToTarget',{targetId:p.targetId});
  let next=0;
  function evaluate(expression) {
    return new Promise((resolve,reject)=>{
      const number=++next;
      const timeout=setTimeout(()=>finish(Error('Popup timeout')),15000);
      function finish(err,value) {
        clearTimeout(timeout);
        cdp.off('Target.receivedMessageFromTarget',onMessage);
        err ? reject(err) : resolve(value);
      }
      function onMessage(event) {
        if(event.sessionId!==sessionId) return;
        const msg=JSON.parse(event.message);
        if(msg.id===number) finish(msg.error || msg.result.exceptionDetails,msg.result?.result?.value);
      }
      cdp.on('Target.receivedMessageFromTarget',onMessage);
      cdp.send('Target.sendMessageToTarget',{sessionId,message:JSON.stringify({
        id:number,method:'Runtime.evaluate',params:{expression,returnByValue:true,awaitPromise:true}
      })}).catch(finish);
    });
  }
  await waitFor(()=>evaluate('document.body?.dataset.ready==="yes"'),'ready popup');
  await act(evaluate);
  // Opening the workspace can dismiss the popup between discovery and close.
  // Only accept that race if the original target really disappeared.
  if((await lookup())?.targetId===p.targetId) {
    try {
      await cdp.send('Target.closeTarget',{targetId:p.targetId});
    } catch(error) {
      if(!error.message.includes('No target with given id') || await lookup()) throw error;
    }
  }
  await waitFor(async()=>!(await lookup()),'dismissal');
}
const titles=['Coastal survey log','Beacon maintenance','Outside the search','Forms only'];
const bodies=[
  '<h1>Coastal survey log</h1><p>The first <b>beacon</b> stands along the northern channel. Its light is visible from the old pier.</p><div style="height:1300px"></div><p>At the harbor entrance, a second bea<em>con</em> marks the turn into deep water. 北岸。</p>',
  '<h1>Maintenance checklist</h1><p>Replace the east beacon lens after the next inspection. Check the mounting bolts for corrosion.</p><p>Keep the spare lamp beside the beacon housing. 北岸。</p>',
  '<p>Unselected beacon</p>', ''
];
const unsafe='<form><p>beacon form</p><input value="beacon"></form><section role="form">beacon</section><textarea>beacon</textarea><div contenteditable>beacon</div><div role="textbox">beacon</div><p hidden>beacon</p><p style="opacity:0">beacon</p><select><option>beacon</option></select><script type="text/plain">beacon</script><iframe srcdoc="beacon"></iframe>';
async function run(){
  assert.ok(fs.existsSync(path.join(dir,'popup.html')),'Missing toolbar');
  const ctx=await chromium.launchPersistentContext(profile,{channel,headless:true,offline:true,locale:'zh-CN',
    viewport:{width:1440,height:900},ignoreDefaultArgs:['--disable-extensions'],
    args:['--enable-extensions','--enable-unsafe-extension-debugging','--disable-background-networking','--window-size=1440,1000']});
  try{
    ctx.setDefaultTimeout(20000);
    console.log(process.platform,os.release(),channel,ctx.browser().version());
    const cdp=await ctx.browser().newBrowserCDPSession();
    await cdp.send('Target.setDiscoverTargets',{discover:true});
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:dir});
    const errors=[];
    await ctx.route('https://fixtures.invalid/**',r=>{
      const i=Number(new URL(r.request().url()).pathname.slice(1));
      return r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><title>'+titles[i]+'</title><body>'+bodies[i]+unsafe+'</body>'});
    });
    const pages=[];
    for(let i=0;i<4;i++){
      const page=await ctx.newPage();
      await page.goto('https://fixtures.invalid/'+i);
      pages.push(page);
    }
    const open=()=>popup(cdp,id,pages[0],async ev=>{
      await ev('document.querySelector("#workspace").click()');
      await waitFor(async()=>ctx.pages().find(p=>p.url()==='chrome-extension://'+id+'/index.html'),'workspace');
    });
    await open();
    const workspace=ctx.pages().find(p=>p.url()==='chrome-extension://'+id+'/index.html');
    workspace.on('pageerror',e=>errors.push(e.message));
    const $=s=>workspace.locator(s);
    const count=()=>$('.pageRow').count();
    await $('#empty').waitFor();
    assert.equal(await count(),0);
    const add=async (page,expected)=>popup(cdp,id,page,async ev=>{
      assert.equal(await ev('document.documentElement.lang'),'en');
      assert.equal(await ev('document.body.dataset.result'),'idle');
      await ev('document.querySelector("#capture").click()');
      await waitFor(()=>ev('!document.querySelector("#capture").disabled'),'capture');
      assert.equal(await ev('document.body.dataset.result'),expected);
    });
    const denied=await ctx.newPage();
    await denied.goto('data:text/plain,restricted');
    console.log('Checking unavailable and form-only pages');
    await add(denied,'error');
    await add(pages[3],'error');
    assert.equal(await count(),0);
    console.log('Checking tab addition');
    await add(pages[0],'ok');
    await add(pages[1],'ok');
    await add(pages[1],'ok');
    await $('.pageRow').nth(1).waitFor();
    assert.equal(await count(),2);
    const raw=await workspace.evaluate(()=>chrome.storage.session.get(null));
    assert.equal(Object.keys(raw).length,2);
    for(const p of Object.values(raw)) assert.equal((p.text.match(/beacon/gi)||[]).length,2);
    assert.ok(Object.values(raw).some(p=>p.title.startsWith('Beacon') && !p.text.includes('Beacon')));
    assert.doesNotMatch(JSON.stringify(raw),/Unselected|beacon form|Forms only/);
    await open();
    await workspace.waitForFunction(()=>!document.hidden);
    assert.equal(ctx.pages().filter(p=>p.url()===workspace.url()).length,1);
    await $('#query').fill('beacon');
    assert.equal(await $('.hit').count(),4);
    await $('#next').click();
    await workspace.mouse.move(10,10);
    if(process.env.LX_TAB_SHOTS) await workspace.screenshot({path:path.join(process.env.LX_TAB_SHOTS,'action.png')});
    console.log('Checking location');
    await $('#locate').click();
    await pages[0].waitForFunction(()=>getSelection().toString()==='beacon' && scrollY>300 && !document.hidden);
    await workspace.bringToFront();
    await $('#next').click();
    console.log('Checking location');
    await $('#locate').click();
    await pages[1].waitForFunction(()=>getSelection().toString()==='beacon' && !document.hidden);
    await workspace.bringToFront();
    await $('#lang').click();
    await popup(cdp,id,pages[0],async ev=>{
      assert.equal(await ev('document.documentElement.lang'),'zh-CN');
      assert.equal(await ev('document.querySelector("#capture").textContent'),'加入当前标签页');
    });
    await workspace.bringToFront();
    await $('#query').fill('北岸');
    assert.equal(await $('.hit').count(),2);
    assert.equal(await $('html').getAttribute('lang'),'zh-CN');
    await pages[0].evaluate(()=>document.querySelector('p').prepend('changed text '));
    console.log('Checking location');
    await $('#locate').click();
    await $('#notice:not([hidden])').waitFor();
    assert.equal(await count(),1);
    await pages[1].reload();
    await waitFor(async()=>await count()===0,'navigation cleanup');
    await workspace.reload();
    assert.equal(await $('html').getAttribute('lang'),'zh-CN');
    await $('#lang').click();
    console.log('Checking tab addition');
    await add(pages[0],'ok');
    await pages[0].close();
    await waitFor(async()=>await count()===0,'tab close cleanup');
    assert.deepEqual(errors,[]);
    console.log('PASS toolbar, selected pages, invisible and form exclusions, exact locations, stale, navigation, close, language');
  }finally{await ctx.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
