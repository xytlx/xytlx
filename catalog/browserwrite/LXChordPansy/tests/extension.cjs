'use strict';
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(process.argv[2] || 'extension');
const channel = process.argv[3] || 'chrome';
const fixture = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Survey journal</title>
<style>
*{box-sizing:border-box}body{background:#f0eee8;color:#293d42;font:17px "Segoe UI";margin:0}
header{background:#fffdf9;border-bottom:1px solid #d6d6cf;padding:24px 9%;display:flex;align-items:center;gap:16px}
header b{font: bold 22px Georgia}header span{margin-left:auto}main{width:76%;max-width:1000px;margin:62px auto}
small{font:bold 14px Consolas;letter-spacing:2px;color:#73552c}h1{font:46px Georgia;margin:12px 0 30px}
form{padding:28px 32px;border:1px solid #d5d2cb;border-radius:10px;background:#fffdf9}
textarea{display:block;width:100%;height:210px;border:1px solid #729390;padding:18px;font:20px/1.65 Georgia;
margin:12px 0 16px;resize:none;outline-color:teal;color:#273c43}label{font-weight:600}
input{font:inherit;padding:7px 12px;border:1px solid #a6afac;margin-left:12px}section{margin-top:450px}
</style>
<header><svg width="36" height="36" viewBox="0 0 36 36"><circle cx="18" cy="18" r="17" fill="#c88742"/>
<path stroke="white" stroke-width="2" fill="none" d="M4 22Q12 12 18 20T32 19M7 27Q12 22 18 26T29 25"/></svg>
<b>Survey journal</b><span>Field notes &nbsp; / &nbsp; Drafts</span></header>
<main><small>COASTAL SURVEY &nbsp; / &nbsp; 04</small><h1>Morning at the tidal pools</h1>
<form><label for="note">Observation notes</label>
<textarea id="note" spellcheck="false">The tide turned just before sunrise.
A ring of silver foam drifted toward the rocks. Remove this note.
Two herons stood in the shallows.
At low tide, the eastern path was clear.</textarea>
<label>Location<input type="text" id="place" value="East ridge"></label></form>
<section><input id="generic"><input type="password"><input type="text" autocomplete="one-time-code">
<input type="text" name="account"><input type="text" aria-label="Card number"><textarea readonly></textarea>
<div contenteditable>Rich</div><input type="text" autocomplete="username">
<form><input type="password"><textarea id="login"></textarea></form></section></main></html>`;

async function waitFor(fn, label) {
  const until = Date.now() + 10000;
  do {
    const result = await fn();
    if (result) return result;
    await new Promise(done=>setTimeout(done,60));
  } while(Date.now()<until);
  throw Error('Timeout: '+label);
}

// Send commands to the extension's own popup target, not a copy opened in a tab.
async function popup(cdp, id, page, step) {
  const list = async type=>(await cdp.send('Target.getTargets',type?{filter:[{type}]}:{})).targetInfos;
  const tab = (await list('tab')).find(t=>t.url===page.url());
  const label = channel+' / '+step;
  assert.ok(tab,label+' / active fixture tab missing');
  const popupUrl = 'chrome-extension://'+id+'/popup.html';
  const popups = async ()=>(await list()).filter(t=>t.url===popupUrl);
  assert.equal((await popups()).length,0,label+' / a previous popup is still open');
  await waitFor(()=>page.evaluate(()=>document.hasFocus() && !document.hidden),label+' / fixture focus before action');
  await cdp.send('Extensions.triggerAction',{id,targetId:tab.targetId});
  const target = await waitFor(async ()=>(await popups())[0],label+' / open toolbar');
  const {sessionId} = await cdp.send('Target.attachToTarget',{targetId:target.targetId});
  const present = async ()=>(await popups()).some(t=>t.targetId===target.targetId);
  const detached = Symbol('session detached');
  let seq = 0;

  async function evaluate(expression,operation=expression,mayClose=false) {
    const n = ++seq;
    const stepId = label+' / '+operation+' / request '+n+' / target '+target.targetId;
    const message = JSON.stringify({id:n,method:'Runtime.evaluate',params:{expression,returnByValue:true,userGesture:true}});
    let timer, read, onDetach;
    try {
      const reply = new Promise((resolve,reject)=>{
        timer = setTimeout(()=>reject(Error('No CDP response in 6000 ms')),6000);
        read = e=>{
          if(e.sessionId!==sessionId) return;
          const data = JSON.parse(e.message);
          if(data.id!==n) return;
          const problem = data.error || data.result.exceptionDetails;
          if(problem) reject(Error(JSON.stringify(problem)));
          else resolve(data.result.result.value);
        };
        onDetach = e=>{
          if(e.sessionId!==sessionId) return;
          if(mayClose) resolve(detached);
          else reject(Error('Unexpected popup detach before reply'));
        };
        cdp.on('Target.receivedMessageFromTarget',read);
        cdp.on('Target.detachedFromTarget',onDetach);
      });
      // The browser must accept the single dispatch even if the renderer exits first.
      const [,value] = await Promise.all([cdp.send('Target.sendMessageToTarget',{sessionId,message}),reply]);
      return value;
    } catch(error) {
      throw Error(stepId+' / '+error.message,{cause:error});
    } finally {
      clearTimeout(timer);
      cdp.off('Target.receivedMessageFromTarget',read);
      cdp.off('Target.detachedFromTarget',onDetach);
    }
  }
  const click = k=>evaluate('document.getElementById('+JSON.stringify(k)+').click()','click #'+k);
  const close = async ()=>{
    if(await present()) await cdp.send('Target.closeTarget',{targetId:target.targetId});
    await waitFor(async()=>!(await present()),label+' / popup dismissal');
  };
  async function activate(){
    const host=page.locator('[data-lx-chord]');
    assert.equal(await host.count(),0,label+' / stale toolbar before activation');
    let phase='dispatch #start';
    try {
      // Only successful activation closes its own popup. Detach alone proves nothing.
      const outcome=await evaluate(
        'document.getElementById("start").click(); document.getElementById("status").dataset.state',
        phase,true);
      if(outcome!==detached) assert.equal(outcome,'wait',label+' / activation did not enter busy state');
      phase='automatic popup dismissal';
      await waitFor(async()=>!(await popups()).length,label+' / '+phase);
      phase='new visible toolbar';
      await host.waitFor({state:'visible'});
      assert.equal(await host.count(),1,label+' / duplicate toolbar');
      phase='command focus';
      await page.waitForFunction(()=>document.activeElement.hasAttribute('data-lx-chord') && document.hasFocus());
      console.log(label,'activated, closed and focused',outcome===detached?'(detached before reply)':'(reply)');
    } catch(error) {
      let snapshot,state;
      try {
        snapshot=await page.evaluate(()=>({
          bars:document.querySelectorAll('[data-lx-chord]').length,
          commandFocus:document.activeElement.hasAttribute('data-lx-chord'),
          pageFocus:document.hasFocus()
        }));
        state=await present()?await evaluate('document.querySelector("#status")?.dataset.state','inspect failed activation'):'closed';
      } catch(diagnostic) {
        throw new AggregateError([error,diagnostic],label+' / '+phase+' / '+error.message+' / diagnostic failed: '+diagnostic.message);
      }
      throw Error(label+' / '+phase+' / popup='+state+' / '+JSON.stringify(snapshot)+' / '+error.message,{cause:error});
    }
  }
  await waitFor(()=>evaluate('document.readyState==="complete"','wait for popup document'),label+' / load popup');
  return {evaluate,click,close,activate};
}

async function run(){
  const file = path.join(root,'manifest.json');
  assert.ok(fs.existsSync(file),'Missing MV3 manifest');
  const manifest = JSON.parse(fs.readFileSync(file,'utf8'));
  assert.equal(manifest.manifest_version,3);
  assert.deepEqual(manifest.permissions.sort(),['activeTab','scripting']);
  for(const name of ['background','content_scripts','commands','host_permissions','content_security_policy'])
    assert.equal(manifest[name],undefined);
  const profile = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'chord-'));
  const ctx = await chromium.launchPersistentContext(profile,{channel,headless:true,offline:true,
    locale:'zh-CN',viewport:{width:1440,height:900},ignoreDefaultArgs:['--disable-extensions'],
    args:['--enable-extensions','--enable-unsafe-extension-debugging']});
  try {
    ctx.setDefaultTimeout(6000);
    console.log(channel,ctx.browser().version());
    const cdp = await ctx.browser().newBrowserCDPSession();
    const {id} = await cdp.send('Extensions.loadUnpacked',{path:root});
    const unexpected = [];
    await ctx.route(/^https?:/,r=>{
      if(r.request().url().startsWith('https://journal.invalid/') && r.request().resourceType()==='document')
        return r.fulfill({contentType:'text/html',body:fixture});
      unexpected.push(r.request().url());return r.abort();
    });
    const other=ctx.pages()[0];
    await other.goto('https://journal.invalid/idle');
    const page=await ctx.newPage();
    await page.goto('https://journal.invalid/edit');
    const driver = await ctx.newCDPSession(page);
    const box=page.locator('#note');
    const before=await box.inputValue();
    const host=page.locator('[data-lx-chord]');
    const open=step=>popup(cdp,id,page,step);
    await page.evaluate(()=>{
      window.submits=0;
      document.addEventListener('submit',e=>{e.preventDefault();submits++});
    });
    async function tool(label) {
      const nodes = (await driver.send('Accessibility.getFullAXTree')).nodes;
      const node = nodes.find(n=>n.role.value==='button' && n.name.value.includes(label));
      assert.ok(node,'Button '+label+' in '+nodes.filter(n=>n.role.value==='button').map(n=>n.name.value));
      const {model} = await driver.send('DOM.getBoxModel',{backendNodeId:node.backendDOMNodeId});
      const [x,y,,,r,b] = model.border;
      await page.mouse.click((x+r)/2,(y+b)/2);
    }
    async function enable(step){
      const ui=await open(step);
      await ui.activate();
    }
    assert.equal(await host.count(),0);
    await box.focus();
    await box.evaluate(e=>{const p=e.value.indexOf(' Remove');e.setSelectionRange(p,p)});
    let ui=await open('first use');
    assert.equal(await ui.evaluate('document.documentElement.lang'),'en');
    assert.match(await ui.evaluate('document.title'),/LXChordPansy/);
    assert.equal(await ui.evaluate('document.body.scrollWidth<=400 && document.body.scrollHeight<570'),true);
    assert.equal(await host.count(),0);
    await ui.click('zh'); await ui.close();
    await box.focus();
    ui=await open('first edit'); assert.equal(await ui.evaluate('document.documentElement.lang'),'zh-CN');
    await ui.click('en'); await ui.activate();
    await page.keyboard.press('k');
    const readBar = async()=> (await driver.send('Accessibility.getFullAXTree')).nodes.map(n=>n.name?.value).join(' ');
    assert.match(await readBar(),/Line 2 · Col \d+/);
    const cut=before.replace(' Remove this note.','');
    assert.equal(await box.inputValue(),cut);
    if(process.env.LX_SHOTS) await page.screenshot({path:path.join(process.env.LX_SHOTS,'action.png')});
    await page.keyboard.press('y'); assert.equal(await box.inputValue(),before);
    await page.keyboard.press('u'); assert.equal(await box.inputValue(),cut);
    await tool('Undo'); assert.equal(await box.inputValue(),before);
    await tool('Collapse'); await tool('Expand');
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'note');
    await page.keyboard.press('Control+a');
    await page.keyboard.insertText('新草稿');
    await tool('Undo');assert.equal(await box.inputValue(),before);
    await box.focus();
    await driver.send('Input.imeSetComposition',{text:'abc',selectionStart:3,selectionEnd:3});
    const ime=await box.inputValue();
    await tool('Cut');assert.equal(await box.inputValue(),ime);
    await driver.send('Input.insertText',{text:'天'});
    await page.locator('#place').focus(); await host.waitFor({state:'detached'});
    await enable('field isolation');
    await page.keyboard.press('y');assert.equal(await page.locator('#place').inputValue(),'East ridge');
    await page.keyboard.press('e'); await page.keyboard.press('w');
    assert.equal(await page.locator('#place').inputValue(),'East ');
    await tool('Exit');assert.equal(await host.count(),0);
    await box.focus();await enable('site cancellation');
    await box.evaluate(e=>{e.addEventListener('beforeinput',ev=>ev.preventDefault(),{once:true})});
    const unchanged=await box.inputValue();
    await page.keyboard.press('a');await page.keyboard.press('k');
    assert.equal(await box.inputValue(),unchanged);
    await page.keyboard.press('k');
    assert.notEqual(await box.inputValue(),unchanged);
    await box.evaluate(e=>{e.value='Page changed the draft'});
    await page.keyboard.press('u');
    assert.equal(await box.inputValue(),'Page changed the draft');
    await box.evaluate(e=>e.setAttribute('autocomplete','one-time-code'));
    await host.waitFor({state:'detached'});
    await box.evaluate(e=>e.removeAttribute('autocomplete'));
    await box.focus();await enable('large rewrite');
    await page.keyboard.press('Escape');
    const big='Over the ridge. 山海相连。🌤️\n'.repeat(1800);
    await box.focus();
    await page.keyboard.press('Control+a');
    await page.keyboard.insertText(big);
    assert.equal(await box.inputValue(),big);
    await box.selectText();
    await page.keyboard.insertText('short');
    assert.equal(await box.inputValue(),'short');
    await tool('Undo');
    assert.equal(await box.inputValue(),big);
    await box.fill('First line\nSecond line');
    await box.evaluate(e=>e.setSelectionRange(0,5));
    await tool('Cut selection');
    assert.equal(await box.inputValue(),' line\nSecond line');
    ui=await open('live language');
    await ui.click('zh');
    await waitFor(async()=> (await readBar()).includes('还原片段'),'live Chinese toolbar');
    await ui.close();
    await tool('还原片段');assert.equal(await box.inputValue(),'First line\nSecond line');
    await tool('退出');
    ui=await open('restore English');await ui.click('en');await ui.close();
    await box.focus();await enable('escape exit');
    await page.keyboard.press('Escape');await page.keyboard.press('Escape');
    await host.waitFor({state:'detached'});
    for(const selector of ['#generic','input[type=password]','[autocomplete=one-time-code]','[name=account]',
      '[aria-label="Card number"]','textarea[readonly]','[contenteditable]','[autocomplete=username]','#login']){
      await page.locator(selector).first().focus();
      ui=await open('excluded '+selector); await ui.click('start');
      await waitFor(()=>ui.evaluate('document.querySelector("#status").dataset.state==="field"'),selector);
      assert.equal(await host.count(),0); await ui.close();
    }
    assert.equal(await page.evaluate(()=>submits),0);
    assert.equal(await other.locator('[data-lx-chord]').count(),0);
    assert.equal(await other.locator('#note').inputValue(),before);
    await page.goto('about:blank');
    ui=await open('restricted page');await ui.click('start');
    await waitFor(()=>ui.evaluate('document.querySelector("#status").dataset.state==="blocked"'),'restricted page');
    await ui.click('zh');
    assert.match(await ui.evaluate('document.querySelector("#status").innerText'),/普通网页/);
    await ui.evaluate("localStorage.setItem('LXChordPansy.language','unknown')");
    await ui.close();ui=await open('invalid preference');
    assert.equal(await ui.evaluate('document.documentElement.lang'),'en');
    await ui.evaluate("void Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}})");
    await ui.click('zh'); assert.equal(await ui.evaluate('document.documentElement.lang'),'zh-CN');
    await ui.close();
    assert.deepEqual(unexpected,[]);
    console.log('PASS installed MV3, action, composition, field isolation, restrictions and popup preferences');
  } finally {await ctx.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
