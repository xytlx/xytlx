'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const {setTimeout: delay} = require('node:timers/promises');
const directory = path.resolve(process.argv[2] || 'extension');
const channel = process.argv[3] || 'chrome';
const manifest = JSON.parse(fs.readFileSync(path.join(directory,'manifest.json')));
assert.equal(manifest.manifest_version,3);
assert.deepEqual(manifest.permissions,['activeTab']);
for (const name of ['background','content_scripts','host_permissions','optional_permissions','commands']) {
  assert.ok(!manifest[name]);
}
const profile = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'quince-popup-'));
async function waitFor(task,description) {
  const end = Date.now()+10000;
  do {
    const value = await task();
    if (value) return value;
    await delay(60);
  } while (Date.now()<end);
  throw Error('Timeout: '+description);
}
async function trigger(cdp,id,page) {
  await page.bringToFront();
  const tabs = await cdp.send('Target.getTargets',{filter:[{type:'tab'}]});
  const tab = tabs.targetInfos.find(info=>info.url===page.url());
  assert.ok(tab, 'active synthetic tab');
  await cdp.send('Extensions.triggerAction',{id,targetId:tab.targetId});
  const popup = await waitFor(async()=>{
    const all = await cdp.send('Target.getTargets');
    return all.targetInfos.find(t=>t.url==='chrome-extension://'+id+'/popup.html');
  },'toolbar action');
  const {sessionId} = await cdp.send('Target.attachToTarget',{targetId:popup.targetId});
  let serial = 0;
  function request(method,params={}) {
    const ticket = ++serial;
    return new Promise((resolve,reject)=>{
      const timeout = setTimeout(()=>finish(new Error('No response: '+method)),10000);
      function finish(error,value) {
        clearTimeout(timeout);
        cdp.off('Target.receivedMessageFromTarget',onMessage);
        if (error) reject(error); else resolve(value);
      }
      function onMessage(msg) {
        if (msg.sessionId!==sessionId) return;
        const data = JSON.parse(msg.message);
        if (data.id===ticket) finish(data.error && Error(data.error.message),data.result);
      }
      cdp.on('Target.receivedMessageFromTarget',onMessage);
      const message=JSON.stringify({id:ticket,method,params});
      cdp.send('Target.sendMessageToTarget',{sessionId,message}).catch(finish);
    });
  }
  async function read(expression) {
    const result=await request('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
    assert.ok(!result.exceptionDetails,result.exceptionDetails?.text);
    return result.result.value;
  }
  async function click(selector) {
    const point=await read('(()=>{const el=document.querySelector('+JSON.stringify(selector)+'); el.scrollIntoView({block:"nearest"}); const b=el.getBoundingClientRect();return {x:b.left+b.width/2,y:b.top+b.height/2}})()');
    for (const type of ['mousePressed','mouseReleased']) {
      await request('Input.dispatchMouseEvent',{type,button:'left',clickCount:1,...point});
    }
  }
  async function close() {
    await cdp.send('Target.closeTarget',{targetId:popup.targetId});
    await waitFor(async()=>!(await cdp.send('Target.getTargets')).targetInfos.some(t=>t.targetId===popup.targetId),'dismiss');
  }
  await waitFor(()=>read('document.readyState==="complete" && document.querySelector("#preview")?.textContent'),'popup loaded');
  return {request,read,click,close};
}
async function run() {
  const context = await chromium.launchPersistentContext(profile,{
    channel,headless:true,locale:'zh-CN',offline:true,
    ignoreDefaultArgs:['--disable-extensions'],
    args:['--enable-extensions','--enable-unsafe-extension-debugging']
  });
  try {
    console.log('MV3',channel,context.browser().version());
    const cdp = await context.browser().newBrowserCDPSession();
    const {id} = await cdp.send('Extensions.loadUnpacked',{path:directory});
    const requests=[];
    await context.route(/^https?:/, route=>{
      const u=new URL(route.request().url());
      if (!['fruit.example','other.example'].includes(u.hostname) || !route.request().isNavigationRequest()) {
        requests.push(u.hostname);
        return route.abort();
      }
      return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Test</title><p>Untouched fixture</p><textarea></textarea>'});
    });
    const other=context.pages()[0];
    await other.goto('https://other.example/stock?utm_medium=keep');
    const main=await context.newPage();
    const raw='https://fruit.example/guide?variety=gold&utm_source=orchard&tag=pear+jam&tag=fall&fbclid=demo#steps';
    await main.goto(raw);
    const before=await Promise.all([main.content(),other.content()]);
    const ui=await trigger(cdp,id,main);
    const read=ui.read;
    console.log('popup dimensions',await read('[innerWidth,innerHeight,document.body.scrollWidth,document.body.scrollHeight]'));
    assert.equal(await read('document.documentElement.lang'),'en');
    assert.match(await read('document.title'),/LXStripQuince/);
    assert.equal(await read('document.getElementById("original").textContent'),raw);
    assert.equal(await read('document.getElementById("preview").textContent'),'https://fruit.example/guide?variety=gold&tag=pear+jam&tag=fall#steps');
    assert.equal(await read('document.getElementById("copy").disabled'),true);
    await ui.click('[data-field="1"]');
    const expected=raw.replace('&fbclid=demo','');
    assert.equal(await read('document.getElementById("preview").textContent'),expected);
    await ui.click('#confirm');
    await ui.click('#copy');
    await waitFor(()=>read('document.getElementById("copyLabel").textContent==="Link copied" || document.getElementById("feedback").textContent'),'clipboard result');
    assert.equal(await read('document.getElementById("feedback").textContent'),'');
    if (process.env.QUINCE_SHOTS) {
      const {data}=await ui.request('Page.captureScreenshot',{format:'png',fromSurface:true});
      fs.writeFileSync(path.join(process.env.QUINCE_SHOTS,'action.png'),Buffer.from(data,'base64'));
    }
    await ui.click('#zh');
    assert.equal(await read('document.documentElement.lang'),'zh-CN');
    assert.equal(await read('document.getElementById("preview").textContent'),expected);
    assert.equal(await read('document.getElementById("confirm").checked'),true);
    await ui.click('#reset');
    assert.equal(await read('document.getElementById("copy").disabled'),true);
    assert.equal(await read('localStorage.length'),1);
    await ui.close();
    assert.deepEqual(await Promise.all([main.content(),other.content()]),before);
    assert.equal(main.url(),raw);
    assert.equal(other.url(),'https://other.example/stock?utm_medium=keep');
    await main.locator('textarea').focus();
    await main.keyboard.press(process.platform==='darwin'?'Meta+v':'Control+v');
    assert.equal(await main.locator('textarea').inputValue(),expected);
    await main.goto('https://fruit.example/public?signature=demo&utm_medium=news');
    const signed=await trigger(cdp,id,main);
    assert.equal(await signed.read('document.documentElement.lang'),'zh-CN');
    assert.match(await signed.read('document.getElementById("problem").textContent'),/签名/);
    assert.ok(await signed.read('document.getElementById("confirm").disabled && document.getElementById("copy").disabled'));
    assert.equal(await signed.read('document.body.innerText.includes("signature=demo")'),false);
    await signed.click('#en');
    await signed.close();
    await main.goto('about:blank');
    const restricted=await trigger(cdp,id,main);
    assert.match(await restricted.read('document.getElementById("problem").textContent'),/unavailable/);
    assert.equal(await restricted.read('document.getElementById("copy").disabled'),true);
    await restricted.read('localStorage.setItem("LXStripQuince.language","invalid")');
    await restricted.close();
    await main.goto('https://fruit.example/back?utm_medium=demo&name=%2f+%2F#y');
    const recovered=await trigger(cdp,id,main);
    assert.equal(await recovered.read('document.documentElement.lang'),'en');
    assert.equal(await recovered.read('document.getElementById("preview").textContent'),'https://fruit.example/back?name=%2f+%2F#y');
    await recovered.read('Object.defineProperty(window,"localStorage",{get(){throw Error("storage unavailable")}});true');
    await recovered.click('#zh');
    assert.equal(await recovered.read('document.documentElement.lang'),'zh-CN');
    assert.equal(await recovered.read('document.getElementById("preview").textContent'),'https://fruit.example/back?name=%2f+%2F#y');
    await recovered.click('#en');
    assert.equal(await recovered.read('document.documentElement.lang'),'en');
    await recovered.close();
    assert.deepEqual(requests,[]);
    console.log('PASS toolbar, preview, restore, approval, native paste, language, signatures, restricted page, recovery, isolation');
  } finally { await context.close(); }
}
run().catch(err=>{console.error(err);process.exitCode=1;});
