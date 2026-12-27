'use strict';
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const dir = path.resolve(process.argv[2] || 'extension');
const channel = process.argv[3] || 'chrome';
const out = process.env.ALDER_PROOF;
const titles = ['Alder grove field guide','A weekend by the lake','Working with natural dyes'];
async function until(probe, label, timeout=12000) {
  const end = Date.now()+timeout;
  while (Date.now()<end) {
    if (await probe()) return;
    await new Promise(resolve=>setTimeout(resolve,120));
  }
  throw Error('Timed out: '+label);
}
async function run() {
  assert.ok(fs.existsSync(path.join(dir,'manifest.json')), 'unpacked MV3 manifest required');
  const manifest = JSON.parse(fs.readFileSync(path.join(dir,'manifest.json')));
  assert.equal(manifest.manifest_version,3);
  assert.deepEqual(manifest.permissions.sort(),['alarms','storage','tabs']);
  assert.equal(manifest.incognito,'not_allowed');
  for (const key of ['host_permissions','optional_host_permissions','content_scripts','externally_connectable','commands'])
    assert.ok(!(key in manifest));
  const profile = fs.mkdtempSync(path.join(os.tmpdir(),'alder-'+channel+'-'));
  let ctx,cdp,id,base;
  async function start() {
    ctx = await chromium.launchPersistentContext(profile,{channel,headless:true,locale:'zh-CN',offline:true,
      viewport:{width:1440,height:900},ignoreDefaultArgs:['--disable-extensions'],
      args:['--enable-unsafe-extension-debugging','--enable-extensions']});
    ctx.setDefaultTimeout(9000);
    console.log('browser',channel,ctx.browser().version(),os.platform(),os.release());
    cdp = await ctx.browser().newBrowserCDPSession();
    // Some browser builds disable a temporary CDP install when the profile restarts.
    const current = worker=>worker.url().startsWith('chrome-extension://'+id+'/');
    const old = id && (ctx.serviceWorkers().find(current) ||
      await ctx.waitForEvent('serviceworker',{predicate:current,timeout:8000}).catch(()=>null));
    console.log('profile extension',old?'resumed on startup':'loading original manifest');
    if (!old) {
      const loaded = await cdp.send('Extensions.loadUnpacked',{path:dir});
      if (id) assert.equal(id,loaded.id);
      id = loaded.id;
    }
    base = 'chrome-extension://'+id+'/index.html';
    await ctx.route('https://*.invalid/**',route=>{
      const n = Number(new URL(route.request().url()).pathname.slice(1));
      return route.fulfill({contentType:'text/html',body:'<title>'+titles[n]+'</title><main>Station '+n+'</main>'});
    });
  }
  async function invoke(source) {
    await source.bringToFront();
    const {targetInfos} = await cdp.send('Target.getTargets',{filter:[{type:'tab'}]});
    const target = targetInfos.find(t=>t.url===source.url());
    assert.ok(target,'source tab');
    const next = ctx.waitForEvent('page');
    await cdp.send('Extensions.triggerAction',{id,targetId:target.targetId});
    const ui = await next;
    await ui.waitForURL(url=>url.href.startsWith(base));
    await ui.locator('#save').waitFor();
    return ui;
  }
  const records = page=>page.evaluate(async()=> (await chrome.storage.local.get('items')).items||[]);
  const badge = page=>page.evaluate(()=>chrome.action.getBadgeText({}));
  const alarm = page=>page.evaluate(()=>chrome.alarms.get('due'));
  try {
    await start();
    const tabs = [ctx.pages()[0],await ctx.newPage(),await ctx.newPage()];
    for (const [i,tab] of tabs.entries()) await tab.goto('https://field-notes.invalid/'+i);
    const blocked = await ctx.newPage();
    await blocked.goto(channel==='chrome'?'chrome://version':'edge://version');
    let ui = await invoke(tabs[0]);
    assert.equal(await ui.title(),'LXRemindAlder');
    assert.equal(await ui.getAttribute('html','lang'),'en');
    assert.equal(await ui.inputValue('#url'),tabs[0].url());
    assert.equal(await ui.inputValue('#title'),titles[0]);
    assert.deepEqual(await records(ui),[]);
    const spare = await ui.evaluate(async()=>{
      const w=await chrome.windows.create({url:'https://field-notes.invalid/2',focused:false});
      return w.id;
    });
    await ui.bringToFront();
    await ui.click('#choose');
    assert.equal(await ui.locator('#choices input').count(),3);
    await ui.evaluate(win=>chrome.windows.remove(win),spare);
    await ui.locator('#choices label').filter({hasText:titles[1]}).locator('input').check();
    await ui.click('#zh');
    assert.equal(await ui.locator('#choices input:checked').count(),2);
    await ui.click('#en');
    await ui.click('[data-quick="15"]');
    await ui.click('#save');
    await until(async()=> (await records(ui)).length===2,'multi-save');
    const pair = await records(ui);
    assert.deepEqual(pair.map(r=>r.title).sort(),titles.slice(0,2).sort());
    assert.equal(pair[0].due,pair[1].due);
    await until(async()=> (await alarm(ui))?.scheduledTime===pair[0].due,'scheduled after write');
    assert.equal(await badge(ui),'');
    const count = ctx.pages().length;
    // Bring the fixture close to its deadline. The actual alarm must update the badge without a panel.
    await ui.evaluate(async()=>{
      const {items} = await chrome.storage.local.get('items');
      items[0].due=Date.now()+4500;
      await chrome.storage.local.set({items});
    });
    await until(async()=> (await alarm(ui))?.scheduledTime < Date.now()+5500,'near deadline armed');
    const worker = ctx.serviceWorkers().find(w=>w.url().startsWith('chrome-extension://'+id));
    assert.ok(worker);
    await ui.close();
    await until(async()=>await worker.evaluate(()=>chrome.action.getBadgeText({}))==='1','actual alarm',55000);
    assert.equal(ctx.pages().length,count-1);
    console.log('PASS real toolbar, two selected, alarm fired with workspace closed');
    ui=await invoke(tabs[2]);
    await ui.waitForFunction(()=>document.querySelector('#due').textContent==='1');
    await ui.click('#choose');
    await ui.locator('#choices label').filter({hasText:titles[0]}).locator('input').check();
    await ui.click('[data-quick="tomorrow"]');
    if (process.env.AXE_PATH) {
      await ui.evaluate(fs.readFileSync(process.env.AXE_PATH,'utf8'));
      assert.deepEqual(await ui.evaluate(async()=>(await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])),[]);
    }
    if (out) await ui.screenshot({path:path.join(out,'action.png')});
    await ui.click('#today');
    await ui.locator('[data-action="done"]').first().click();
    await until(async()=>await badge(ui)==='','complete');
    await ui.click('#done');
    await ui.locator('[data-action="restore"]').first().click();
    await until(async()=>await badge(ui)==='1','restore');
    await ui.click('#today');
    await ui.locator('[data-action="postpone"]').first().click();
    await until(async()=>await badge(ui)==='','postpone');
    for (const [i,tab] of tabs.entries()) assert.equal(await tab.locator('main').innerText(),'Station '+i);
    const restricted = await invoke(blocked);
    await restricted.locator('#notice').filter({hasText:'restricted'}).waitFor();
    assert.equal(await restricted.inputValue('#url'),'');
    await restricted.click('#zh');
    await ui.waitForFunction(()=>document.documentElement.lang==='zh-CN');
    await restricted.close();
    const visit = ctx.waitForEvent('page');
    const todayCount = await ui.locator('#today b').textContent();
    await ui.click(todayCount==='0'?'#later':'#today');
    await ui.locator('[data-action="open"]').first().click();
    const opened = await visit;
    await opened.waitForURL(/field-notes\.invalid/);
    await opened.close();
    assert.equal(ctx.pages().length,count);
    await ui.evaluate(async()=>{
      const {items} = await chrome.storage.local.get('items');
      items[0].due=Date.now()-90000;
      items[1].due=Date.now()+3600000;
      await chrome.storage.local.set({items});
    });
    await until(async()=>await badge(ui)==='1' && !!await alarm(ui),'before restart');
    await ui.evaluate(async()=>{
      await chrome.alarms.clear('due');
      await chrome.action.setBadgeText({text:''});
    });
    await ctx.close();
    await start();
    await until(async()=>ctx.serviceWorkers().some(w=>w.url().startsWith('chrome-extension://'+id)),'worker restarted');
    const restarted = ctx.serviceWorkers().find(w=>w.url().startsWith('chrome-extension://'+id));
    await until(()=>restarted.evaluate(async()=> (await chrome.action.getBadgeText({}))==='1' &&
      !!await chrome.alarms.get('due')),'catch up and repair alarm');
    ui = await ctx.newPage();
    await ui.goto(base);
    await ui.waitForFunction(()=>document.documentElement.lang==='zh-CN');
    assert.equal((await records(ui)).length,2);
    await ui.evaluate(()=>chrome.storage.local.clear());
    await until(async()=>await badge(ui)==='' && !await alarm(ui),'cleared badge and alarm');
    await ui.waitForFunction(()=>document.documentElement.lang==='en' && document.querySelector('#due').textContent==='0');
    await ui.close();
    const one = await ctx.newPage();
    await one.goto('https://field-notes.invalid/2');
    ui=await invoke(one);
    await ui.click('[data-quick="tomorrow"]');
    await ui.click('#save');
    await until(async()=> (await records(ui)).length===1,'single capture');
    assert.equal((await records(ui))[0].url,one.url());
    assert.equal((await records(ui))[0].title,titles[2]);
    await ui.click('#later');
    await ui.click('[data-action="edit"]');
    await ui.fill('#title','Revised notes');
    await ui.click('#save');
    await until(async()=> (await records(ui))[0]?.title==='Revised notes','edit one');
    await ui.click('[data-action="remove"]');
    await ui.click('#confirm');
    await until(async()=>!(await records(ui)).length,'remove one');
    await ui.evaluate(()=>chrome.storage.local.set({lang:'invalid'}));
    await ui.reload();
    await ui.locator('#save').waitFor();
    assert.equal(await ui.getAttribute('html','lang'),'en');
    await ui.evaluate(()=>chrome.storage.local.set({items:'unreadable'}));
    await ui.locator('#warning').waitFor();
    await until(async()=>await badge(ui)==='!','unreadable data');
    await ui.click('#zh');
    await ui.fill('#url','https://scratch.invalid/0');
    await ui.click('[data-quick="tomorrow"]');
    await ui.click('#save');
    await ui.locator('.entry').waitFor();
    assert.equal(await ui.getAttribute('html','lang'),'zh-CN');
    assert.equal(await records(ui),'unreadable');
    await ui.evaluate(()=>chrome.storage.local.clear());
    await until(async()=>await badge(ui)==='','recovery');
    console.log('PASS other-window exclusion, single capture, edit, delete, unreadable storage fallback');
    console.log('PASS restricted page, manual visit, no unrelated mutations, language, restart, clear');
  } finally {await ctx?.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
