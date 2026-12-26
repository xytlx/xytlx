const {chromium}=require('playwright');
const path=require('node:path');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const channel=process.argv[3]||'chrome';
const directory=path.resolve(process.argv[2]||'extension');
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function wait(check){
 for(let i=0;i<90;i++){const result=await check();if(result)return result;await delay(70)}
 throw Error('Condition timed out: '+check);
}
async function popup(cdp,id,page){
 const targets=async(filter={})=>(await cdp.send('Target.getTargets',filter)).targetInfos;
 const tab=(await targets({filter:[{type:'tab'}]})).find(t=>t.url===page.url());
 await cdp.send('Extensions.triggerAction',{id,targetId:tab.targetId});
 const win=await wait(async()=> (await targets()).find(t=>t.url==='chrome-extension://'+id+'/popup.html'));
 const {sessionId}=await cdp.send('Target.attachToTarget',{targetId:win.targetId});
 let next=0;
 function evaluate(expression){
  const request={id:++next,method:'Runtime.evaluate',params:{expression,returnByValue:true,awaitPromise:true}};
  return new Promise((resolve,reject)=>{
   const event='Target.receivedMessageFromTarget';
   const timer=setTimeout(()=>{cdp.off(event,get);reject(Error(expression))},5000);
   function get(packet){
    if(packet.sessionId!==sessionId)return;
    const msg=JSON.parse(packet.message);if(msg.id!==request.id)return;
    clearTimeout(timer);cdp.off(event,get);
    if(msg.error||msg.result.exceptionDetails)return reject(Error(JSON.stringify(msg)));
    resolve(msg.result.result.value);
   }
   cdp.on(event,get);
   cdp.send('Target.sendMessageToTarget',{sessionId,message:JSON.stringify(request)}).catch(reject);
  });
 }
 await wait(()=>evaluate('document.body?.dataset.ready'));
 return {evaluate,click:key=>evaluate('document.getElementById('+JSON.stringify(key)+').click()'),
   close:async()=>{await cdp.send('Target.closeTarget',{targetId:win.targetId});await wait(async()=>!(await targets()).some(t=>t.targetId===win.targetId))}};
}
const fixture=()=>`<!doctype html><html lang="en"><meta charset="utf-8"><title>Highland field journal</title>
<style>
body{margin:0;background:#f4f8fb;color:#1a334a;font:18px/1.6 "Segoe UI",sans-serif}
header{background:#153349;color:white;padding:18px 7%;letter-spacing:4px;font-size:14px}
article{margin:102px 0 100px 7%;width:58%;max-width:850px}
strong{font-size:14px;letter-spacing:2px;color:#146389}
h1{font:normal 54px Georgia;margin:12px 0 16px}
svg{width:100%;height:260px;display:block;border-radius:14px}
#box{height:110px;overflow:auto;background:white;padding:0 16px;border-left:4px solid #3686ab}
h2{font:normal 30px Georgia}
</style><header>RIDGELINE &nbsp; / &nbsp; FIELD JOURNAL</header><article>
<strong>FIELD NOTES &nbsp; &nbsp; 07 &nbsp; / &nbsp; NORTH PASS</strong>
<h1>Following the morning wind</h1>
${fs.readFileSync(path.join(__dirname,'../web/vista.svg'),'utf8')}
<p>Before the sun reached our tent, the highest ledge had turned copper. A narrow ribbon of mist ran down the rocks and vanished among the firs.</p>
<h2>Notes from the ridge</h2>
<div tabindex="0" id="box">${Array.from({length:30},(_,i)=>'<p>Station '+(i+1)+' &nbsp; / &nbsp; Wind from the west, light cloud along the valley.</p>').join('')}</div>
<p><label>Observation &nbsp; <input style="padding:8px;border:1px solid #86a3b5;border-radius:6px"></label></p><div contenteditable="true">Notebook</div>
${'<p>At the bend in the path we stopped to watch the shadows cross the water. Each gust opened a new gap between the clouds.</p>'.repeat(35)}</article></html>`;
async function run(){
 const manifest=JSON.parse(fs.readFileSync(path.join(directory,'manifest.json')));
 assert.equal(manifest.manifest_version,3);
 assert.deepEqual(manifest.permissions.sort(),['activeTab','scripting']);
 for(const key of ['background','content_scripts','host_permissions'])assert.ok(!manifest[key]);
 const ctx=await chromium.launchPersistentContext('',{channel,headless:true,offline:true,locale:'zh-CN',
   viewport:{width:1440,height:900},ignoreDefaultArgs:['--disable-extensions'],
   args:['--enable-extensions','--enable-unsafe-extension-debugging']});
 try{
  console.log(channel,ctx.browser().version());
  const cdp=await ctx.browser().newBrowserCDPSession();
  const {id}=await cdp.send('Extensions.loadUnpacked',{path:directory});
  await ctx.route('https://trial.invalid/**',route=>route.fulfill({contentType:'text/html',body:fixture()}));
  const other=ctx.pages()[0];await other.goto('https://trial.invalid/b');
  const p=await ctx.newPage();await p.goto('https://trial.invalid/a');
  const fire=(target='article',options={},tab=p)=>tab.evaluate(([s,x])=>{
    const n=document.querySelector(s),e=new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:10,...x});
    n.dispatchEvent(e);return e.defaultPrevented;
  },[target,options]);
  const y=()=>p.evaluate(()=>scrollY);
  assert.equal(await fire(),false);
  let ui=await popup(cdp,id,p);
  assert.equal(await ui.evaluate('document.documentElement.lang'),'en');
  assert.equal(await fire(),false);
  await ui.evaluate('document.querySelector("#code").value="SK1/7/24/0"');
  await ui.click('apply');
  assert.ok((await ui.evaluate('document.querySelector("#message").textContent')).includes('Invalid'));
  await ui.evaluate('document.querySelector("#code").value="SK1/2/24/0"');
  await ui.click('apply');await ui.click('activate');
  await wait(()=>ui.evaluate('document.body.dataset.state==="active"'));
  assert.ok(await ui.evaluate('document.body.scrollWidth<=405 && document.body.scrollHeight<=600'));
  await ui.close();await p.mouse.move(250,210);await p.mouse.wheel(0,80);
  await wait(async()=>Math.abs((await y())-160)<=1);
  assert.equal(await fire('article',{},other),false);
  const tabCDP=await ctx.newCDPSession(p);
  const controls=async()=> (await tabCDP.send('Accessibility.getFullAXTree')).nodes
    .filter(n=>n.role?.value==='button').map(n=>n.name.value);
  assert.ok((await controls()).includes('Pause'));
  if(process.env.QA_DIR && channel==='chrome')await p.screenshot({path:path.join(process.env.QA_DIR,'action.png')});
  async function clickButton(name){
    const button=(await tabCDP.send('Accessibility.getFullAXTree')).nodes.find(n=>n.role?.value==='button' && n.name?.value===name);
    assert.ok(button,name);
    const {model}=await tabCDP.send('DOM.getBoxModel',{backendNodeId:button.backendDOMNodeId});
    const b=model.border;
    await p.mouse.click((b[0]+b[4])/2,(b[1]+b[5])/2);
  }
  await clickButton('Pause');assert.equal(await fire(),false);
  await clickButton('Resume');
  for(const opt of [{ctrlKey:true},{metaKey:true},{shiftKey:true},{deltaX:6},{cancelable:false}])assert.equal(await fire('article',opt),false);
  for(const s of ['input','[contenteditable]'])assert.equal(await fire(s),false);
  assert.ok(await fire('#box',{deltaMode:1,deltaY:2}));
  assert.equal(await p.locator('#box').evaluate(n=>n.scrollTop),96);
  assert.ok(await fire('#box',{deltaMode:2,deltaY:1}));
  assert.equal(await p.locator('#box').evaluate(n=>n.scrollTop),316);
  await p.locator('#box').evaluate(n=>n.scrollTop=n.scrollHeight);
  assert.ok(await fire('#box'));assert.equal(await y(),180);
  await p.locator('#box').evaluate(n=>n.style.overscrollBehavior='contain');
  assert.equal(await fire('#box'),false);assert.equal(await y(),180);
  for(let i=0;i<20;i++)await fire('article',{deltaY:.125});
  assert.equal(await y(),185);
  await p.evaluate(()=>scrollTo(0,document.body.scrollHeight));assert.equal(await fire(),false);
  await p.evaluate(()=>scrollTo(0,0));assert.equal(await fire('article',{deltaY:-10}),false);
  ui=await popup(cdp,id,p);await ui.click('zh');
  await ui.click('activate');await wait(()=>ui.evaluate('document.body.dataset.state==="paused"'));
  assert.equal(await fire(),false);await ui.close();
  await p.emulateMedia({reducedMotion:'reduce'});
  ui=await popup(cdp,id,p);
  assert.equal(await ui.evaluate('document.documentElement.lang'),'zh-CN');
  await ui.evaluate('document.querySelector("#code").value="SK1/1.5/22/400"');
  await ui.click('apply');await ui.click('activate');
  await wait(()=>ui.evaluate('document.body.dataset.state==="active"'));await ui.close();
  assert.equal(await p.evaluate(()=>{document.body.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:100}));return scrollY}),150);
  await p.evaluate(()=>history.pushState({},'','/new'));assert.equal(await fire(),false);
  assert.ok(!(await controls()).includes('暂停'));
  ui=await popup(cdp,id,p);await ui.click('activate');await wait(()=>ui.evaluate('document.body.dataset.state==="active"'));await ui.close();
  await p.reload();assert.equal(await fire(),false);
  ui=await popup(cdp,id,p);
  await ui.evaluate('localStorage.setItem("lxsk.lang","fr")');await ui.close();
  ui=await popup(cdp,id,p);assert.equal(await ui.evaluate('document.documentElement.lang'),'en');
  await ui.evaluate('void Object.defineProperty(window,"localStorage",{get(){throw Error("disabled")}})');
  await ui.click('zh');assert.equal(await ui.evaluate('document.documentElement.lang'),'zh-CN');
  await ui.click('activate');await wait(()=>ui.evaluate('document.body.dataset.state==="active"'));
  await ui.click('show');await wait(()=>ui.evaluate('document.querySelector("#show").textContent==="显示面板"'));
  assert.ok(await fire());await ui.click('off');await wait(()=>ui.evaluate('document.body.dataset.state==="off"'));
  assert.equal(await fire(),false);await ui.close();
  await p.goto('about:blank');ui=await popup(cdp,id,p);
  assert.equal(await ui.evaluate('document.body.dataset.state'),'blocked');await ui.close();
  console.log('Isolated MV3 action, wheel, units, boundaries, nested, profile, pause, locale, motion, navigation, restricted page OK');
 }finally{await ctx.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
