const { chromium }=require('playwright');
const fs=require('node:fs'), path=require('node:path'), os=require('node:os');
const assert=require('node:assert/strict');
const directory=path.resolve(process.argv[2]||'extension'), channel=process.argv[3]||'chrome';
const manifest=JSON.parse(fs.readFileSync(path.join(directory,'manifest.json')));
assert.equal(manifest.manifest_version,3);
assert.deepEqual([...manifest.permissions].sort(),['activeTab','scripting']);
for (const key of ['host_permissions','content_scripts','optional_permissions','optional_host_permissions','commands','externally_connectable']) assert.ok(!manifest[key]);
const fixture = [
 ['A winter crossing','8:50','5.6K views','2025-04-18'],
 ['Inside the glass studio','24:32','1.4M views','Jan 10, 2026'],
 ['Rain over the old port','12:07','12.8万次播放','2026年2月17日'],
 ['Beneath the salt flats','1:01:05','920K views','2025-11-05'],
 ['Two hours before sunrise','16:45','640,800 views','2025/9/2'],
 ['Letters from the coast','9:41','710.2K views','2025-10-21'],
 ['In the field with cranes','LIVE','0 views','2 days ago'],
 ['An orchard in spring','34:10','350K views','2026-03-07']
];
const html='<!doctype html><meta charset="utf-8"><style>article,li{height:250px}</style><form><input value="private"></form>'+
  fixture.map(([title,d,v,t],i)=>i%2 ?
  '<ul><li><a href="/watch/'+i+'">'+title+'</a><span> • '+d+' • '+v+' • '+t+'</span></li></ul>' :
  '<article itemscope itemtype="https://schema.org/VideoObject"><h3><a href="/watch/'+i+'">'+title+'</a></h3><time>'+t+'</time> <i class="duration">'+d+'</i> <span class="views">'+v+'</span><span hidden>999M views</span></article>').join('')+
  '<div hidden><article><a href="/watch/hidden">Secret</a> 8:50</article></div>'+
  '<article style="opacity:0"><a href="/watch/zero">Invisible</a> 8:50</article>'+
  '<article><a href="/watch/1">Duplicate</a> 6:50</article>'+
  '<div class="video-card"><a href="javascript:alert(1)">bad</a> 8:50</div>'+
  '<article><a href="/news">Unrelated</a> 27 comments</article>'+
  '<iframe srcdoc="<li><a href=/watch/a>Subframe</a> 8:50</li>"></iframe>';
const origin='https://screening.test';
async function run() {
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'peony-ext-'));
  const start=()=>chromium.launchPersistentContext(profile,{channel,headless:true,locale:'zh-CN',offline:true,
    viewport:{width:1440,height:900},ignoreDefaultArgs:['--disable-extensions'],
    args:['--enable-extensions','--enable-unsafe-extension-debugging','--no-first-run']});
  let ctx, cdp, id;
  const errors=[], requests=[];
  async function setup() {
    ctx=await start();
    ctx.setDefaultTimeout(25000);
    ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
    await ctx.route('**/*',async r=>{
      const u=r.request().url();
      if (u.startsWith(origin+'/')) return r.fulfill({contentType:'text/html',body:u.endsWith('/empty')?'<p>Plain</p>':html});
      if (u.startsWith('chrome-extension:')) return r.continue();
      requests.push(u); return r.abort();
    });
    console.log(channel,ctx.browser().version());
    cdp=await ctx.browser().newBrowserCDPSession();

    ({id}=await cdp.send('Extensions.loadUnpacked',{path:directory}));
    const matches=w=>w.url()==='chrome-extension://'+id+'/worker.js';
    const worker=ctx.serviceWorkers().find(matches) || await ctx.waitForEvent('serviceworker',{predicate:matches,timeout:25000});
    assert.ok(await worker.evaluate(()=>chrome.action.onClicked.hasListeners()));
    console.log('Listener ready');
  }
  async function open(p) {
    await p.bringToFront();
    const targets=await cdp.send('Target.getTargets',{filter:[{type:'tab'}]});
    const tab=targets.targetInfos.find(t=>t.url===p.url());
    assert.ok(tab);
    const uiPromise=ctx.waitForEvent('page');
    await cdp.send('Extensions.triggerAction',{id,targetId:tab.targetId});
    const ui=await uiPromise;
    await ui.waitForURL('chrome-extension://'+id+'/desk.html*');
    await ui.waitForSelector('body[data-ready]');
    return ui;
  }
  try {
    await setup();
    const other=ctx.pages()[0], page=await ctx.newPage();
    await other.goto(origin+'/other');
    await page.goto(origin+'/videos');
    const original=await page.content(), unrelated=await other.content();
    assert.equal(ctx.pages().length,2);
    let ui=await open(page);
    assert.equal(await ui.locator('html').getAttribute('lang'),'en');
    assert.match(await ui.title(),/LXSlidePeony/);
    const titles=()=>ui.locator('.row .name').allTextContents();
    assert.deepEqual(await titles(),fixture.map(r=>r[0]));
    assert.doesNotMatch(await ui.locator('body').innerText(),/private|999M|Secret|Invisible/);
    await ui.locator('.row .name').nth(2).click();
    assert.equal(await ui.inputValue('#f-views'),fixture[2][2]);
    assert.equal(await ui.inputValue('#f-date'),fixture[2][3]);
    await ui.keyboard.press('Escape');
    await ui.click('#views');
    assert.deepEqual((await titles()).slice(0,3),[fixture[1][0],fixture[3][0],fixture[5][0]]);
    await ui.click('.row .name');
    for (const [k,i] of [['duration',1],['views',2],['date',3]]) assert.equal(await ui.inputValue('#f-'+k),fixture[1][i]);
    await ui.keyboard.press('Escape');
    for (const i of [0,1,2,4]) await ui.locator('.row .pick').nth(i).click();
    await ui.locator('.up').nth(1).click();
    assert.equal(await ui.locator('.queued .qname').first().textContent(),fixture[3][0]);
    await ui.mouse.move(0,0);
    if (process.env.SHOTS) await ui.screenshot({path:path.join(process.env.SHOTS,'action.png')});
    const download=ui.waitForEvent('download');
    await ui.click('#export');
    const saved=JSON.parse(fs.readFileSync(await (await download).path()));
    assert.deepEqual(saved.map(r=>r.title),await ui.locator('.queued .qname').allTextContents());
    assert.deepEqual(Object.keys(saved[0]).sort(),['date','duration','title','url','views']);
    await ui.locator('.row .locate').nth(2).click();
    await page.waitForFunction(()=>scrollY>100);
    assert.equal(await other.evaluate(()=>scrollY),0);
    assert.equal(await page.content(),original);
    assert.equal(await other.content(),unrelated);
    await ui.bringToFront();
    const link=ctx.waitForEvent('page');
    await ui.locator('.row .open').first().click();
    const opened=await link;
    await opened.waitForURL(origin+'/watch/1');
    await opened.close();
    await page.goto(origin+'/changed');
    await ui.click('.locate');
    await ui.getByText(/original page has changed/i).first().waitFor();
    await ui.click('#zh');
    const worker=(await cdp.send('Target.getTargets')).targetInfos.find(t=>t.type==='service_worker' && t.url.startsWith('chrome-extension://'+id));
    if (worker) await cdp.send('Target.closeTarget',{targetId:worker.targetId});
    await page.goto(origin+'/units');
    await page.setContent('<ul><li><a href="/video/47">Cliffs</a> · 1小时8分12秒 · 2万次观看</li><li><a href="/video/48">海</a> · 5m 3s · 0 views</li></ul>');
    ui=await open(page);
    await ui.click('.row .name');
    assert.equal(await ui.inputValue('#f-duration'),'1小时8分12秒');
    await ui.keyboard.press('Escape');
    await page.goto(origin+'/empty');
    ui=await open(page);
    assert.match(await ui.innerText('#notice'),/没有识别/);
    await page.goto('chrome://version/');
    ui=await open(page);
    assert.match(await ui.innerText('#notice'),/受限/);
    await ui.click('#sample');
    assert.ok((await titles()).length>0);
    await ctx.close();
    await setup();
    const fresh=await ctx.newPage();
    await fresh.goto(origin+'/fresh');
    ui=await open(fresh);
    assert.equal(await ui.getAttribute('html','lang'),'zh-CN');
    assert.equal((await titles()).length,8);
    assert.equal(await ui.locator('.queued').count(),0);
    assert.deepEqual(requests,[]); assert.deepEqual(errors,[]);
    console.log('PASS toolbar, scan, sort, edit fields, queue, locate, open, isolation, stale document, empty, restricted, worker '+(worker?'stop':'asleep')+', browser restart');
  } finally {await ctx?.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});