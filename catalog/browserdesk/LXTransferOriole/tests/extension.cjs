'use strict';
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const http = require('node:http');
const C = require('../extension/core.js');
const dir = path.resolve(process.argv[2] || 'extension');
const channel = process.argv[3] || 'chrome';
const capture = process.env.ORIOLE_CAPTURE;
const destination = fs.mkdtempSync(path.join(process.env.ORIOLE_TEST_DIR || os.tmpdir(),'oriole-'));
const chunk = Buffer.alloc(32768,65);
const streams = new Map();
const server = http.createServer((req,res) => {
  const name = req.url.slice(1);
  if (!name) {
    res.setHeader('Content-Type','text/html');
    res.end('<title>Local sample</title><h1>Isolated page</h1>' +
      ['Atlas-tiles.bin','Ocean-survey.bin','Field-notes.bin','Index.txt','Signal.bin'].map(f=>
        '<a href="/'+f+'" download>'+f+'</a> ').join(''));
    return;
  }
  if (!/^[\w.-]+\.(bin|txt)$/.test(name)) {res.writeHead(404);res.end();return;}
  const size = ({'Index.txt':1,'Atlas-tiles.bin':420,'Ocean-survey.bin':880})[name] || 1600;
  const start = Number(req.headers.range?.match(/bytes=(\d+)/)?.[1] || 0);
  let sent = start;
  res.setHeader('Content-Disposition','attachment; filename="'+name+'"');
  res.setHeader('Content-Type','application/octet-stream');
  if (name !== 'Field-notes.bin') {
    res.setHeader('Accept-Ranges','bytes');
    res.setHeader('Content-Length',size*chunk.length-start);
    if (start) {
      res.statusCode = 206;
      res.setHeader('Content-Range','bytes '+start+'-'+(size*chunk.length-1)+'/'+size*chunk.length);
    }
  }
  function write() {
    if (res.writableNeedDrain || (size>1 && sent>=size*chunk.length*.8)) return;
    sent += chunk.length;
    if (sent >= size*chunk.length) {clearInterval(timer);res.end(chunk);}
    else res.write(chunk);
  }
  const timer = setInterval(write,name==='Ocean-survey.bin'?25:55);
  streams.set(name,res);
  res.on('close',()=>clearInterval(timer));
  write();
});
async function run() {
  const manifest = JSON.parse(fs.readFileSync(path.join(dir,'manifest.json')));
  assert.deepEqual(manifest.permissions,['downloads']);
  assert.equal(manifest.manifest_version,3);
  for(const k of ['background','host_permissions','content_scripts','commands','optional_permissions']) assert.ok(!manifest[k]);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  const ctx = await chromium.launchPersistentContext(destination,{
    channel,headless:true,locale:'zh-CN',acceptDownloads:true,
    viewport:{width:552,height:580}, deviceScaleFactor:2,
    downloadsPath:destination, ignoreDefaultArgs:['--disable-extensions'],
    args:['--enable-unsafe-extension-debugging','--disable-background-networking',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']
  });
  try {
    const errors=[], blocked=[];
    ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
    await ctx.route(/^https?:/, route=>{
      if (route.request().url().startsWith(origin+'/')) return route.continue();
      blocked.push(route.request().url());return route.abort();
    });
    const page=ctx.pages()[0] || await ctx.newPage();
    page.setDefaultTimeout(35000);
    const cdp=await ctx.browser().newBrowserCDPSession();
    await cdp.send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:destination,eventsEnabled:true});
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:dir});
    console.log(channel,(await cdp.send('Browser.getVersion')).product,'MV3 loaded');
    const url='chrome-extension://'+id+'/'+manifest.action.default_popup;
    await page.goto(origin);
    const idle=await ctx.newPage();
    await idle.goto(origin);
    const locked=await ctx.newPage();
    await locked.goto(channel==='msedge'?'edge://version':'chrome://version');
    const title=await locked.title();
    async function open(){
      const p=await ctx.newPage();
      p.setDefaultTimeout(35000);
      await p.goto(url);
      await p.locator('#shelf').waitFor({state:'attached'});
      return p;
    }
    const p=await open();
    assert.equal(await p.evaluate(()=>document.documentElement.lang),'en');
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    await p.locator('#empty:visible').waitFor();
    if(capture){
      fs.writeFileSync(path.join(capture,'popup-languages.json'),JSON.stringify(await p.evaluate(()=>{
        const lang=i=>Object.fromEntries(Object.entries(UI.words).map(([key,pair])=>[key,pair[i]]));
        return {en:lang(0),'zh-CN':lang(1)};
      })));
    }
    await p.evaluate(()=>{
      const original=chrome.downloads.search;
      chrome.downloads.search=async()=>{throw Error('unavailable')};
      window.restore=()=>{chrome.downloads.search=original;};
    });
    await p.locator('#failed:visible').waitFor();
    await p.evaluate(()=>window.restore());
    await p.locator('#retry').click();
    await p.locator('#empty:visible').waitFor();
    const start = async name => {
      const event = page.waitForEvent('download');
      await page.getByText(name,{exact:true}).click();
      await event;
    };
    const row = name=>p.locator('.transfer').filter({hasText:name});
    const get = name=>p.evaluate(async name=>(await chrome.downloads.search({state:'in_progress'}))
      .find(it=>it.filename.endsWith(name))?.paused,name);
    const first='Atlas-tiles.bin', other='Ocean-survey.bin';
    await start(first);
    await start(other);
    await start('Field-notes.bin');
    await start('Index.txt');
    await p.bringToFront();
    console.log('Started four local files');
    await row(first).getByRole('button',{name:/Pause/}).waitFor();
    await p.waitForFunction(()=>document.querySelectorAll('.transfer').length===4);
    await row('Index.txt').getByText('Complete',{exact:true}).waitFor();
    await row('Field-notes.bin').getByText(/Unknown size/).waitFor();
    assert.equal(await get(first),false);
    await p.waitForFunction(()=>document.querySelector('.transfer progress')?.value >= 5);
    const firstButton=row(first).getByRole('button',{name:/Pause/});
    await firstButton.focus();
    const beforeRefresh=await firstButton.elementHandle();
    await p.waitForFunction(()=>document.querySelector('.transfer progress')?.value >= 10);
    assert.equal(await beforeRefresh.evaluate(el=>el===document.activeElement),true);
    await firstButton.click();
    await row(first).getByRole('button',{name:/Resume/}).waitFor();
    assert.equal(await get(first),true);
    assert.equal(await get(other),false);
    assert.ok(!(await p.locator('body').innerText()).includes('127.0.0.1'));
    assert.ok(!(await p.locator('body').innerText()).includes(destination));
    await p.waitForFunction(()=>[...document.querySelectorAll('progress')].some(x=>x.value>=25 && x.value<100));
    if(capture) {
      await p.screenshot({path:path.join(capture,'action.png'),fullPage:true});
      fs.writeFileSync(path.join(capture,'popup-a11y.txt'),await p.locator('body').ariaSnapshot());
    }
    if(process.env.ORIOLE_AXE){
      await p.evaluate(fs.readFileSync(process.env.ORIOLE_AXE,'utf8'));
      const issues=await p.evaluate(async()=>(await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>n.target)]));
      assert.deepEqual(issues,[]);
    }
    await p.locator('#zh').click();
    await row(first).getByRole('button',{name:/继续/}).press('Enter');
    await row(first).getByRole('button',{name:/暂停/}).waitFor();
    assert.equal(await get(first),false);
    await p.locator('#export').click();
    const raw=await p.locator('#output').inputValue();
    assert.doesNotMatch(raw,/Atlas|Ocean|\.txt|Field|127\.0|https?:|filename|"id"|path|url/i);
    const parsed=C.parse(raw);
    assert.equal(parsed.length,4);
    assert.ok(parsed.some(r=>r.samples.some(s=>s.state==='paused')));
    if(capture) fs.writeFileSync(path.join(capture,channel+'-sample.json'),raw);
    await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw Error('denied')}}}));
    await p.locator('#copy').click();
    assert.match(await p.locator('#copyStatus').textContent(),/Ctrl/);
    await p.keyboard.press('Escape');
    await p.evaluate(()=>{const fn=chrome.downloads.pause;chrome.downloads.pause=async()=>{chrome.downloads.pause=fn;throw Error('private error')};});
    await row(first).getByRole('button',{name:/暂停/}).click();
    await p.locator('#error:visible').waitFor();
    assert.equal(await get(first),false);
    await row(first).getByRole('button',{name:/暂停/}).click();
    await row(first).getByRole('button',{name:/继续/}).waitFor();
    await p.close();
    const again=await open();
    await again.locator('.transfer').first().waitFor();
    assert.equal(await again.evaluate(()=>document.documentElement.lang),'zh-CN');
    assert.equal(await again.getByText('Index.txt').count(),0);
    assert.deepEqual(await again.evaluate(()=>Object.values(localStorage)),['zh-CN']);
    await again.locator('#en').click();
    await again.evaluate(()=>localStorage.setItem('oriole.language','xx'));
    await again.reload();
    assert.equal(await again.evaluate(()=>document.documentElement.lang),'en');
    await again.addInitScript(()=>{Object.defineProperty(window,'localStorage',{get(){throw Error()}})});
    await again.reload();
    await again.locator('#zh').click();
    assert.equal(await again.evaluate(()=>document.documentElement.lang),'zh-CN');
    await locked.bringToFront();
    await again.evaluate(()=>chrome.action.openPopup());
    await again.waitForFunction(async()=> (await chrome.runtime.getContexts({contextTypes:['POPUP']})).length===1);
    const popupContexts=await again.evaluate(()=>chrome.runtime.getContexts({contextTypes:['POPUP']}));
    assert.equal(popupContexts[0].documentUrl,url);
    console.log('Toolbar popup verified from a restricted tab');
    await again.waitForFunction(()=>chrome.extension.getViews({type:'popup'})[0]?.document.querySelector('.transfer'));
    const metrics=await again.evaluate(()=>{
      const view=chrome.extension.getViews({type:'popup'})[0];
      return [view.innerWidth,view.innerHeight,view.document.body.scrollWidth,view.document.querySelectorAll('.transfer').length];
    });
    console.log('Popup width, height, content width, transfers',metrics);
    assert.ok(metrics[0]>=320 && metrics[2]<=metrics[0]+1 && metrics[3]>=2);
    assert.equal(await locked.title(),title);
    for(const tab of [page,idle]) assert.equal(await tab.locator('body *').count(),6);
    assert.deepEqual(errors,[]);
    assert.deepEqual(blocked,[]);
    console.log('PASS downloads, pause/resume, state, isolation, privacy, recovery');
  } finally {await ctx.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{server.closeAllConnections();server.close()});
