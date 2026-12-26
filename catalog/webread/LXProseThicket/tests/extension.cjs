const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const folder=path.resolve(process.argv[2]||'extension'),channel=process.argv[3]||'chrome';
const fixture = `<!doctype html><html lang="en"><title>Orchard journal</title>
<style>
body{margin:0;background:#f8f6ee;color:#233832;font:21px/1.6 Georgia}
header{padding:18px 7%;background:#153f38;color:#fffcf2;display:flex;gap:24px;align-items:center}
header b{font-size:26px} small{font:600 12px Arial;letter-spacing:2.4px}
main{margin:64px 0 110px 9%;max-width:min(760px,58vw)}
small{color:#916035}header small{color:#c3ded2}
h1{font:54px/1.1 Georgia; margin:10px 0 20px;letter-spacing:-1.5px}
aside{font:italic 18px Georgia;color:#52605b;border-bottom:1px solid #cacabe;padding-bottom:25px}
p{margin:20px 0} em{font-style:normal} footer{border-top:1px solid #cacabe;padding-top:18px}
</style><header><b>The Orchard Journal</b><small>FIELD NOTES &nbsp; / &nbsp; ISSUE 08</small></header>
<main><small>IN THE GROVE &nbsp; &nbsp; · &nbsp; &nbsp; OCTOBER</small><h1>Before the first frost</h1>
<aside>Four mornings at the end of the harvest</aside>
<article><p>Every morning we set a cedar <em>ladder</em> beside the oldest pear tree. A soft wind lifts the leaves, turning their green backs to silver.</p>
<p>Every morning a blackbird arrives to inspect our baskets. Meanwhile, a low mist drifts over the orchard wall and settles in the grass.</p>
<p>At noon I carry the cedar ladder across the lane. Meanwhile, two children sort windfalls by size on a square of blue cloth.</p>
<p>Every morning brings fewer pears and a little more sky. Tonight I will put the cedar ladder away before the first frost.</p></article>
<footer><small>END OF THE FIELD NOTE</small></footer>
<div style="height:800px"></div><section>not selected not selected</section>
<div id="probe"><p>Start Mint <em>tea</em> now.</p>
<form>secret text secret text<input type="password"></form><code>secret text secret text</code><pre>secret text secret text</pre>
<div role="textbox">secret text secret text</div><span contenteditable>secret text secret text</span>
<span hidden>secret text secret text</span><b style="visibility:hidden">secret text secret text</b>
<span style="opacity:0">secret text secret text</span><div aria-hidden="true">secret text secret text</div>
<div style="clip-path:inset(50%)">secret text secret text</div>
<div style="position:absolute;overflow:hidden;height:1px;width:1px">secret text secret text</div>
<p>Try mint tea now.</p><p>山野清风徐来。山野清风轻拂。</p></div></main></html>`;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function waitFor(fn,label) {
  for(let i=0;i<85;i++){
    const result=await fn();
    if(result)return result;
    await sleep(65);
  }
  throw Error('Missing '+label);
}
async function run(){
  const man=JSON.parse(fs.readFileSync(path.join(folder,'manifest.json')));
  assert.equal(man.manifest_version,3);
  assert.deepEqual(man.permissions.sort(),['activeTab','scripting','storage']);
  for(const key of ['content_scripts','host_permissions','externally_connectable','web_accessible_resources'])assert.ok(!man[key]);
  const ctx=await chromium.launchPersistentContext('',{channel,headless:true,offline:true,locale:'zh-CN',
    viewport:{width:1440,height:900},ignoreDefaultArgs:['--disable-extensions'],
    args:['--enable-extensions','--enable-unsafe-extension-debugging']});
  try{
    const browser=ctx.browser(), bridge=await browser.newBrowserCDPSession();
    console.log(channel,browser.version());
    const {id}=await bridge.send('Extensions.loadUnpacked',{path:folder});
    await ctx.route('https://journal.invalid/**',r=>r.fulfill({body:fixture,contentType:'text/html; charset=utf-8'}));
    const other=ctx.pages()[0]; await other.goto('https://journal.invalid/other');
    const page=await ctx.newPage();await page.goto('https://journal.invalid/story');
    const cdp=await ctx.newCDPSession(page);
    const trigger=async()=>{
      const {targetInfos}=await bridge.send('Target.getTargets',{filter:[{type:'tab'}]});
      const targetId=targetInfos.find(t=>t.url===page.url()).targetId;
      await bridge.send('Extensions.triggerAction',{id,targetId});
    };
    const select=css=>page.locator(css).evaluate(el=>{
      const range=document.createRange();range.selectNodeContents(el);
      const sel=getSelection();sel.removeAllRanges();sel.addRange(range);
    });
    const hits=p=>p.evaluate(()=>[...CSS.highlights].filter(([key])=>key.startsWith('lxpt-')).flatMap(([,h])=>[...h].map(r=>r.toString())));
    const host='lx-prose-thicket';
    // Resolve the closed review panel through the test browser's DOM inspector.
    async function read(fn,arg){
      const {root}=await cdp.send('DOM.getDocument',{depth:0});
      const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:root.nodeId,selector:host});
      if(!nodeId)return null;
      const {node}=await cdp.send('DOM.describeNode',{nodeId});
      const {object}=await cdp.send('DOM.resolveNode',{backendNodeId:node.shadowRoots[0].backendNodeId});
      const answer=await cdp.send('Runtime.callFunctionOn',{objectId:object.objectId,
        functionDeclaration:fn.toString(),arguments:[{value:arg}],returnByValue:true});
      await cdp.send('Runtime.releaseObject',{objectId:object.objectId});
      if(answer.exceptionDetails)throw Error(answer.exceptionDetails.exception.description);
      return answer.result.value;
    }
    const label=css=>read(function(s){return this.querySelector(s)?.textContent},css);
    async function click(css){
      const pt=await read(function(s){
        const el=this.querySelector(s);el.scrollIntoView({block:'nearest'});
        const r=el.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2];
      },css);
      await page.mouse.click(...pt);
    }
    const source=await page.locator('main').innerHTML();
    await page.evaluate(()=>CSS.highlights.set('other-app',new Highlight()));
    assert.deepEqual(await hits(page),[]);
    await select('article');await trigger();
    await waitFor(()=>label('#position'),'toolbar panel');
    assert.equal(await page.locator(host).getAttribute('lang'),'en');
    const found=await hits(page);
    assert.ok(found.includes('the cedar ladder')||found.includes('cedar ladder'),found.join('/'));
    assert.ok(found.includes('Every morning')&&found.includes('Meanwhile'));
    assert.ok(!found.join('').includes('selected'));
    assert.deepEqual(await hits(other),[]);
    await click('#next');
    assert.match(await label('#position'),/2\s*\/\s*3/);
    if(process.env.LX_SHOTS) await page.screenshot({caret:'initial',path:path.join(process.env.LX_SHOTS,'action.png')});
    const exported=page.waitForEvent('download',{timeout:4000});
    await click('#export');
    const file=await exported;
    const report=fs.readFileSync(await file.path(),'utf8');
    assert.match(report,/cedar ladder/);
    assert.doesNotMatch(report,/secret|selected/);
    await click('#zh');
    assert.match(await label('#position'),/2\s*\/\s*3/);
    await click('#clear');
    assert.deepEqual(await hits(page),[]);
    await click('#clear');
    assert.ok((await hits(page)).length>0);
    await click('#close');
    assert.equal(await page.locator(host).count(),0);
    assert.deepEqual(await hits(page),[]);
    assert.equal(await page.evaluate(()=>CSS.highlights.has('other-app')),true);
    assert.equal(await page.locator('main').innerHTML(),source);
    await select('#probe');await trigger();
    await waitFor(()=>label('#position'),'second selection');
    assert.equal(await page.locator(host).getAttribute('lang'),'zh-CN');
    const probe=await hits(page);
    assert.ok(!probe.some(x=>/secret|morning/.test(x)),probe.join());
    assert.ok(probe.includes('Mint tea now')&&probe.includes('山野清风'));
    await click('#ignore');assert.ok((await hits(page)).length<probe.length);
    await click('#close');
    await page.evaluate(()=>{
      const p=document.querySelector('section');
      p.textContent='Outside scope. First bit. First bit. Outside scope.';
      const r=document.createRange();
      r.setStart(p.firstChild,15);r.setEnd(p.firstChild,36);
      getSelection().removeAllRanges();getSelection().addRange(r);
    });
    await trigger();await waitFor(()=>label('#position'),'partial selection');
    assert.deepEqual([...new Set(await hits(page))],['First bit']);
    await click('#next');
    assert.ok(await page.evaluate(()=>scrollY>450));
    await page.locator('section').evaluate(el=>el.textContent='Changed');
    await click('#next');
    assert.deepEqual(await hits(page),[]);
    assert.match(await label('#status'),/变化/);
    await click('#close');
    await page.evaluate(()=>getSelection().removeAllRanges());await trigger();
    await waitFor(async()=>/选择|选中/.test(await label('#status')),'empty selection');
    await click('#close');
    const worker=ctx.serviceWorkers().find(w=>w.url().includes(id));
    await worker.evaluate(()=>chrome.storage.local.set({lang:'invalid'}));
    await select('article');await trigger();
    await waitFor(()=>label('#position'),'invalid language');
    assert.equal(await page.locator(host).getAttribute('lang'),'en');
    await click('#close');
    // Simulate preference read/write failure in this isolated test extension only.
    await worker.evaluate(async()=>{
      const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
      await chrome.scripting.executeScript({target:{tabId:tab.id},func:()=>{
        const blocked=async()=>{throw Error('test storage unavailable')};
        Object.defineProperties(chrome.storage.local,{get:{value:blocked},set:{value:blocked}});
      }});
    });
    await select('article');await trigger();await waitFor(()=>label('#position'),'storage fallback');
    assert.equal(await page.locator(host).getAttribute('lang'),'en');
    await click('#zh');assert.equal(await page.locator(host).getAttribute('lang'),'zh-CN');
    await click('#next');await page.keyboard.press('Escape');
    assert.equal(await page.locator(host).count(),0);
    assert.deepEqual(await worker.evaluate(()=>chrome.storage.local.get()),{lang:'invalid'});
    await page.goto('chrome://extensions/');
    await trigger();
    await waitFor(()=>worker.evaluate(async()=>{
      const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
      return await chrome.action.getBadgeText({tabId:tab.id})==='!' &&
        /restricted/i.test(await chrome.action.getTitle({tabId:tab.id}));
    }),'restricted page badge');
    console.log('PASS real toolbar, isolation, scope, hidden controls, navigation, language, cleanup, blocked page');
  }finally{await ctx.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
