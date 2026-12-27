const {chromium}=require('playwright');
const fs=require('node:fs'), path=require('node:path'), os=require('node:os');
const assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||'extension'), channel=process.argv[3]||'chrome';
const sheet=`<style>
body{margin:0;background:#f8f7f2;color:#163349;font:20px/1.6 Georgia,serif}
main{width:58%;max-width:800px;margin-left:9%;padding:76px 0 85vh}
header{position:sticky;top:0;background:#f8f7f2;padding:22px 9%;border-bottom:1px solid #afbac2;font:600 13px 'Segoe UI';letter-spacing:3px}
h1{font-size:57px}h2,[role=heading]{font:46px/1.25 Georgia;margin:0 0 20px}
h3,h4{font:32px Georgia;margin:40px 0 14px}
p{max-width:64ch}section{min-height:500px;margin-bottom:70px}small{color:#88441c;letter-spacing:2px;font:600 13px 'Segoe UI'}
figure{margin:32px 0}figcaption{font:14px 'Segoe UI';margin-top:8px}
</style>`;
const pageHTML=`<!doctype html><html lang="en"><meta charset="utf-8"><title>Shoreline notebook</title>${sheet}
<header>ESTUARY JOURNAL &nbsp; / &nbsp; SURVEY NOTES</header>
<main><section><h1 id="coast">Reading the shoreline</h1><p>Notes on a changing shore, from the sea wall to the outer flats.</p></section>
<section><h2 id="start">Before the walk</h2><h4>Equipment</h4></section>
<section><h2 id="dupe">The salt marsh</h2><h3>Field notes</h3></section>
<section><h2 id="transect">Mapping the tidal flats</h2>
<p>The morning tide leaves a pale stripe of sand behind each ridge. Follow the edge of the water and the small changes in elevation become easier to see.</p>
<figure><svg viewBox="0 0 780 170" aria-label="Water level profile">
<rect width="780" height="170" fill="#e5ebe8"/>
<path d="M0 127Q65 127 138 48T304 59T490 86T670 50T780 115V170H0Z" fill="#afc7c5"/>
<path d="M0 102Q100 -13 195 81T400 102T590 59T780 102V170H0Z" fill="#467681"/>
<path d="M0 115Q83 66 205 116T439 116T670 125L780 145V170H0Z" fill="#193e52"/>
<path d="M0 84H780M390 0V170" stroke="white" stroke-dasharray="5 6"/><circle cx="390" cy="84" r="6" fill="#ffd289"/>
</svg><figcaption>Fig. 2 &nbsp; / &nbsp; Three water profiles along the same sandbank</figcaption></figure>
<h3>Field notes</h3><p>At the first stake the sand is coarse. By the last one it feels as smooth as clay. Record the texture at every crossing.</p></section>
<section><div role="heading" aria-level="2" id="dupe">A line of shorebirds</div><h3>Counting pairs</h3><h3>Reading tracks</h3></section>
<section><h2>Back to the harbour</h2><h3>Further observations</h3></section>
<h1 hidden>hidden</h1><div style="opacity:0"><h2>faint</h2></div><h2 aria-hidden="true">skip</h2>
<pre><h2>code</h2></pre><h2 contenteditable>edit</h2><div role="heading" aria-level="99">invalid</div></main></html>`;
async function waitFor(fn) {
  const end=Date.now()+10000;
  while(Date.now()<end){
    const value=await fn();if(value)return value;
    await new Promise(r=>setTimeout(r,60));
  }
  throw Error('Expected browser target did not appear');
}
async function run(){
  assert.ok(fs.existsSync(path.join(root,'manifest.json')),'Unpack the extension first');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dunlin-extension-'));
  const ctx=await chromium.launchPersistentContext(dir,{channel,locale:'zh-CN',offline:true,headless:true,
    ignoreDefaultArgs:['--disable-extensions'],args:['--enable-unsafe-extension-debugging','--enable-extensions'],
    viewport:{width:1440,height:900}});
  try{
    ctx.setDefaultTimeout(7000);
    console.log(os.platform(),os.release(),channel,ctx.browser().version());
    const cdp=await ctx.browser().newBrowserCDPSession();
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:root});
    const origin='chrome-extension://'+id, url='https://fixture.invalid/';
    await ctx.route(url+'**',route=>route.fulfill({contentType:'text/html',body:pageHTML}));
    const other=ctx.pages()[0];await other.goto(url+'other');
    const tab=await ctx.newPage();await tab.goto(url+'article');
    const trigger=async()=>{
      await tab.bringToFront();
      const {targetInfos}=await cdp.send('Target.getTargets',{filter:[{type:'tab'}]});
      const target=targetInfos.find(t=>t.url===tab.url());
      await cdp.send('Extensions.triggerAction',{targetId:target.targetId,id});
    };
    const host=tab.locator('[data-lx-dunlin]');
    const $=s=>host.locator(s),click=s=>$(s).click();
    const original=await tab.locator('html').innerHTML();
    assert.equal(await host.count(),0);await trigger();
    await $('#query').waitFor();
    assert.equal(await host.getAttribute('lang'),'en');
    assert.equal(await other.locator('[data-lx-dunlin]').count(),0);
    assert.equal(await $('.jump').count(),12);
    await $('.fold').first().click();
    await $('#query').fill('tidal');await $('#query').press('Enter');
    assert.ok(await tab.evaluate(()=>scrollY>850));await click('#clear');
    await click('#expand');await $('.jump').nth(5).click();
    assert.equal(await $('[aria-current=location]').textContent(),'Mapping the tidal flats');
    if(process.env.LX_CAPTURE)await tab.screenshot({caret:'initial',path:path.join(process.env.LX_CAPTURE,'action.png')});
    await $('#query').press('Alt+ArrowDown');
    assert.equal(await $('[aria-current=location]').getAttribute('data-index'),'6');
    await click('#export');assert.doesNotMatch(await $('#result').inputValue(),/https:/);
    await click('#links');
    const output=await $('#result').inputValue();
    assert.match(output,/article#transect/);assert.doesNotMatch(output,/#dupe|#field|#fake/);
    const download=tab.waitForEvent('download');await click('#save');
    const file=await download;
    assert.equal(fs.readFileSync(await file.path(),'utf8'),output+'\n');
    await click('#txt');assert.match(await $('#result').inputValue(),/Field notes/);
    await click('#back');await click('#dock');assert.ok((await host.boundingBox()).x<100);
    await click('#minimize');await click('#restore');
    await tab.evaluate(()=>window.scrollTo(0,0));
    await $('[data-index="0"][aria-current]').waitFor();
    await click('#zh');await click('#close');await host.waitFor({state:'detached'});
    assert.equal(await tab.locator('html').innerHTML(),original);
    await trigger();await $('#query').waitFor();assert.equal(await host.getAttribute('lang'),'zh-CN');
    await tab.evaluate(()=>document.querySelector('main').replaceChildren());
    await click('#refresh');await $('#empty').waitFor();assert.match(await $('#empty').textContent(),/标题/);
    await tab.evaluate(()=>{const h=document.createElement('h2');h.textContent='New heading';document.querySelector('main').append(h)});
    await click('#refresh');await $('.jump').waitFor(); assert.equal(await $('.jump').textContent(),'New heading');
    await tab.evaluate(()=>{
      const parent=document.querySelector('main');
      parent.innerHTML='<h1>API <code>read()</code></h1><h2><button>Summary</button></h2><h3 id="body">Unique</h3>';
    });
    await $('.jump').first().click();
    await $('.normal .feedback:not(:empty)').waitFor();
    await click('#refresh');
    assert.deepEqual(await $('.jump').allTextContents(),['API read()','Summary','Unique']);
    await click('#export');await click('#links');
    assert.match(await $('#result').inputValue(),/#body/);
    await tab.evaluate(()=>document.querySelector('main').id='body');
    await click('#txt');assert.doesNotMatch(await $('#result').inputValue(),/#body/);
    await click('#back');
    await tab.evaluate(()=>{document.querySelector('main').innerHTML='<h2>Walk</h2>'.repeat(501)});
    await click('#refresh');
    await $('.jump').nth(499).waitFor();
    assert.equal(await $('.jump').count(),500);
    assert.match(await $('.normal .feedback').textContent(),/500/);
    await click('#close');
    const pref=await ctx.newPage();
    await pref.bringToFront();await pref.goto(origin+'/popup.html');
    await pref.waitForFunction(()=>document.documentElement.lang==='zh-CN'&&document.querySelector('#notice').textContent.includes('受限'));
    assert.deepEqual(await pref.evaluate(()=>chrome.storage.local.get(null)),{language:'zh-CN'});
    await pref.evaluate(()=>chrome.storage.local.set({language:'unknown'}));
    await tab.bringToFront();await trigger();await $('#query').waitFor();assert.equal(await host.getAttribute('lang'),'en');
    await click('#zh');await trigger();await host.waitFor({state:'detached'});

    // popup.js targets the active tab and closes on successful injection.
    // Leave the article first, then reload the helper only while it targets itself.
    await tab.goto('chrome://version/');
    await pref.bringToFront();
    assert.equal(await pref.evaluate(async()=>(await chrome.tabs.getCurrent()).active),true,'fault helper must be the active tab before reload');
    assert.deepEqual(await pref.evaluate(()=>chrome.storage.local.get(null)),{language:'zh-CN'});
    await pref.addInitScript(()=>{
      const area=chrome.storage.local;
      window.failedStorageCalls=[];
      for(const k of ['get','set'])Object.defineProperty(area,k,{value:async()=>{
        window.failedStorageCalls.push(k);
        throw Error('disabled for fault test');
      }});
    });
    await pref.reload();
    await pref.waitForFunction(()=>document.documentElement.lang==='en'&&document.querySelector('#notice').textContent.includes('restricted'));
    assert.deepEqual(await pref.evaluate(()=>window.failedStorageCalls),['get']);
    await pref.locator('#zh').click();
    await pref.waitForFunction(()=>document.documentElement.lang==='zh-CN'&&/受限.*本次/.test(document.querySelector('#notice').textContent));
    await pref.locator('#en').click();
    await pref.waitForFunction(()=>document.documentElement.lang==='en'&&/restricted.*session only/.test(document.querySelector('#notice').textContent));
    assert.deepEqual(await pref.evaluate(()=>window.failedStorageCalls),['get','set','set']);
    await pref.close();

    // A real restricted toolbar action must still use the saved language.
    await trigger();
    const popup=await waitFor(async()=> (await cdp.send('Target.getTargets')).targetInfos.find(t=>t.url===origin+'/popup.html'));
    const {sessionId}=await cdp.send('Target.attachToTarget',{targetId:popup.targetId});
    let seq=0;
    async function readStatus(){
      const call=++seq;
      const response=new Promise(resolve=>{
        function receive(e){
          if(e.sessionId!==sessionId)return;
          const m=JSON.parse(e.message);if(m.id!==call)return;
          cdp.off('Target.receivedMessageFromTarget',receive);
          resolve(m.result?.result.value);
        }
        cdp.on('Target.receivedMessageFromTarget',receive);
      });
      await cdp.send('Target.sendMessageToTarget',{sessionId,message:JSON.stringify({id:call,method:'Runtime.evaluate',params:{expression:'document.getElementById("notice")?.textContent',returnByValue:true}})});
      return response;
    }
    await waitFor(async()=>/受限/.test(await readStatus()));
    assert.equal(await other.locator('[data-lx-dunlin]').count(),0);
    console.log('PASS real MV3, isolation, jumps, export links, dock, cleanup, dynamic rescan, restricted popup');
  }finally{await ctx.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
