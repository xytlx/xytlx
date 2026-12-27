'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]), channel=process.argv[3] || 'chrome';
const shots=process.env.SCREEN_DIR;
const axe=process.env.AXE_JS || process.env.AXE_PATH;
const template = '<!doctype html><meta charset="utf-8"><title>Notes</title>'+
  '<style>body{font:20px/1.5 Georgia;margin:60px;color:#263340;background:#f9f7f0}article,section{background:white;margin:22px 0;padding:25px;max-width:640px}</style>'+
  '<h1>Field observations</h1><article>At the river bend. #River #Water #water #春 <code>#code</code>'+
  '<span hidden>#hidden</span><a href="#local">#jump</a><span style="opacity:0">#opacity</span>'+
  '<textarea>#form</textarea><input type=password value="#secret"><b contenteditable>#edit</b></article>'+
  '<article aria-hidden="true">#ignored</article><section role="article">Moss on the bank. #River #Moss #春</section>'+
  '<article>Rain in the valley. #Water #Forest #Moss</article>'+
  '<article>Walking in the mist. #石头 #Forest #River</article><p id="pick">Only these words #Selection</p>'+
  '<iframe srcdoc="<article>#frame</article>"></iframe><div style="height:1500px"></div>'+
  '<article id="end">Evening light. #River #Water #春</article>';
async function wait(fn,desc) {
  const end=Date.now()+8000;
  do {
    const value=await fn();
    if(value) return value;
    await new Promise(resolve=>setTimeout(resolve,60));
  } while(Date.now()<end);
  throw Error('Not observed: '+desc);
}
async function run(){
  const manifest=path.join(root,'manifest.json');
  assert.ok(fs.existsSync(manifest),'unpacked MV3 manifest required');
  const m=JSON.parse(fs.readFileSync(manifest));
  assert.equal(m.manifest_version,3);
  assert.deepEqual(m.permissions.sort(),['activeTab','scripting']);
  for(const k of ['content_scripts','host_permissions','background','content_security_policy','commands']) assert.ok(!m[k]);
  const ctx=await chromium.launchPersistentContext(fs.mkdtempSync(path.join(require('node:os').tmpdir(),'topics-')),{
    channel,headless:true,offline:true,locale:'zh-CN',viewport:{width:1440,height:900},
    ignoreDefaultArgs:['--disable-extensions'],args:['--enable-extensions','--enable-unsafe-extension-debugging']
  });
  try{
    console.log(channel,ctx.browser().version());
    const cdp=await ctx.browser().newBrowserCDPSession();
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:root});
    const endpoint='chrome-extension://'+id+'/'+m.action.default_popup;
    const targets=async filter=>(await cdp.send('Target.getTargets',filter?{filter:[{type:filter}]}:{})).targetInfos;
    // Chromium popups have their own non-tab DevTools targets.
    async function toolbar(tab){
      await tab.bringToFront();
      const t=await wait(async()=> (await targets('tab')).find(t=>t.url===tab.url()),'active target');
      await cdp.send('Extensions.triggerAction',{targetId:t.targetId,id});
      const popup=await wait(async()=> (await targets()).find(t=>t.url===endpoint),'popup');
      const {sessionId}=await cdp.send('Target.attachToTarget',{targetId:popup.targetId});
      let seq=0;
      function send(method,params={}){
        return new Promise((resolve,reject)=>{
          const n=++seq;
          const done=(fn,arg)=>{clearTimeout(timer);cdp.off('Target.receivedMessageFromTarget',listen); fn(arg)};
          const timer=setTimeout(()=>done(reject,Error('CDP '+method)),12000);
          function listen(msg){
            if(msg.sessionId!==sessionId)return;
            const data=JSON.parse(msg.message);
            if(data.id===n) data.error?done(reject,Error(data.error.message+' for '+method+' '+params.expression?.slice(0,65))):done(resolve,data.result);
          }
          cdp.on('Target.receivedMessageFromTarget',listen);
          cdp.send('Target.sendMessageToTarget',{sessionId,message:JSON.stringify({id:n,method,params})}).catch(e=>done(reject,e));
        });
      }
      async function js(expression){
        const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
        if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
        return r.result.value;
      }
      const has=s=>js('!!document.querySelector('+JSON.stringify(s)+')');
      const view=()=>js('document.body.innerText');
      try {await wait(()=>has('body[data-ready]'),'scan')}catch(e){console.error(await view());throw e}
      const close=async()=>{
        await cdp.send('Target.closeTarget',{targetId:popup.targetId});
        await wait(async()=>!(await targets()).some(t=>t.targetId===popup.targetId),'closed');
      };
      const click=s=>js('document.querySelector('+JSON.stringify(s)+').click()');
      return {js,send,close,click,has,view};
    }
    const requests=[];
    await ctx.route(/^https?:/,route=>{
      if(!route.request().url().startsWith('https://field.invalid/')){
        requests.push(route.request().url());return route.abort();
      }
      return route.fulfill({contentType:'text/html',body:template});
    });
    const other=ctx.pages()[0], page=await ctx.newPage();
    await other.goto('https://field.invalid/other'); await page.goto('https://field.invalid/feed');
    const original=await page.locator('body').innerHTML();
    let ui=await toolbar(page);
    const lang=()=>ui.js('document.documentElement.lang');
    const total=()=>ui.js('document.querySelectorAll("#hits .post").length');
    const tag=k=>'#tags [data-key="'+k+'"]';
    assert.equal(await lang(),'en');
    console.log('Loaded tagged posts',await total());
    assert.equal(await total(),5);
    assert.deepEqual(await ui.js('Array.from(document.querySelectorAll("#tags [data-key]"),e=>e.dataset.key).sort()'),
      ['forest','moss','river','water','春','石头']);
    await ui.click(tag('river'));await ui.click(tag('water'));
    assert.equal(await total(),2);
    await ui.click('#any'); assert.equal(await total(),5);await ui.click('#all');
    await ui.click('#zh');assert.equal(await lang(),'zh-CN');assert.equal(await total(),2);
    await ui.click('#en');
    const dims=await ui.js('[innerWidth,innerHeight,document.body.scrollWidth,document.body.scrollHeight]');
    console.log('popup',dims);
    assert.ok(dims[0]===800&&dims[2]<=dims[0]&&dims[3]<=dims[1],'popup must fit the available viewport');
    assert.ok(!await ui.js('document.querySelector(".post p").textContent.includes("#River")'));
    if(shots){
      const snap=await ui.send('Page.captureScreenshot',{format:'png'});
      fs.writeFileSync(path.join(shots,'action.png'),Buffer.from(snap.data,'base64'));
    }
    if(axe){
      await ui.js(fs.readFileSync(axe,'utf8')+'\n;true');
      assert.deepEqual(await ui.js('axe.run().then(r=>r.violations.map(v=>[v.id,...v.nodes.slice(0,2).map(n=>n.target+" "+n.failureSummary)]))'),[]);
    }
    await ui.click('#hits .post:last-child button');
    await page.waitForFunction(()=>scrollY>700 && document.querySelector('#end').getAnimations().length>0,null,{timeout:4000});
    assert.equal(await page.locator('body').innerHTML(),original);
    assert.equal(await other.evaluate(()=>scrollY===0&&!document.getAnimations().length),true);
    await page.locator('#end').evaluate(el=>el.textContent='Changed #Else');
    await ui.click('#hits .post:last-child button');
    await wait(()=>ui.has('[data-status="stale"]'),'stale reference');
    await ui.click('#refresh');await wait(()=>ui.has(tag('else')),'refresh');
    await ui.click('#zh'); await ui.close();
    await page.locator('#pick').evaluate(el=>getSelection().selectAllChildren(el));
    ui=await toolbar(page);
    assert.equal(await lang(),'zh-CN');assert.equal(await total(),1);assert.ok(await ui.has(tag('selection')));
    assert.deepEqual(await ui.js('Object.keys(localStorage)'),['LXTagFennelflower.language']);
    await ui.js('localStorage.setItem("LXTagFennelflower.language","invalid")');
    await ui.close();
    await page.goto('chrome://version/');
    ui=await toolbar(page);
    assert.equal(await lang(),'en'); assert.ok(await ui.has('[data-status="denied"]'));
    assert.match(await ui.view(),/https?/i);await ui.close();
    await page.goto('https://field.invalid/retry');
    ui=await toolbar(page); assert.equal(await total(),5);
    await ui.js('void Object.defineProperty(window,"localStorage",{get(){throw Error("blocked")}})');
    await ui.click('#zh'); assert.equal(await lang(),'zh-CN');
    await ui.click('#wipe');
    await wait(async()=>await total()===0,'clear');
    await ui.close();
    await page.setContent('<article>Split tag #<span>Pet</span><b>als</b> <a href="/tag/Field">#Field</a> <pre>#skip</pre></article>');
    ui=await toolbar(page);
    assert.ok(await ui.has(tag('petals')) && await ui.has(tag('field')));
    await ui.close();
    await page.setContent('<form><input value="#notread"></form><p>No semantic posts</p>');
    ui=await toolbar(page);assert.ok(await ui.has('[data-status="missing"]'));await ui.close();
    assert.deepEqual(requests,[]);
    console.log('PASS actual action, filters, storage, selected text, isolation, locator, refresh, denial and recovery');
  } finally {await ctx.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
