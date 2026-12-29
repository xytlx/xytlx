// Exercise the toolbar and its real temporary grant, using only in-memory fixtures.
const {chromium}=require('playwright');
const path=require('node:path'), fs=require('node:fs'), os=require('node:os');
const assert=require('node:assert/strict');
const dir=path.resolve(process.argv[2]||'extension'), channel=process.argv[3]||'chrome';
async function until(probe,label){
 const limit=Date.now()+30000;
 do {const result=await probe();if(result)return result;
 await new Promise(r=>setTimeout(r,65));}while(Date.now()<limit);
 throw Error('Timeout: '+label);
}
async function inspect(cdp,page,id){
 const targets=async filter=>(await cdp.send('Target.getTargets',filter)).targetInfos;
 const tab=(await targets({filter:[{type:'tab'}]})).find(t=>t.url===page.url());
 await cdp.send('Extensions.triggerAction',{id,targetId:tab.targetId});
 const {targetId}=await until(async()=> (await targets()).find(t=>t.url==='chrome-extension://'+id+'/popup.html'),'popup');
 const {sessionId}=await cdp.send('Target.attachToTarget',{targetId});
 let serial=0,detached=false;
 const end=e=>{if(e.sessionId===sessionId)detached=true};
 cdp.on('Target.detachedFromTarget',end);
 async function command(method,params){
  if(detached)throw Error('Popup was dismissed before '+method);
  const n=++serial;
  return new Promise((resolve,reject)=>{
   const finish=(error,value)=>{clearTimeout(timer);cdp.off('Target.receivedMessageFromTarget',receive);cdp.off('Target.detachedFromTarget',gone);error?reject(error):resolve(value)};
   const timer=setTimeout(()=>finish(Error('Popup timeout: '+method+' '+(params.expression||'').slice(0,180)+' detached='+detached)),30000);
   function gone(e){if(e.sessionId===sessionId)finish(Error('Popup closed during '+method))}
   cdp.on('Target.detachedFromTarget',gone);
   function receive(e){
    if(e.sessionId!==sessionId)return;
    const m=JSON.parse(e.message);
    if(m.id!==n)return;
    const err=m.error||m.result?.exceptionDetails;
    finish(err?Error(JSON.stringify(err)):null,m.result);
   }
   cdp.on('Target.receivedMessageFromTarget',receive);
   cdp.send('Target.sendMessageToTarget',{sessionId,message:JSON.stringify({id:n,method,params})}).catch(finish);
  });
 }
 async function run(expression){
  const result=await command('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
  return result.result.value;
 }
 const wait=expr=>until(()=>run(expr),expr);
 await wait("document.body?.dataset.ready==='yes'");
 async function click(sel){
  const el='document.querySelector('+JSON.stringify(sel)+')';
  await wait(el+'?.getClientRects().length && !'+el+'.disabled');
  if(sel==='#cancel'||sel==='#yes'){
   await run("new Promise(done=>{document.querySelector('#confirm').addEventListener('close',()=>done(true),{once:true});"+el+".click()})");
  }else await run(el+'.click()');
  await wait("!document.body.hasAttribute('aria-busy')");
 }
 const set=(sel,val)=>run("(()=>{const e=document.querySelector("+JSON.stringify(sel)+");e.value="+JSON.stringify(val)+";e.dispatchEvent(new Event('input',{bubbles:true}))})()");
 const close=async()=>{
  if(!detached)await cdp.send('Target.closeTarget',{targetId});
  await until(async()=>!(await targets()).some(t=>t.targetId===targetId),'close');
  cdp.off('Target.detachedFromTarget',end);
 };
 return {run,wait,click,set,close,command};
}
async function test(){
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'crocus-'));
 const ctx=await chromium.launchPersistentContext(profile,{channel,headless:true,offline:true,locale:'zh-CN',ignoreDefaultArgs:['--disable-extensions'],args:['--enable-extensions','--enable-unsafe-extension-debugging','--window-size=1440,1000','--disable-background-networking']});
 try{
  const cdp=await ctx.browser().newBrowserCDPSession();
  console.log(process.platform,os.release(),channel,ctx.browser().version());
  await cdp.send('Target.setDiscoverTargets',{discover:true});
  const {id}=await cdp.send('Extensions.loadUnpacked',{path:dir});
  const html='<title>Fixture</title><audio></audio><video muted></video><div></div><iframe srcdoc="<audio></audio>"></iframe><script>document.querySelector("audio").volume=.834;document.querySelector("video").volume=.1;document.querySelector("div").attachShadow({mode:"open"}).append(new Audio())</script>';
  await ctx.route('**/*',r=>r.fulfill({contentType:'text/html',body:r.request().url().endsWith('empty')?'<p>Empty</p>':html}));
  const page=ctx.pages()[0];
  await page.goto('https://listen.example/watch?private=1');
  const values=()=>page.evaluate(()=>[...document.querySelectorAll('audio,video')].map(e=>[e.volume,e.paused,e.muted]));
  // Edge can dismiss an idle flyout while initializing its new profile.
  if(channel==='msedge'){
   const idle=await inspect(cdp,page,id);
   assert.equal(await idle.run("localStorage.getItem('crocus.lang')"),null);
   await new Promise(done=>setTimeout(done,9500));await idle.close();
   assert.deepEqual(await values(),[[.834,true,false],[.1,true,true]]);
  }
  let ui=await inspect(cdp,page,id);
  assert.equal(await ui.run("document.documentElement.lang"),'en');
  assert.equal(await ui.run("document.querySelectorAll('.channel').length"),4);
  if(process.env.AXE_PATH){
   await ui.run(fs.readFileSync(process.env.AXE_PATH,'utf8')+'\n;void 0');
   const issues=await ui.run("(async()=> (await axe.run()).violations.map(x=>[x.id,x.nodes[0].target]))()");
   console.log('popup axe',JSON.stringify(issues));assert.deepEqual(issues,[]);
  }
  assert.deepEqual(await values(),[[.834,true,false],[.1,true,true]]);
  await ui.set('#level','32');await ui.click('#save');
  await ui.click('#applyAll');await ui.wait("document.querySelector('#confirm').open");
  await ui.click('#cancel');assert.equal((await values())[0][0],.834);
  await ui.click('#applyAll');await ui.click('#yes');
  console.log('confirmed',await ui.run("document.querySelector('#status').textContent"));
  assert.deepEqual(await values(),[[.32,true,false],[.32,true,true]]);
  assert.deepEqual(await page.evaluate(()=>[document.querySelector('div').shadowRoot.querySelector('audio').volume,frames[0].document.querySelector('audio').volume]),[.32,.32]);
  await ui.set('.channel input','19');await ui.click('.channel .set');
  assert.equal((await values())[0][0],.19);
  await ui.click('#zh');await ui.close();
  await page.evaluate(()=>document.body.appendChild(new Audio()));
  ui=await inspect(cdp,page,id);
  assert.equal(await ui.run("document.documentElement.lang"),'zh-CN');
  assert.equal(await ui.run("document.querySelector('#level').value"),'32');
  assert.equal((await values())[2][0],1);
  assert.equal(await ui.run("!!document.querySelector('#applyNew')?.getClientRects().length"),true);
  assert.equal(await ui.run('document.documentElement.scrollWidth<=innerWidth'),true);
  if(process.env.CROCUS_POPUP){
   await ui.run('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
   const [width,height]=await ui.run('[document.body.scrollWidth,document.body.scrollHeight]');
   const result=await ui.command('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width,height,scale:2}});
   fs.writeFileSync(process.env.CROCUS_POPUP,Buffer.from(result.data,'base64'));
  }
  await ui.click('#applyNew');
  assert.deepEqual(await values(),[[.19,true,false],[.32,true,true],[.32,true,false]]);
  assert.equal(await ui.run("document.querySelector('#applyNew').hidden"),true);
  console.log('PASS independent new player, restoring');await ui.click('#resetAll');await ui.click('#yes');
  assert.deepEqual(await values(),[[.834,true,false],[.1,true,true],[1,true,false]]);
  await ui.click('#en');await ui.set('.channel input','21');await ui.click('.channel .set');
  assert.equal((await values())[0][0],.21);
  await page.evaluate(()=>document.querySelector('audio').replaceWith(new Audio()));
  await ui.click('.channel .set');assert.equal((await values())[0][0],1);
  console.log('PASS stale guard, exchange next');await ui.click('#scan');
  await ui.click('.channel .use');
  assert.equal(await ui.run("document.querySelector('#level').value"),'100');
  await ui.click('#manage');
  await ui.set('#json','editing');await ui.click('#zh');
  assert.equal(await ui.run("document.querySelector('#json').value"),'editing');
  await ui.click('#en');await ui.click('#export');await ui.click('#cancel');
  assert.equal(await ui.run("document.querySelector('#json').value"),'editing');
  await ui.set('#json','');await ui.click('#export');
  const data=await ui.run("document.querySelector('#json').value");
  assert.deepEqual(JSON.parse(data),{version:1,rules:[{site:'https://listen.example',volume:32}]});
  await ui.click('#clear');await ui.click('#yes');
  assert.equal(await ui.run("document.querySelectorAll('.rule').length"),0);
  await ui.set('#json',data);await ui.click('#import');await ui.click('#yes');
  await ui.wait("document.querySelectorAll('.rule').length===1");
  await ui.close();
  await page.goto('https://other.example/empty');
  ui=await inspect(cdp,page,id);
  assert.equal(await ui.run("document.querySelectorAll('.channel').length"),0);
  assert.equal(await ui.run("document.querySelector('#level').value"),'35');
  await ui.run("localStorage.setItem('crocus.lang','bogus')");await ui.close();
  ui=await inspect(cdp,page,id);
  assert.equal(await ui.run("document.documentElement.lang"),'en');
  await ui.run("void Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}})");
  await ui.click('#zh');await ui.click('#save');
  assert.equal(await ui.run("document.documentElement.lang"),'zh-CN');
  assert.ok(await ui.run("document.querySelector('#storage').textContent.length"));
  await ui.close();
  console.log('PASS activeTab popup, same-origin frame, open shadow, guard, restore, new media, rules, language, empty');
 }finally{await ctx.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1});
