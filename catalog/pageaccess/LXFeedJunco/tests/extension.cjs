const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const assert=require('node:assert/strict');
const {setTimeout:delay}=require('node:timers/promises');
const dir=path.resolve(process.argv[2]||'extension');
const channel=process.argv[3]||'chrome';
const url='https://lake.example/feed';
const fixture='<!doctype html><meta charset=utf-8><title>Lake</title><main>'+
 '<article id="a" style="display:grid!important"><header><b class="handle">@lake</b><span class="badge">Bot</span></header><p>High tide</p></article>'+
 '<article id="b"><header><span class="handle">@ferry</span><span data-badge>自动发布</span></header><p>New route</p></article>'+
 '<article id="c"><header><span class="handle">@bot</span><span class="badge" hidden>Bot</span><span class="badge" style="opacity:0">Bot</span></header><p><span class="badge">Bot</span> in text</p></article>'+
 '<article id="d"><header><span class="handle">@willow</span></header><blockquote><header><span class="badge">Bot</span></header></blockquote></article>'+
 '<article id="e"><header><span class="handle">@bay</span><span class="badge">Bot fan</span></header><p>Bot</p></article>'+
 '<article id="f"><div class="status__info"><span class="display-name__account">@news@lake.example</span><span class="account-role">Automated</span></div><div class="status__content">Lake news</div></article>'+
 '<article hidden><header><span class="handle">@mist</span><span class="badge">Bot</span></header></article></main>';
async function until(fn,description){
 const end=Date.now()+15000;
 do {const ok=await fn();if(ok)return ok; await delay(60)}while(Date.now()<end);
 throw Error('Missing '+description);
}
// Drive a real toolbar popup. The browser grants activeTab only to the selected tab.
async function open(cdp,id,page){
 await page.bringToFront();
 const list=async type=>(await cdp.send('Target.getTargets',type?{filter:[{type}]}:{})).targetInfos;
 const tab=(await list('tab')).find(t=>t.url===page.url());
 assert.ok(tab);
 await cdp.send('Extensions.triggerAction',{id,targetId:tab.targetId});
 const popup=await until(async()=>(await list()).find(t=>t.url==='chrome-extension://'+id+'/popup.html'),'popup');
 const {targetId}=popup;
 const {sessionId}=await cdp.send('Target.attachToTarget',{targetId});
 let count=0;
 function run(expression){
  const seq=++count;
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>done(Error('Popup closed during '+expression)),12000);
   function done(err,value){
    clearTimeout(timer); cdp.off('Target.receivedMessageFromTarget',listen);
    if(err) reject(err);else resolve(value);
   }
   function listen(e){
    if(e.sessionId!==sessionId)return;
    const m=JSON.parse(e.message);if(m.id!==seq)return;
    const fail=m.error?.message||m.result?.exceptionDetails?.exception?.description;
    done(fail&&Error(fail),m.result?.result?.value);
   }
   cdp.on('Target.receivedMessageFromTarget',listen);
   const message=JSON.stringify({id:seq,method:'Runtime.evaluate',params:{expression,returnByValue:true,awaitPromise:true}});
   cdp.send('Target.sendMessageToTarget',{sessionId,message}).catch(done);
  });
 }
 const ready=()=>until(()=>run("document.body?.dataset.ready==='yes' && document.body.ariaBusy!=='true'"),'ready');
 await ready();
 return {run,async hit(selector){
   const q='document.querySelector('+JSON.stringify(selector)+')';
   assert.ok(await run(q+'.getClientRects().length && !'+q+'.disabled'),selector);
   await run(q+'.click()');await ready();
 },async close(){
   await cdp.send('Target.closeTarget',{targetId});
   await until(async()=>!(await list()).some(t=>t.targetId===targetId),'closed popup');
 }};
}
async function main(){
 assert.ok(fs.existsSync(path.join(dir,'manifest.json')),'missing extension manifest');
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'junco-'));
 let ctx;
 try{
  ctx=await chromium.launchPersistentContext(profile,{channel,headless:true,offline:true,locale:'zh-CN',
   ignoreDefaultArgs:['--disable-extensions'],args:['--enable-extensions','--enable-unsafe-extension-debugging','--disable-background-networking','--window-size=1400,950']});
  const cdp=await ctx.browser().newBrowserCDPSession();
  const {id}=await cdp.send('Extensions.loadUnpacked',{path:dir});
  await ctx.route('**/*',r=>r.request().url()===url?r.fulfill({contentType:'text/html; charset=utf-8',body:fixture}):r.abort());
  const page=await ctx.newPage();await page.goto(url);
  const original=await page.locator('main').innerHTML();
  const check=async expected=>assert.deepEqual(await page.locator('article[id]:visible').evaluateAll(nodes=>nodes.map(x=>x.id)),expected);
  let ui=await open(cdp,id,page);
  const lang='document.documentElement.lang';
  assert.equal(await ui.run(lang),'en');
  assert.equal(await ui.run('document.querySelectorAll("article[data-status=match]").length'),3);
  assert.deepEqual(await ui.run('Array.from(document.querySelectorAll("article.match .author"),e=>e.textContent)'),['@lake','@ferry','@news@lake.example']);
  assert.equal(await page.locator('main').innerHTML(),original);
  await ui.hit('#zh');assert.equal(await ui.run(lang),'zh-CN');
  await ui.hit('article[data-status=match] .protect');
  await ui.hit('#auto');assert.equal(await ui.run('document.querySelector("#apply").disabled'),true);
  await ui.hit('#auto');await ui.hit('#apply');await check(['a','c','d','e']);
  await ui.close();ui=await open(cdp,id,page);
  assert.equal(await ui.run(lang),'zh-CN');await ui.hit('#restore');await check(['a','b','c','d','e','f']);

  assert.equal(await page.locator('main').innerHTML(),original);
  await ui.hit('#en');await ui.hit('article[data-status=safe] .protect');
  await page.locator('#a .badge').evaluate(n=>n.textContent='Editor');
  await ui.hit('#apply');await check(['a','b','c','d','e','f']);
  assert.ok(await ui.run('document.querySelector("#notice").textContent.includes("changed")'));
  await ui.hit('#scan');await ui.hit('#apply');await check(['a','c','d','e']);
  await ui.hit('#restore');await ui.close();
  // Only a painted text label belongs to the author. Ignore clipped, transparent and quoted labels.
  await page.locator('main').evaluate(node=>{
   node.innerHTML='<article id="nested"><header><b class="handle">@junco</b><span class="badge"><strong>Bot</strong></span></header><p>News</p></article>'+
    '<article id="fade"><header><b class="handle">@fade</b><span style="color:transparent" class="badge">Bot</span></header></article>'+
    '<article id="clip"><header><b class="handle">@hide</b><span class="badge" style="display:inline-block;width:0;overflow:hidden">Automated</span></header></article>'+
    '<article id="other"><header><b class="handle">@fern</b><span class="badge" title="Bot">Verified</span></header><article><header><b class="handle">@nested</b><span class="badge">Bot</span></header></article></article>';
  });
  ui=await open(cdp,id,page);
  assert.deepEqual(await ui.run('Array.from(document.querySelectorAll("article.match .author"),e=>e.textContent)'),['@junco']);
  assert.ok(await ui.run('document.documentElement.scrollWidth<=innerWidth+1'),'popup horizontal overflow');
  await ui.hit('#apply');await check(['fade','clip','other']);
  await ui.hit('#restore');await check(['nested','fade','clip','other']);
  // Common plain author links and explicit author spans. Ambiguous bylines stay untouched.
  await ui.close();
  await page.locator('main').evaluate(node=>{
   node.innerHTML='<article id="link"><header><a href="/@tide">@tide</a><span class="badge">Bot</span></header></article>'+
    '<article id="by"><header><span class="author">@hill</span><span class="badge">Automated</span></header></article>'+
    '<article id="pair"><header><span class="handle">@one</span><span class="handle">@two</span><span class="badge">Bot</span></header></article>'+
    '<article id="body"><header><span>@sky</span></header><div class="post-body"><span class="badge">Bot</span></div></article>';
  });
  ui=await open(cdp,id,page);
  assert.deepEqual(await ui.run('Array.from(document.querySelectorAll("article.match .author"),e=>e.textContent)'),['@tide','@hill']);
  await ui.hit('#apply');await check(['pair','body']);await ui.hit('#restore');
  await ui.run("localStorage.setItem('junco.lang','invalid')");
  await ui.close();
  await page.locator('main').evaluate(n=>n.replaceChildren());
  ui=await open(cdp,id,page);
  assert.equal(await ui.run(lang),'en');
  assert.ok(await ui.run('!document.querySelector("#empty").hidden && document.querySelector("#apply").disabled'));
  await ui.run("void Object.defineProperty(window,'localStorage',{get(){throw Error('unavailable')}})");
  await ui.hit('#zh');assert.equal(await ui.run(lang),'zh-CN');
  assert.ok(await ui.run('!document.querySelector("#memory").hidden'));
  await ui.hit('#en');assert.equal(await ui.run(lang),'en');
  await ui.close();
  await page.goto('chrome://version/');
  ui=await open(cdp,id,page);
  assert.ok(await ui.run('document.querySelector("#apply").disabled && document.querySelector("#notice").textContent.length>0'));
  await ui.close();
  console.log('PASS MV3',channel,ctx.browser().version(),'real action, visibility, rules, protection, reopen/restore, changed DOM, restricted page');
 }finally{
  if(ctx)await ctx.close();
  fs.rmSync(profile,{recursive:true,force:true,maxRetries:5,retryDelay:300});
 }
}
main().catch(e=>{console.error(e);process.exitCode=1});
