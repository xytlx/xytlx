'use strict';
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const directory = path.resolve(process.argv[2] || 'extension');
const channel = process.argv[3] || 'chrome';

async function run() {
  const context = await chromium.launchPersistentContext('', {
    channel,headless:true,offline:true,locale:'zh-CN',viewport:{width:1440,height:900},
    ignoreDefaultArgs:['--disable-extensions'],
    args:['--enable-extensions','--enable-unsafe-extension-debugging']
  });
  try {
    const browser = context.browser();
    context.setDefaultTimeout(25000);
    console.log(channel, browser.version());
    const cdp = await browser.newBrowserCDPSession();
    const {id} = await cdp.send('Extensions.loadUnpacked',{path:directory});
    await context.route(/^https?:/, route => route.fulfill({
      contentType:'text/html',body:'<p>Synthetic tab</p>'}));
    const pages = [];
    for (const host of ['docs.atlas.test','map.atlas.test','private.atlas.test','studio.test',
                         'paper.test','blog.paper.test','unrelated.test','pinned.atlas.test']) {
      const page = pages.length ? await context.newPage() : context.pages()[0];
      await page.goto('https://'+host+'/example');
      pages.push(page);
    }
    await context.newPage(); // about:blank
    const target = (await cdp.send('Target.getTargets',{filter:[{type:'tab'}]}))
      .targetInfos.find(t=>t.url===pages[0].url());
    assert.ok(target);
    const opened = context.waitForEvent('page');
    await cdp.send('Extensions.triggerAction',{id,targetId:target.targetId});
    const p = await opened;
    await p.waitForURL('chrome-extension://'+id+'/index.html');
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.waitForSelector('#scan');
    const click = s=>p.locator('#'+s).click();
    assert.equal(await p.locator('html').getAttribute('lang'),'en');
    const outside=await context.newPage();
    await outside.goto('https://other.atlas.test/fixture');
    const other = await p.evaluate(async()=>{
      const tabs = await chrome.tabs.query({currentWindow:true});
      const lookup = host=>tabs.find(t=>t.url.includes(host)).id;
      await chrome.tabs.update(lookup('pinned.atlas'),{pinned:true});
      const original=await chrome.tabs.group({tabIds:[lookup('map.atlas')]});
      await chrome.tabGroups.update(original,{title:'Old notes',color:'yellow'});
      const win = await chrome.windows.create({tabId:lookup('other.atlas.test'),focused:false});
      return win.id;
    });
    await p.bringToFront();
    const actual = () => p.evaluate(async()=>{
      const gs=await chrome.tabGroups.query({});
      const ts=await chrome.tabs.query({});
      return Object.fromEntries(ts.filter(t=>t.url.startsWith('https:')).map(t=>[
        new URL(t.url).hostname,gs.find(g=>g.id===t.groupId)?.title ?? '-']));
    });
    await p.waitForFunction(async id=>(await chrome.tabs.query({windowId:id})).some(t=>
      t.url.startsWith('https://other.atlas.test/') && t.status==='complete'),other);
    const initial=await actual();
    assert.equal(initial['other.atlas.test'],'-');
    await click('scan');
    await p.waitForSelector('.result');
    assert.match(await p.innerText('#results'),/Special|Unsupported/);
    assert.match(await p.innerText('#results'),/Pinned/);
    assert.doesNotMatch(await p.innerText('#results'),/other\.atlas/);
    await click('examples');
    await click('review');
    assert.deepEqual(await actual(),initial);
    await p.keyboard.press('Escape');
    assert.deepEqual(await actual(),initial);
    // A second confirmation must reject a changed snapshot.
    await click('review');
    await pages[0].goto('https://changed.test/');
    await click('confirm');
    await p.waitForFunction(()=>document.querySelector('#notice').textContent.includes('changed'));
    assert.equal((await actual())['map.atlas.test'],'Old notes');
    await pages[0].goto('https://docs.atlas.test/');
    await click('scan');
    await click('review');
    await click('confirm');
    await p.waitForSelector('#undo:enabled');
    const grouped=await actual();
    assert.deepEqual(grouped,{...initial,'docs.atlas.test':'Research','map.atlas.test':'Research',
      'paper.test':'Reading','blog.paper.test':'Reading','studio.test':'Design'});
    assert.equal(await p.evaluate(async id=>(await chrome.tabs.query({windowId:id})).length,other),1);
    if (process.env.SHOTS) {
      await p.mouse.move(1,1);
      await p.screenshot({fullPage:true,path:path.join(process.env.SHOTS,'action.png')});
    }
    await click('zh');
    assert.equal(await p.locator('html').getAttribute('lang'),'zh-CN');
    await click('undo');
    await p.waitForSelector('#undo:disabled',{state:'attached'});
    assert.deepEqual(await actual(),initial);
    assert.equal(await p.evaluate(async()=> (await chrome.tabGroups.query({title:'Old notes'}))[0].color),'yellow');
    await p.reload();
    assert.equal(await p.locator('html').getAttribute('lang'),'zh-CN');
    await click('en');
    await click('scan');
    await click('review');
    await click('confirm');
    await p.waitForSelector('#undo:enabled');
    await pages[0].goto('https://moved.test/');
    await click('undo');
    await p.waitForSelector('#undo:disabled',{state:'attached'});
    assert.equal((await actual())['moved.test'],'Research');
    assert.equal((await actual())['map.atlas.test'],'Old notes');
    const local=await p.evaluate(()=>JSON.stringify(localStorage));
    assert.doesNotMatch(local,/moved\.test|pinned\.atlas|Old notes|docs\.atlas|unrelated\.test/);
    assert.deepEqual(errors,[]);
    console.log('PASS toolbar, manual scan, stale plan, pin, restricted page, other window, native groups, undo, changed host, storage');
  } finally {await context.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
