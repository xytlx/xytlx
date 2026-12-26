const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {snapshot,audit,fits}=require('./common.cjs');
const channel=process.argv[3]||'chrome';
const root=path.resolve(process.argv[2]||'extension');
const story=`<header>EXCLUDE header</header><nav>EXCLUDE menu</nav>
<div style="height:650px"></div><main>
<article><header><h1>Listening to the Coast</h1></header>
<p>A field recorder picks up more than the sound of the waves. It hears a gate striking its post, a loose halyard on a mast and the shiver of grass along the path.</p>
<aside>EXCLUDE aside</aside><div class="ad-banner">EXCLUDE ad</div>
<form><p>EXCLUDE form</p><input type="password" value="EXCLUDE value"></form>
<textarea>EXCLUDE area</textarea><p contenteditable>EXCLUDE edit</p><div role="textbox">EXCLUDE edit</div>
<p hidden>EXCLUDE hidden</p><div style="opacity:0"><p>EXCLUDE opacity</p></div>
<div style="display:none">EXCLUDE none</div><div style="filter:blur(6px)">EXCLUDE blur</div>
<details><p>EXCLUDE closed</p></details><script type="application/json">"EXCLUDE data"</script>
<h2>At the water’s edge</h2>
<p id="part">Before sunrise, I followed the sound of <em>water slipping</em> across a shelf of polished stone. Every few seconds the sound vanished. A new wave would gather and the sequence began again.</p>
<p>From a few steps inland the pauses were easier to hear. I wrote down three things to try on the next walk.</p>
<p style="position:absolute;left:-9999px">EXCLUDE offscreen</p>
<ol><li>Wait for a quiet interval between two waves.</li><li>Listen for the lowest note in the returning water.<ul><li>Mark where the note disappears.</li></ul></li></ol>
<h2>A pocket score</h2><p>To keep time I used a row of marks in my notebook. Each line records a single wave and the space it left behind.</p>
<pre><code>crest   |  . . .  |\n  ebb   | .   .   |</code></pre><h3>On the page</h3>
<p>&lt;img src=x&gt; remains ink. <a href="https://outside.invalid/">Listen here</a> or simply wait for the wind to turn.</p>
<h2>The returning tide</h2><p>The walk back took longer. Every gate now had a voice, and the quiet path had become a small orchestra. I marked the file <code>walk_02</code>.</p>
<footer>EXCLUDE footer</footer></article></main><div style="height:1400px"></div>`;
async function run(){
  const ctx=await chromium.launchPersistentContext('',{channel,headless:true,offline:true,locale:'zh-CN',
    viewport:{width:1440,height:900},ignoreDefaultArgs:['--disable-extensions'],
    args:['--enable-extensions','--enable-unsafe-extension-debugging']});
  try {
    ctx.setDefaultTimeout(25000);
    const browser=ctx.browser(), cdp=await browser.newBrowserCDPSession();
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:root});
    const worker=ctx.serviceWorkers().find(w=>w.url().includes(id))||await ctx.waitForEvent('serviceworker',{predicate:w=>w.url().includes(id)});
    const actions=await worker.evaluate(async()=>await chrome.commands.getAll());
    console.log(channel,browser.version(),'MV3 loaded',actions);
    assert.ok(actions.some(c=>c.name==='_execute_action' && c.shortcut==='Alt+Shift+L'));
    const external=[];
    await ctx.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.host==='prism.invalid'){
        const html={'/story':story,'/other':'<article>Second tab private fixture</article>','/empty':'<nav>Menu</nav><input>',
         '/wall':'<div style="position:fixed;inset:0;background:white;z-index:30">Log in</div><article>EXCLUDE covered story behind access layer.</article>',
         '/links':'<main><ul><li><a href="/one">Ordinary category one</a></li><li><a href="/two">Ordinary category two</a></li></ul></main>',
         '/blocked':'<dialog open>Sign in</dialog><article><p>EXCLUDE subscriber content only, behind a modal wall.</p></article>'};
        return route.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html>'+html[url.pathname]});
      }
      if(/^https?:/.test(url.protocol)){external.push(url.host);return route.abort();}
      return route.continue();
    });
    const other=ctx.pages()[0];
    await other.goto('https://prism.invalid/other');
    const tab=await ctx.newPage();
    await tab.goto('https://prism.invalid/story');
    await tab.evaluate(()=>scrollTo(0,510));
    const original=await tab.content();
    async function trigger(page){
      const targets=await cdp.send('Target.getTargets',{filter:[{type:'tab'}]});
      const active=targets.targetInfos.find(t=>t.url===page.url());
      assert.ok(active,'target tab');
      await cdp.send('Extensions.triggerAction',{id,targetId:active.targetId});
    }
    async function read(){
      await tab.bringToFront();
      const pending=ctx.waitForEvent('page');
      await trigger(tab);
      const v=await pending;
      await v.waitForSelector('body[data-ready]');
      assert.ok(v.url().startsWith('chrome-extension://'+id+'/reader.html'));
      return v;
    }
    let v=await read();
    const text=()=>v.locator('article').innerText();
    assert.equal(await v.getAttribute('html','lang'),'en');
    assert.doesNotMatch(await text(),/EXCLUDE|Second tab/);
    assert.match(await text(),/<img src=x>/);
    assert.equal(await v.locator('article a,article img,article script,article input').count(),0);
    for(const sel of ['h1','h2','h3','ol > li ul > li','pre code']) assert.ok(await v.locator('article '+sel).count(),sel);
    assert.match(await v.locator('pre code').textContent(),/\n  ebb/);
    assert.equal(await v.locator('p code').textContent(),'walk_02');
    assert.ok(!v.url().includes('Coast'));
    await v.click('#dark');
    await v.locator('#size').press('ArrowRight');
    await fits(v); await snapshot(v,'action'); await audit(v);
    await v.click('#zh');
    assert.ok(await v.locator('article h1').innerText()==='Listening to the Coast');
    assert.deepEqual(await v.evaluate(()=>Object.keys(localStorage)),['LXFocusPrism.language']);
    await Promise.all([v.waitForEvent('close'),v.click('#back')]);
    assert.equal(await tab.content(),original);
    assert.equal(await tab.evaluate(()=>scrollY),510);
    assert.equal(await other.locator('body').innerText(),'Second tab private fixture');
    await tab.evaluate(()=>{
      const p=document.getElementById('part');
      window.getSelection().setBaseAndExtent(p.firstChild,7,p.querySelector('em').firstChild,5);
    });
    v=await read();
    assert.equal(await v.getAttribute('html','lang'),'zh-CN');
    assert.equal((await text()).trim(),'sunrise, I followed the sound of water');
    await v.click('#en');
    await v.evaluate(()=>localStorage.setItem('LXFocusPrism.language','invalid'));
    const closed=v.waitForEvent('close');
    await trigger(v);await closed;
    await tab.evaluate(()=>{const s=getSelection();s.removeAllRanges();s.selectAllChildren(document.querySelector('nav'));});
    v=await read();
    assert.equal(await v.getAttribute('body','data-ready'),'empty');
    assert.equal(await v.getAttribute('html','lang'),'en');
    await v.evaluate(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked');}}));
    await v.click('#zh');
    assert.equal(await v.getAttribute('html','lang'),'zh-CN');
    assert.ok(await v.locator('#notice').isVisible());
    await v.reload();
    await v.waitForSelector('body[data-ready="expired"]');
    await Promise.all([v.waitForEvent('close'),v.click('#back')]);
    for(const [url,reason] of [['https://prism.invalid/empty','empty'],['https://prism.invalid/links','empty'],['https://prism.invalid/wall','blocked'],['https://prism.invalid/blocked','blocked'],['about:blank','restricted']]){
      await tab.goto(url);
      v=await read();
      assert.equal(await v.getAttribute('body','data-ready'),reason);
      assert.doesNotMatch(await v.locator('body').innerText(),/EXCLUDE/);
      const closing=v.waitForEvent('close');
      try {await v.keyboard.press('Escape');}
      catch(e){if(!e.message.includes('has been closed')) throw e;}
      await closing;
      assert.equal(ctx.pages().length,2);
    }
    await tab.goto('https://prism.invalid/story');
    await tab.locator('textarea').focus();
    v=await read();
    assert.equal(await v.getAttribute('body','data-ready'),'empty');
    await Promise.all([v.waitForEvent('close'),v.click('#back')]);
    await tab.evaluate(()=>{document.activeElement.blur();getSelection().removeAllRanges();});
    v=await read();
    for(const width of [960,1280,1440]){
      await v.setViewportSize({width,height:900});
      for(const zoom of [1,1.25,2]){
        await v.evaluate(async z=>{const t=await chrome.tabs.getCurrent();await chrome.tabs.setZoom(t.id,z);},zoom);
        await v.waitForFunction(w=>Math.abs(innerWidth-w)<2,width/zoom);
        await fits(v);
      }
    }
    await tab.close();
    await v.click('#back');
    assert.ok(await v.locator('#notice').isVisible());
    assert.match(await text(),/Listening to the Coast/);
    assert.deepEqual(external,[]);
    console.log('PASS real action, article, selection, isolation, return, toggle, empty, blocked, restricted, zero external traffic');
  }finally{await ctx.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
