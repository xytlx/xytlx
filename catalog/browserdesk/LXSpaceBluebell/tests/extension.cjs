'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const os=require('node:os');
const extension=path.resolve(process.argv[2] || 'extension');
const channel=process.argv[3] || 'chrome';
const markup='<h1>Patch</h1><pre><code>--- a/queue.py\n+++ b/queue.py\n@@ -21,7 +21,8 @@ schedule\n def schedule(job):\n-    delay = 10  \n-    queue.add(job)\n-    enabled = False\n+    delay = 10\n+\tqueue.add(job)\n+    enabled = True\n+    audit(job)\n     if enabled:\n-        send(job) \n+        send(job)\n     return delay</code></pre>'+
  '<table><tr><td>-</td><td class="blob-code-deletion"><span class="blob-code-inner">retries = 2</span></td></tr>'+
  '<tr><td>+</td><td class="blob-code-addition"><span class="blob-code-inner">retries = 3</span></td></tr></table>'+
  '<form><pre>@@ -1 +1 @@\n-private\n+form</pre></form><div hidden><pre>@@ -1 +1 @@\n-hidden\n+text</pre></div>'+
  '<div contenteditable><pre>@@ -1 +1 @@\n-editor\n+text</pre></div>';
async function retry(fn) {
  const end=Date.now()+10000;
  while(Date.now()<end) {
    const out=await fn();
    if(out) return out;
    await new Promise(done=>setTimeout(done,60));
  }
  throw Error('No response to '+fn);
}
// Toolbar popups are separate DevTools targets. Address only our own unpacked action.
async function toolbar(bus,id,tab) {
  await tab.bringToFront();
  const tabs=await bus.send('Target.getTargets',{filter:[{type:'tab'}]});
  const target=tabs.targetInfos.find(t=>t.url===tab.url());
  await bus.send('Extensions.triggerAction',{id,targetId:target.targetId});
  const popup=await retry(async()=>{
    const all=await bus.send('Target.getTargets');
    return all.targetInfos.find(t=>t.url==='chrome-extension://'+id+'/popup.html');
  });
  const {sessionId}=await bus.send('Target.attachToTarget',{targetId:popup.targetId});
  let counter=0;
  async function evaluate(expression){
    const n=++counter;
    const answer=new Promise((resolve,reject)=>{
      const clean=()=>{bus.off('Target.receivedMessageFromTarget',receive);clearTimeout(timer)};
      function receive(event) {
        if(event.sessionId!==sessionId) return;
        const response=JSON.parse(event.message);
        if(response.id!==n) return;
        clean();
        if(response.error || response.result.exceptionDetails) reject(Error(JSON.stringify(response)));
        else resolve(response.result.result.value);
      }
      const timer=setTimeout(()=>{clean();reject(Error('Popup timeout'))},5000);
      bus.on('Target.receivedMessageFromTarget',receive);
    });
    const message=JSON.stringify({id:n,method:'Runtime.evaluate',params:{expression,returnByValue:true}});
    await bus.send('Target.sendMessageToTarget',{sessionId,message});
    return answer;
  }
  await retry(()=>evaluate("document.readyState==='complete' && !!document.querySelector('#scan')"));
  return {evaluate,click:id=>evaluate('document.getElementById("'+id+'").click()'),
    status:()=>evaluate("document.querySelector('#status').textContent"),
    close:async()=>{
      await bus.send('Target.closeTarget',{targetId:popup.targetId});
      await retry(async()=>!(await bus.send('Target.getTargets')).targetInfos.some(t=>t.targetId===popup.targetId));
    }};
}

async function main(){
  const manifest=JSON.parse(fs.readFileSync(path.join(extension,'manifest.json')));
  assert.deepEqual(manifest.permissions.sort(),['activeTab','scripting']);
  assert.equal(manifest.name,'LXSpaceBluebell');
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bluebell-ext-'));
  const ctx=await chromium.launchPersistentContext(profile,{channel,headless:true,locale:'zh-CN',offline:true,
    viewport:{width:1440,height:900},ignoreDefaultArgs:['--disable-extensions'],
    args:['--enable-unsafe-extension-debugging','--enable-extensions']});
  try{
    ctx.setDefaultTimeout(10000);
    console.log(channel,ctx.browser().version(),os.type(),os.release());
    const bus=await ctx.browser().newBrowserCDPSession();
    const {id}=await bus.send('Extensions.loadUnpacked',{path:extension});
    const foreign=[];
    await ctx.route(/^https?:\/\//,r=>{
      if(!r.request().url().startsWith('https://diff.invalid/')) {foreign.push(r.request().url());return r.abort()}
      return r.fulfill({contentType:'text/html',body:markup});
    });
    const other=ctx.pages()[0], tab=await ctx.newPage();
    await other.goto('https://diff.invalid/inactive');
    await tab.goto('https://diff.invalid/active');
    const snapshot=p=>p.locator('body').innerHTML();
    const original=await snapshot(tab);
    await other.evaluate(()=>document.querySelector('pre').textContent='@@ -1 +1 @@\n-inactive\n+tab');
    const unrelated=await snapshot(other);
    const open=()=>toolbar(bus,id,tab);
    let panel=await open();
    assert.equal(await panel.evaluate('document.documentElement.lang'),'en');
    assert.ok(await panel.evaluate('document.body.scrollWidth<450 && document.body.scrollHeight<600'));
    assert.equal(ctx.pages().length,2);
    const waiting=ctx.waitForEvent('page');
    await panel.click('scan');
    const review=await waiting;
    await review.locator('.fold').first().waitFor();
    assert.ok(review.url().startsWith('chrome-extension://'+id+'/review.html'));
    assert.equal(await review.locator('#nChange').innerText(),'3');
    assert.equal(await review.locator('#nSpace').innerText(),'2');
    assert.equal(await review.locator('#nSingle').innerText(),'1');
    await review.click('#edges');
    await review.locator('.fold').nth(1).click();
    assert.ok((await review.locator('code .mark').allTextContents()).some(t=>t.includes('→')));
    if(process.env.SHOTS) await review.screenshot({path:path.join(process.env.SHOTS,'action.png')});
    await review.click('#expand');
    assert.doesNotMatch(await review.locator('main').innerText(),/private|inactive|hidden|editor/);
    const downloaded=review.waitForEvent('download');
    await review.click('#save');
    const report=JSON.parse(fs.readFileSync(await (await downloaded).path(),'utf8'));
    assert.equal(report.source,'page');
    assert.equal(report.groups[0].rows[2].after.text,'\tqueue.add(job)');
    assert.equal(report.groups[1].rows[0].before.text,'retries = 2');
    assert.equal(report.groups[1].relative,true);
    await review.click('#zh');
    assert.equal(await review.locator('html').getAttribute('lang'),'zh-CN');
    assert.equal(await snapshot(tab),original);
    assert.equal(await snapshot(other),unrelated);
    assert.equal(tab.url(),'https://diff.invalid/active');
    await review.reload();
    await review.locator('#expired').waitFor();
    await review.close();
    await tab.evaluate(()=>document.body.innerHTML='<pre>+ordinary\n-text</pre><p>no diff</p>');
    panel=await open();
    assert.equal(await panel.evaluate('document.documentElement.lang'),'zh-CN');
    await panel.click('scan');
    await retry(async()=>/未找到/.test(await panel.status()));
    await panel.evaluate("localStorage.setItem('LXSpaceBluebell.lang','xx')");
    await panel.close();
    await tab.evaluate(()=>document.body.innerHTML='<pre>@@ -1 +1 @@\n-x</pre>');
    panel=await open();
    assert.equal(await panel.evaluate('document.documentElement.lang'),'en');
    await panel.click('scan');
    await retry(async()=>/incomplete/i.test(await panel.status()));
    await panel.evaluate("Object.defineProperty(window,'localStorage',{get(){throw Error('disabled')}});void 0");
    await panel.click('zh');
    assert.equal(await panel.evaluate('document.documentElement.lang'),'zh-CN');
    await panel.close();
    await tab.evaluate(()=>document.body.innerHTML='<pre>@@ -1 +1 @@\\n-'+ 'a'.repeat(240001)+'</pre>');
    panel=await open();
    await panel.click('scan');
    await retry(async()=>/too large/i.test(await panel.status()));
    await panel.close();
    await tab.goto('chrome://version');
    panel=await open();
    await panel.click('scan');
    await retry(async()=>/restricted/i.test(await panel.status()));
    await panel.close();
    assert.deepEqual(foreign,[]);
    assert.equal(await snapshot(other),unrelated);
    console.log('PASS unpacked toolbar, consent, isolated snapshot, DOM rows, fold, restore, expiry, languages, malformed and restricted pages');
  }finally{await ctx.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
