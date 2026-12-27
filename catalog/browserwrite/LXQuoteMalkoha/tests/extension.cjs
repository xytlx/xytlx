'use strict';
const {chromium} = require('playwright');
const fs = require('node:fs');
const os = require('node:os');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(process.argv[2] || 'extension');
const channel = process.argv[3] || 'chrome';
const origin = 'https://studio.example';
const thread = origin + '/print-club/spring-edition';
const html = '<!doctype html><title>Print club</title><main>' +
  '<article id="comment-17"><p id="one">Can we print the cover on recycled stock?</p></article>' +
  '<div id="issuecomment-29"><p id="two">When do you need the <b>final illustrations?</b></p></div>' +
  '<article><p id="three">Could we include a fold-out map in the back?</p></article>' +
  '<form><p id="form">Form</p><input type="password"></form>' +
  '<div contenteditable id="edit">Editable</div><div id="long">'+'a'.repeat(4001)+'</div></main>';
async function run() {
  const m = JSON.parse(fs.readFileSync(path.join(root,'manifest.json')));
  assert.equal(m.manifest_version,3);
  assert.deepEqual(m.permissions.sort(),['activeTab','scripting','storage']);
  for(const k of ['host_permissions','content_scripts','optional_permissions','externally_connectable','commands']) assert.ok(!m[k]);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(),'malkoha-ext-'));
  const options = {channel, headless:true, offline:true, locale:'zh-CN',viewport:{width:1440,height:900},
    ignoreDefaultArgs:['--disable-extensions'], args:['--enable-extensions','--enable-unsafe-extension-debugging']};
  let ctx;
  async function start() {
    ctx = await chromium.launchPersistentContext(profile,options);
    ctx.setDefaultTimeout(25000);
    const cdp=await ctx.browser().newBrowserCDPSession();
    const {id}= await cdp.send('Extensions.loadUnpacked',{path:root});
    console.log(channel,ctx.browser().version(),m.name,m.version);
    return {cdp,id};
  }
  try {
    const {cdp,id}=await start();
    const installed=w=>w.url().startsWith('chrome-extension://'+id+'/');
    const driver=ctx.serviceWorkers().find(installed)||await ctx.waitForEvent('serviceworker',{predicate:installed});
    assert.equal(await driver.evaluate(()=>chrome.action.onClicked.hasListeners()),true);
    console.log('action listener ready');
    const log=[],outbound=[];
    ctx.on('weberror',e=>log.push(String(e.error())));
    await ctx.route(/^https?:/, async route=>{
      if(new URL(route.request().url()).origin===origin) await route.fulfill({contentType:'text/html',body:html});
      else {outbound.push(route.request().url());await route.abort();}
    });
    const other = ctx.pages()[0];
    await other.goto(origin+'/other');
    const tab=await ctx.newPage();
    await tab.goto(thread+'#unrelated');
    const before=await tab.locator('body').innerHTML();
    const original=await other.locator('body').innerHTML();
    let editor;
    async function trigger(page,selector) {
      await page.bringToFront();
      if(selector) {
        await page.locator(selector).click();
        await page.locator(selector).selectText();
        assert.ok(await page.evaluate(()=>getSelection().toString().length>0));
      }
      else await page.evaluate(()=>window.getSelection().removeAllRanges());
      const {targetInfos} = await cdp.send('Target.getTargets',{filter:[{type:'tab'}]});
      const target=targetInfos.find(t=>t.url===page.url());
      assert.ok(target, 'No tab target for fixture');
      const fresh = !editor || editor.isClosed();
      const next = fresh && ctx.waitForEvent('page');
      await cdp.send('Extensions.triggerAction',{id,targetId:target.targetId});
      if(fresh) editor=await next;
      await editor.waitForURL('chrome-extension://'+id+'/studio.html');
      await editor.waitForSelector('html[data-ready]');
    }
    const size = async n=>editor.waitForFunction(n=>document.querySelectorAll('.reply').length===n,n);
    const notice = async key=>editor.waitForFunction(k=>document.querySelector('#notice').dataset.key===k,key);
    const saved = async text=>editor.waitForFunction(async text=>(await chrome.storage.session.get('draft')).draft?.items.some(r=>r.reply===text),text);
    await trigger(tab,'#one'); await size(1);
    assert.equal(await editor.locator('html').getAttribute('lang'),'en');
    assert.equal(await editor.locator('.source').first().getAttribute('href'),thread+'#comment-17');
    const answer='Yes. The printer has a warm white stock in 240 gsm.';
    await editor.fill('.reply',answer); await saved(answer);
    await editor.click('#zh');
    await editor.close();
    const sw = (await cdp.send('Target.getTargets')).targetInfos.find(t=>t.type==='service_worker'&&t.url.includes(id));
    assert.ok(sw);
    if(sw) {
      console.log('close',await cdp.send('Target.closeTarget',{targetId:sw.targetId}));
      const end=Date.now()+5000;
      while ((await cdp.send('Target.getTargets')).targetInfos.some(t=>t.targetId===sw.targetId)) {
        if (Date.now()>end) throw Error('Worker target remains active');
        await new Promise(done=>setTimeout(done,80));
      }
      console.log('worker stopped');
    }
    await trigger(tab,'#two'); await size(2);
    assert.equal(await editor.locator('html').getAttribute('lang'),'zh-CN');
    assert.equal(await editor.locator('.reply').first().inputValue(),answer);
    assert.equal(await editor.locator('.source').nth(1).getAttribute('href'),thread+'#issuecomment-29');
    await editor.click('#en');
    await editor.locator('.reply').nth(1).fill('By May 12, so we have a week to proof the colors.');
    await trigger(tab,'#three'); await size(3);
    assert.equal(await editor.locator('.source').nth(2).getAttribute('href'),thread);
    await editor.locator('.reply').nth(2).fill('Yes, if we keep it to a single A3 sheet. I’ll ask for a sample.');
    await editor.click('#txt'); await editor.locator('h1').click();
    await saved('Yes, if we keep it to a single A3 sheet. I’ll ask for a sample.');
    assert.ok(await editor.locator('#preview').evaluate(n=>parseFloat(getComputedStyle(n).fontSize)>=15));
    if(process.env.SHOTS) await editor.screenshot({path:path.join(process.env.SHOTS,'action.png')});
    await editor.click('#json');
    const downloaded=editor.waitForEvent('download');
    await editor.click('#download');
    const captured=fs.readFileSync(await (await downloaded).path(),'utf8');
    const data=JSON.parse(captured);
    assert.equal(data.items[0].reply,answer);
    assert.deepEqual(data.items.map(q=>q.kind),['anchor','anchor','page']);
    const local=await ctx.newPage();
    await local.goto(pathToFileURL(path.resolve(__dirname,'../LXQuoteMalkoha.html')).href);
    await local.setInputFiles('#file',{name:'reply.json',mimeType:'application/json',buffer:Buffer.from(captured)});
    await local.click('#accept');
    await local.click('#json');
    assert.equal(await local.textContent('#preview'),captured);
    await local.locator('.reply').last().fill('An offline edit.');
    const revised=await local.textContent('#preview');
    await local.close();
    await editor.setInputFiles('#file',{name:'edit.json',mimeType:'application/json',buffer:Buffer.from(revised)});
    await editor.click('#accept');await saved('An offline edit.');
    console.log('extension to file and back');
    for(const [selector,key] of [['#form','unsafe'],['#edit','unsafe'],['#long','tooLong'],[null,'noSelection']]){
      await editor.click('#md');
      console.log('checking',selector,key);
      await trigger(tab,selector);
      await editor.waitForFunction(()=>!!document.querySelector('#notice').dataset.key);
      assert.equal(await editor.locator('#notice').getAttribute('data-key'),key);
      await notice(key); await size(3);
    }
    assert.equal(await tab.locator('body').innerHTML(),before);
    assert.equal(await other.locator('body').innerHTML(),original);
    await trigger(other,'#one');
    await editor.waitForSelector('#confirm[open]'); await editor.click('#cancelConfirm'); await size(3);
    await tab.goto('chrome://version/'); await trigger(tab); await notice('restricted'); await size(3);
    await editor.click('#clear'); await editor.click('#accept'); await size(0);
    await editor.waitForFunction(async()=>!(await chrome.storage.session.get('draft')).draft);
    await tab.goto(thread+'?view=latest'); await trigger(tab,'#one'); await size(1);
    assert.ok(!(await editor.locator('#items .source').getAttribute('href')).includes('?'));
    await editor.click('#zh'); await editor.close();
    assert.deepEqual(log,[]);assert.deepEqual(outbound,[]);
    await ctx.close();
    const restart=await start();
    const clean=await ctx.newPage();
    await clean.goto('chrome-extension://'+restart.id+'/studio.html');
    await clean.waitForSelector('html[data-ready]');
    assert.equal(await clean.locator('.reply').count(),0);
    assert.equal(await clean.locator('html').getAttribute('lang'),'zh-CN');
    await clean.evaluate(()=>localStorage.setItem('malkoha.lang','invalid'));
    await clean.reload();await clean.waitForSelector('html[data-ready]');
    assert.equal(await clean.locator('html').getAttribute('lang'),'en');
    console.log('PASS toolbar / anchors / privacy / isolation / clear / restart');
  } finally {await ctx?.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
