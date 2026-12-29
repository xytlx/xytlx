'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'), path=require('node:path'), os=require('node:os');
const assert=require('node:assert/strict');
const dir=path.resolve(process.argv[2] || 'extension'), channel=process.argv[3] || 'chrome';
const at=name=>'https://coast.test/'+name;
const titles={base:'Dune map',first:'Sandbar index',second:'Island trails',third:'Lagoon notes',tide:'Tide stations',inlet:'Inlet transects',later:'Salt marshes'};
const fixture=(route)=>route.request().url().startsWith(at('')) ?
  route.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><title>Survey · '+titles[route.request().url().split('/').pop()]+'</title>Field records'}) :
  route.abort();
async function until(fn,label){
  const limit=Date.now()+60000;
  do{
    const result=await fn();
    if(result) return result;
    await new Promise(done=>setTimeout(done,90));
  }while(Date.now()<limit);
  throw Error('Timeout: '+label);
}
async function main(){
  const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json')));
  assert.equal(manifest.manifest_version,3);
  assert.deepEqual(manifest.permissions.sort(),['sessions','tabs']);
  for(const name of ['host_permissions','content_scripts','externally_connectable']) assert.ok(!manifest[name]);
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'oriole-live-'));
  const ctx=await chromium.launchPersistentContext(profile,{
    channel, headless:true,timeout:150000, locale:'zh-CN', viewport:{width:1440,height:900},
    ignoreDefaultArgs:['--disable-extensions'],
    args:['--enable-extensions','--enable-unsafe-extension-debugging','--disable-background-networking']
  });
  try{
    const errors=[];
    ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
    await ctx.route(/^https?:/,fixture);
    const cdp=await ctx.browser().newBrowserCDPSession();
    console.log(os.platform(),os.release(),channel,ctx.browser().version());
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:dir});
    // A newly loaded unpacked extension may still be registering its toolbar event.
    const worker=await until(()=>ctx.serviceWorkers().find(w=>w.url().includes(id)),'worker');
    await until(()=>worker.evaluate(()=>chrome.action.onClicked.hasListeners()),'toolbar registration');
    const base=ctx.pages()[0];
    await base.goto(at('base'));
    const target=await until(async()=>(await cdp.send('Target.getTargets',{filter:[{type:'tab'}]}))
      .targetInfos.find(t=>t.url===base.url()),'toolbar target');
    await cdp.send('Extensions.triggerAction',{id,targetId:target.targetId});
    const p=await until(()=>ctx.pages().find(t=>t.url()==='chrome-extension://'+id+'/index.html'),'action');
    p.setDefaultTimeout(60000);
    await p.waitForSelector('#refresh');
    const click=s=>p.locator(s).click();
    const lang=()=>p.locator('html').getAttribute('lang');
    assert.equal(await lang(),'en');
    const opened=name=>p.evaluate(async url=>(await chrome.tabs.query({})).filter(t=>t.url===url || t.pendingUrl===url).length,at(name));
    const closed=()=>p.evaluate(()=>chrome.sessions.getRecentlyClosed());
    const closeTab=async name=>{
      const page=await ctx.newPage(); await page.goto(at(name)); await page.close();
      await until(async()=>(await closed()).some(r=>r.tab?.url===at(name)),name);
    };
    const select=async name=>{
      await click('#refresh');
      await p.locator('#search').fill(name);
      await p.locator('.entry').first().click();
    };
    const status=async key=>p.waitForSelector('#status[data-key="'+key+'"]');
    await closeTab('first');
    await closeTab('second');
    await select('first');
    await click('#zh');
    assert.equal(await lang(),'zh-CN');
    assert.equal(await p.inputValue('#search'),'first');
    await click('#restore'); await status('restored');
    await until(()=>opened('first'),'first restored');
    assert.equal(await opened('second'),0);
    await p.reload(); await p.waitForSelector('#refresh');
    assert.equal(await lang(),'zh-CN'); await click('#en');
    await select('second');
    const second=(await closed()).find(r=>r.tab?.url===at('second'));
    await p.evaluate(id=>chrome.sessions.restore(id),second.tab.sessionId);
    await closeTab('third');
    await click('#restore'); await status('expired');
    assert.equal(await opened('third'),0);
    await closeTab('base'); await select('base');
    assert.ok(await p.locator('#preview').getByText('Already open',{exact:true}).count());
    await click('#restore'); await p.waitForSelector('#confirm');
    await p.keyboard.press('Escape');
    assert.equal(await opened('base'),1);
    await click('#restore'); await click('#confirm'); await status('restored');
    await until(async()=>await opened('base')===2,'confirmed');
    const windowId=await p.evaluate(async urls=>(await chrome.windows.create({url:urls})).id,[at('tide'),at('inlet')]);
    await until(()=>p.evaluate(async id=>{
      const pages=await chrome.tabs.query({windowId:id});
      return pages.length===2 && pages.every(t=>t.status==='complete' && t.title.includes('Survey'));
    },windowId),'two tabs loaded');
    await p.evaluate(id=>chrome.windows.remove(id),windowId);
    await until(async()=>(await closed()).some(r=>r.window?.tabs?.some(t=>t.url===at('inlet'))),'closed window');
    await closeTab('later');
    await select('inlet');
    assert.equal(await p.locator('.page-row').count(),2);
    await p.locator('#search').fill('');
    if(process.env.ORIOLE_SHOTS) {
      await p.locator('#restore').hover();
      await p.screenshot({path:path.join(process.env.ORIOLE_SHOTS,'action.png')});
    }
    await click('#snapshot'); const pending=p.waitForEvent('download'); await click('#confirm');
    const saved=JSON.parse(fs.readFileSync(await (await pending).path(),'utf8'));
    if(process.env.ORIOLE_SHOTS)fs.writeFileSync(path.join(process.env.ORIOLE_SHOTS,'bridge.json'),JSON.stringify(saved));
    assert.ok(saved.sessions.some(s=>s.window?.tabs[1].url===at('inlet')));
    assert.ok(!JSON.stringify(saved).includes('sessionId'));
    await click('#restore'); await status('restored');
    await until(async()=>await opened('inlet') && await opened('tide'),'window restored');
    assert.equal(await opened('later'),0);
    assert.equal(await p.locator('#restore').isDisabled(),true,'no unintentional second restore');
    assert.ok(await p.evaluate(async urls=>(await chrome.windows.getAll({populate:true})).some(
      win=>win.tabs.map(t=>t.url||t.pendingUrl).join()===urls.join()),[at('tide'),at('inlet')]));
    assert.deepEqual(errors,[]);
    console.log('PASS action, languages, exact tab, stale item, open warning, snapshot, exact window');
  }finally{
    await ctx.close();
    fs.rmSync(profile,{recursive:true,force:true,maxRetries:5,retryDelay:300});
  }
}
main().catch(err=>{console.error(err);process.exitCode=1});
