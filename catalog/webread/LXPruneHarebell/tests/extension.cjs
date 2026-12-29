const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const dir=path.resolve(process.argv[2]||'extension'),channel=process.argv[3]||'chrome';
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'harebell-ext-'));
const url='https://field.invalid/trails';
function fixture(){
  const art=fs.readFileSync(path.join(__dirname,'../src/landscape.svg'),'utf8');
  return '<!doctype html><html lang="en"><meta charset="utf-8"><title>Trail notes</title><style>'+
  'body{margin:0;background:#f3f7fa;color:#152840;font:17px/1.6 Georgia}header{background:#102946;color:white;padding:21px 7%;display:flex;gap:60px;font:600 16px system-ui;letter-spacing:.1em}nav{font:14px system-ui;letter-spacing:0}main{margin:48px 7%;max-width:820px}small{font:bold 12px system-ui;letter-spacing:.17em;color:#006d78}h1{font:normal 54px Georgia;margin:9px 0 18px}svg{width:100%;height:auto;display:block}section,aside{margin:22px 0;padding:20px 24px;background:white}h2,p{margin:0 0 6px}a{font:600 16px system-ui;color:#264ea0}footer{margin:22px 0;font:14px system-ui}</style>'+
  '<header>OPEN TRAILS<nav>Guides　 /　 Walking routes　 /　 North shore</nav></header><main><article><small>TRAIL GUIDE　 /　 08</small><h1>Along the northern inlet</h1>'+
  '<aside style="display: flex !important; color: navy"><a href="#unexpected" onclick="window.followed=true">Subscribe</a></aside>'+art+
  '<section><h2>The quiet shore</h2><p>Follow the water to the old boathouse. The path turns inland at the birch trees, then climbs a low ridge for an open view of the inlet.</p></section>'+
  '<section><h2>Route notes</h2><p>Start at the landing and keep the lake on your left.</p></section></article><footer>More routes in this series</footer></main></html>';
}
async function main(){
  assert.ok(fs.existsSync(path.join(dir,'manifest.json')),'Unpacked MV3 extension required');
  const ctx=await chromium.launchPersistentContext(profile,{channel,headless:true,locale:'zh-CN',offline:true,timeout:90000,viewport:{width:1440,height:900},
    ignoreDefaultArgs:['--disable-extensions'],args:['--enable-extensions','--enable-unsafe-extension-debugging','--disable-background-networking']});
  try{
    console.log(os.platform(),os.release(),channel,ctx.browser().version());
    const cdp=await ctx.browser().newBrowserCDPSession();
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:dir});
    const match=w=>w.url().includes(id);
    const worker=ctx.serviceWorkers().find(match)||await ctx.waitForEvent('serviceworker',{predicate:match,timeout:30000});
    await worker.evaluate(async()=>{await chrome.storage.local.get(null);if(!chrome.action.onClicked.hasListeners())throw Error('Action not registered')});
    console.log('Loaded MV3 with registered action');
    const blocked=[];
    await ctx.route('**/*',r=>{
      if([url,url+'/other'].includes(r.request().url()))return r.fulfill({contentType:'text/html',body:fixture()});
      blocked.push(r.request().resourceType());return r.abort();
    });
    const other=ctx.pages()[0];await other.goto(url+'/other');const before=await other.content();
    const page=await ctx.newPage();await page.goto(url);page.setDefaultTimeout(30000);
    const trigger=async()=>{
      const tab=(await cdp.send('Target.getTargets',{filter:[{type:'tab'}]})).targetInfos.find(t=>t.url===page.url());
      assert.ok(tab);await cdp.send('Extensions.triggerAction',{id,targetId:tab.targetId});
    };
    const host=page.locator('[data-lx-harebell]');
    const ui=s=>host.locator(s);
    const click=s=>{console.log('Action',s);return ui(s).click()};
    const pick=async s=>{
      const b=await page.locator(s).first().boundingBox();assert.ok(b);
      await page.mouse.move(b.x+15,b.y+b.height/2);
      await page.mouse.click(b.x+15,b.y+b.height/2);
    };
    assert.equal(await host.count(),0);
    const prev=await page.evaluate(()=>{window.item=document.querySelector('aside');return item.getAttribute('style')});
    await page.bringToFront();
    console.log('Fixture loaded');
    await trigger();console.log('Toolbar invoked');
    try{await ui('#hide').waitFor()}catch(error){
      console.error('Diagnostic',await worker.evaluate(async()=>{const [tab]=await chrome.tabs.query({active:true,lastFocusedWindow:true});return {badge:await chrome.action.getBadgeText({tabId:tab.id}),granted:!!tab.url}}));
      throw error;
    }
    assert.equal(await host.getAttribute('lang'),'en');
    const data=()=>worker.evaluate(()=>chrome.storage.local.get(null));
    assert.deepEqual(await data(),{});
    await pick('a');assert.equal(await page.evaluate(()=>!!window.followed),false);assert.equal(page.url(),url);
    await click('#path [data-tag="aside"]');await click('#hide');
    assert.ok(await page.locator('article aside').isHidden());assert.ok(await page.evaluate(()=>item.isConnected));
    await pick('footer');await click('#hide');
    await pick('section p');await click('#path [data-tag="section"]');
    await page.mouse.move(10,15);
    if(process.env.LX_PROOF)await page.screenshot({path:path.join(process.env.LX_PROOF,'action.png')});
    await click('#zh');assert.equal(await host.getAttribute('lang'),'zh-CN');
    assert.equal(await ui('#hiddenList button').count(),2);
    await click('#hiddenList button:first-of-type');
    assert.ok(await page.locator('article aside').isVisible());assert.ok(await page.locator('footer').isHidden());
    assert.ok(await page.evaluate(()=>item===document.querySelector('aside')));
    assert.equal(await page.getAttribute('article aside','style'),prev);
    await click('#preview');assert.equal(await ui('#hide').isVisible(),false);
    await page.emulateMedia({media:'print'});assert.ok(await host.isHidden());assert.ok(await page.locator('footer').isHidden());
    const pdf=await page.pdf();assert.ok(pdf.length>1000);if(process.env.LX_PDF)fs.writeFileSync(process.env.LX_PDF,pdf);
    await page.emulateMedia({media:'screen'});
    await click('#edit');await click('#restore');assert.ok(await page.locator('footer').isVisible());
    await pick('article aside');await click('#hide');await click('#close');
    assert.equal(await host.count(),0);assert.equal(await page.getAttribute('article aside','style'),prev);
    assert.deepEqual(await data(),{language:'zh-CN'});
    await trigger();await ui('#hide').waitFor();assert.equal(await host.getAttribute('lang'),'zh-CN');
    await click('#en');await click('#side');await click('#close');
    await worker.evaluate(()=>chrome.storage.local.set({language:'invalid'}));
    await trigger();await ui('#hide').waitFor();assert.equal(await host.getAttribute('lang'),'en');
    await pick('section p');await click('#hide');await pick('section h2');await click('#path [data-tag="section"]');await click('#hide');
    await click('#hiddenList button:last-of-type');assert.ok(await page.locator('section p').first().isHidden());
    await page.keyboard.press('Escape');assert.equal(await host.count(),0);assert.ok(await page.locator('section p').first().isVisible());
    // Exercise keyboard picking, a change made by the host, then an unavailable preference store.
    await trigger();await ui('#hide').waitFor();
    await page.locator('article a').focus();await page.keyboard.press('Alt+Enter');
    await click('#path [data-tag="aside"]');await click('#hide');
    await page.evaluate(()=>window.item.style.color='green');
    await click('#close');
    assert.deepEqual(await page.evaluate(()=>[item.style.display,item.style.getPropertyPriority('display'),item.style.color]),['flex','important','green']);
    await worker.evaluate(async()=>{
      const [tab]=await chrome.tabs.query({active:true,lastFocusedWindow:true});
      await chrome.scripting.executeScript({target:{tabId:tab.id},func:()=>{
        const fail=async()=>{throw Error('Store unavailable')};
        chrome.storage.local.get=fail;chrome.storage.local.set=fail;
      }});
    });
    await trigger();await ui('#hide').waitFor();
    assert.equal(await host.getAttribute('lang'),'en');await click('#zh');
    await ui('#notice:not(:empty)').waitFor();
    assert.equal(await host.getAttribute('lang'),'zh-CN');await click('#close');
    assert.deepEqual(await data(),{language:'invalid'});
    assert.equal(await other.content(),before);assert.deepEqual(blocked,[]);
    await page.goto('chrome://version/');await trigger();
    const until=Date.now()+6500;let badge;
    do{badge=await worker.evaluate(async()=>chrome.action.getBadgeText({tabId:(await chrome.tabs.query({active:true,lastFocusedWindow:true}))[0].id}));if(badge==='!')break;await page.waitForTimeout(100)}while(Date.now()<until);
    assert.equal(badge,'!');assert.equal(await host.count(),0);
    await page.goto(url);await trigger();await click('#preview');
    await page.evaluate(()=>{window.called=0;addEventListener('beforeprint',()=>window.called++)});
    await click('#print');await page.waitForFunction(()=>window.called>0);
    console.log('PASS toolbar grant, pick, identity, restore, locale, isolation, preview, native print event, restricted feedback');
  }catch(e){console.error(e.message);throw e}
  finally{console.log('Closing test profile');await ctx.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
