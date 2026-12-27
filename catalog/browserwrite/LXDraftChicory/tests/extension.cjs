'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'), path=require('node:path'), os=require('node:os');
const assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||'extension'), channel=process.argv[3]||'chrome';
const shots=process.env.STUDIO_SHOTS;
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'studio-'));
const fixture='<!doctype html><html lang=en><title>Draft</title><form><textarea id="post">See OLD today</textarea><textarea id="other">Keep</textarea><input type=password><button>Send</button></form></html>';
async function session(restart) {
  const c=await chromium.launchPersistentContext(profile,{channel,headless:true,offline:true,locale:'zh-CN',
    ignoreDefaultArgs:['--disable-extensions'],args:['--enable-unsafe-extension-debugging','--enable-extensions']});
  try {
    c.setDefaultTimeout(15000);
    const api=await c.browser().newBrowserCDPSession();
    const {id}=await api.send('Extensions.loadUnpacked',{path:root});
    console.log(channel,c.browser().version(),restart?'restart':'clean');
    const isOurWorker=w=>w.url()==='chrome-extension://'+id+'/worker.js';
    const initial=c.serviceWorkers().find(isOurWorker) || await c.waitForEvent('serviceworker',{predicate:isOurWorker});
    assert.ok(await initial.evaluate(()=>chrome.action.onClicked.hasListeners()));
    const errors=[], external=[];
    c.on('weberror',e=>errors.push(e.error().message));
    await c.route(/^https?:/,r=>{
      if(!r.request().url().startsWith('https://example.invalid/')){
        external.push(r.request().url());return r.abort();
      }
      return r.fulfill({contentType:'text/html',body:fixture});
    });
    const other=c.pages()[0], tab=await c.newPage();
    await other.goto('https://example.invalid/untouched');
    await tab.goto('https://example.invalid/compose');
    await tab.evaluate(()=>{
      window.submits=window.changes=0;
      document.addEventListener('submit',e=>{e.preventDefault();window.submits++});
      document.addEventListener('input',()=>window.changes++);
    });
    const select=()=>tab.locator('#post').evaluate(el=>{el.focus();el.setSelectionRange(4,7)});
    async function open(){
      await tab.bringToFront();
      const targets=(await api.send('Target.getTargets',{filter:[{type:'tab'}]})).targetInfos;
      const target=targets.find(x=>x.url===tab.url());
      assert.ok(target,'active test tab');
      const created=c.waitForEvent('page');
      await api.send('Extensions.triggerAction',{id,targetId:target.targetId});
      const ui=await created;
      await ui.waitForURL('chrome-extension://'+id+'/studio.html*');
      await ui.waitForSelector('#source');
      return ui;
    }
    await select();
    let ui=await open();
    const $=key=>ui.locator('#'+key);
    const click=key=>$(key).click();
    const input=()=>tab.locator('#post').inputValue();
    const state=key=>ui.waitForFunction(k=>document.querySelector('#target').dataset.state===k,key);
    async function write(s){
      await $('source').fill(s);await click('insert');await click('confirm');
    }
    await state('ready');
    assert.equal(await ui.locator('html').getAttribute('lang'),restart?'zh-CN':'en');
    assert.equal(await $('source').inputValue(),'');
    assert.ok(await $('practice').isHidden());
    assert.ok(await ui.evaluate(()=>document.title.includes('LXDraftChicory')));
    const workers=async()=> (await api.send('Target.getTargets')).targetInfos.filter(t=>t.type==='service_worker'&&t.url===initial.url());
    const [info]=await workers();
    assert.ok(info,'running service worker');
    await api.send('Target.closeTarget',{targetId:info.targetId});
    const deadline=Date.now()+10000;
    while((await workers()).some(w=>w.targetId===info.targetId)) {
      if(Date.now()>deadline)throw Error('worker target still present');
      await new Promise(resolve=>setTimeout(resolve,60));
    }
    console.log('worker target stopped after action');
    if(restart){
      await click('en');await write('**Restart**');await state('inserted');
      assert.equal(await input(),'See Restart today');
      assert.deepEqual(errors,[]);return;
    }
    const post='# After the rain\n\nThe **community garden** is open again. Meet by the green gate at 9.\n\n- Bring gloves and a mug\n- Pick up seeds at the shed\n\n> Please leave the paths clear.\n\n[Garden notes](https://example.org/garden)\n\nThe next work day is Saturday. Everyone is welcome.';
    await $('source').fill(post);await $('limit').fill('180');
    await click('plain');
    const expected=await $('result').textContent();
    await click('insert');await click('cancel'); assert.equal(await input(),'See OLD today');
    await click('insert');await click('confirm');await state('inserted');
    assert.equal(await input(),'See '+expected+' today');
    assert.equal(await tab.evaluate(()=>window.changes),1);
    if(shots) {
      await ui.setViewportSize({width:1360,height:1000});
      await ui.evaluate(()=>{ window.scrollTo(0,0);document.querySelector('#source').scrollTop=0; });
      await ui.screenshot({path:path.join(shots,'action.png')});
    }
    await click('undo');await state('ready');assert.equal(await input(),'See OLD today');
    assert.deepEqual(await tab.locator('#post').evaluate(el=>[el.selectionStart,el.selectionEnd]),[4,7]);
    await tab.locator('#post').evaluate(el=>el.setSelectionRange(1,3));
    await write('unsafe'); await state('stale'); assert.equal(await input(),'See OLD today');
    await ui.close();
    await select();ui=await open();await state('ready');
    await tab.locator('#other').focus();
    await write('focus');await state('stale');
    assert.equal(await tab.locator('#other').inputValue(),'Keep');
    await ui.close();
    await select();ui=await open();await state('ready');
    await tab.locator('#post').evaluate(el=>{el.value='See NEW today';el.setSelectionRange(4,7)});
    await write('stale');await state('stale');assert.equal(await input(),'See NEW today');
    await ui.close();
    await select();ui=await open();await state('ready');
    await tab.locator('#post').evaluate(el=>el.maxLength=13);
    await write('longer');await state('length');assert.equal(await input(),'See NEW today');
    await write('OK');await state('inserted');
    await tab.locator('#post').evaluate(el=>el.value='later edit');
    await click('undo');await state('stale');assert.equal(await input(),'later edit');
    assert.equal(await tab.evaluate(()=>window.submits),0);
    assert.equal(await other.locator('#post').inputValue(),'See OLD today');
    await ui.close();
    await select();ui=await open();await state('ready');
    await tab.locator('#post').evaluate(el=>el.readOnly=true);
    await write('read only');await state('stale');assert.equal(await input(),'later edit');
    await ui.close();
    await tab.locator('#post').evaluate(el=>el.readOnly=false);
    await select();ui=await open();await state('ready');
    await other.bringToFront();
    await write('background');await state('stale');assert.equal(await input(),'later edit');
    await ui.close();
    await select();ui=await open();await state('ready');
    await tab.reload();await select();
    await write('navigation');await state('stale');assert.equal(await input(),'See OLD today');
    await ui.close();
    await tab.locator('input').focus();ui=await open();await state('missing');
    assert.ok(await $('insert').isDisabled());
    await ui.close();
    await tab.goto(channel==='chrome'?'chrome://version/':'edge://version/');
    ui=await open();await state('restricted');
    assert.ok(await $('insert').isDisabled());
    await ui.evaluate(()=>localStorage.setItem('LXDraftChicory.language','invalid'));
    await ui.reload();assert.equal(await ui.locator('html').getAttribute('lang'),'en');
    await click('zh');assert.equal(await ui.locator('html').getAttribute('lang'),'zh-CN');
    await ui.evaluate(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('unavailable')}}));
    await click('en');assert.equal(await ui.locator('html').getAttribute('lang'),'en');
    assert.match(await $('memory').innerText(),/only apply/);
    assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  } finally {await c.close()}
}
async function run(){
  const m=JSON.parse(fs.readFileSync(path.join(root,'manifest.json')));
  assert.equal(m.manifest_version,3);
  assert.deepEqual(m.permissions.sort(),['activeTab','scripting']);
  assert.ok(!m.host_permissions&&!m.content_scripts&&!m.commands);
  await session(false);await session(true);
  console.log('PASS real action, explicit insert/undo, changed focus/selection/value, maxlength, restrictions, isolation, restart');
}
run().catch(e=>{console.error(e);process.exitCode=1});
