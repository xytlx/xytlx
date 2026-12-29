// Unmodified MV3 directory. Exercise the browser toolbar and temporary grant via CDP.
const {chromium}=require('playwright');
const path=require('node:path');
const fs=require('node:fs');
const os=require('node:os');
const assert=require('node:assert/strict');
const dir=path.resolve(process.argv[2] || 'extension'),channel=process.argv[3]||'chrome';
const url='https://field.invalid/notes';
const picture='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="90" height="60"><rect width="90" height="60" fill="blue"/></svg>');
const html='<!doctype html><title>Practice thread</title><style>article{padding:22px}img{width:90px;height:60px}</style>'+
  '<article><span class="author">Mina</span><time datetime="2026-05-11">Monday</time>'+
  '<img src="'+picture+'" class="avatar" alt="face"><p>East harbor</p><span hidden>secret</span></article>'+
  '<article hidden>Ignore this</article><div style="display:none"><article>Never</article></div>'+
  '<form><article>Draft</article></form><details><article>Collapsed</article></details>'+
  '<article data-author="Mina"><time datetime="2026-05-12"></time><p>storm at the east harbor</p><img src="'+picture+'" alt="flag"></article>'+
  '<section class="comment"><p>Parent</p><div class="comment">Child</div></section>'+
  '<div style="height:1600px"></div><div role="article"><a rel="author">@Mina</a>'+
  '<time datetime="2026-05-12T23:50:10-08:00">Tuesday</time><p id="edit">Blue east harbor. Dock seven.</p>'+
  '<img src="'+picture+'" alt="sail"></div>';
async function poll(check,desc){
  const until=Date.now()+40000;
  do{
    const result=await check();
    if(result)return result;
    await new Promise(done=>setTimeout(done,85));
  }while(Date.now()<until);
  throw Error('Timed out waiting for '+desc);
}
async function main(){
  assert.ok(fs.existsSync(path.join(dir,'manifest.json')),'Need installable extension');
  const m=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json')));
  assert.equal(m.manifest_version,3);
  assert.deepEqual(m.permissions.sort(),['activeTab','scripting']);
  for(const key of ['background','content_scripts','host_permissions','optional_permissions'])assert.ok(!m[key]);
  const ctx=await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(),'post-ext-')),
    {channel,headless:true,offline:true,locale:'zh-CN',ignoreDefaultArgs:['--disable-extensions'],
    args:['--enable-extensions','--window-size=1440,1000','--enable-unsafe-extension-debugging','--disable-background-networking']});
  try{
    console.log(os.platform(),os.release(),channel,ctx.browser().version());
    const cdp=await ctx.browser().newBrowserCDPSession();
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:dir});
    const popupURL='chrome-extension://'+id+'/'+m.action.default_popup;
    const targets=async opt=>(await cdp.send('Target.getTargets',opt)).targetInfos;
    const findPopup=async()=>(await targets()).find(x=>x.url===popupURL);
    const blocked=[];
    await ctx.route('**/*',r=>{
      if(r.request().url().startsWith('https://field.invalid/'))return r.fulfill({contentType:'text/html',body:html});
      blocked.push(r.request().url());return r.abort();
    });
    const page=await ctx.newPage();
    await page.goto(url);
    assert.equal(await page.evaluate(()=>[...document.images].filter(img=>img.naturalWidth===90).length),3);
    const fixture=await ctx.newCDPSession(page);
    const change=expression=>fixture.send('Runtime.evaluate',{expression,userGesture:false});
    async function open(){
      const tab=(await targets({filter:[{type:'tab'}]})).find(t=>t.url===page.url());
      await cdp.send('Extensions.triggerAction',{id,targetId:tab.targetId});
      const {targetId}=await poll(findPopup,'popup');
      const {sessionId}=await cdp.send('Target.attachToTarget',{targetId});
      let index=0;
      async function run(expression){
        const n=++index;
        const reply=await new Promise((resolve,reject)=>{
          const timer=setTimeout(()=>finish(Error('No reply from popup for '+expression)),40000);
          function finish(error,result){
            clearTimeout(timer);cdp.off('Target.receivedMessageFromTarget',read);
            if(error)reject(error);else resolve(result);
          }
          function read(event){
            if(event.sessionId!==sessionId)return;
            const msg=JSON.parse(event.message);
            if(msg.id===n)finish(msg.error && Error(msg.error.message),msg.result);
          }
          cdp.on('Target.receivedMessageFromTarget',read);
          cdp.send('Target.sendMessageToTarget',{sessionId,message:JSON.stringify({id:n,method:'Runtime.evaluate',
            params:{expression,returnByValue:true,awaitPromise:true}})}).catch(finish);
        });
        if(reply.exceptionDetails)throw Error(reply.exceptionDetails.exception?.description);
        return reply.result.value;
      }
      const wait=x=>poll(()=>run(x),x);
      await wait("document.body?.dataset.ready==='yes'");
      const click=async selector=>{
        await run('document.querySelector('+JSON.stringify(selector)+').click()');
        await wait("document.body.getAttribute('aria-busy')!=='true'");
      };
      const fill=async (selector,value)=>run('((el)=>{el.value='+JSON.stringify(value)+';el.dispatchEvent(new Event("input",{bubbles:true}))})(document.querySelector('+JSON.stringify(selector)+'))');
      const close=async()=>{
        await cdp.send('Target.closeTarget',{targetId});await poll(async()=>!(await findPopup()),'closing popup');
      };
      return {run,click,wait,fill,close};
    }
    // A fresh Edge profile can dismiss the first toolbar popup during startup.
    // Observe a separate idle visit. Never repeat a scan, click or save on a new target.
    if(channel==='msedge'){
      const idle=await open();
      assert.equal(await idle.run("document.querySelectorAll('.post').length"),0);
      assert.equal(await idle.run('JSON.stringify(localStorage)'),'{}');
      await page.waitForTimeout(9000);
      if(await findPopup()){await idle.close();console.log('Closed idle popup')}
      else console.log('Browser dismissed idle popup during startup');
      await page.bringToFront();
    }
    let ui=await open();
    const count=()=>ui.run("document.querySelectorAll('.post').length");
    const storage=()=>ui.run("JSON.stringify(localStorage)");
    const lang=()=>ui.run("document.documentElement.lang");
    assert.equal(await lang(),'en');assert.equal(await count(),0);
    assert.equal(await storage(),'{}');
    await ui.click('#scan');assert.equal(await count(),5);
    const viewport=await ui.run('[innerWidth,innerHeight,document.body.scrollWidth]');
    console.log('Popup geometry',viewport);
    assert.ok(viewport[0]>=650 && viewport[0]>=viewport[2],'Popup must leave room for both columns');
    const results=await ui.run("document.querySelector('#results').innerText");
    assert.doesNotMatch(results,/secret|Ignore|Never|Draft|Collapsed/);
    assert.equal(results.match(/Child/g).length,1);
    if(process.env.AXE_PATH){
      await ui.run(fs.readFileSync(process.env.AXE_PATH,'utf8')+'\n;void 0');
      const issues=await ui.run('(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes[0].target]))()');
      console.log('Popup accessibility',JSON.stringify(issues));
      assert.deepEqual(issues,[]);
    }
    await ui.click('#images');assert.equal(await count(),2);
    for(const [k,v] of Object.entries({author:'mina',from:'2026-05-12',to:'2026-05-12',phrase:'east harbor',exclude:'storm'}))
      await ui.fill('#'+k,v);
    assert.equal(await count(),1);
    await ui.click('#zh');assert.equal(await lang(),'zh-CN');assert.equal(await count(),1);
    await ui.click('#save');assert.doesNotMatch(await storage(),/Dock|field\.invalid|Child/);
    assert.equal(await ui.run('document.documentElement.scrollWidth<=innerWidth+1'),true);
    await change('document.querySelector("#edit").textContent="New post"');
    await ui.click('.view');await ui.wait("document.body.dataset.notice==='stale'");
    assert.equal((await change('scrollY')).result.value,0);
    console.log('Stale guard passed');
    await ui.close();
    await change('document.querySelector("#edit").textContent="Blue east harbor. Dock seven."');
    ui=await open();
    assert.equal(await lang(),'zh-CN');assert.equal(await count(),0);
    await ui.click('#scan');await ui.click('#saved');await ui.click('.apply');
    assert.equal(await count(),1);
    await ui.click('.view');
    await poll(async()=> (await change('scrollY')).result.value>800,'scroll to matching item');
    console.log('Jump passed');
    await ui.run("localStorage.setItem('meadow.lang','other')");
    await ui.close();
    await page.goto('chrome://version/');
    ui=await open();assert.equal(await lang(),'en');
    await ui.click('#scan');await ui.wait("document.body.dataset.notice==='restricted'");
    await ui.run("Object.defineProperty(window,'localStorage',{get(){throw Error('offline')}});void 0");
    await ui.click('#zh');assert.equal(await lang(),'zh-CN');
    await ui.wait("document.querySelector('#memory').textContent.length>0");
    await ui.close();
    assert.deepEqual(blocked,[]);
    console.log('PASS MV3 toolbar, live intersection, nested posts, privacy, rescan, stale guard, jump, restricted recovery, language');
  }finally{await ctx.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
