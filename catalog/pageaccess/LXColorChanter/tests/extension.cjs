'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'), os=require('node:os'), path=require('node:path');
const assert=require('node:assert/strict');
const [, , folder,channel='chrome']=process.argv;
assert.ok(folder && fs.existsSync(path.join(folder,'manifest.json')),'An unpacked extension is required');
const manifest=JSON.parse(fs.readFileSync(path.join(folder,'manifest.json')));
assert.deepEqual(manifest.permissions.slice().sort(),['activeTab','scripting','storage']);
assert.ok(!manifest.host_permissions&&!manifest.content_scripts&&!manifest.commands);
const code=['// Match the station to its next pass','const pass = { station: "Aurora", hour: 18 };','','function nextPass({ station, hour }) {','  const start = (hour + 2) % 24;','  const label = start < 12 ? "AM" : "PM";','','  // Display a 12-hour clock','  return station + " at " + (start % 12 || 12) + label;','}','','console.log(nextPass(pass));'].join('\n');
const post='<!doctype html><html lang="en"><meta charset="utf-8"><title>Field notes</title>'+
'<style>body{background:#f5f4f8;color:#272335;margin:0;font:16px/1.55 "Segoe UI",sans-serif}main{max-width:510px;margin:36px 0 40px 4vw}header{padding:21px 4vw;font-size:21px;font-weight:700;background:white;border-bottom:1px solid #e4e1ea}b{color:#70366e}article{background:white;padding:23px 27px;margin:18px 0;border:1px solid #e4e2ea;border-radius:14px}small{color:#635f72}p{margin:10px 0 15px}.raw,pre{white-space:pre-wrap;font:15px/1.55 Consolas,monospace}button{font:inherit;font-weight:600;color:#694481;border:0;background:white;cursor:pointer}hr{border:0;border-top:1px solid #eeeaf4;margin:17px 0 10px}h1{font-size:24px}i{display:inline-grid;place-items:center;background:#efe6fc;border-radius:50%;width:40px;height:40px;margin-right:10px;font:600 14px system-ui;color:#573f89}</style>'+
'<header><b>◈</b> &nbsp;Field notes</header><main><h1>Orbit lab</h1><article><i>OA</i><strong>Orbit Atlas</strong> &nbsp; <small>Sample post</small><p>How do you display a station’s next pass?</p><div class="raw">```js\n'+code+'\n```</div><hr><button id="reply">↩ &nbsp;Reply</button></article>'+
'<article><i>NS</i><strong>Night Shift</strong> &nbsp; <small>Sample reply</small><p>Here’s a Python version.</p><pre><code class="language-py">def window(hour):\n    return hour + 2  # offset</code></pre></article>'+
'<article><code>SELECT    1, &apos;&lt;script&gt;alert(1)&lt;/script&gt;&apos; FROM sky</code></article>'+
'<pre class="hljs"><span>already highlighted</span></pre><div contenteditable><pre>edited</pre></div><form><input type="password"><pre>skip</pre></form><pre hidden>hidden</pre><pre><span class="token keyword">let</span> x</pre></main></html>';
const root='[data-lx-reader]';
async function run(){
  const profile=fs.mkdtempSync(path.join(process.env.QA_TEMP || os.tmpdir(),'lxcc-'));
  const ctx=await chromium.launchPersistentContext(profile,{channel,headless:true,locale:'zh-CN',
    args:['--enable-unsafe-extension-debugging','--disable-background-networking'],
    ignoreDefaultArgs:['--disable-extensions'], viewport:{width:1440,height:900}});
  try {
    ctx.setDefaultTimeout(7000);
    const p=ctx.pages()[0]||await ctx.newPage();
    const session=await ctx.browser().newBrowserCDPSession();
    const version=ctx.browser().version();
    const loaded=ctx.waitForEvent('serviceworker',{predicate:w=>w.url().endsWith('/worker.js')});
    const {id}=await session.send('Extensions.loadUnpacked',{path:path.resolve(folder)});
    const worker=await loaded;
    assert.ok(worker.url().startsWith('chrome-extension://'+id));
    const errors=[], blocked=[];
    ctx.on('weberror',e=>errors.push(e.error().message));
    await ctx.route('**/*',async r=>{
      const url=new URL(r.request().url());
      if(process.env.TEST_HTML && url.href===require('node:url').pathToFileURL(process.env.TEST_HTML).href)
        await r.continue();
      else if(url.hostname==='posts.invalid'&&r.request().resourceType()==='document')
        await r.fulfill({contentType:'text/html; charset=UTF-8',body:url.pathname==='/empty'?'<p>No blocks here.</p>':post});
      else {blocked.push(url.hostname);await r.abort();}
    });
    await ctx.setOffline(true);
    const other=await ctx.newPage();
    await other.goto('https://posts.invalid/other');
    await p.goto('https://posts.invalid/feed');await p.bringToFront();
    const targets=await session.send('Target.getTargets',{filter:[{type:'tab'}]});
    const target=targets.targetInfos.find(t=>t.url===p.url());
    assert.ok(target,'Expected a tab for the post');
    const targetId=target.targetId;
    const trigger=()=>session.send('Extensions.triggerAction',{id,targetId});
    const $=s=>p.locator(root).locator(s);
    const lang=()=>$('.reader').getAttribute('lang');
    const start=async()=>{
      await trigger();
      await $('.reader').waitFor();
      await p.waitForFunction(root=>{
        const reader=document.querySelector(root)?.shadowRoot;
        return reader?.querySelector('.listing') || /No code|没有找到/.test(reader?.querySelector('.empty')?.textContent);
      },root);
    };
    await p.evaluate(()=>document.querySelector('#reply').addEventListener('click',e=>e.target.dataset.used='yes'));
    const original=await p.locator('main').innerHTML();
    assert.equal(await p.locator(root).count(),0);
    await start(); await $('.blockTab').nth(2).waitFor();
    assert.equal(await lang(),'en');assert.equal(await $('.blockTab').count(),3);
    assert.equal(await $('.listing').textContent(),code);
    assert.ok(await $('.keyword').count()>0);
    assert.equal(await other.locator(root).count(),0);
    assert.deepEqual(await worker.evaluate(()=>chrome.storage.local.get()),{});
    await $('#bigger').click(); await $('#bigger').click(); await $('#bigger').click();
    await p.mouse.move(20,300);
    if(process.env.SHOTS)await p.screenshot({caret:'initial',path:path.join(process.env.SHOTS,'action.png')});
    await $('.blockTab').nth(1).click();assert.match(await $('.listing').textContent(),/def window/);
    await $('#syntax').selectOption('js');await $('#zh').click();
    assert.equal(await lang(),'zh-CN');assert.equal(await $('#syntax').inputValue(),'js');
    await $('#wrap').click();await $('#numbers').click();await $('#contrast').click();
    assert.equal(await $('#contrast').getAttribute('aria-pressed'),'true');
    await $('.blockTab').nth(2).click();assert.match(await $('.listing').textContent(),/<script>/);
    assert.equal(await $('.listing script').count(),0);
    assert.match(await $('.listing').textContent(),/^SELECT    1/);
    await $('#close').click();await p.locator(root).waitFor({state:'detached'});
    assert.equal(await p.locator('main').innerHTML(),original);
    await p.locator('#reply').click();assert.equal(await p.locator('#reply').getAttribute('data-used'),'yes');
    await start();assert.equal(await lang(),'zh-CN');
    assert.equal(await $('#numbers').getAttribute('aria-pressed'),'true');
    await $('#side').click();assert.ok(await $('.reader.left').count());
    await $('#focus').click();assert.ok(await $('.reader.full').count());
    await p.keyboard.press('Escape');assert.equal(await $('.reader.full').count(),0);
    await $('#en').click();await p.keyboard.press('Escape');await p.locator(root).waitFor({state:'detached'});
    await worker.evaluate(()=>chrome.storage.local.set({language:'bad'}));
    await p.goto('https://posts.invalid/empty');await start();assert.equal(await lang(),'en');
    assert.match(await $('.empty').innerText(),/No code/);
    await $('#close').click();
    await p.evaluate(()=>{
      const a=document.createElement('article');
      a.innerHTML='Intro<br>~~~sql<br>SELECT 3<br>~~~<pre>line 1<br>  line 2</pre>';
      document.body.append(a);
    });
    await start();await $('.blockTab').nth(1).click();
    assert.equal(await $('.listing').textContent(),'line 1\n  line 2');
    const old=await p.locator(root).elementHandle();
    await trigger();
    await p.waitForFunction(node=>!node.isConnected,old);
    await $('.blockTab').nth(0).waitFor();
    assert.equal(await p.locator(root).count(),1);
    assert.equal(await $('.listing').textContent(),'SELECT 3');
    await $('#close').click();
    await p.goto('chrome://extensions/');await trigger();
    await worker.evaluate(async()=>{
      const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
      const key={tabId:tab.id},start=Date.now();
      while((await chrome.action.getBadgeText(key))!=='!') if(Date.now()-start>4000)throw Error('no feedback');
      if(!/web page/i.test(await chrome.action.getTitle(key)))throw Error('no recovery hint');
    });
    await p.goto('https://posts.invalid/feed');await start();
    assert.equal(await $('.listing').textContent(),code);
    assert.equal(await other.locator(root).count(),0);
    assert.deepEqual(await worker.evaluate(()=>chrome.storage.local.get()),{language:'bad'});
    if(process.env.AXE){
      await p.evaluate(fs.readFileSync(process.env.AXE,'utf8'));
      const violations=await p.evaluate(async root=>(await axe.run(document.querySelector(root))).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]),root);
      assert.deepEqual(violations,[]);
    }
    const zoom=async factor=>{
      const actual=await worker.evaluate(async value=>{
        const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
        await chrome.tabs.setZoom(tab.id,value);
        return chrome.tabs.getZoom(tab.id);
      },factor);
      assert.ok(Math.abs(actual-factor)<0.02);
    };
    for(const factor of [1.25,2,1]){
      await zoom(factor);
      await $('#zh').click(); await $('#en').click();
      assert.ok(await $('.reader').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    }
    // Simulate storage denial only in this isolated test document.
    await $('#close').click();
    await worker.evaluate(async()=>{
      const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
      await chrome.scripting.executeScript({target:{tabId:tab.id},func:()=>{
        Object.defineProperty(globalThis,'chrome',{value:{},configurable:true});
      }});
    });
    await start();assert.equal(await lang(),'en');
    await $('#zh').click();assert.equal(await lang(),'zh-CN');
    await $('.notice').filter({hasText:'当前会话'}).waitFor();
    await $('#close').click();
    if(process.env.TEST_HTML){
      await p.goto(require('node:url').pathToFileURL(process.env.TEST_HTML).href);
      for(const factor of [1.25,2,1]){
        await zoom(factor);
        await p.locator('#zh').click();await p.locator('#en').click();
        assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      }
    }
    assert.deepEqual(blocked,[]);assert.deepEqual(errors,[]);
    console.log('PASS installed MV3',channel,version,'action, bounds, literal text, controls, restore, empty, restriction, recovery, tab isolation');
  }finally{await ctx.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
