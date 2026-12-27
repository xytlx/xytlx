const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {chromium} = require('playwright');
const [,,folder,channel] = process.argv;
const fixture=fs.readFileSync(path.join(__dirname,'room.html'),'utf8');
const manifest=JSON.parse(fs.readFileSync(path.join(folder,'manifest.json'),'utf8'));
assert.equal(manifest.manifest_version,3);
assert.deepEqual(manifest.permissions.sort(),['activeTab','scripting','storage']);
for (const name of ['host_permissions','content_scripts','commands']) assert.ok(!manifest[name]);
const url='https://compose.test/';
const host='lx-key-damson';
async function test() {
  const profile = fs.mkdtempSync(path.join(process.env.QA_DIR || os.tmpdir(),'key-test-'));
  const ctx = await chromium.launchPersistentContext(profile,{channel,headless:true,
    ignoreDefaultArgs:['--disable-extensions'],args:['--enable-unsafe-extension-debugging'],
    viewport:{width:1440,height:900},locale:'zh-CN'});
  ctx.setDefaultTimeout(16000);
  const errors=[], unexpected=[];
  ctx.on('weberror',e=>errors.push(e.error().message));
  try {
    await ctx.route('**/*', r=>{
      if(process.env.ZOOM_FILE && r.request().url()===require('node:url').pathToFileURL(process.env.ZOOM_FILE).href) return r.continue();
      if(r.request().isNavigationRequest() && r.request().url().startsWith(url))
        return r.fulfill({contentType:'text/html',body:fixture});
      unexpected.push(r.request().url()); return r.abort();
    });
    const page=ctx.pages()[0];
    const browser=await ctx.browser().newBrowserCDPSession();
    const {id}=await browser.send('Extensions.loadUnpacked',{path:path.resolve(folder)});
    const matches=w=>w.url()==='chrome-extension://'+id+'/worker.js';
    async function worker() {
      return ctx.serviceWorkers().find(matches) || await ctx.waitForEvent('serviceworker',{predicate:matches});
    }
    const inspect = async fn=>(await worker()).evaluate(fn);
    assert.equal(await inspect(()=>chrome.runtime.getManifest().name),'LXKeyDamson');
    console.log((await browser.send('Browser.getVersion')).product,'MV3 loaded');
    async function activate(p=page) {
      await p.bringToFront();
      const {targetInfos}=await browser.send('Target.getTargets',{filter:[{type:'tab'}]});
      const tab=targetInfos.find(t=>t.url===p.url());
      assert.ok(tab,'tab target');
      await browser.send('Extensions.triggerAction',{id,targetId:tab.targetId});
    }
    const box=page.locator('#main'), panel=page.locator(host);
    const status=panel.locator('h2');
    const attempts=()=>page.evaluate(()=>window.attempts);
    const waitPanel=(p=page)=>p.locator(host).waitFor({state:'attached'});
    const detached=()=>panel.waitFor({state:'detached'});
    const press=key=>page.keyboard.press(key);
    await page.goto(url);
    assert.equal(await panel.count(),0);
    await activate(); await waitPanel();
    assert.equal(await status.innerText(),'Choose a text area');
    assert.deepEqual(await inspect(()=>chrome.storage.local.get(null)),{});
    await page.locator('details').evaluate(d=>d.open=true);
    for (const field of ['input:not([type])','input[type=password]','[contenteditable]','textarea[readonly]']) {
      await page.locator(field).click();
      assert.match(await status.innerText(),/supported/);
      assert.equal(await panel.locator('i').isVisible(),false);
    }
    await page.frameLocator('iframe').locator('textarea').press('Enter');
    assert.equal(await page.frameLocator('iframe').locator('textarea').inputValue(),'\n');
    await page.evaluate(()=>{document.querySelector('details').open=false;scrollTo(0,0);document.querySelector('#main').click();});
    assert.equal(await panel.locator('i').isVisible(),false,'synthetic selection ignored');
    await box.click();
    assert.equal(await status.innerText(),'One field protected');
    const sample='请先比较两条骑行路线，再列出沿途可以休息的地方。';
    await page.keyboard.insertText(sample);
    await press('Enter');
    await page.keyboard.type('Include a stop by the old bridge.');
    assert.equal(await attempts(),0,'page shortcut guarded');
    assert.deepEqual(await page.evaluate(()=>window.events),[]);
    assert.equal(await page.evaluate(()=>window.early),1,'earlier window capture still sees Enter');
    assert.equal(await box.inputValue(),sample+'\nInclude a stop by the old bridge.');
    assert.equal(await status.innerText(),'Enter guarded');
    await page.mouse.move(12,12);
    if(process.env.SHOTS) await page.screenshot({path:path.join(process.env.SHOTS,'action.png')});
    assert.equal(await page.evaluate(()=>window.clicks),0);
    await page.click('#send');
    assert.equal(await page.evaluate(()=>window.clicks),1);
    await page.locator('#other').press('Enter');
    assert.equal(await page.innerText('#second'),'1');
    await box.press('Shift+Enter');
    assert.equal(await attempts(),1);
    assert.ok((await box.inputValue()).endsWith('\n'));
    await box.press('Control+Enter');
    assert.equal(await attempts(),2);
    console.log('PASS scope, early capture limit, phases, native newline, modifiers, manual send');
    await panel.getByText('IME only',{exact:true}).click();
    await press('Enter');
    assert.equal(await attempts(),3);
    const saved=await box.inputValue();
    const observed=await box.evaluate(field=>{
      function send(e){return field.dispatchEvent(e);}
      const composition=type=>send(new CompositionEvent(type,{bubbles:true}));
      const stroke=opts=>send(new KeyboardEvent('keydown',{bubbles:true,cancelable:true,...opts}));
      const results=[];
      composition('compositionstart');
      results.push(stroke({key:'Escape'}),stroke({key:'Enter'}));
      composition('compositionend');
      results.push(stroke({key:'Enter'}),stroke({key:'Enter',isComposing:true}),
        stroke({key:'Process',code:'Enter',keyCode:229}),stroke({code:'NumpadEnter',isComposing:true}));
      return results;
    });
    assert.ok(observed.every(Boolean),'no native default canceled');
    assert.equal(await attempts(),3);
    assert.equal(await box.inputValue(),saved);
    await panel.getByText('简体中文').click();
    assert.equal(await status.innerText(),'已拦截选词回车');
    assert.equal(await panel.getByText('仅选词',{exact:true}).getAttribute('aria-pressed'),'true');
    assert.equal(await box.inputValue(),saved);
    await panel.getByText('移动面板').click();
    await panel.getByText('普通回车',{exact:true}).click();
    await press('Escape');
    await detached();
    await box.press('Enter');
    assert.equal(await attempts(),4);
    await activate(); await waitPanel();
    assert.equal(await status.innerText(),'请选择多行输入框');
    await page.click('#main');
    await panel.getByText('English',{exact:true}).click();
    assert.equal(await status.innerText(),'One field protected');
    console.log('PASS candidate, near Enter, 229, Escape, persistent explicit language');
    const other=await ctx.newPage();
    await other.goto(url+'other');
    await other.locator('#main').press('Enter');
    assert.equal(await other.evaluate(()=>window.attempts),1);
    assert.equal(await other.locator(host).count(),0);
    await activate(other);await waitPanel(other);
    await other.locator(host).getByText('简体中文').click();
    await panel.getByText('已保护一个输入框').waitFor();
    await other.close();await page.bringToFront();
    await box.evaluate(el=>el.readOnly=true);await detached();
    await box.evaluate(el=>el.readOnly=false);
    await inspect(()=>chrome.storage.local.set({lang:'invalid'}));
    await activate();await waitPanel();
    assert.equal(await status.innerText(),'Choose a text area');
    await box.click();
    await box.evaluate(el=>el.remove());await detached();
    await page.reload(); await activate(); await waitPanel();
    await press('Tab');
    assert.equal(await status.innerText(),'One field protected');
    await press('Enter'); assert.equal(await attempts(),0);
    await activate();await detached();
    await activate();await waitPanel();await box.click();
    await page.reload();assert.equal(await panel.count(),0);
    await box.press('Enter');assert.equal(await attempts(),1);
    console.log('PASS tab isolation, sync, bad preference, keyboard selection, auto-detach and reload');
    await page.goto('chrome://version/');
    await activate();
    await page.waitForFunction(()=>document.readyState==='complete');
    const until=Date.now()+10000;
    let check;
    do {
      check=await inspect(async()=>{
        const [{id:tabId}]=await chrome.tabs.query({active:true,currentWindow:true});
        return [await chrome.action.getBadgeText({tabId}),await chrome.action.getTitle({tabId})];
      });
    } while(check[0]!=='!' && Date.now()<until);
    assert.equal(check[0],'!');assert.match(check[1],/regular web page/);
    assert.equal(await panel.count(),0);
    await page.goto(url);await activate();await waitPanel();
    await panel.getByText('Cancel · Esc').click(); await detached();
    assert.deepEqual(await inspect(()=>chrome.storage.local.get(null)),{lang:'invalid'});
    // Simulate unavailable preference storage only in this disposable isolated world.
    await inspect(async()=>{
      const [{id:tabId}]=await chrome.tabs.query({active:true,currentWindow:true});
      await chrome.scripting.executeScript({target:{tabId},func:()=>{
        for(const method of ['get','set']) Object.defineProperty(chrome.storage.local,method,
          {value:async()=>{throw new Error('Storage unavailable');}});
      }});
    });
    await activate();await waitPanel();
    await panel.getByText('简体中文').click();
    await panel.getByText('语言仅在本次操作生效。').waitFor();
    await box.click();await press('Enter');assert.equal(await attempts(),0);
    await press('Escape');await detached();
    await page.reload();
    console.log('PASS storage error in isolated extension world');
    if (process.env.ZOOM_FILE) {
      await page.goto(require('node:url').pathToFileURL(process.env.ZOOM_FILE).href);
      for(const scale of [1.25,2,1]){
        const zoom=await (await worker()).evaluate(async factor=>{
          const [{id}]=await chrome.tabs.query({active:true,currentWindow:true});
          await chrome.tabs.setZoom(id,factor);
          return chrome.tabs.getZoom(id);
        },scale);
        assert.ok(Math.abs(zoom-scale)<.01);
        await page.waitForFunction(factor=>Math.abs(innerWidth*factor-1440)<4,scale);
        await page.click('#zh');await page.click('#simulate');
        assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
        await page.click('#en');await page.click('#guide');await page.click('#done');
        console.log('PASS browser zoom',scale);
      }
    }
    assert.deepEqual(errors,[]);
    assert.deepEqual(unexpected,[]);
    console.log('PASS restricted-page warning and recovery; no external page requests');
  } finally { await ctx.close(); }
}
test().catch(e=>{console.error(e);process.exitCode=1;});
