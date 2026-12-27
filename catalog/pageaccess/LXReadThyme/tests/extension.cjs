'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {chromium}=require('playwright');
const {setTimeout:pause}=require('node:timers/promises');
const [folder,channel='chrome']=process.argv.slice(2);
const manifest=JSON.parse(fs.readFileSync(path.join(folder,'manifest.json'),'utf8'));
assert.deepEqual(manifest.permissions.sort(),['activeTab','scripting']);
assert.ok(!manifest.content_scripts && !manifest.host_permissions && !manifest.background);
async function poll(get,message) {
  const until=Date.now()+10000;
  do {
    const result=await get();
    if(result) return result;
    await pause(50);
  } while(Date.now()<until);
  throw Error(message);
}
// Toolbar popups have a separate debugging target. Send pointer events to
// actual rendered controls so the action and save require two distinct steps.
async function toolbar(cdp,id,tab) {
  await tab.bringToFront();
  const targets=await cdp.send('Target.getTargets',{filter:[{type:'tab'}]});
  const target=targets.targetInfos.find(t=>t.url===tab.url());
  assert.ok(target,'active test tab');
  await cdp.send('Extensions.triggerAction',{id,targetId:target.targetId});
  const endpoint='chrome-extension://'+id+'/popup.html';
  const info=await poll(async()=>(await cdp.send('Target.getTargets')).targetInfos.find(t=>t.url===endpoint),'popup not shown');
  const {sessionId}=await cdp.send('Target.attachToTarget',{targetId:info.targetId,flatten:false});
  let serial=0;
  function rpc(method,params) {
    return new Promise((resolve,reject)=>{
      const token=++serial;
      const timer=setTimeout(()=>finish(Error('popup command timeout: '+method)),6000);
      function finish(error,result) {
        clearTimeout(timer);cdp.off('Target.receivedMessageFromTarget',listen);
        if(error) reject(error);else resolve(result);
      }
      function listen(event) {
        if(event.sessionId!==sessionId) return;
        const reply=JSON.parse(event.message);
        if(reply.id===token) finish(reply.error,reply.result);
      }
      cdp.on('Target.receivedMessageFromTarget',listen);
      cdp.send('Target.sendMessageToTarget',{sessionId,message:JSON.stringify({id:token,method,params})}).catch(finish);
    });
  }
  async function read(expression) {
    const res=await rpc('Runtime.evaluate',{expression,returnByValue:true});
    if(res.exceptionDetails) throw Error(res.exceptionDetails.text);
    return res.result.value;
  }
  await poll(()=>read('document.readyState==="complete" && !!document.querySelector("#state") && !!(current||failure)'), 'no capture result');
  return {
    read,
    async press(selector) {
      const point=await read('(()=>{const r=document.querySelector('+JSON.stringify(selector)+').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
      assert.ok(point.x>0 && point.y>0);
      for(const type of ['mousePressed','mouseReleased']) await rpc('Input.dispatchMouseEvent',{type,...point,button:'left',clickCount:1});
    },
    async close() {
      const open=async()=>(await cdp.send('Target.getTargets')).targetInfos.some(t=>t.targetId===info.targetId);
      if(await open()) await cdp.send('Target.closeTarget',{targetId:info.targetId});
      await poll(async()=>!await open(),'popup still visible');
    }
  };
}
const stories={
  coast:['The changing shape of a coastline',320,660],
  type:['A short history of letterpress',0,1320],
  river:['河流的颜色从何而来',1600,0],
  clouds:['Keeping a summer cloud journal',640,1760]
};
const markup=([title,han,words])=>'<!doctype html><html lang="en"><meta charset="utf-8"><title>'+title+'</title><body>'+
  '<nav>Outside the story</nav><main><article><p>'+'水'.repeat(han)+' ink'.repeat(words)+'</p>'+
  '<p hidden>hidden words</p><div style="opacity:0">invisible</div><p style="display:none">skip</p>'+
  '<aside>no sidebar</aside><form>Form label<input type="password" value="ignore"></form>'+
  '<div contenteditable="true">editor</div><div role="textbox">input</div><textarea>draft</textarea>'+
  '<iframe srcdoc="<p>frame</p>"></iframe><footer>extra</footer></article></main><article>small</article></body></html>';
async function run() {
  const userData=fs.mkdtempSync(path.join(os.tmpdir(),'thyme-action-'));
  const ctx=await chromium.launchPersistentContext(userData,{
    channel,locale:'zh-CN',headless:true,offline:true,viewport:{width:1440,height:900},
    ignoreDefaultArgs:['--disable-extensions'],args:['--enable-extensions','--enable-unsafe-extension-debugging']
  });
  ctx.setDefaultTimeout(9000);
  try {
    const browser=ctx.browser(),cdp=await browser.newBrowserCDPSession();
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:path.resolve(folder)});
    const origin='https://folio.test/';
    const seen=[];
    await ctx.route(origin+'**',async route=>{
      const name=new URL(route.request().url()).pathname.slice(1);
      seen.push(name);
      await route.fulfill({contentType:'text/html; charset=utf-8',body:name==='empty'?'<main><form>Skip input</form></main>':markup(stories[name]||['Other',20,21])});
    });
    const other=ctx.pages()[0];await other.goto(origin+'unrelated');
    const untouched=await other.content();
    const article=await ctx.newPage();
    const action=()=>toolbar(cdp,id,article);
    let desk;
    for(const [slug,[title,han,words]] of Object.entries(stories)) {
      await article.goto(origin+slug);
      const before=await article.content();
      const popup=await action();
      assert.equal(await popup.read('document.documentElement.lang'),'en');
      assert.equal(await popup.read('document.body.scrollWidth<=390 && document.body.scrollHeight<600'),true);
      const actual=await popup.read('current');
      assert.deepEqual(actual,{title,url:origin+slug,han,words});
      assert.equal(await popup.read('existing==null'),true);
      if(slug==='coast') {
        assert.equal(await popup.read('localStorage.length'),0);
        await popup.press('#zh');assert.equal(await popup.read('document.documentElement.lang'),'zh-CN');
        await popup.press('#en');
      }
      if(desk) await desk.close();
      const ready=ctx.waitForEvent('page');
      await popup.press('#saveView');
      desk=await ready;await desk.waitForURL('chrome-extension://'+id+'/desk.html#*');
      await popup.close();
      assert.equal(await article.content(),before);
      await desk.locator('.selected').waitFor();
      assert.match(await desk.locator('.selected').innerText(),new RegExp(title));
      await desk.click('.selected');
      await desk.fill('#group',slug==='type'?'Design':'Field notes');
      await desk.fill('#percent',slug==='coast'?'100':slug==='clouds'?'40':'0');
      await desk.click('#submit');
    }
    assert.equal(await desk.locator('.row').count(),4);
    assert.ok(!await desk.evaluate(()=>JSON.stringify(localStorage).includes('ink ink')));
    await desk.click('.selected');assert.match(await desk.innerText('#measures'),/640 Han · 1,760 words/);
    assert.equal(await desk.locator('#open').getAttribute('href'),origin+'clouds');
    if(process.env.TEST_SHOTS_DIR) await desk.screenshot({path:path.join(process.env.TEST_SHOTS_DIR,'action.png')});
    const visit=ctx.waitForEvent('page');await desk.click('#open');
    const opened=await visit;await opened.waitForURL(origin+'clouds');await opened.close();
    await desk.click('#cancel');
    let popup=await action();
    assert.equal(await popup.read('existing.progress'),40);
    assert.match(await popup.read('document.querySelector("#state").innerText'),/Already/);
    await popup.press('#zh');await popup.close();
    await desk.waitForFunction(()=>document.documentElement.lang==='zh-CN');
    await article.goto('about:blank');
    popup=await action();
    assert.equal(await popup.read('document.documentElement.lang'),'zh-CN');
    assert.match(await popup.read('document.querySelector("#state").innerText'),/普通 HTTP/);
    assert.equal(await popup.read('document.querySelector("#result").hidden'),true);
    await popup.press('#en');await popup.close();
    await article.goto(origin+'empty');
    popup=await action();assert.match(await popup.read('document.querySelector("#state").innerText'),/No readable/);
    await popup.close();
    await desk.reload();
    assert.equal(await desk.locator('.row').count(),4);
    // Exercise both actual UIs and their downloaded files.
    const offline=await ctx.newPage();
    const standalone=path.resolve(__dirname,'../LXReadThyme.html');
    await offline.goto(require('node:url').pathToFileURL(standalone).href);
    async function transfer(from,to,update) {
      const ready=from.waitForEvent('download');
      await from.click('#export');await from.click('#submit');
      const result=await ready;
      const file=path.join(userData,update?'update.json':'first.json');
      await result.saveAs(file);
      await to.locator('#json').setInputFiles(file);
      if(update) await to.check('#sync');
      await to.click('#submit');
    }
    await transfer(desk,offline,false);
    assert.equal(await offline.locator('.row').count(),4);
    await offline.locator('.row').first().click();await offline.fill('#percent','75');await offline.click('#submit');
    await transfer(offline,desk,true);
    assert.match(await desk.locator('.row').first().innerText(),/75%/);
    await article.goto(origin+'clouds');
    popup=await action();
    assert.equal(await popup.read('existing.progress'),75);
    await popup.close();
    assert.equal(await other.content(),untouched);
    assert.equal(await other.evaluate(()=>localStorage.length),0);
    assert.deepEqual(seen,['unrelated',...Object.keys(stories),'clouds','empty','clouds']);
    console.log(JSON.stringify({channel,version:browser.version(),toolbar:true,articles:4,restricted:true,isolated:true,permissions:manifest.permissions}));
  } finally {await ctx.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
