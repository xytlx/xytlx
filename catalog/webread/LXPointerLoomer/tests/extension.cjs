const {chromium}=require('playwright');
const path=require('node:path');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const folder=path.resolve(process.argv[2]||'extension');
const channel=process.argv[3]||'chrome';
async function wait(check) {
  for(let i=0;i<100;i++) {
    const v=await check();
    if(v) return v;
    await new Promise(r=>setTimeout(r,50));
  }
  throw Error('Timed out: '+check.toString());
}
async function popup(cdp,id,page) {
  const tabs=(await cdp.send('Target.getTargets',{filter:[{type:'tab'}]})).targetInfos;
  const tab=tabs.find(x=>x.url===page.url());
  assert.ok(tab);
  await cdp.send('Extensions.triggerAction',{id,targetId:tab.targetId});
  const target=await wait(async()=>(await cdp.send('Target.getTargets')).targetInfos.find(t=>t.url==='chrome-extension://'+id+'/popup.html'));
  const {sessionId}=await cdp.send('Target.attachToTarget',{targetId:target.targetId});
  let seq=0;
  async function read(expression) {
    const q=++seq;
    return new Promise((resolve,reject)=>{
      function handle(data) {
        if(data.sessionId!==sessionId) return;
        const m=JSON.parse(data.message);
        if(m.id!==q) return;
        finish();
        if(m.error||m.result.exceptionDetails) reject(Error(JSON.stringify(m)));
        else resolve(m.result.result.value);
      }
      function finish(){clearTimeout(timeout);cdp.off('Target.receivedMessageFromTarget',handle)}
      const timeout=setTimeout(()=>{finish();reject(Error(expression))},4500);
      cdp.on('Target.receivedMessageFromTarget',handle);
      const message=JSON.stringify({id:q,method:'Runtime.evaluate',params:{expression,returnByValue:true,awaitPromise:true}});
      cdp.send('Target.sendMessageToTarget',{sessionId,message}).catch(reject);
    });
  }
  await wait(()=>read('document.body?.dataset.ready'));
  async function command(method,params){
    const msgId=++seq;
    return new Promise((resolve,reject)=>{
      function listen(data){
        if(data.sessionId!==sessionId)return;
        const msg=JSON.parse(data.message);
        if(msg.id!==msgId)return;
        clearTimeout(timeout);
        cdp.off('Target.receivedMessageFromTarget',listen);
        if(msg.error)reject(Error(msg.error.message));else resolve(msg.result);
      }
      const timeout=setTimeout(()=>reject(Error(method+' timed out')),5000);
      cdp.on('Target.receivedMessageFromTarget',listen);
      const message=JSON.stringify({id:msgId,method,params});
      cdp.send('Target.sendMessageToTarget',{sessionId,message}).catch(reject);
    });
  }
  return {read, capture:async()=>(await command('Page.captureScreenshot',{format:'png'})).data,
    enter:async selector=>{
      await read('document.querySelector('+JSON.stringify(selector)+').focus()');
      for(const type of ['keyDown','keyUp']) await command('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:type==='keyDown'?'\r':''});
    },click:selector=>read('document.querySelector('+JSON.stringify(selector)+').click()'),
    close:async()=>{await cdp.send('Target.closeTarget',{targetId:target.targetId});
      await wait(async()=>!(await cdp.send('Target.getTargets')).targetInfos.some(t=>t.targetId===target.targetId))}};
}
async function run() {
  const m=JSON.parse(fs.readFileSync(path.join(folder,'manifest.json')));
  assert.deepEqual(m.permissions.sort(),['activeTab','scripting']);
  assert.equal(m.manifest_version,3);
  for(const key of ['background','content_scripts','host_permissions','externally_connectable']) assert.ok(!m[key]);
  const ctx=await chromium.launchPersistentContext('',{channel,headless:true,offline:true,locale:'zh-CN',
    viewport:{width:1440,height:900},ignoreDefaultArgs:['--disable-extensions'],
    args:['--enable-extensions','--enable-unsafe-extension-debugging']});
  try {
    ctx.setDefaultTimeout(5000);
    const cdp=await ctx.browser().newBrowserCDPSession();
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:folder});
    await ctx.route('https://reading.invalid/**',r=>r.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'sample.html'))}));
    const other=ctx.pages()[0];await other.goto('https://reading.invalid/other');
    const p=await ctx.newPage();await p.goto('https://reading.invalid/main');
    const open=()=>popup(cdp,id,p);
    const y=()=>p.evaluate(()=>scrollY);
    const host='[data-lx-pointer-loom]';
    const finger=async (key,dy,cancel=false)=>{
      await p.mouse.move(420,250); if(key) await p.keyboard.down(key);
      await p.mouse.down();await p.mouse.move(420,250+dy,{steps:10});
      if(cancel) await p.keyboard.press('Escape');
      await p.mouse.up();if(key) await p.keyboard.up(key);
    };
    const original=await p.locator('body').innerHTML();
    let ui=await open();
    const size=await ui.read('[document.body.scrollWidth,document.body.scrollHeight]');
    await ui.read('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))');
    const bounds=await ui.read('[innerWidth,innerHeight,document.querySelector("#export").getBoundingClientRect().bottom]');
    console.log('popup',size,'view and export edge',bounds);
    if(process.env.LOOM_SHOTS) {
      const picture=await ui.capture();
      fs.writeFileSync(path.join(process.env.LOOM_SHOTS,'popup.png'),Buffer.from(picture,'base64'));
    }
    assert.ok(bounds[1]>=bounds[2],'Show the export button without scrolling');
    assert.ok(size[0]<=405 && size[1]<=600);
    assert.equal(await ui.read('localStorage.length'),0);
    assert.equal(await ui.read('document.documentElement.lang'),'en');
    assert.equal(await p.locator(host).count(),0);
    await ui.click('#toggle');
    await p.waitForSelector(host,{state:'attached'});
    await ui.close();
    assert.equal(await other.locator(host).count(),0);
    await finger('Alt',150,true);assert.equal(await y(),0);
    await finger('Alt',24);assert.equal(await y(),0);
    await p.evaluate(()=>{
      document.addEventListener('contextmenu',e=>{window.menu=!e.defaultPrevented});
    });
    await p.mouse.click(225,285,{button:'right'});
    assert.equal(await p.evaluate(()=>window.menu),true);
    const r=await p.locator('#selection').boundingBox();
    await p.mouse.move(r.x+4,r.y+11);await p.mouse.down();
    await p.mouse.move(r.x+200,r.y+11,{steps:10});await p.mouse.up();
    assert.ok(await p.evaluate(()=>getSelection().toString().length>4));
    await p.mouse.click(235,250);
    await p.mouse.move(340,405);await p.keyboard.down('Alt');await p.mouse.down();
    await p.mouse.move(772,405,{steps:34});await p.mouse.move(772,665,{steps:26});
    if(process.env.LOOM_SHOTS) await p.screenshot({path:path.join(process.env.LOOM_SHOTS,'action.png'),caret:'initial'});
    await p.mouse.up();await p.keyboard.up('Alt');
    assert.ok(await y()>900);
    ui=await open();await ui.enter('#run-back');await wait(async()=>await y()===0);
    await ui.click('#zh');await ui.click('#shift');
    await ui.click('#edit-up');await ui.click('#clear');await ui.click('#dir-D');await ui.click('#save');
    assert.match(await ui.read('document.querySelector("#conflict").textContent'),/向下滚动/);
    await ui.click('#clear');await ui.click('#dir-R');await ui.click('#save');
    await ui.read('queue');await ui.close();
    await finger('Alt',160);assert.equal(await y(),0);
    await finger('Shift',160);assert.equal(await y(),720);
    const field=p.locator('#field');
    await field.fill('Synthetic only');
    for(const selector of ['#field','#editable']){
      const box=await p.locator(selector).boundingBox();
      const pos=await y();
      await p.mouse.move(box.x+5,box.y+8);await p.keyboard.down('Shift');await p.mouse.down();
      await p.mouse.move(box.x+5,box.y+115,{steps:6});await p.mouse.up();await p.keyboard.up('Shift');
      assert.equal(await y(),pos);
    }
    assert.equal(await field.inputValue(),'Synthetic only');
    await p.mouse.move(385,350);await p.keyboard.down('Shift');await p.mouse.down();
    await p.mouse.move(590,350,{steps:12});await p.mouse.up();await p.keyboard.up('Shift');
    assert.equal(await y(),0);
    ui=await open();assert.equal(await ui.read('document.documentElement.lang'),'zh-CN');
    assert.equal(await ui.read('document.querySelector("#shift").getAttribute("aria-pressed")'),'true');
    await ui.click('#en');await ui.read('queue');
    await ui.click('#import');
    await ui.read('document.querySelector("#payload").value="invalid"');
    await ui.click('#apply');assert.ok(await ui.read('document.querySelector("#problem").textContent'));
    await ui.read('document.querySelector("#payload").value=JSON.stringify({version:1,modifier:"Alt",threshold:48,map:{up:"U",down:"D",top:"RU",end:"RD",back:"L"}})');
    await ui.click('#apply');await ui.read('queue');
    await ui.close();await finger('Alt',40);assert.equal(await y(),0);
    await finger('Alt',100);assert.equal(await y(),720);
    ui=await open();await ui.click('#run-top');await wait(async()=>await y()===0);
    await ui.click('#toggle');await p.waitForSelector(host,{state:'detached'});await ui.close();
    await finger('Alt',130);assert.equal(await y(),0);
    const result=await p.locator('body').innerHTML();
    if(result!==original) {
      let i=0;while(result[i]===original[i])i++;
      throw Error(JSON.stringify([i,original.slice(i-60,i+90),result.slice(i-60,i+90)]));
    }
    ui=await open();await ui.click('#toggle');await p.waitForSelector(host,{state:'attached'});await ui.close();
    const dock=await p.locator(host).boundingBox();
    await p.mouse.click(dock.x+dock.width-31,dock.y+dock.height/2);
    await p.waitForSelector(host,{state:'detached'});
    ui=await open();await ui.click('#toggle');await p.waitForSelector(host,{state:'attached'});await ui.close();
    await p.reload();assert.equal(await p.locator(host).count(),0);
    await finger('Alt',160);assert.equal(await y(),0);
    await p.goto('about:blank');ui=await open();await ui.click('#toggle');
    await wait(()=>ui.read('document.querySelector("#notice").textContent.length'));
    assert.match(await ui.read('document.querySelector("#notice").textContent'),/regular HTTP/);
    await ui.read('localStorage.setItem("LXPointerLoomer.language","unknown")');
    await ui.close();ui=await open();
    assert.equal(await ui.read('document.documentElement.lang'),'en');
    await ui.read('Object.defineProperty(window,"localStorage",{get(){throw Error("Unavailable")}});true');
    await ui.click('#zh');assert.ok(await ui.read('document.querySelector("#storage").textContent'));
    await ui.click('#en');await ui.close();
    console.log(channel,ctx.browser().version(),'unpacked lifecycle OK');
  } finally {await ctx.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
