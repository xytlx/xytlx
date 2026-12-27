'use strict';
const {chromium} = require('playwright');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const [folder,channel] = process.argv.slice(2);
const qa=process.env.LX_Q;
const entries=['CEDAR','LARCH','LOTUS','MAPLE','OLIVE','PINES','ASPEN','FERNS','IRIS ','MOSS ','REEDS','CORAL','BIRCH','ASTER'];
const logs=entries.map((id,i)=>'16:42:'+String(i+12)+'    '+id+'     '+(i%4===2?'HOLD ':'READY')+'     '+(30+i)+' ms     relay / sector '+String(i+1).padStart(2,'0')).join('\n');
const fixture='<!doctype html><meta charset="utf-8"><title>Relay station</title><style>body{margin:0;background:#e7eff1;font:17px system-ui;color:#24393d}header{padding:26px 6%;background:#305254;color:white;font-size:21px}main{margin:32px 6%}pre{background:white;padding:16px;line-height:1.5}.clipped{position:absolute;clip-path:inset(50%);width:1px;height:1px}</style><header>Relay station &nbsp; / &nbsp; Channel monitor &nbsp; · &nbsp; Sample feed</header><main><pre id="log">'+logs+'<span hidden>HIDDEN</span><span style="opacity:0">HIDDEN</span><span class="clipped">HIDDEN</span><input value="PRIVATE"><textarea>PRIVATE</textarea><span contenteditable>PRIVATE</span></pre><p id="pick">AB<span hidden>NO</span>CD<br>EFGH</p><form><p id="field">Form value</p></form></main>';
async function main() {
  assert.ok(fs.existsSync(path.join(folder,'manifest.json')),'Missing MV3 payload');
  const manifest=JSON.parse(fs.readFileSync(path.join(folder,'manifest.json')));
  assert.equal(manifest.manifest_version,3);
  assert.deepEqual(manifest.permissions.slice().sort(),['activeTab','scripting','storage']);
  assert.ok(!manifest.host_permissions&&!manifest.content_scripts&&!manifest.commands);
  const profile=fs.mkdtempSync(path.join(qa||os.tmpdir(),'ilex-'+channel+'-'));
  const ctx=await chromium.launchPersistentContext(profile,{channel,headless:true,
    ignoreDefaultArgs:['--disable-extensions'],args:['--enable-unsafe-extension-debugging','--enable-automation','--no-first-run','--disable-background-networking'],
    locale:'zh-CN',viewport:{width:1440,height:900},offline:true});
  try {
    const page=ctx.pages()[0];
    page.setDefaultTimeout(14000);
    const cdp=await ctx.newCDPSession(page);
    console.log(channel,(await cdp.send('Browser.getVersion')).product);
    const control=await ctx.browser().newBrowserCDPSession();
    const {id}=await control.send('Extensions.loadUnpacked',{path:path.resolve(folder)});
    const worker=ctx.serviceWorkers().find(w=>w.url().includes(id)) || await ctx.waitForEvent('serviceworker',{predicate:w=>w.url().includes(id),timeout:9000});
    assert.match(await worker.evaluate(()=>chrome.action.getTitle({})),/LXColumnIlex/);
    const other=await ctx.newPage();
    const urls=[];
    await ctx.route(/^https?:/,async route=>{
      urls.push(route.request().url());
      if(route.request().url().endsWith('/raw')){
        await route.fulfill({status:200,body:'A\t北🌿\nB\t南🌿',contentType:'text/plain; charset=utf-8'});return;
      }
      await route.fulfill({status:200,body:fixture,contentType:'text/html; charset=utf-8'});
    });
    const url='https://example.test/relay';
    await other.goto(url+'-other');await page.goto(url);await page.bringToFront();
    const {targetInfos}=await control.send('Target.getTargets',{filter:[{type:'tab'}]});
    const target=targetInfos.find(t=>t.url===url);
    assert.ok(target,JSON.stringify(targetInfos.map(t=>[t.type,t.url])));
    const {targetId}=target;
    const trigger=()=>control.send('Extensions.triggerAction',{id,targetId});
    const host='[data-lx-column]';
    const visible=()=>page.waitForSelector(host,{state:'attached'});
    const removed=()=>page.waitForSelector(host,{state:'detached'});
    async function part(selector,action='text'){
      const {root}=await cdp.send('DOM.getDocument',{depth:1});
      const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:root.nodeId,selector:host});
      const {node}=await cdp.send('DOM.describeNode',{nodeId,pierce:true});
      const {object}=await cdp.send('DOM.resolveNode',{backendNodeId:node.shadowRoots[0].backendNodeId});
      const res=await cdp.send('Runtime.callFunctionOn',{objectId:object.objectId,returnByValue:true,
        functionDeclaration:'function(s,a){const el=this.querySelector(s);if(!el)return null;if(a==="rect")return el.getBoundingClientRect().toJSON();return el.matches("input,textarea,select")?el.value:el.textContent}',
        arguments:[{value:selector},{value:action}]});
      await cdp.send('Runtime.releaseObject',{objectId:object.objectId});
      return res.result.value;
    }
    async function click(selector){
      const r=await part(selector,'rect');assert.ok(r&&r.width,selector);
      await page.mouse.click(r.x+r.width/2,r.y+r.height/2);
    }
    await trigger();await visible();
    assert.match(await part('#picker'),/block/i);
    await page.locator('#field').click();
    assert.equal(await part('#output'),null);
    await page.locator('#log').click({position:{x:62,y:42}});
    assert.equal(await part('#output'),logs);
    assert.equal(await other.locator(host).count(),0);
    const r=await part('#surface','rect');
    await page.mouse.move(r.x+125,r.y+15);await page.mouse.down();
    await page.mouse.move(r.x+165,r.y+225,{steps:8});await page.mouse.up();
    const slice=entries.slice(0,8).join('\n');
    assert.equal(await part('#output'),slice);
    await click('#copy');
    const deadline=Date.now()+8000;
    while(!(await part('#notice')).includes('Copied')){
      assert.ok(Date.now()<deadline,'Clipboard completion not reported');
    }
    await page.mouse.click(r.x+125,r.y+15);
    await page.mouse.move(r.x+125,r.y+15);await page.mouse.down();
    await page.mouse.move(r.x+165,r.y+225,{steps:5});await page.mouse.up();
    await page.mouse.move(4,4);
    if(qa&&channel==='chrome')await page.screenshot({path:path.join(qa,'action.png')});
    await page.keyboard.press('Shift+ArrowDown');
    assert.equal(await part('#output'),slice+'\n'+entries[8]);
    await click('#zh');assert.match(await part('#copy'),/复制/);
    const save=page.waitForEvent('download');await click('#save');
    assert.equal(fs.readFileSync(await (await save).path(),'utf8'),slice+'\n'+entries[8]);
    await click('#exit');await removed();
    assert.ok((await page.locator('#log').textContent()).startsWith(logs));
    await page.locator('#pick').evaluate(p=>{
      const range=new Range();range.setStart(p.firstChild,1);range.setEnd(p.lastChild,3);
      getSelection().removeAllRanges();getSelection().addRange(range);
    });
    await trigger();await visible();
    assert.equal(await part('#output'),'BCD\nEFG');
    assert.match(await part('#copy'),/复制/);
    await page.keyboard.press('Escape');await removed();
    await page.evaluate(()=>getSelection().removeAllRanges());
    await worker.evaluate(async()=>{await chrome.storage.local.set({lang:'zz'});});
    await trigger();await visible();
    assert.match(await part('#picker'),/block/i);
    await page.locator('#log').click({position:{x:52,y:40}});
    await click('#again');assert.match(await part('#picker'),/block/i);
    await page.locator('#pick').click();
    assert.equal(await part('#output'),'ABCD\nEFGH');
    await click('#zh');
    await page.keyboard.press('Escape');await removed();
    await trigger();await visible();await page.keyboard.press('Escape');await removed();
    await page.goto(url+'/raw');
    await trigger();await visible();
    await page.locator('pre').click({position:{x:10,y:8}});
    assert.equal(await part('#output'),'A   北🌿\nB   南🌿');
    for(const factor of [1.25,2,1]){
      await worker.evaluate(async z=>{const [tab]=await chrome.tabs.query({active:true,lastFocusedWindow:true});await chrome.tabs.setZoom(tab.id,z);},factor);
      await page.waitForFunction(z=>Math.abs(devicePixelRatio-z)<0.05,factor);
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      const area=await part('#surface','rect');
      await page.mouse.click(area.x+45,area.y+15);
      assert.equal(await part('#output'),'北');
    }
    await page.keyboard.press('Escape');await removed();
    await page.goto(channel==='chrome'?'chrome://extensions/':'edge://extensions/');
    await trigger();
    await worker.evaluate(async()=>{
      const [tab]=await chrome.tabs.query({active:true,lastFocusedWindow:true});
      const start=Date.now();
      while(Date.now()-start<5500){
        if(await chrome.action.getBadgeText({tabId:tab.id})==='!'){
          if(!(await chrome.action.getTitle({tabId:tab.id})).includes('网页'))throw Error('missing recovery');
          return;
        }
      }
      throw Error('missing restriction badge');
    });
    await page.goto(url);await trigger();await visible();
    await page.keyboard.press('Escape');await removed();
    assert.deepEqual(await worker.evaluate(()=>chrome.storage.local.get(null)),{lang:'zh-CN'});
    assert.ok(urls.every(u=>u===url||u===url+'-other'||u===url+'/raw'||u==='https://example.test/favicon.ico'));
    console.log('PASS unpacked action, block, selection, drag, keyboard, TXT, locale, cleanup, tab isolation, plain text, browser zoom and restricted-page recovery');
  } finally {await ctx.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1});
