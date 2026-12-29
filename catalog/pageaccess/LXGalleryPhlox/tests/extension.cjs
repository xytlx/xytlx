const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const dir = path.resolve(process.argv[2]), channel = process.argv[3];
const url = 'https://reader.invalid/post';
const img = (alt, id, attr='') => '<img alt="'+alt+'" src="/'+id+'.svg" '+attr+'>';
const fixture = '<!doctype html><html><head><style>body{margin:0}article{width:760px;padding:18px;background:#ebf4ff}'+
  'img{display:block;width:220px;height:140px;margin:8px}button{font-size:20px}</style></head><body>'+
  '<button id="prior">Reading</button>'+img('outside','other')+'<div style="height:620px"></div>'+
  '<article id="post">'+img('hidden before','one','style="display:none"')+img('First &lt;b&gt;','one')+
  img('Duplicate','one')+img('pixel','tiny')+'<div hidden>'+img('hidden','hidden')+'</div>'+
  '<div aria-hidden="true">'+img('hidden','hidden2')+'</div>'+
  '<div style="opacity:0">'+img('hidden','hidden3')+'</div>'+
  '<div style="overflow:hidden;width:4px;height:4px">'+img('clipped','clip')+'</div>'+
  '<img data-src="/secret.svg" alt="Deferred">'+img('Broken','broken')+
  img('small','small','style="width:2px"')+img('Second','two')+img('Third','three')+
  '</article><section id="blank" style="height:160px">Text only</section><div style="height:900px"></div></body></html>';

async function main() {
  const manifest = JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
  assert.deepEqual(manifest.permissions.slice().sort(), ['activeTab','scripting','storage']);
  assert.equal(manifest.manifest_version,3);
  assert.ok(!manifest.host_permissions && !manifest.content_scripts);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(),'phlox-test-'));
  const ctx = await chromium.launchPersistentContext(profile, {
    channel, headless:true, offline:true, locale:'zh-CN', viewport:{width:1440,height:900},
    ignoreDefaultArgs:['--disable-extensions'],
    args:['--enable-extensions','--enable-unsafe-extension-debugging','--disable-background-networking']
  });
  try {
    console.log(os.type(),os.release(),channel,ctx.browser().version());
    const page = ctx.pages()[0];
    page.setDefaultTimeout(45000);
    const log = [];
    page.on('pageerror',error=>console.error('Fixture error',error.message));
    ctx.on('weberror',error=>console.error('Context error',error.error().message));
    await page.route('**/*', async route => {
      const u = new URL(route.request().url());
      log.push(u.pathname);
      if (u.href===url) return route.fulfill({contentType:'text/html',body:fixture});
      if (u.pathname==='/broken.svg') return route.fulfill({status:404, body:''});
      const side = u.pathname==='/tiny.svg'?1:180;
      return route.fulfill({contentType:'image/svg+xml',headers:{'cache-control':'no-store'},
        body:'<svg xmlns="http://www.w3.org/2000/svg" width="'+side+'" height="'+side+'"><rect width="100%" height="100%" fill="#1a74c5"/></svg>'});
    });
    const cdp = await ctx.browser().newBrowserCDPSession();
    await cdp.send('Target.setDiscoverTargets',{discover:true});
    const {id} = await cdp.send('Extensions.loadUnpacked',{path:dir});
    const worker = ctx.serviceWorkers().find(w=>w.url().includes(id)) ||
      await ctx.waitForEvent('serviceworker',{predicate:w=>w.url().includes(id),timeout:60000});
    assert.ok(await worker.evaluate(()=>chrome.action.onClicked.hasListeners()),'Toolbar listener ready');
    await page.goto(url,{waitUntil:'networkidle',timeout:60000});
    await page.bringToFront();
    const tab = (await cdp.send('Target.getTargets',{filter:[{type:'tab'}]})).targetInfos.find(t=>t.url===url);
    assert.ok(tab);
    console.log('Loaded unpacked extension and fixture');
    const original = await page.content();
    const baseline = log.slice();
    const host = page.locator('lx-gallery-phlox');
    const start = async () => {
      await cdp.send('Extensions.triggerAction',{id,targetId:tab.targetId});
      console.log('Action dispatched');
      await host.locator('#scan').waitFor({state:'visible'});
      console.log('Picker opened');
    };
    const pick = async sel => {
      const point = await page.locator(sel).boundingBox();
      await page.mouse.click(point.x+12,point.y+12);
    };
    const gone = async () => {
      await host.waitFor({state:'detached'});
      assert.equal(await page.content(), original);
    };
    await page.focus('#prior');
    await page.evaluate(()=>scrollTo(0,600));
    await start();
    assert.equal(await host.locator('#panel').getAttribute('lang'),'en');
    await pick('img[alt^="First"]');
    console.log('Selected',await host.locator('#outline').textContent());
    await host.locator('#scan').click();console.log('Scan clicked');
    const frames=host.locator('.frame');
    await frames.first().waitFor();
    assert.equal(await frames.count(),3);
    assert.deepEqual(await frames.locator('.name').allTextContents(),['First <b>','Second','Third']);
    assert.equal(await frames.locator('b').count(),0);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await host.locator('#large canvas').waitFor();
    assert.match(await host.locator('#position').innerText(),/02/);
    await host.locator('#lang').click();
    assert.equal(await host.locator('#panel').getAttribute('lang'),'zh-CN');
    if(process.env.GALLERY_SHOTS) await page.screenshot({path:path.join(process.env.GALLERY_SHOTS,'fixture.png')});
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await gone();
    assert.equal(await page.evaluate(()=>scrollY),600);
    assert.equal(await page.evaluate(()=>document.activeElement.id),'prior');
    await start();
    assert.equal(await host.locator('#panel').getAttribute('lang'),'zh-CN');
    await pick('#post');
    await host.locator('#scan').click();console.log('Scan clicked');
    await frames.first().waitFor();
    await page.keyboard.press('End');
    await host.locator('#jump').click();
    await gone();
    assert.ok(await page.locator('[alt="Third"]').evaluate(el=>Math.abs(el.getBoundingClientRect().y+70-innerHeight/2)<3));
    await page.evaluate(()=>document.querySelector('#blank').scrollIntoView({block:'center'}));
    await start();await pick('#blank');await host.locator('#scan').click();console.log('Scan clicked');
    await host.locator('#notice').waitFor();
    await host.locator('#lang').click();
    await page.keyboard.press('Escape');await gone();
    await start();
    await host.locator('#close').click(); await gone();
    await page.evaluate(()=>scrollTo(0,600));
    await start();
    await pick('img[alt^="First"]');
    await page.keyboard.press('Escape'); await gone();
    await start();
    await pick('img[alt^="First"]');
    await host.locator('#narrower').click();
    await host.locator('#scan').click();
    await frames.first().waitFor();
    assert.equal(await frames.count(),1);
    await host.locator('#again').click();
    await pick('img[alt^="First"]');
    await host.locator('#scan').click();
    await frames.first().waitFor();
    assert.equal(await frames.count(),3);
    await page.keyboard.press('Escape');await gone();
    assert.deepEqual(log,baseline);
    assert.ok(!log.includes('/secret.svg'));
    assert.equal(await page.evaluate(()=>localStorage.length),0);
    const prefs=await worker.evaluate(()=>chrome.storage.local.get(null));
    assert.deepEqual(prefs,{lang:'en'});
    await worker.evaluate(()=>chrome.storage.local.set({lang:'invalid'}));
    await start();
    assert.equal(await host.locator('#panel').getAttribute('lang'),'en');
    await page.keyboard.press('Escape');await gone();
    // The second fixture uses only our original landscapes and no web assets.
    await page.addScriptTag({path:path.resolve(__dirname,'../src/samples.js')});
    await page.evaluate(async()=>{
      const album=document.createElement('article');
      album.style.width='1100px';
      document.body.replaceChildren(album);
      for(const item of sampleSet()){
        const image=new Image();image.src=item.image.toDataURL();
        image.alt=item.name;image.style.display='inline-block';
        album.append(image);
        await image.decode();
      }
      scrollTo(0,0);
    });
    await start();
    await page.mouse.click(200,270);
    await host.locator('#lang').click();
    await host.locator('#scan').click();
    await frames.first().waitFor();
    assert.equal(await frames.count(),8);
    await page.keyboard.press('ArrowDown');
    assert.equal(await host.locator('.frame[aria-current=true]').getAttribute('data-index'),'4');
    if(process.env.GALLERY_SHOTS) await page.screenshot({path:path.join(process.env.GALLERY_SHOTS,'zh.png'),animations:'disabled'});
    await page.keyboard.press('Escape');
    await host.waitFor({state:'detached'});
    console.log('PASS toolbar, region, skip/unique/order, focus, scroll, jump, cleanup, language, no extra requests');
  } finally {
    await ctx.close();
    fs.rmSync(profile,{recursive:true,force:true,maxRetries:5});
  }
}
main().catch(e=>{console.error(e); process.exitCode=1});
