'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const directory=path.resolve(process.argv[2]||'extension');
const channel=process.argv[3]||'msedge';
const fixture=`<!doctype html><html lang="en"><title>Bird counts</title><style>
.code-block{white-space:pre}pre{line-height:1.6}
</style><body><h1>Bird counts</h1>
<pre><code class="language-python"><span class="lineno">1 | </span>def visits(rows):
<span class="lineno">2 | </span>    counts = {}
<span class="lineno">3 | </span>    for bird in rows:
<span class="lineno">4 | </span>        counts[bird] = counts.get(bird, 0) + 1
<span class="lineno">5 | </span>    return counts</code><span hidden>omit1</span><button>omit2</button></pre>
<div class="code-block" data-lang="sql"><div>SELECT species, SUM(visits) AS total</div><div>FROM sightings</div><div>GROUP BY species</div><div>ORDER BY total DESC;</div></div>
<form><pre>omit3</pre></form><textarea>omit4</textarea><input value="omit5">
<div contenteditable><code>omit6</code></div><details><summary>Example</summary><pre>omit7</pre></details>
<div role="textbox"><code>omit8</code></div><iframe srcdoc="<pre>omit9</pre>"></iframe>
<pre hidden><code>omit18</code></pre>
<pre><input type="password" value="omit19"><b style="content-visibility:hidden">omit20</b></pre>
<pre style="position:absolute;left:-10000px">omit21</pre>
<pre style="color:transparent">omit17</pre><pre style="display:none">omit10</pre><div aria-hidden="true"><code>omit11</code></div>
<div style="opacity:0"><pre>omit12</pre></div><pre style="clip-path:inset(50%)">omit13</pre>
<pre><span style="visibility:hidden">omit14</span><span style="font-size:0">omit15</span></pre>
<div style="height:1500px"></div>
<pre data-language="javascript" id="last">const flock = ["finch", "tern", "finch"];

const unique = new Set(flock);
console.log(unique.size);<span role="textbox">omit16</span></pre>
<code style="color:red">echo &lt;test&gt;<br>  next</code>
</body></html>`;
async function main(){
  const m=JSON.parse(fs.readFileSync(path.join(directory,'manifest.json'),'utf8'));
  assert.equal(m.manifest_version,3);
  assert.deepEqual(m.permissions.sort(),['activeTab','scripting']);
  assert(!m.host_permissions && !m.content_scripts && !m.optional_permissions);
  const ctx=await chromium.launchPersistentContext('',{channel,headless:true,locale:'zh-CN',offline:true,
    ignoreDefaultArgs:['--disable-extensions'],args:['--enable-extensions','--enable-unsafe-extension-debugging'],
    viewport:{width:1440,height:900}});
  try {
    ctx.setDefaultTimeout(25000);
    console.log('Unpacked MV3',channel,ctx.browser().version());
    const cdp=await ctx.browser().newBrowserCDPSession();
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:directory});
    const worker=ctx.serviceWorkers().find(w=>w.url().startsWith('chrome-extension://'+id+'/')) ||
      await ctx.waitForEvent('serviceworker',{predicate:w=>w.url().startsWith('chrome-extension://'+id+'/')});
    assert(await worker.evaluate(()=>chrome.action.onClicked.hasListeners()));
    const errors=[], outside=[];
    ctx.on('weberror',e=>errors.push(e.error().message));
    await ctx.route(/^https?:\/\//,r=>{
      if(!r.request().url().startsWith('https://finch.invalid/')){outside.push(r.request().url());return r.abort();}
      return r.fulfill({contentType:'text/html',body:r.request().url().endsWith('/main')?fixture:'<pre>Other page</pre>'});
    });
    const other=ctx.pages()[0];
    await other.goto('https://finch.invalid/other');
    const source=await ctx.newPage();
    await source.goto('https://finch.invalid/main');
    const original=await source.locator('body').innerHTML();
    assert.match(original,/def visits/);
    let targetId;
    async function trigger(){
      await source.bringToFront();
      await source.waitForFunction(()=>document.visibilityState==='visible');
      const {targetInfos}=await cdp.send('Target.getTargets',{filter:[{type:'tab'}]});
      const target=targetInfos.find(t=>targetId?t.targetId===targetId:t.url===source.url());
      assert(target,'source target');
      targetId=target.targetId;
      console.log('triggering',target.url);
      const ready=ctx.waitForEvent('page');
      await cdp.send('Extensions.triggerAction',{id,targetId:target.targetId});
      const ui=await ready;
      await ui.waitForURL('chrome-extension://'+id+'/**');
      await ui.waitForSelector('body[data-ready]');
      console.log(await ui.locator('#status').textContent());
      return ui;
    }
    const ui=await trigger();
    assert.equal(await ui.locator('html').getAttribute('lang'),'en');
    assert.equal(await ui.locator('.block').count(),4);
    const output=()=>ui.inputValue('#output');
    await ui.click('#all');
    assert.doesNotMatch(await output(),/omit|Other page/);
    assert.match(await output(),/1 \| def visits/);
    assert.match(await output(),/echo <test>\n  next/);
    await ui.check('#clean');
    assert.match(await output(),/```python\ndef visits\(rows\):\n    counts = \{\}/);
    assert.match(await output(),/SELECT species, SUM\(visits\) AS total\nFROM sightings\nGROUP BY species\nORDER BY total DESC;/);
    await ui.click('#none');
    await ui.locator('.pick').nth(2).check();
    await ui.locator('.pick').first().check();
    assert.match(await output(),/return counts\n```\n\n```javascript\nconst flock = .+;\n\nconst unique/);
    assert.doesNotMatch(await output(),/SELECT/);
    const [saved]=await Promise.all([ui.waitForEvent('download'),ui.click('#download')]);
    assert.equal(fs.readFileSync(await saved.path(),'utf8'),await output());
    await ui.click('#md');
    if(process.env.FINCH_SHOTS) await ui.screenshot({path:path.join(process.env.FINCH_SHOTS,'action.png')});
    await ui.locator('.jump').nth(2).click();
    await source.waitForFunction(()=>scrollY>800);
    assert.equal(await other.evaluate(()=>scrollY),0);
    assert.equal(await source.locator('body').innerHTML(),original);
    await ui.bringToFront();
    await ui.locator('.jump').first().click();
    await source.waitForFunction(()=>scrollY<150);
    await ui.bringToFront();
    await source.locator('#last').evaluate(e=>e.remove());
    await ui.locator('.jump').nth(2).click();
    await ui.waitForFunction(()=>document.querySelector('#status').textContent.includes('changed'));
    await ui.click('#zh');
    assert.deepEqual(await ui.evaluate(()=>Object.keys(localStorage)),['LXMarkupFinch.lang']);
    await ui.reload();
    await ui.waitForSelector('body[data-ready]');
    assert.equal(await ui.locator('.block').count(),0);
    assert.equal(await ui.locator('html').getAttribute('lang'),'zh-CN');
    await ui.close();
    await source.evaluate(()=>document.body.replaceChildren(document.createElement('textarea')));
    const empty=await trigger();
    assert.equal(await empty.locator('.block').count(),0);
    assert.match(await empty.textContent('#status'),/没有/);
    await empty.evaluate(()=>localStorage.setItem('LXMarkupFinch.lang','de'));
    await empty.close();
    await source.goto('chrome://extensions/');
    const restricted=await trigger();
    assert.equal(await restricted.locator('html').getAttribute('lang'),'en');
    assert.match(await restricted.textContent('#status'),/restricted/i);
    assert(await restricted.isDisabled('#copy'));
    assert.deepEqual(errors,[]);
    assert.deepEqual(outside,[]);
    console.log('PASS action, isolation, visible code, language, selection, source, expiry, empty and restricted');
  }finally{await ctx.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
