'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const os=require('node:os');
const fs=require('node:fs');
const extension=path.resolve(process.argv[2]||'extension');
const channel=process.argv[3]||'chrome';
const fixture='https://quiet.invalid/';
const html='<!doctype html><html lang="en"><meta charset="utf-8"><title>Field journal</title><style>body{font:20px system-ui;margin:50px}button{font:inherit}article{margin:20px}#later{margin-top:55px}</style>'+
  '<h1>Field journal 2026</h1><article><p>After 24 days, 45 likes felt like a lot.</p>'+
  '<button id="like" aria-label="Like"><span>Like</span> <b>38</b></button> '+
  '<span class="reactions">2.4K reactions</span> <a id="other" href="#reply">13 replies</a>'+
  '<p>点赞 51</p><div contenteditable="true"><span>999 likes</span></div>'+
  '<div hidden>赞 33</div><code>5 likes</code><span>2024</span>'+
  '<div><span>12</span><span>人点赞</span></div><button id="mixed">12 comments · 4 likes</button>'+
  '<button data-testid="likeBtn"><svg width="10" height="10"></svg>53</button>'+
  '<span class="like-count">302</span><input value="8 likes"></article><div id="later"></div></html>';
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(check,label) {
  const end=Date.now()+30000;
  do{
    const value=await check();
    if(value)return value;
    await delay(60);
  }while(Date.now()<end);
  throw Error('Timed out waiting for '+label);
}

// Give the signed browser channel its real toolbar gesture and control the resulting popup.
async function toolbar(cdp,id,tab,work){
  const targets=async filter=>(await cdp.send('Target.getTargets',filter)).targetInfos;
  const tabInfo=(await targets({filter:[{type:'tab'}]})).find(t=>t.url===tab.url());
  assert.ok(tabInfo,'tab not found');
  const url='chrome-extension://'+id+'/popup.html';
  await cdp.send('Extensions.triggerAction',{id,targetId:tabInfo.targetId});
  const {targetId}=await until(async()=>(await targets()).find(t=>t.url===url),'popup');
  const {sessionId}=await cdp.send('Target.attachToTarget',{targetId});
  let seq=0;
  async function run(expression) {
    const id=++seq;
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>finish(Error('Popup timed out at '+expression.slice(0,65))),30000);
      function finish(err,result){
        clearTimeout(timer);
        cdp.off('Target.receivedMessageFromTarget',receive);
        if(err) reject(err); else resolve(result);
      }
      function receive(event){
        if(event.sessionId!==sessionId)return;
        const reply=JSON.parse(event.message);
        if(reply.id!==id)return;
        const problem=reply.error||reply.result.exceptionDetails;
        finish(problem?Error(JSON.stringify(problem)):null,reply.result?.result?.value);
      }
      cdp.on('Target.receivedMessageFromTarget',receive);
      const message=JSON.stringify({id,method:'Runtime.evaluate',params:{expression,returnByValue:true,awaitPromise:true}});
      cdp.send('Target.sendMessageToTarget',{sessionId,message}).catch(finish);
    });
  }
  try{
    await until(()=>run("document.body?.dataset.ready==='yes'"),'popup ready');
    await work(run);
  }finally{
    if((await targets()).some(t=>t.targetId===targetId))await cdp.send('Target.closeTarget',{targetId});
    await until(async()=>!(await targets()).some(t=>t.targetId===targetId),'popup closed');
  }
}
async function main(){
  const mf=path.join(extension,'manifest.json');
  const manifest=JSON.parse(fs.readFileSync(mf,'utf8'));
  assert.equal(manifest.name,'LXQuietCress');
  assert.ok(fs.existsSync(path.join(extension,manifest.action.default_popup)),'Missing operational popup');
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'quiet-page-'));
  const ctx=await chromium.launchPersistentContext(profile,{channel,headless:true,offline:true,locale:'zh-CN',
    ignoreDefaultArgs:['--disable-extensions'],args:['--enable-extensions','--enable-unsafe-extension-debugging','--disable-background-networking','--window-size=1440,1000']});
  try{
    const cdp=await ctx.browser().newBrowserCDPSession();
    console.log(os.platform(),os.release(),channel,ctx.browser().version());
    await cdp.send('Target.setDiscoverTargets',{discover:true});
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:extension});
    const requests=[];
    await ctx.route('**/*',route=>{
      if(route.request().url().startsWith(fixture))return route.fulfill({contentType:'text/html',body:html});
      requests.push(route.request().url());return route.abort();
    });
    const untouched=ctx.pages()[0];
    await untouched.goto(fixture+'second');
    const page=await ctx.newPage();
    page.setDefaultTimeout(30000);
    await page.goto(fixture);
    await page.evaluate(()=>{
      window.likes=0;
      document.querySelector('#like').onclick=()=>window.likes++;
    });
    const source=await page.locator('article').innerHTML();
    const open=fn=>toolbar(cdp,id,page,fn);
    const panel=page.locator('lx-quiet-cress');
    const hidden=()=>panel.locator('#count').getAttribute('data-hidden');
    const activate=async run=>{
      await run("document.querySelector('#start').click()");
      await until(()=>run("document.body.dataset.mode==='active' || document.body.dataset.mode==='error'"),'operation');
      assert.equal(await run("document.body.dataset.mode"),'active',await run('document.body.innerText'));
    };
    assert.equal(await panel.count(),0);
    // Let first-run browser UI settle before opening a transient surface.
    await delay(1100);
    await open(async run=>{
      assert.equal(await run('document.documentElement.lang'),'en');
      assert.equal(await run('localStorage.length'),0);
      await run("document.querySelector('#zh').click()");
      assert.equal(await run('document.documentElement.lang'),'zh-CN');
      assert.equal(await run("document.body.dataset.mode"),'idle');
      await activate(run);
    });
    await panel.waitFor();

    assert.equal(await panel.getAttribute('lang'),'zh-CN');
    assert.equal(await page.locator('article').innerHTML(),source,'host markup changed');
    if(process.env.CAPTURE)await page.screenshot({path:path.join(process.env.CAPTURE,"test-page.png")});
    const ranges=()=>page.evaluate(()=>[...(CSS.highlights.get('lxqc-mask')||[])].map(r=>r.toString()).sort());
    assert.deepEqual(await ranges(),['12','2.4K','302','38','53']);
    assert.equal(await hidden(),'5');
    assert.equal(await untouched.locator('lx-quiet-cress').count(),0);
    await page.locator('#like b').click();
    assert.equal(await page.evaluate(()=>window.likes),1);
    await page.locator('#like b').click({modifiers:['Alt']});
    assert.equal(await page.evaluate(()=>window.likes),1,'reveal accidentally pressed Like');
    assert.equal(await hidden(),'4');
    assert.ok(!(await ranges()).includes('38'));
    await panel.locator('#peek').click();
    assert.equal(await hidden(),'5');
    await panel.locator('#next').click();
    await panel.locator('#peek').focus();
    await page.keyboard.press('Enter');
    assert.equal(await hidden(),'4');
    await page.evaluate(()=>{
      document.querySelector('#later').innerHTML='<button aria-label="点赞">101</button><span>4 comments</span>';
      document.querySelector('#like b').firstChild.data='39';
    });
    await until(async()=>(await ranges()).includes('101'),'new like');
    assert.ok((await ranges()).includes('39'));
    await panel.locator('#stop').click();
    await panel.waitFor({state:'detached'});
    assert.deepEqual(await ranges(),[]);
    assert.equal(await page.locator('#like b').innerText(),'39');
    await page.locator('#later').evaluate(el=>el.textContent='100 likes');
    await delay(350);
    assert.deepEqual(await ranges(),[]);
    await open(async run=>{
      assert.equal(await run('document.documentElement.lang'),'zh-CN');
      await run("document.querySelector('#en').click()");
      await activate(run);
    });
    await open(async run=>{
      assert.equal(await run('document.body.dataset.mode'),'active');
      assert.equal(await run('document.documentElement.lang'),'en');
      await run("document.querySelector('#stop').click()");
      await until(()=>run("document.body.dataset.mode==='idle'"),'popup restored');
      await run("localStorage.setItem('lxqc.lang','invalid')");
    });
    await open(async run=>{
      assert.equal(await run('document.documentElement.lang'),'en');
      await run("Object.defineProperty(window,'localStorage',{get(){throw Error('denied')}});document.querySelector('#zh').click()");
      assert.equal(await run('document.documentElement.lang'),'zh-CN');
    });
    assert.equal(await panel.count(),0);
    await page.evaluate(()=>document.body.innerHTML='<article><p>They got 24 likes on day 1.</p><span>2017</span></article>');
    await open(activate);
    await panel.waitFor();
    assert.equal(await hidden(),'0');
    await page.evaluate(()=>document.querySelector('article').insertAdjacentHTML('beforeend','<p><span class="like-count">28</span></p>'));
    await until(async()=>(await ranges()).includes('28'),'explicit count inside paragraph');
    await panel.locator('#stop').click();
    await panel.waitFor({state:'detached'});
    assert.deepEqual(requests,[]);
    console.log('PASS toolbar, page isolation, control clicks, live changes, reveal, restore, languages');
  }finally{
    await ctx.close();
    fs.rmSync(profile,{recursive:true,force:true,maxRetries:4});
  }
}
main().catch(err=>{console.error(err);process.exitCode=1;});
