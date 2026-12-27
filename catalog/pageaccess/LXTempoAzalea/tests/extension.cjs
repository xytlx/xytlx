const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const axePath=process.env.AXE_FILE||process.env.AXE_PATH;
const folder=path.resolve(process.argv[2]||'extension'), channel=process.argv[3]||'chrome';
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(fn,what){
  const deadline=Date.now()+8000;
  while(Date.now()<deadline){
    const v=await fn();
    if(v)return v;
    await pause(45);
  }
  throw Error('Waiting for '+what);
}
// Toolbar surfaces are separate DevTools targets. Route each reply to its own request.
async function attach(bus,targetId){
  const {sessionId}=await bus.send('Target.attachToTarget',{targetId});
  const inbox=new Map(); let seq=0;
  function onReply(e){
    if(e.sessionId!==sessionId)return;
    const msg=JSON.parse(e.message);
    if(inbox.has(msg.id))inbox.get(msg.id)(msg);
  }
  bus.on('Target.receivedMessageFromTarget',onReply);
  async function request(method,params={}){
    const id=++seq;
    let timer;
    try{
      const response=new Promise((resolve,reject)=>{
        inbox.set(id,resolve);
        timer=setTimeout(()=>reject(Error(method)),6000);
      });
      await bus.send('Target.sendMessageToTarget',{sessionId,message:JSON.stringify({id,method,params})});
      const msg=await response;
      if(msg.error)throw Error(msg.error.message);
      return msg.result;
    }finally{clearTimeout(timer);inbox.delete(id)}
  }
  async function read(expression){
    const result=await request('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
    if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description||expression);
    return result.result.value;
  }
  const el=s=>'document.querySelector('+JSON.stringify(s)+')';
  async function click(s){
    await read(el(s)+'.click()');
  }
  const wait=s=>until(()=>read(s),s);
  const key=type=>request('Input.dispatchKeyEvent',{type,key:' ',code:'Space',windowsVirtualKeyCode:32});
  async function close(){
    bus.off('Target.receivedMessageFromTarget',onReply);
    await bus.send('Target.closeTarget',{targetId});
    await until(async()=>!(await bus.send('Target.getTargets')).targetInfos.some(t=>t.targetId===targetId),'popup close');
  }
  return {click,wait,read,key,close,request};
}
async function run(){
  assert.ok(fs.existsSync(path.join(folder,'manifest.json')),'missing unpacked extension');
  const m=JSON.parse(fs.readFileSync(path.join(folder,'manifest.json')));
  assert.equal(m.name,'LXTempoAzalea');
  assert.deepEqual(m.permissions.sort(),['activeTab','scripting']);
  assert.equal(m.manifest_version,3);
  assert.ok(!m.background&&!m.host_permissions&&!m.content_scripts&&!m.commands);
  const context=await chromium.launchPersistentContext(fs.mkdtempSync(path.join(require('node:os').tmpdir(),'tempo-')),{
    channel,viewport:null,headless:true,offline:true,locale:'zh-CN',ignoreDefaultArgs:['--disable-extensions'],
    args:['--force-device-scale-factor=2','--window-size=2400,1800','--screen-info={2400x1800}','--enable-extensions','--enable-unsafe-extension-debugging']
  });
  try{
    const browser=context.browser();
    console.log(channel,browser.version());
    const bus=await browser.newBrowserCDPSession();
    const {id}=await bus.send('Extensions.loadUnpacked',{path:folder});
    const sample=fs.readFileSync(path.join(__dirname,'../studio/dusk.webm')).toString('base64');
    const wav=require('./signal.cjs')().toString('base64');
    const unexpected=[];
    await context.route(/^https?:/,r=>{
      const url=new URL(r.request().url());
      if(!['fixture.invalid','embed.invalid'].includes(url.hostname)){unexpected.push('network');return r.abort()}
      const body=url.pathname==='/empty'?'<p>Empty</p>':url.pathname==='/embed'?'<iframe src="https://embed.invalid/media"></iframe>':
        '<audio controls src="data:audio/wav;base64,'+wav+'"></audio><video muted controls src="data:video/webm;base64,'+sample+'"></video>';
      return r.fulfill({contentType:'text/html',body});
    });
    const other=context.pages()[0], tab=await context.newPage();
    tab.setDefaultTimeout(6000);
    await other.goto('https://fixture.invalid/other');
    await tab.goto('https://fixture.invalid/watch');
    await tab.bringToFront();
    await tab.waitForFunction(()=>document.querySelector('video').readyState>=2);
    const rates=p=>p.evaluate(()=>[...document.querySelectorAll('audio,video')].map(v=>v.playbackRate));
    const rate=n=>tab.waitForFunction(n=>document.querySelector('video').playbackRate===n,n);
    const targets=async filter=>(await bus.send('Target.getTargets',filter)).targetInfos;
    async function open(){
      const t=(await targets({filter:[{type:'tab'}]})).find(x=>x.url===tab.url());
      await bus.send('Extensions.triggerAction',{id,targetId:t.targetId});
      const popup=await until(async()=>(await targets()).find(x=>x.url==='chrome-extension://'+id+'/popup.html'),'toolbar');
      const ui=await attach(bus,popup.targetId);
      await ui.wait('!!document.querySelector("#players")');
      return ui;
    }
    await tab.evaluate(()=>document.querySelector('video').playbackRate=1.125);
    assert.deepEqual(await rates(tab),[1,1.125]);
    let u=await open();
    const choose=async i=>{
      await u.wait('players.options.length >= '+(i+1));
      await u.read('players.selectedIndex='+i+';players.dispatchEvent(new Event("change"))');
      await u.wait('!plus.disabled');
    };
    await choose(0);
    await u.click('[data-rate="0.75"]');
    await tab.waitForFunction(()=>document.querySelector('audio').playbackRate===.75);
    assert.deepEqual(await rates(tab),[.75,1.125]);
    await u.click('#reset');
    await tab.waitForFunction(()=>document.querySelector('audio').playbackRate===1);
    await choose(1);
    assert.equal(await u.read('document.documentElement.lang'),'en');
    assert.match(await u.read('players.selectedOptions[0].textContent'),/0:18/);
    if(axePath){
      await u.read(fs.readFileSync(axePath,'utf8')+'\n;void 0;');
      const violations=await u.read('axe.run().then(report=>report.violations.map(item=>[item.id,item.nodes.map(n=>n.target)]))');
      assert.deepEqual(violations,[]);
      console.log('PASS toolbar axe');
    }
    await u.click('[data-rate="1.5"]');await rate(1.5);
    await u.click('#plus');await rate(1.55);
    await u.click('#pitch');
    await tab.waitForFunction(()=>!document.querySelector('video').preservesPitch);
    assert.deepEqual(await rates(tab),[1,1.55]);
    assert.deepEqual(await rates(other),[1,1]);
    assert.ok(await tab.evaluate(()=>[...document.querySelectorAll('audio,video')].every(v=>v.paused)));
    await u.read('hold.focus()');await u.key('keyDown');await rate(2);
    await u.wait('hold.getAttribute("aria-pressed")==="true" && document.querySelector("#actual").textContent.includes("2.00")');
    const size=await u.read('[document.body.scrollWidth,document.body.scrollHeight]');
    console.log('Popup',size);
    assert.ok(size[0]<=500 && size[1]<=600);
    if(process.env.TEMPO_CAPTURE){
      assert.deepEqual(await u.read('[innerWidth,innerHeight,devicePixelRatio]'),[...size,2]);
      await u.read('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))');
      const {data}=await u.request('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width:size[0],height:size[1],scale:1}});
      fs.writeFileSync(path.join(process.env.TEMPO_CAPTURE,'action.png'),Buffer.from(data,'base64'));
    }
    await u.key('keyUp');await rate(1.55);
    await u.wait('!plus.disabled');
    const at=await u.read('(()=>{const b=hold.getBoundingClientRect();return {x:b.x+10,y:b.y+10}})()');
    await u.request('Input.dispatchMouseEvent',{...at,type:'mousePressed',button:'left',buttons:1,clickCount:1});
    await rate(2);
    await u.request('Input.dispatchMouseEvent',{type:'mouseReleased',x:3,y:3,button:'left',buttons:0,clickCount:1});
    await rate(1.55);
    await u.read('hold.focus()');
    await u.key('keyDown');await rate(2);
    await u.read('window.dispatchEvent(new Event("blur"))');await rate(1.55);await u.key('keyUp');
    await u.click('#zh');await u.wait('document.documentElement.lang==="zh-CN"');
    await u.read('hold.focus()'); await u.key('keyDown');await rate(2);await u.close();await rate(1.55);
    u=await open();await choose(1);
    assert.equal(await u.read('document.documentElement.lang'),'zh-CN');
    await u.click('#reset');await rate(1.125);
    assert.ok(await tab.evaluate(()=>document.querySelector('video').preservesPitch));
    await u.read('localStorage.setItem("LXTempoAzalea.lang","zz")');
    await tab.evaluate(()=>{const v=document.querySelector('video');v.addEventListener('ratechange',()=>{if(v.playbackRate!==1)v.playbackRate=1})});
    await u.click('[data-rate="1.5"]');await rate(1);
    await u.wait('message.textContent.includes("网页")');
    await tab.evaluate(()=>{const v=document.querySelector('video');v.replaceWith(v.cloneNode(true))});
    await u.wait('plus.disabled && message.textContent.includes("更换")');
    await u.click('#rescan'); await choose(1);
    await u.click('#plus');await rate(1.05);
    await tab.evaluate(async()=>{const v=document.querySelector('video');v.currentTime=0;await v.play()});
    await u.click('[data-rate="1.25"]');await rate(1.25);
    await tab.waitForFunction(()=>document.querySelector('video').currentTime>.2);
    await u.read('boost.value="3";hold.focus()');
    await u.key('keyDown');await rate(3);
    await choose(0);await rate(1.25);
    await u.key('keyUp');
    await tab.evaluate(()=>{const v=document.querySelector('video');v.pause();v.srcObject=document.createElement('canvas').captureStream(1)});
    await u.read('players.selectedIndex=1;players.dispatchEvent(new Event("change"))');
    await u.wait('plus.disabled && message.textContent.includes("直播")');
    await u.close();
    await tab.goto('https://fixture.invalid/empty');u=await open();
    await u.wait('message.textContent.includes("No player") && plus.disabled');
    assert.equal(await u.read('document.documentElement.lang'),'en');
    await u.read('void Object.defineProperty(window,"localStorage",{get(){throw Error("no storage")}})');
    await u.click('#zh');await u.wait('document.documentElement.lang==="zh-CN"');await u.close();
    await tab.goto('https://fixture.invalid/embed');u=await open();
    await u.wait('message.textContent.includes("frame") && plus.disabled');await u.close();
    await tab.goto('chrome://version/');u=await open();
    await u.wait('message.textContent.includes("restricted") && plus.disabled');
    await u.close();
    assert.deepEqual(await rates(other),[1,1]);assert.deepEqual(unexpected,[]);
    console.log('PASS original MV3, toolbar, isolation, exact reset, hold, disconnect, lock, replacement, recovery, locale, no media, frame, restricted page');
  }finally{await context.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
