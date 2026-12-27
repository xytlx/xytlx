'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {chromium} = require('playwright');
const directory = path.resolve(process.argv[2] || 'extension');
const channel = process.argv[3] || 'chrome';
const output = process.env.PLOVER_SHOTS;
const story = '<!doctype html><html lang="en"><meta charset="utf-8"><title>Letters from the coast</title>' +
  '<style>body{background:#f1eee7;color:#302937;margin:0}header{background:#264c4b;color:#fff;font:600 18px Georgia;padding:25px 9%}header b{float:right;font:14px system-ui}article{max-width:820px;margin:55px auto 130px}h1{font:54px Georgia;margin:12px 0 18px;letter-spacing:-1px}p{font:22px/1.7 Georgia;margin:24px 0}small{color:#436260;font:600 14px system-ui;letter-spacing:1.6px}hr{border:0;border-top:1px solid #a6b3a8;margin:28px 0}a{color:#315c58}</style>' +
  '<body><header>Coastal Letters <b>Fiction &nbsp; / &nbsp; Reading edition</b></header><article>' +
  '<small>FIELD NOTES &nbsp; · &nbsp; NO. 07</small><h1>The keeper’s second key</h1><small>SHORT STORY &nbsp; / &nbsp; SAMPLE TEXT</small><hr>' +
  '<p>On the last night of winter, the tide left a parcel on the steps. Inside it was &gt;!a <em>copper</em> key!&lt; and a map of the harbor.</p>' +
  '<p>In the margin, a penciled note read ||Look beneath the bell||. The rest had faded to the color of sand.</p>' +
  '<p>When the fog lifted, the <strong>north</strong> tower was dark. On the shore, &gt;!two<br>footprints!&lt; pointed out to sea.</p>' +
  '<p>We folded the map and waited for the first ferry. Nobody spoke.</p>' +
  '<hr><a href="#index">Return to the story index</a></article></body></html>';
const exclusions = '<form>||alpha||<input value="north tower"><textarea>||beta||</textarea></form>' +
  '<div contenteditable><p>||typing||</p></div><div role="textbox">||draft||</div><div hidden>||quiet||</div>' +
  '<div style="opacity:0">||silent||</div><p>plain<a href="#x">||linked||</a>plain</p>' +
  '<input type=password value="synthetic"><iframe srcdoc="<p>||frame||</p>"></iframe>' +
  '<p>&gt;!left</p><p>right!&lt;</p><p>foo<span hidden>x</span>bar</p>';
async function wait(probe, note) {
  const until = Date.now()+12000;
  do {
    const result = await probe();
    if (result) return result;
    await new Promise(resolve => setTimeout(resolve,45));
  } while (Date.now()<until);
  throw Error('Timeout waiting for '+note);
}

// Attach to the actual toolbar popup, which is not a regular Playwright Page.
async function toolbar(cdp,id,page) {
  await page.bringToFront();
  const tabs = await cdp.send('Target.getTargets',{filter:[{type:'tab'}]});
  const tab = tabs.targetInfos.find(t=>t.url===page.url());
  assert.ok(tab,'test tab');
  await cdp.send('Extensions.triggerAction',{id,targetId:tab.targetId});
  const list = async()=> (await cdp.send('Target.getTargets')).targetInfos;
  const view = await wait(async()=> (await list()).find(t=>t.url==='chrome-extension://'+id+'/popup.html'),'popup');
  const {sessionId} = await cdp.send('Target.attachToTarget',{targetId:view.targetId});
  let seq=0;
  const requests=new Map();
  function receive(e) {
    if(e.sessionId!==sessionId) return;
    const m=JSON.parse(e.message);
    if(requests.has(m.id)) requests.get(m.id)(m);
  }
  cdp.on('Target.receivedMessageFromTarget',receive);
  async function evaluate(expression) {
    const i=++seq;
    let timer;
    const message=JSON.stringify({id:i,method:'Runtime.evaluate',params:{expression,awaitPromise:true,returnByValue:true}});
    try {
      const response=new Promise((resolve,reject)=>{
        requests.set(i,resolve);
        timer=setTimeout(()=>reject(Error('No response from popup')),8000);
      });
      await cdp.send('Target.sendMessageToTarget',{sessionId,message});
      const packet=await response;
      if(packet.error || packet.result.exceptionDetails) throw Error(JSON.stringify(packet.error||packet.result.exceptionDetails));
      return packet.result.result.value;
    } finally { clearTimeout(timer); requests.delete(i); }
  }
  const ready=()=>wait(()=>evaluate('document.body?.dataset.ready === "yes"'),'ready');
  await ready();
  const button=async key=>{
    await evaluate('document.getElementById('+JSON.stringify(key)+').click()');
    await ready();
  };
  return {evaluate,button,ready,close:async()=>{
    cdp.off('Target.receivedMessageFromTarget',receive);
    await cdp.send('Target.closeTarget',{targetId:view.targetId});
    await wait(async()=>!(await list()).some(t=>t.targetId===view.targetId),'closed popup');
  }};
}

async function run(){
  const manifest=JSON.parse(fs.readFileSync(path.join(directory,'manifest.json')));
  assert.equal(manifest.manifest_version,3);
  assert.deepEqual(manifest.permissions.sort(),['activeTab','scripting']);
  for(const k of ['background','content_scripts','host_permissions','optional_permissions','commands','content_security_policy']) assert.ok(!manifest[k]);
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'plover-ext-'));
  const ctx=await chromium.launchPersistentContext(profile,{
    channel,headless:true,offline:true,locale:'zh-CN',viewport:{width:1440,height:900},
    ignoreDefaultArgs:['--disable-extensions'],args:['--enable-extensions','--enable-unsafe-extension-debugging']
  });
  try {
    ctx.setDefaultTimeout(7000);
    console.log(channel,ctx.browser().version());
    const cdp=await ctx.browser().newBrowserCDPSession();
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:directory});
    await ctx.route('https://reader.invalid/**',route=>route.fulfill({contentType:'text/html; charset=utf-8',body:
      route.request().url().endsWith('skip')?exclusions:story}));
    const other=ctx.pages()[0];
    await other.goto('https://reader.invalid/other');
    const page=await ctx.newPage();
    await page.goto('https://reader.invalid/story');
    const before=await page.locator('body').innerHTML();
    await page.evaluate(()=>{window.original=document.querySelector('em').firstChild;
      document.querySelector('a').addEventListener('click',e=>{e.preventDefault();window.followed=true;});});
    const count=()=>page.locator('[data-plover-hit]').count();
    const first=page.locator('[data-plover-hit]').first();
    assert.equal(await count(),0);
    let pop=await toolbar(cdp,id,page);
    assert.equal(await pop.evaluate('document.documentElement.lang'),'en');
    assert.equal(await pop.evaluate('document.body.scrollWidth<=410 && document.body.scrollHeight<=600'),true);
    assert.equal(await count(),0);
    await pop.evaluate('document.querySelector("#words").value="north tower"');
    await pop.button('apply');
    assert.equal(await count(),4,await pop.evaluate('document.querySelector("#message").textContent'));
    assert.ok(!await pop.evaluate('JSON.stringify(localStorage).includes("north tower")'));
    await pop.close();
    assert.equal(await other.locator('body').innerHTML(),before);
    assert.doesNotMatch(await page.locator('article').innerText(),/footprints|copper|beneath|north/i);
    await first.press('Enter');
    assert.match(await page.locator('article').innerText(),/copper/);
    await first.press('Space');
    assert.doesNotMatch(await page.locator('article').innerText(),/copper/);
    await page.locator('[data-plover-hit]').nth(1).click();
    if(output) await page.screenshot({path:path.join(output,'action.png')});
    await page.locator('[data-plover-pause]').click();
    assert.match(await page.locator('article').innerText(),/north/);
    await page.locator('[data-plover-pause]').click();
    assert.doesNotMatch(await page.locator('article').innerText(),/north/);
    assert.match(await page.locator('article').innerText(),/beneath/);
    await page.locator('[data-plover-all]').click();
    assert.doesNotMatch(await page.locator('article').innerText(),/beneath/);
    pop=await toolbar(cdp,id,page);
    assert.equal(await pop.evaluate('document.querySelector("#words").value'),'north tower');
    await pop.button('zh');
    assert.equal(await first.innerText(),'揭开');
    await pop.button('paragraph');
    await pop.button('remember');
    await pop.button('apply');
    assert.equal(await count(),3);
    assert.doesNotMatch(await page.locator('article').innerText(),/fog lifted/);
    assert.equal(await pop.evaluate('document.body.scrollHeight<=600'),true);
    await pop.close();
    await page.locator('[data-plover-restore]').click();
    assert.equal(await page.locator('body').innerHTML(),before);
    assert.ok(await page.evaluate(()=>window.original===document.querySelector('em').firstChild));
    await page.locator('a').click();
    assert.ok(await page.evaluate(()=>window.followed));
    await page.goto('https://reader.invalid/skip');
    const clean=await page.locator('body').innerHTML();
    pop=await toolbar(cdp,id,page);
    assert.equal(await pop.evaluate('document.documentElement.lang'),'zh-CN');
    assert.equal(await pop.evaluate('document.querySelector("#words").value'),'north tower');
    await pop.button('remember');
    await pop.button('apply');
    assert.equal(await count(),0);
    assert.equal(await page.locator('body').innerHTML(),clean);
    await pop.evaluate('document.querySelector("#words").value=""');
    const imported=JSON.stringify({v:1,markers:true,scope:'match',keywords:['Sky','云层']});
    await pop.evaluate('(()=>{const data=new DataTransfer();data.setData("text/plain",'+JSON.stringify(imported)+');document.querySelector("#words").dispatchEvent(new ClipboardEvent("paste",{clipboardData:data,cancelable:true}));})()');
    assert.equal(await pop.evaluate('document.querySelector("#words").value'),'Sky\n云层');
    assert.equal(await pop.evaluate('document.querySelector("#match").getAttribute("aria-pressed")'),'true');
    assert.ok(!await pop.evaluate('JSON.stringify(localStorage).includes("tower")'));
    await pop.evaluate('localStorage.setItem("LXMaskPlover.1.lang","it")');
    await pop.close();
    await page.goto('chrome://version/');
    pop=await toolbar(cdp,id,page);
    assert.equal(await pop.evaluate('document.documentElement.lang'),'en');
    assert.match(await pop.evaluate('document.querySelector("#message").textContent'),/regular|restricted/i);
    await pop.close();
    await page.goto('https://reader.invalid/back');
    assert.equal(await count(),0);
    pop=await toolbar(cdp,id,page);
    await pop.button('apply');
    assert.equal(await count(),3);
    await pop.close();
    await first.press('Enter');
    pop=await toolbar(cdp,id,page);
    await pop.evaluate('document.querySelector("#words").value="a"');
    await page.evaluate(()=>{const p=document.createElement('p');p.id='extra';p.textContent='a'.repeat(450);document.body.append(p);});
    await pop.button('apply');
    assert.match(await pop.evaluate('document.querySelector("#message").textContent'),/Too much/);
    assert.equal(await count(),3,'a rejected scan must leave existing covers in place');
    assert.equal(await first.getAttribute('aria-expanded'),'true');
    assert.match(await page.locator('article').innerText(),/copper/);
    assert.doesNotMatch(await page.locator('article').innerText(),/beneath/);
    await page.locator('#extra').evaluate(node=>node.remove());
    await pop.evaluate('void Object.defineProperty(window,"localStorage",{get(){throw new DOMException("Denied","SecurityError")}})');
    await pop.button('zh');
    assert.equal(await pop.evaluate('document.documentElement.lang'),'zh-CN');
    await pop.button('remember');
    assert.equal(await pop.evaluate('document.querySelector("#remember").checked'),false);
    await pop.button('restore');
    assert.equal(await page.locator('body').innerHTML(),before);
    await pop.close();
    console.log('PASS toolbar, page isolation, per-hit keyboard, pause, re-cover, restoration, preference, restricted page and recovery');
  } finally { await ctx.close(); }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
