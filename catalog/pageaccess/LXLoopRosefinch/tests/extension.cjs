// Run the real toolbar action over two offline video fixtures.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const assert=require('node:assert/strict');
const dir=path.resolve(process.argv[2]),channel=process.argv[3];
const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json')));
assert.deepEqual(manifest.permissions.slice().sort(),['activeTab','scripting']);
assert.ok(!manifest.host_permissions && !manifest.content_scripts);
async function until(read,label){
 const deadline=Date.now()+30000;
 do{const value=await read();if(value)return value;await new Promise(done=>setTimeout(done,70))}while(Date.now()<deadline);
 throw Error('Timeout: '+label);
}
async function open(cdp,id,page){
 const targets=async filter=>(await cdp.send('Target.getTargets',filter)).targetInfos;
 const tab=(await targets({filter:[{type:'tab'}]})).find(t=>t.url===page.url());
 await cdp.send('Extensions.triggerAction',{id,targetId:tab.targetId});
 const target=await until(async()=>(await targets()).find(t=>t.url==='chrome-extension://'+id+'/popup.html'),'action');
 const {sessionId}=await cdp.send('Target.attachToTarget',{targetId:target.targetId});
 let seq=0;
 const run=expression=>new Promise((resolve,reject)=>{
   const number=++seq;
   const timer=setTimeout(()=>end(Error('Timeout evaluating '+expression)),30000);
   function end(e,v){clearTimeout(timer);cdp.off('Target.receivedMessageFromTarget',read);if(e)reject(e);else resolve(v)}
   function read(e){
    if(e.sessionId!==sessionId)return;
    const msg=JSON.parse(e.message);
    if(msg.id===number)end(msg.error||msg.result?.exceptionDetails,msg.result?.result.value);
   }
   cdp.on('Target.receivedMessageFromTarget',read);
   const message=JSON.stringify({id:number,method:'Runtime.evaluate',params:{expression,awaitPromise:true,returnByValue:true,userGesture:true}});
   cdp.send('Target.sendMessageToTarget',{sessionId,message}).catch(end);
 });
 const wait=expr=>until(()=>run(expr),expr);
 await wait("document.body?.dataset.ready==='yes'");
 const click=async selector=>{
  const el='document.querySelector('+JSON.stringify(selector)+')';
  await wait(el+' && !'+el+'.disabled');
  await run(el+'.click()');
  await wait("document.body.getAttribute('aria-busy')!=='true'");
 };
 async function close(){
   await cdp.send('Target.closeTarget',{targetId:target.targetId});
   await until(async()=>!(await targets()).some(t=>t.targetId===target.targetId),'close');
 }
 return {run,wait,click,close};
}
(async()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'rose-'));
 const ctx=await chromium.launchPersistentContext(temp,{channel,headless:true,offline:true,locale:'zh-CN',
   ignoreDefaultArgs:['--disable-extensions'],args:['--window-size=1440,1000','--enable-extensions','--enable-unsafe-extension-debugging','--disable-background-networking']});
 try{
  const cdp=await ctx.browser().newBrowserCDPSession();
  const {id}=await cdp.send('Extensions.loadUnpacked',{path:dir});
  const page=ctx.pages()[0];
  const sample='data:video/webm;base64,'+fs.readFileSync(path.join(__dirname,'../sample.webm')).toString('base64');
  await ctx.route('https://lesson.invalid/**',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Lesson</title><video muted controls></video><video muted controls></video>'}));
  await page.goto('https://lesson.invalid/demo');
  await page.evaluate(src=>{for(const v of document.querySelectorAll('video'))v.src=src},sample);
  await page.waitForFunction(()=>[...document.querySelectorAll('video')].every(v=>v.readyState>=2));
  let box=await open(cdp,id,page);
  assert.equal(await box.run('document.documentElement.lang'),'en');
  assert.equal(await box.run('document.querySelector("#media").options.length'),2);
  await box.run('media.selectedIndex=1;media.dispatchEvent(new Event("change"))');
  await box.wait('document.body.getAttribute("aria-busy")!=="true"');
  for(const [t,sel] of [[1,'#setA'],[1.8,'#setB']]){
   await page.evaluate(t=>{document.querySelectorAll('video')[1].currentTime=t},t);
   await box.click(sel);
  }
  assert.equal(await box.run('document.querySelector("#b").value'),'00:01.800');
  await box.run('document.querySelector("#name").value="River"');
  await box.click('#save');await box.click('#plusB');await box.click('#save');
  assert.equal(await box.run('document.querySelectorAll(".entry").length'),2);
  await box.run('language.value="zh-CN";language.dispatchEvent(new Event("change"))');
  await box.click('#go');
  await box.wait('document.querySelector("#go").getAttribute("aria-pressed")==="true"');
  await box.close();
  await page.evaluate(()=>{window.returns=0;document.querySelectorAll('video')[1].addEventListener('seeking',()=>window.returns++)});
  await page.waitForFunction(()=>window.returns>=2,null,{timeout:15000});
  assert.ok(await page.evaluate(()=>document.querySelector('video').currentTime===0));
  box=await open(cdp,id,page);
  assert.equal(await box.run('document.documentElement.lang'),'zh-CN');
  assert.equal(await box.run('document.querySelectorAll(".entry").length'),2);
  assert.ok(await box.run('document.documentElement.scrollWidth<=innerWidth'));
  await box.click('#go');await page.waitForFunction(()=>document.querySelectorAll('video')[1].paused);
  await box.run('language.value="en";language.dispatchEvent(new Event("change"))');
  const transfer=async text=>{
   await box.run('(()=>{const dt=new DataTransfer();dt.items.add(new File(['+JSON.stringify(text)+'],"test.json",{type:"application/json"}));const input=document.getElementById("json");input.files=dt.files;input.dispatchEvent(new Event("change"))})()');
  };
  await transfer('{}');await box.wait('notice.dataset.code==="badImport"');
  assert.equal(await box.run('document.querySelectorAll(".entry").length'),2);
  await transfer(JSON.stringify({format:'LXLoopRosefinch/1',markers:[{name:'水波',a:200,b:900}]}));
  await box.wait('document.querySelectorAll(".entry").length===3');
  await box.click('.entry:first-child .load');await box.click('#go');
  await page.evaluate(()=>document.querySelectorAll('video')[1].remove());
  await box.wait('document.querySelector("#go").disabled');
  await box.click('#refresh');await box.wait('media.options.length===1');
  await box.close();
  await page.evaluate(()=>document.querySelector('video').remove());
  box=await open(cdp,id,page);
  assert.ok(await box.run('document.querySelector("#go").disabled'));
  await box.close();
  await page.evaluate(src=>{const v=document.createElement('video');v.src=src;document.body.append(v)},sample);
  await page.waitForFunction(()=>document.querySelector('video').readyState>=2);
  box=await open(cdp,id,page);
  await box.run('document.querySelector("#name").value="River"');await box.click('#save');
  const dest=fs.mkdtempSync(path.join(temp,'transfer-'));
  await cdp.send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:dest});
  await box.run('document.querySelector("#export").click()');
  const file=await until(()=>fs.readdirSync(dest).find(n=>n.endsWith('.json')),'export file');
  const markers=JSON.parse(fs.readFileSync(path.join(dest,file),'utf8')).markers;
  assert.deepEqual(markers,[{name:'River',a:0,b:18000}]);
  console.log(channel,ctx.browser().version(),'MV3 OK: two videos, marks, language, loop after close, stop, detach, empty, import and export');
 }finally{await ctx.close();fs.rmSync(temp,{recursive:true,force:true,maxRetries:4})}
})().catch(e=>{console.error(e);process.exitCode=1});
