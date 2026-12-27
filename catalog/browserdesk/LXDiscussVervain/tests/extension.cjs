// Exercise the browser's own temporary grant, with the unmodified release manifest.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const dir = path.resolve(process.argv[2] || 'extension');
const channel = process.argv[3] || 'chrome';
const profile = fs.mkdtempSync(path.join(os.tmpdir(),'vervain-ext-'));
const origin='https://public.invalid';
const base=origin+'/thread/138';
const body = (id,text,extra='')=>'<article id="reply-'+id+'" '+extra+'><header>Demo · reply '+id+'</header><p class="reply-body">'+text+'</p></article>';
const fixture = (update=false)=>'<!doctype html><html lang="en"><title>Star club</title><style>body{max-width:770px;margin:70px auto;font:20px system-ui}article{padding:30px;margin:20px;background:#eff3fa}header{font-size:16px}</style><main><h1>Planning a meteor watch</h1>'+
  body(110,'Unchanged')+body(114,update?'Move to the east ridge':'West ridge')+
  body(117,'Local secret','data-visibility="private"')+body(118,'Muted','hidden')+
  '<input type="password" value="never-save"><form>'+body(119,'input')+'</form>'+
  '<div style="height:1300px"></div>'+
  (update?body(121,'First arrival')+body(126,'Second arrival')+body(132,'Third arrival')+
    body(100,'Repeated')+body(100,'Repeated twice')+'<article><p class="reply-body">Anonymous</p></article>':
    body(113,'Below fold'))+'</main></html>';

async function until(check, hint) {
  const limit=Date.now()+8500;
  do {
    const value=await check();
    if(value) return value;
    await new Promise(done=>setTimeout(done,55));
  } while(Date.now()<limit);
  throw Error('Timed out waiting for '+hint);
}
// One action creates one popup. Never continue a business operation on a new target.
async function toolbar(cdp,page,id,visit) {
  const targets = async filter=>(await cdp.send('Target.getTargets',filter)).targetInfos;
  const url='chrome-extension://'+id+'/popup.html';
  assert.ok(!(await targets()).some(t=>t.url===url),'Previous popup still open');
  const tab=(await targets({filter:[{type:'tab'}]})).find(t=>t.url===page.url());
  assert.ok(tab,'Fixture tab not found');
  await cdp.send('Extensions.triggerAction',{id,targetId:tab.targetId});
  const popup=await until(async()=> (await targets()).find(t=>t.url===url),'popup '+visit);
  const targetId=popup.targetId;
  const {sessionId}=await cdp.send('Target.attachToTarget',{targetId});
  let seq=0, lost, destroyed=false, crashed=false, step='opening';
  const pending=new Map();
  const lifecycle=[];
  const context=()=>visit+' / '+step+' / '+targetId+' / '+lifecycle.join(' > ');
  function end(reason){
    lifecycle.push(reason);
    lost ??= Error('Popup session ended at '+context());
    for(const finish of pending.values()) finish(lost);
  }
  function detached(e){if(e.sessionId===sessionId) end('detached');}
  function gone(e){if(e.targetId===targetId){destroyed=true;end('destroyed');}}
  function crash(e){if(e.targetId===targetId){crashed=true;end('crash '+e.status);}}
  function receive(e) {
    if(e.sessionId!==sessionId) return;
    const msg=JSON.parse(e.message);
    if(msg.method==='Runtime.bindingCalled' && msg.params.name==='recordVisibility'){
      lifecycle.push(msg.params.payload);
    }
    if(pending.has(msg.id)) pending.get(msg.id)(msg.error && Error(msg.error.message),msg.result);
  }
  const handlers={detachedFromTarget:detached,targetDestroyed:gone,targetCrashed:crash,receivedMessageFromTarget:receive};
  for(const [name,fn] of Object.entries(handlers)) cdp.on('Target.'+name,fn);
  function command(method,params={}) {
    if(lost) throw lost;
    const n=++seq;
    return new Promise((resolve,reject)=>{
      function finish(err,data) {
        if(!pending.delete(n)) return;
        clearTimeout(deadline);
        if(err) reject(err); else resolve(data);
      }
      const deadline=setTimeout(()=>finish(Error('Timeout '+method+' at '+context())),9000);
      pending.set(n,finish);
      cdp.send('Target.sendMessageToTarget',{sessionId,message:JSON.stringify({id:n,method,params})}).catch(finish);
    });
  }
  async function run(expression) {
    const result=await command('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
    if(result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description);
    return result.result.value;
  }
  async function wait(exp){
    // Diagnostics are local. A second evaluate after disconnect can hide the original failure.
    try {await until(()=>run(exp),exp);}
    catch(error){console.error('Failed condition',exp,'at',context());throw error;}
  }
  await wait("document.body?.dataset.ready==='yes' && document.visibilityState==='visible'");
  await command('Runtime.enable');
  await command('Runtime.addBinding',{name:'recordVisibility'});
  await run("void ['blur','visibilitychange','pagehide'].forEach(name=>window.addEventListener(name,()=>recordVisibility(name+' '+document.visibilityState)))");
  async function click(selector){
    step='before '+selector;
    const s='document.querySelector('+JSON.stringify(selector)+')';
    await wait(s+'?.getClientRects().length && !'+s+'.disabled');
    step='click '+selector;
    await run(s+'.click()');
    step='completion '+selector;
    await wait("document.body.getAttribute('aria-busy')!=='true'");
    step='after '+selector;
  }
  async function scan(){
    if(!await run('document.querySelector("#consent").checked')) await click('#consent');
    await click('#scan');
  }
  async function close(){
    step='explicit close';
    if(lost) throw lost;
    const outcome=await cdp.send('Target.closeTarget',{targetId});
    assert.ok(outcome.success,'Browser rejected popup close');
    await finishClose();
  }
  async function finishClose(){
    await until(()=>destroyed,'target destruction at '+context());
    for(const [name,fn] of Object.entries(handlers)) cdp.off('Target.'+name,fn);
    assert.ok(!crashed,'Popup crashed at '+context());
    assert.ok(!(await targets()).some(t=>t.targetId===targetId),'Old popup still listed');
  }
  // A fresh Edge profile can dismiss an untouched popup on losing startup focus.
  // Isolate this no-consent observation from the first scan. Never replay a click.
  async function observeIdle(){
    step='idle before consent';
    const hidden=()=>lifecycle.includes('visibilitychange hidden');
    const deadline=Date.now()+8500;
    while(!lost && !hidden() && Date.now()<deadline) {
      await new Promise(done=>setTimeout(done,55));
    }
    if(lost || hidden()){
      await finishClose();
      assert.ok(hidden() && lifecycle.includes('blur visible'),'Unexpected idle teardown at '+context());
      console.log('Edge idle dismissal before consent:',lifecycle.join(' > '));
    } else {
      assert.equal(await run('document.querySelector("#consent").checked'),false);
      assert.deepEqual(await run('chrome.storage.local.get(null)'),{});
      await close();
      console.log('Edge idle observation complete, closed explicitly');
    }
  }
  return {run,click,wait,scan,close,command,observeIdle};
}
async function audit(ui){
  if(!process.env.AXE_PATH)return;
  await ui.run(fs.readFileSync(process.env.AXE_PATH,'utf8')+'\n;void 0');
  const issues=await ui.run('(async()=> (await axe.run()).violations.map(x=>[x.id,x.nodes[0].target]))()');
  console.log('popup axe',JSON.stringify(issues));
  assert.deepEqual(issues,[]);
}
async function main(){
  assert.ok(fs.existsSync(path.join(dir,'manifest.json')),'Installable manifest required');
  const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json')));
  assert.equal(manifest.manifest_version,3);
  assert.equal(manifest.name,'LXDiscussVervain');
  assert.deepEqual(manifest.permissions.sort(),['activeTab','scripting','storage']);
  for(const k of ['background','host_permissions','content_scripts','optional_permissions','content_security_policy','commands']) assert.ok(!(k in manifest));
  for(const [size,file] of Object.entries(manifest.icons)){
    const bytes=fs.readFileSync(path.join(dir,file));
    assert.equal(bytes.readUInt32BE(16),+size);
    assert.equal(bytes.readUInt32BE(20),+size);
  }
  const ctx=await chromium.launchPersistentContext(profile,{channel,headless:true,offline:true,locale:'zh-CN',
    ignoreDefaultArgs:['--disable-extensions'],args:['--window-size=1440,1000','--enable-extensions','--enable-unsafe-extension-debugging','--disable-background-networking']});
  try {
    const cdp=await ctx.browser().newBrowserCDPSession();
    console.log('Windows',os.release(),channel,ctx.browser().version());
    await cdp.send('Target.setDiscoverTargets',{discover:true});
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:dir});
    let later=false;
    const blocked=[];
    await ctx.route('**/*',route=>{
      if(route.request().url().startsWith(origin+'/')) return route.fulfill({contentType:'text/html',body:fixture(later)});
      blocked.push(route.request().url());return route.abort();
    });
    const other=ctx.pages()[0];
    await other.goto(origin+'/other');
    const original=await other.content();
    const page=await ctx.newPage();
    await page.goto(base);
    // Model a site update in its own renderer, without bringing a tab to the front.
    const fixtureSession=await ctx.newCDPSession(page);
    async function backgroundEdit(selector,expected,replacement){
      const args=JSON.stringify([selector,replacement]);
      const expression='(([s,text])=>{const p=document.querySelector(s);const old=p.textContent;p.textContent=text;return [old,p.textContent];})('+args+')';
      const reply=await fixtureSession.send('Runtime.evaluate',{expression,returnByValue:true,userGesture:false});
      assert.ok(!reply.exceptionDetails,'Fixture edit failed');
      assert.deepEqual(reply.result.value,[expected,replacement]);
    }
    const open=visit=>toolbar(cdp,page,id,visit);
    if(channel==='msedge'){
      const untouched=await open('initial no-consent observation');
      assert.equal(await untouched.run('document.querySelector("#scan").disabled'),true);
      assert.deepEqual(await untouched.run('chrome.storage.local.get(null)'),{});
      await untouched.observeIdle();
    }
    let ui=await open('first visit');
    const lang=()=>ui.run('document.documentElement.lang');
    const storage=()=>ui.run('chrome.storage.local.get(null)');
    const status=()=>ui.run('document.querySelector("#status").dataset.key');
    assert.equal(await lang(),'en');
    assert.equal(await ui.run('document.querySelector("#scan").disabled'),true);
    assert.deepEqual(await storage(),{});
    await audit(ui);
    await ui.scan();
    assert.equal(await status(),'first');
    assert.deepEqual(await storage(),{});
    await ui.click('#save');
    assert.equal(await status(),'saved');
    const record=await storage();
    assert.equal(Object.values(record)[0].items.length,3);
    assert.doesNotMatch(JSON.stringify(record),/public\.invalid|west|secret|thread|never-save|reply-|Demo|Below/i);
    await ui.close();
    later=true;
    await page.reload();
    ui=await open('later visit');
    await ui.scan();
    await ui.wait('document.querySelectorAll(".new").length===3');
    assert.equal(await ui.run('document.querySelectorAll(".edited").length'),1);
    await ui.wait("innerWidth>=464 && innerHeight>=Math.min(500,document.body.scrollHeight)");
    assert.equal(await ui.run('document.body.scrollWidth <= innerWidth && document.body.scrollHeight<=600'),true);
    if(process.env.LX_ACTION){
      await ui.command('Runtime.evaluate',{expression:'new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(1))))',awaitPromise:true});
      const [width,height]=await ui.run('[document.body.scrollWidth,document.body.scrollHeight]');
      console.log('Capture',width,height,await ui.run('[innerWidth,innerHeight]'));
      const snap=await ui.command('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width,height,scale:2}});
      fs.writeFileSync(process.env.LX_ACTION,Buffer.from(snap.data,'base64'));
    }
    await audit(ui);
    await ui.click('#next');
    assert.equal(await status(),'jumped');
    await ui.click('#next');
    assert.ok(await page.evaluate(()=>window.scrollY>650),'Second jump must advance past the edited reply');
    await ui.click('#uncertain');
    assert.equal(await ui.run('document.querySelectorAll(".absent").length'),1);
    assert.equal(await ui.run('document.querySelectorAll(".uncertain").length'),3);
    await ui.click('#known');
    await ui.click('.new .jump');
    await page.waitForFunction(()=>window.scrollY>650);
    await ui.click('.new .read');
    await ui.click('#zh');
    assert.equal(await lang(),'zh-CN');
    await ui.close();
    ui=await open('reopen and restore');
    assert.equal(await lang(),'zh-CN');
    await ui.scan();
    assert.equal(await ui.run('document.querySelectorAll(".read[aria-pressed=true]").length'),1);
    await ui.click('#en');
    await ui.click('#save');
    await ui.click('#confirm');
    assert.equal(await status(),'saved');
    await ui.click('#undo');
    assert.equal(await status(),'restored');
    assert.equal(await ui.run('document.querySelectorAll(".new").length'),3);
    assert.equal(await ui.run('document.querySelectorAll(".read[aria-pressed=true]").length'),1);
    assert.match(await ui.run('document.querySelector(".new").innerText'),/#121/);
    await backgroundEdit('#reply-121 p','First arrival','A later edit');
    await ui.click('.new .jump');
    assert.equal(await status(),'stale');
    assert.equal(await ui.run('document.querySelectorAll(".read[aria-pressed=true]").length'),1);
    await ui.scan();
    assert.equal(await status(),'done');
    assert.equal(await ui.run('document.querySelectorAll(".new").length'),3);
    assert.equal(await ui.run('document.querySelectorAll(".read[aria-pressed=true]").length'),0);
    await ui.close();
    await page.goto(origin+'/messages/123');
    ui=await open('private route');await ui.scan();
    assert.equal(await status(),'private');
    await ui.close();
    await page.goto(origin+'/thread/139');
    ui=await open('different discussion');await ui.scan();
    assert.equal(await status(),'first');
    await ui.run('chrome.storage.local.set({language:"de"})');
    await ui.close();
    await page.goto(origin+'/public/discussion');
    await page.setContent('<main><ol><li id="comment-77"><article id="div-comment-77"><div class="comment-content">Parent</div></article>'+
      '<ul><li id="comment-78"><p class="comment-content">Child</p></li></ul></li></ol>'+
      '<article><div class="status"><a class="status__relative-time" href="/@demo/3431"><time datetime="2026-10-12T13:30:00Z">time</time></a><div class="status__content">Visible post</div></div></article>'+
      '<details>'+body(220,'folded')+'</details><div class="collapsed">'+body(223,'hidden')+'</div></main>');
    ui=await open('nested replies');await ui.scan();await ui.click('#save');
    const records=Object.values(await storage()).filter(r=>r.items);
    assert.ok(records.every(r=>r.items.length===3),'Recognize parent, child and public status permalink separately');
    assert.equal(records.length,2);
    await backgroundEdit('.status__content','Visible post','Revised post');
    await backgroundEdit('#comment-78 p','Child','Revised child');
    await ui.scan();
    assert.equal(await ui.run('document.querySelectorAll(".edited").length'),2);
    assert.ok((await ui.run('document.querySelector("#list").innerText')).includes('3431'));
    await audit(ui);
    await ui.close();
    await page.goto('chrome://version/');
    ui=await open('restricted page');
    assert.equal(await lang(),'en');
    await ui.scan();
    assert.equal(await status(),'restricted');
    await ui.click('#clear');await ui.click('#cancel');
    assert.ok(Object.keys(await storage()).length);
    await ui.click('#clear');await ui.click('#confirm');
    assert.deepEqual(await storage(),{});
    await ui.close();
    await page.goto(base);
    ui=await open('storage error');
    await ui.run('void (chrome.storage.local.get=async()=>{throw Error("unavailable")})');
    await ui.scan();
    assert.equal(await status(),'storage');
    assert.equal(await ui.run('document.querySelector("#results").hidden'),false,'Still show a preview if storage cannot be read');
    assert.equal(await ui.run('document.querySelector("#save").hidden'),true);
    await ui.click('#zh');assert.equal(await lang(),'zh-CN');
    await ui.close();
    await fixtureSession.detach();
    assert.equal(await other.content(),original);
    assert.equal(await other.evaluate(()=>window.scrollY),0);
    assert.deepEqual(blocked,[]);
    console.log('PASS real toolbar, consent, two visits, privacy, uncertainty, jump, seen, rollback, recovery, restricted page, isolation');
  }finally {await ctx.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
