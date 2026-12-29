const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const os=require('node:os');
const dir=path.resolve(process.argv[2]||'extension');
const channel=process.argv[3]||'chrome';
const base='https://atlas.invalid/field/';
const fixture='<!doctype html><html lang="en"><title>Survey</title><body>'+
  '<section><picture><source srcset="./glacier.svg 1x, ./glacier-large.svg 2x">'+
  '<img width="240" height="160" src="ice.svg" alt="Ice field at dawn"></picture></section>'+
  '<img width="180" height="120" src="ridge.svg" alt="Summit from the east">'+
  '<div style="height:2000px"></div><img src="lake.svg" alt="Crater lake"><img src="data:,x"></body></html>';
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(fn,desc){
  for(let i=0;i<180;i++){const v=await fn();if(v)return v;await pause(65)}
  throw Error('Timeout '+desc);
}
async function openPopup(cdp,page,id){
  const targets=async filter=>(await cdp.send('Target.getTargets',filter)).targetInfos;
  const tab=(await targets({filter:[{type:'tab'}]})).find(t=>t.url===page.url());
  assert.ok(tab);
  await cdp.send('Extensions.triggerAction',{id,targetId:tab.targetId});
  const {targetId}=await until(async()=> (await targets()).find(t=>t.url==='chrome-extension://'+id+'/popup.html'),'popup');
  const {sessionId}=await cdp.send('Target.attachToTarget',{targetId});
  let seq=0;
  const send=(method,params={})=>new Promise((resolve,reject)=>{
    const n=++seq;
    const done=(error,result)=>{
      clearTimeout(timeout);
      cdp.off('Target.receivedMessageFromTarget',receive);
      if(error)reject(Error(error));else resolve(result);
    };
    function receive(evt){
      if(evt.sessionId!==sessionId)return;
      const msg=JSON.parse(evt.message);
      if(msg.id===n)done(msg.error?.message,msg.result);
    }
    const timeout=setTimeout(()=>done(method+' timed out'),10000);
    cdp.on('Target.receivedMessageFromTarget',receive);
    cdp.send('Target.sendMessageToTarget',{sessionId,message:JSON.stringify({id:n,method,params})}).catch(done);
  });
  async function run(expression){
    const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});
    if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description);
    return r.result.value;
  }
  const wait=exp=>until(()=>run(exp),exp);
  await wait("document.body?.dataset.ready==='yes'");
  const click=async selector=>{
    await run('document.querySelector('+JSON.stringify(selector)+').click()');
    await wait("document.body.getAttribute('aria-busy')!=='true'");
  };
  async function scan(scope){
    await run("document.querySelector('#scope').value="+JSON.stringify(scope));
    await click('#scan');
  }
  async function close(){
    await cdp.send('Target.closeTarget',{targetId});
    await until(async()=>!(await targets()).some(t=>t.targetId===targetId),'close');
  }
  return {run,send,click,scan,wait,close};
}
async function main(){
  const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json')));
  assert.equal(manifest.manifest_version,3);
  assert.deepEqual(manifest.permissions.sort(),['activeTab','scripting']);
  for(const k of ['host_permissions','background','content_scripts','optional_permissions'])assert.ok(!(k in manifest));
  for(const [size,f] of Object.entries(manifest.icons))assert.equal(fs.readFileSync(path.join(dir,f)).readUInt32BE(16),Number(size));
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'yarrow-'));
  const ctx=await chromium.launchPersistentContext(profile,{channel,headless:true,offline:true,locale:'zh-CN',
    ignoreDefaultArgs:['--disable-extensions'],args:['--window-size=1440,1000','--enable-extensions','--enable-unsafe-extension-debugging','--disable-background-networking']});
  try {
    console.log(os.platform(),os.release(),channel,ctx.browser().version());
    const cdp=await ctx.browser().newBrowserCDPSession();
    await cdp.send('Target.setDiscoverTargets',{discover:true});
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:dir});
    const downloads=path.join(profile,'output');
    fs.mkdirSync(downloads);
    await cdp.send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:downloads});
    const requests=[];
    await ctx.route('**/*',route=>{
      const url=route.request().url();
      requests.push(url);
      if(url===base)return route.fulfill({contentType:'text/html',body:fixture});
      if(url.startsWith(base)&&url.endsWith('.svg'))return route.fulfill({contentType:'image/svg+xml',
        body:'<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600"><path d="M0 0h900v600H0z" fill="navy"/></svg>'});
      return route.abort();
    });
    const page=ctx.pages()[0];
    await page.goto(base);
    const actual=await page.locator('img').first().evaluate(e=>e.currentSrc);
    assert.equal(actual,base+'glacier.svg');
    const select=()=>page.evaluate(()=>{
      const r=document.createRange();r.selectNode(document.querySelector('section'));
      getSelection().removeAllRanges();getSelection().addRange(r);
    });
    const open=()=>openPopup(cdp,page,id);
    if(channel==='msedge')await pause(7500);
    await select();
    const initial=requests.length;
    let ui=await open();
    const lang=()=>ui.run('document.documentElement.lang');
    const count=()=>ui.run('document.querySelectorAll(".row").length');
    const list=()=>ui.run('document.querySelector("#list").innerText');
    assert.equal(await lang(),'en');
    assert.equal(await count(),0);
    await ui.scan('selection');
    assert.equal(await count(),4,await list());
    assert.doesNotMatch(await list(),/ridge|lake/);
    assert.match(await list(),/900 × 600/);
    assert.match(await list(),/glacier-large/);
    assert.equal(await ui.run('document.querySelector(".url").textContent'),actual);
    await ui.scan('viewport');
    assert.equal(await count(),6);
    assert.doesNotMatch(await list(),/lake/);
    await ui.click('.pick');
    await ui.wait('innerWidth>=660 && innerHeight>=490');
    await ui.run('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))');
    const [width,height]=await ui.run('[document.body.scrollWidth,document.body.scrollHeight]');
    console.log('popup',width,height);
    assert.ok(width<=800 && height<=600);
    if(process.env.YARROW_SHOTS){
      const snap=await ui.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width,height,scale:2}});
      fs.writeFileSync(path.join(process.env.YARROW_SHOTS,'action.png'),Buffer.from(snap.data,'base64'));
    }
    // Capture the exact value without replacing the user's clipboard in automation.
    await ui.run("Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.captured=text}}});true");
    await ui.click('.copy');
    await ui.wait("document.querySelector('#status').dataset.state==='copied'");
    assert.equal(await ui.run('window.captured'),actual);
    await ui.click('#zh');
    assert.equal(await lang(),'zh-CN');
    assert.equal(await ui.run('document.querySelector(".pick").checked'),true);
    await ui.scan('page');
    assert.equal(await count(),8);
    assert.match(await list(),/lake/);
    assert.doesNotMatch(await list(),/data:,/);
    assert.equal(await ui.run('localStorage.length'),1);
    assert.equal(requests.length,initial);
    await ui.click('.pick');
    await ui.click('#save');
    const output=path.join(downloads,'image-references.json');
    await until(()=>fs.existsSync(output),'download');
    const refs=JSON.parse(fs.readFileSync(output,'utf8')).references;
    assert.equal(refs.length,1);
    assert.equal(refs[0].url,actual);
    assert.deepEqual(refs[0].natural,[900,600]);
    assert.equal(refs[0].kind,'currentSrc');
    console.log('PASS clipboard argument and downloaded extension JSON');
    if((await cdp.send('Target.getTargets')).targetInfos.some(t=>t.url==='chrome-extension://'+id+'/popup.html'))await ui.close();
    await page.evaluate(()=>getSelection().removeAllRanges());
    ui=await open();
    assert.equal(await lang(),'zh-CN');
    await ui.scan('selection');
    await ui.wait("document.querySelector('#status').dataset.state==='selection'");
    await ui.click('#en');
    await ui.run("localStorage.setItem('yarrow.lang','invalid')");
    await ui.close();
    await page.goto('chrome://version/');
    ui=await open();
    assert.equal(await lang(),'en');
    await ui.scan('page');
    await ui.wait("document.querySelector('#status').dataset.state==='restricted'");
    await ui.run("Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}});true");
    await ui.click('#zh');
    assert.equal(await lang(),'zh-CN');
    await ui.close();
    console.log('PASS MV3 real action, currentSrc, picture, three scopes, no extra requests, selection, languages, restricted page');
  } finally {await ctx.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
