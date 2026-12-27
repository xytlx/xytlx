const fs = require('node:fs');
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');
const folder = path.resolve(process.argv[2] || 'extension');
const channel = process.argv[3] || 'chrome';

async function poll(check, detail){
  const end=Date.now()+10000;
  do {
    const value=await check();
    if(value)return value;
    await new Promise(resolve=>setTimeout(resolve,40));
  } while(Date.now()<end);
  throw new Error('Timed out waiting for '+detail);
}
// Address the action's actual popup through a nested protocol session.
async function attach(client, targetId) {
  const {sessionId}=await client.send('Target.attachToTarget',{targetId});
  let next=0;
  async function send(method,params){
    const id=++next;
    return new Promise((resolve,reject)=>{
      const finish = (error,result)=>{
        clearTimeout(timer);
        client.off('Target.receivedMessageFromTarget',receive);
        if(error)reject(error);else resolve(result);
      };
      function receive(event){
        if(event.sessionId!==sessionId)return;
        const data=JSON.parse(event.message);
        if(data.id===id)finish(data.error,data.result);
      }
      const timer=setTimeout(()=>finish(new Error(method)),7000);
      client.on('Target.receivedMessageFromTarget',receive);
      client.send('Target.sendMessageToTarget',{sessionId,message:JSON.stringify({method,params,id})}).catch(finish);
    });
  }
  async function read(expression){
    const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
    if(r.exceptionDetails)throw Error(r.exceptionDetails.text+' '+r.exceptionDetails.exception?.description);
    return r.result.value;
  }
  const ready=()=>poll(()=>read('document.body?.dataset.ready==="yes"'),'ready');
  await ready();
  return {read,async click(id){
    await read('document.getElementById("'+id+'").click()');
    await ready();
  },async close(){
    await client.send('Target.closeTarget',{targetId});
    await poll(async()=>!(await client.send('Target.getTargets')).targetInfos.some(t=>t.targetId===targetId),'popup to close');
  }};
}

async function run(){
  const file=path.join(folder,'manifest.json');
  assert.ok(fs.existsSync(file),'Unpacked extension is absent');
  const manifest=JSON.parse(fs.readFileSync(file,'utf8'));
  assert.deepEqual(manifest.permissions.sort(),['activeTab','scripting']);
  assert.equal(manifest.manifest_version,3);
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'kalmia-'));
  const ctx=await chromium.launchPersistentContext(profile,{
    channel,headless:true,offline:true,locale:'zh-CN',viewport:{width:1440,height:900},
    ignoreDefaultArgs:['--disable-extensions'],args:['--enable-extensions','--enable-unsafe-extension-debugging']
  });
  try{
    const browser=ctx.browser(), cdp=await browser.newBrowserCDPSession();
    console.log(channel,browser.version());
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:folder});
    await ctx.route('https://paper.invalid/**',route=>route.fulfill({contentType:'text/html; charset=utf-8',body:require('./fixture.cjs')}));
    const other=ctx.pages()[0];
    await other.goto('https://paper.invalid/other');
    const page=await ctx.newPage();
    await page.goto('https://paper.invalid/test');
    const original=await other.locator('body').innerHTML();
    const main=await page.locator('main').innerHTML();
    await page.evaluate(()=>{
      window.changes=0;
      for(const e of ['submit','input','change'])document.addEventListener(e,()=>window.changes++);
    });
    async function open(){
      const tabs=(await cdp.send('Target.getTargets',{filter:[{type:'tab'}]})).targetInfos;
      const tab=tabs.find(t=>t.url===page.url());
      assert.ok(tab,'active test tab');
      await cdp.send('Extensions.triggerAction',{id,targetId:tab.targetId});
      const target=await poll(async()=>(await cdp.send('Target.getTargets')).targetInfos.find(
        t=>t.url==='chrome-extension://'+id+'/popup.html'),'popup');
      const popup=await attach(cdp,target.targetId);
      assert.ok(await popup.read('document.body.scrollHeight<600 && document.body.scrollWidth<=420'));
      return popup;
    }
    const select=async (a,b=a)=>page.evaluate(([a,b])=>{
      document.activeElement.blur();
      const first=document.getElementById(a),last=document.getElementById(b);
      first.scrollIntoView({block:'nearest'});
      getSelection().setBaseAndExtent(first,0,last,last.childNodes.length);
    },[a,b]);
    const dir=key=>page.getAttribute('#'+key,'dir');
    const inspect=ui=>ui.read('document.body.dataset.state');
    const selection=()=>page.evaluate(()=>{
      const s=getSelection();
      return [s.anchorNode?.nodeName,s.anchorOffset,s.focusNode?.nodeName,s.focusOffset,s.toString()];
    });
    const input=key=>page.locator('#'+key).evaluate(el=>[el.selectionStart,el.selectionEnd,el.selectionDirection,el.value,el.getAttribute('style')]);
    let ui=await open();
    assert.equal(await ui.read('document.documentElement.lang'),'en');
    assert.equal(await inspect(ui),'empty');
    assert.match(await ui.read("document.querySelector('#status').textContent"),/paragraph/);
    assert.equal(await ui.read('localStorage.length'),0);
    await ui.close();
    await select('second');
    const before=await selection();
    ui=await open();
    await ui.click('rtl');
    assert.equal(await dir('second'),'rtl');
    assert.equal(await page.locator('#second').evaluate(el=>getComputedStyle(el).direction),'rtl');
    assert.deepEqual(await selection(),before);
    assert.equal(await dir('third'),null);
    assert.equal(await dir('first'),'LTR');
    if(process.env.CAPTURE_DIR)await page.screenshot({caret:'initial',path:path.join(process.env.CAPTURE_DIR,'action.png')});
    await ui.click('zh');
    assert.equal(await ui.read('document.documentElement.lang'),'zh-CN');
    assert.equal(await ui.read('document.querySelector("#rtl").ariaPressed'),'true');
    await ui.close();
    await select('first');
    ui=await open();
    assert.equal(await ui.read('document.documentElement.lang'),'zh-CN');
    await ui.click('auto');
    assert.equal(await dir('first'),'auto');
    await ui.click('rtl');await ui.click('restore');
    assert.equal(await dir('first'),'LTR');
    assert.equal(await dir('second'),'rtl');
    await ui.click('en');await ui.close();
    for(const key of ['note','plain']){
      await page.locator('#'+key).evaluate(el=>{el.focus();el.setSelectionRange(1,5,'backward')});
      const was=await input(key);
      ui=await open();await ui.click('rtl');
      assert.equal(await dir(key),'rtl');
      assert.deepEqual(await input(key),was);
      await ui.close();
      await page.locator('#'+key).evaluate(el=>el.setSelectionRange(3,3));
      const caret=await input(key);
      ui=await open();await ui.click('ltr');
      assert.deepEqual(await input(key),caret);assert.equal(await dir(key),'ltr');
      await ui.close();
    }
    await page.locator('#edit').focus();
    await page.evaluate(()=>getSelection().setBaseAndExtent(document.querySelector('#edit').firstChild,7,document.querySelector('#edit').firstChild,2));
    const range=await selection();
    ui=await open();await ui.click('rtl');
    assert.equal(await dir('edit'),'rtl');assert.deepEqual(await selection(),range);
    await ui.click('all');await ui.close();
    assert.equal(await page.locator('main').innerHTML(),main);
    assert.equal(await page.evaluate(()=>window.changes),0);
    assert.equal(await other.locator('body').innerHTML(),original);
    await select('third');ui=await open();
    await ui.click('auto');
    assert.equal(await dir('third'),'auto');
    await page.locator('#third').evaluate(el=>el.setAttribute('dir','ltr'));
    await ui.click('all');
    assert.equal(await dir('third'),'ltr','preserve page edits');
    await ui.close();
    await page.locator('#third').evaluate(el=>el.removeAttribute('dir'));
    await select('first','second');
    ui=await open();assert.equal(await inspect(ui),'blocked');await ui.close();
    for(const key of ['secret','payment','cvv','ccnum','pin','compose','login','code','concealed','aria','private','hidden','iframe']){
      await page.evaluate(()=>{document.activeElement.blur();getSelection().removeAllRanges()});
      if(!['concealed','hidden'].includes(key))await page.locator(key==='iframe'?'iframe':'#'+key).scrollIntoViewIfNeeded();
      if(key==='iframe')await page.frameLocator('iframe').locator('textarea').focus();
      else if(['secret','payment','cvv','ccnum','pin','compose','login'].includes(key))await page.locator('#'+key).focus();
      else await select(key);
      ui=await open();
      assert.ok(['blocked','empty'].includes(await inspect(ui)),key);
      assert.ok(await ui.read('document.querySelector("#rtl").disabled'));
      await ui.close();
    }
    assert.equal(await page.locator('main').innerHTML(),main);
    await select('forced');ui=await open();await ui.click('rtl');
    assert.equal(await inspect(ui),'overridden');
    await ui.click('restore');assert.equal(await page.locator('main').innerHTML(),main);
    await ui.read("localStorage.setItem('kalmia.language','bad')");await ui.close();
    await select('first');ui=await open();
    assert.equal(await ui.read('document.documentElement.lang'),'en');
    await ui.read("void Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}})");
    await ui.click('zh');assert.equal(await ui.read('document.documentElement.lang'),'zh-CN');
    await ui.click('rtl');assert.equal(await dir('first'),'rtl');await ui.close();
    await page.reload(); assert.equal(await dir('first'),'LTR');
    await page.goto('chrome://version/');
    ui=await open();
    assert.match(await ui.read("document.querySelector('#status').textContent"),/HTTPS/);
    assert.equal(await inspect(ui),'restricted');assert.ok(await ui.read('document.querySelector("#rtl").disabled'));
    await ui.close();
    assert.equal(await other.locator('body').innerHTML(),original);
    console.log('PASS toolbar, language, focus, selection, isolation, guards, CSS, reset, restricted page');
  }finally{await ctx.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1});
