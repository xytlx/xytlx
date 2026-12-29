const { chromium }=require('playwright');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const assert=require('node:assert/strict');
const dir=path.resolve(process.argv[2]||'extension'), channel=process.argv[3]||'chrome';
const fixture=`<!doctype html><html lang="en"><title>Field log</title>
<style>
body{margin:0;color:#142848;background:#f6f9ff;font:17px/1.4 "Segoe UI",sans-serif}
header{padding:24px 5%;font-size:20px;font-weight:bold;background:#102443;color:white}
main{width:73%;padding-top:34px}section{width:100%;max-width:460px;margin:auto}
article{padding:12px 26px 20px;background:white;border:1px solid #dbe3f3;border-radius:12px;margin-bottom:14px}
h1{font:600 30px "Segoe UI";margin:6px 0 26px}h2{font-size:16px;color:#4142a7}p{line-height:1.35}
pre{padding:16px;background:#102443;color:#ddfaff;border-radius:8px}
table{border-collapse:collapse;width:100%}td,th{text-align:left;padding:8px 12px;border-bottom:1px solid #cfdaef}
th{background:#edf1ff}
</style><header>Field log &nbsp; / &nbsp; Expedition notes</header><main><section style="color:inherit">
<h1>Night survey at the north inlet</h1>
<article><h2>Lea</h2><p id="question">We have an hour before the tide turns. Which observation points should we revisit tonight?</p></article>
<article><h2>Finn</h2><p>Start at the bridge while the sky is still light, then walk north to the reed bed. We can compare each reading with last week's record when we get back.</p>
<table><tr><th>Station</th><th>Visit</th><th>Duration</th></tr><tr><td>Bridge</td><td>18:20</td><td>15 min</td></tr><tr><td>Reed bed</td><td>18:45</td><td>20 min</td></tr></table>
<p>To list both stations in visit order, run this on the local copy.</p>
<pre><code>SELECT station, visit FROM survey ORDER BY visit;                               -- field log</code></pre></article>
</section></main></html>`;
async function run(){
  assert.ok(fs.existsSync(path.join(dir,'manifest.json')),'missing extension');
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'fern-profile-'));
  const ctx=await chromium.launchPersistentContext(profile,{channel,headless:true,locale:'zh-CN',offline:true,
    viewport:{width:1440,height:900},ignoreDefaultArgs:['--disable-extensions'],
    args:['--enable-extensions','--enable-unsafe-extension-debugging','--disable-background-networking']});
  try{
    console.log(os.platform(),os.release(),channel,ctx.browser().version());
    const cdp=await ctx.browser().newBrowserCDPSession();
    await cdp.send('Target.setDiscoverTargets',{discover:true});
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:dir});
    const p=ctx.pages()[0];p.setDefaultTimeout(30000);
    // Installation is asynchronous. Trigger the real action only after the initial worker has registered it.
    const worker=ctx.serviceWorkers().find(w=>w.url().includes(id))||
      await ctx.waitForEvent('serviceworker',{predicate:w=>w.url().includes(id),timeout:45000});
    assert.equal(await worker.evaluate(()=>chrome.action.onClicked.hasListeners()),true);
    const blocked=[];
    await ctx.route('**/*',r=>{
      if(/^https:\/\/(one|two)\.invalid\//.test(r.request().url()))return r.fulfill({contentType:'text/html',body:fixture});
      blocked.push(r.request().url());return r.abort()
    });
    const visit=async name=>p.goto('https://'+name+'.invalid/thread');
    const loc=s=>p.locator(s);
    const panel=loc('lx-measure-fern');
    const find=s=>panel.locator(s);
    const click=s=>find('#'+s).click();
    const choose=async()=>{
      const {targetInfos}=await cdp.send('Target.getTargets',{filter:[{type:'tab'}]});
      const tab=targetInfos.find(t=>t.url===p.url());
      await cdp.send('Extensions.triggerAction',{id,targetId:tab.targetId});
      await find('#pick').waitFor();
      await loc('#question').click();
      await find('#length:enabled').waitFor();
    };
    const geometry=()=>p.evaluate(()=>['section','#question','pre','code','table'].map(s=>{
      const x=document.querySelector(s);return [Math.round(x.getBoundingClientRect().width),getComputedStyle(x).lineHeight]
    }));
    await visit('one');const start=await geometry();
    const raw=await loc('main').innerHTML();
    assert.equal(await panel.count(),0);
    await choose();
    assert.equal(await find('[lang]').first().getAttribute('lang'),'en');
    await click('parent');
    const grip=await find('#left').boundingBox(),section=await loc('main > section').boundingBox();
    assert.ok(grip.x+grip.width<=section.x+1,'left grip must not cover text');
    await p.mouse.move(grip.x+grip.width/2,grip.y+10);
    await p.mouse.down();await p.mouse.move(grip.x+65,grip.y+10,{steps:4});await p.mouse.up();
    assert.ok((await geometry())[0][0]<section.width-50);
    const key=async(id,key)=>find('#'+id).press(key);
    await key('length','End');await key('cap','Home');await key('spacing','End');
    const changed=await geometry();
    assert.equal(changed[0][0],320);assert.notEqual(changed[1][1],start[1][1]);
    for(const i of [2,3,4])assert.equal(changed[i][1],start[i][1]);
    assert.ok(await loc('pre').evaluate(e=>e.scrollWidth>e.clientWidth && getComputedStyle(e).overflowX==='auto'));
    await key('cap','End');await key('spacing','Home');await key('spacing','ArrowRight');
    await click('balanced');await click('wide');
    assert.ok((await geometry())[0][0]>660);
    await click('save');await find('#apply:enabled').waitFor();
    if(process.env.FERN_CAPTURE)await p.screenshot({path:path.join(process.env.FERN_CAPTURE,'action.png')});
    await click('zh');assert.equal(await find('[lang]').first().getAttribute('lang'),'zh-CN');
    await click('restore');assert.deepEqual(await geometry(),start);
    assert.equal(await loc('main').innerHTML(),raw);
    await p.reload();assert.equal(await panel.count(),0);
    await choose();await click('parent');
    assert.equal(await find('[lang]').first().getAttribute('lang'),'zh-CN');
    assert.equal(await find('#length').inputValue(),'72');
    await click('apply');assert.ok((await geometry())[0][0]>660);
    const inventory=await worker.evaluate(()=>chrome.storage.local.get(null));
    assert.deepEqual(Object.keys(inventory).sort(),['lang','layout:https://one.invalid']);
    assert.deepEqual(inventory['layout:https://one.invalid'],{length:100,cap:1080,spacing:1.5});
    await click('dock');await click('collapse');await click('collapse');await click('dock');
    await click('en');await click('restore');
    await visit('two');await choose();assert.ok(await find('#apply').isDisabled());
    await click('pick');await p.keyboard.press('Escape');
    await click('restore');assert.deepEqual(await geometry(),start);
    await worker.evaluate(()=>chrome.storage.local.set({lang:'bad'}));
    await visit('one');await choose();
    assert.equal(await find('[lang]').first().getAttribute('lang'),'en');
    await click('forget');await find('#apply:disabled').waitFor();
    await loc('article').first().evaluate(n=>n.style.backgroundColor='blue');
    await click('restore');
    assert.equal(await loc('article').first().evaluate(n=>n.style.backgroundColor),'blue');
    // Additional fault injection after exercising the unmodified unpacked extension.
    // The same panel in a normal page world has no extension storage API.
    await visit('two');
    await p.addScriptTag({path:path.join(dir,'layout.js')});
    await p.addScriptTag({path:path.join(dir,'panel.js')});
    await find('#pick').waitFor();
    assert.match(await find('#status').innerText(),/Storage unavailable/);
    await p.keyboard.press('ArrowDown');await p.keyboard.press('Enter');
    await click('zh');await click('focus');
    assert.ok(await find('#save').isDisabled());
    assert.equal(await find('#length').inputValue(),'54');
    assert.equal(await find('[lang]').first().getAttribute('lang'),'zh-CN');
    await click('restore');assert.deepEqual(await geometry(),start);
    assert.deepEqual(blocked,[]);console.log('PASS toolbar, scoped layout, spacing, protected content, restore, profiles',channel);
  }finally{await ctx.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
