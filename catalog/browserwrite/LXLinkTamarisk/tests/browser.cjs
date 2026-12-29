'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), os=require('node:os');
const {pathToFileURL}=require('node:url');
const file=path.resolve(process.argv[2]||'LXLinkTamarisk.html'), channel=process.argv[3]||'chrome';
const work=fs.mkdtempSync(path.join(os.tmpdir(),'tamarisk web '));
const address=pathToFileURL(file).href;
const fixture='<title>Coast &amp; Lake</title><base href="/shelf/"><main><h1>水文</h1>'+
 '<a href="x?x=1&amp;y=2">Lake &lt;img onerror=alert(1)&gt; 📘</a>'+
 '<h3>Survey</h3><a href="x?x=1&amp;y=2">Map B</a><a href="#target">Part</a></main>'+
 '<aside><h2>Bibliography</h2><a href="https://docs.example/">资料</a></aside>'+
 '<a href="javascript:alert(1)">no</a><a href="data:,q">no</a>'+
 '<a hidden href="https://hidden.example">no</a><section style="display:none"><a href="/z">no</a></section>'+
 '<img src="https://blocked.invalid/image" onerror="window.bad=1"><iframe src="https://blocked.invalid/frame"></iframe>'+
 '<script>window.bad=1</script><link rel="stylesheet" href="https://blocked.invalid/css">';
async function save(p,type) {
  await p.click('#export');
  const [d]=await Promise.all([p.waitForEvent('download'),p.click('#'+type)]);
  const dest=path.join(work,'目录 '+d.suggestedFilename());
  await d.saveAs(dest);
  return dest;
}
(async()=>{
  assert.ok(fs.existsSync(file),'Standalone build required');
  const b=await chromium.launch({channel,headless:true,args:['--disable-background-networking']});
  try {
    const ctx=await b.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:900}});
    const failures=[];
    ctx.on('request',r=>{if(/^https?:/.test(r.url()))failures.push(r.url())});
    ctx.on('page',tab=>{
      tab.on('pageerror',e=>failures.push(e.message));
      tab.on('dialog',async d=>{failures.push(d.type());await d.dismiss()});
    });
    const p=await ctx.newPage();p.setDefaultTimeout(12000);
    const lang=()=>p.getAttribute('html','lang');
    const count=()=>p.locator('.entry').count();
    const shot=async name=>{if(process.env.TAMARISK_SHOTS)await p.screenshot({path:path.join(process.env.TAMARISK_SHOTS,name+'.png'),animations:'disabled'})};
    const fits=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'desktop overflow');
    await p.goto(address);
    assert.equal(await lang(),'en');
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    assert.ok(await count()>=9);
    assert.equal(await p.locator('#region option').last().textContent(),'Aside 2 · Appendix');
    await fits();await shot('en');
    await p.focus('#import');
    await p.keyboard.press('Alt+/');await p.keyboard.press('Escape');
    assert.equal(await p.evaluate(()=>document.activeElement.id),'import');
    await p.keyboard.press('Alt+/');await p.fill('#command','search');await p.keyboard.press('Enter');
    assert.equal(await p.evaluate(()=>document.activeElement.id),'query');
    await p.locator('.entry.multi summary').first().click();
    await shot('action');
    await p.click('#zh');
    assert.equal(await lang(),'zh-CN');
    assert.ok(await p.locator('details[open]').count());
    await p.locator('.section').nth(1).click();
    await p.mouse.move(1,1); await shot('zh');
    await p.reload(); assert.equal(await lang(),'zh-CN');
    await p.click('#import');
    await p.fill('#markup',fixture); await p.fill('#base','https://atlas.example/docs/');
    await p.click('#apply');
    await p.waitForFunction(()=>document.querySelector('#inputBox').open===false || document.querySelector('#problem').textContent);
    await p.waitForSelector('#inputBox',{state:'hidden'});
    assert.equal(await p.innerText('#title'),'Coast & Lake');
    assert.equal(await count(),3);
    assert.match(await p.innerText('#info'),/2/);
    assert.ok(!(await p.evaluate(()=>window.bad)));
    assert.deepEqual(failures,[]);
    await p.click('#merge');assert.equal(await count(),4);
    await p.click('#merge');
    await p.fill('#query','Map B');assert.equal(await count(),1);
    await p.click('#en');assert.equal(await p.inputValue('#query'),'Map B');
    await p.click('#import');await p.click('#inputBox [data-close]');
    assert.equal(await p.inputValue('#query'),'Map B');
    const txt=fs.readFileSync(await save(p,'txt'),'utf8');
    assert.match(txt,/Map B/);assert.match(txt,/水文.*Survey/);assert.doesNotMatch(txt,/Lake <|资料/);
    await p.fill('#query','');await p.selectOption('#region','1');assert.equal(await count(),2);
    const saved=await save(p,'html');
    const out=await ctx.newPage();await out.goto(pathToFileURL(saved).href);
    assert.equal(await out.locator('a').count(),2);
    assert.equal(await out.locator('img,iframe,link').count(),0);
    assert.equal(await out.locator('a').first().getAttribute('href'),'https://atlas.example/shelf/x?x=1&y=2');
    assert.doesNotMatch(await out.innerText('body'),/资料/);
    await out.fill('input','Map B');assert.equal(await out.locator('a:visible').count(),1);
    await out.fill('input','missing');assert.equal(await out.locator('a:visible').count(),0);
    await out.close();
    await p.selectOption('#region','0');await p.selectOption('#host','docs.example');
    assert.equal(await count(),1);await p.fill('#query','none');
    assert.ok(await p.isDisabled('#export'));await p.click('#reset');
    await p.click('#import');await p.fill('#markup','<a href="local">Relative</a>');await p.fill('#base','');
    await p.click('#apply');await p.waitForSelector('#problem:not(:empty)');
    assert.equal(await count(),3);
    await p.setInputFiles('#file',{name:'一 份.html',mimeType:'text/html',buffer:Buffer.from('<h1>Test</h1><a href="https://b.example/">'+ 'W'.repeat(240)+'</a>')});
    await p.waitForFunction(()=>document.querySelector('#markup').value.includes('b.example'));
    await p.click('#apply');await p.waitForSelector('#inputBox',{state:'hidden'});
    assert.equal(await count(),1);await p.setViewportSize({width:960,height:640});await fits();
    await p.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
    await p.evaluate(()=>document.documentElement.style.zoom='1.25');await fits();
    await p.evaluate(()=>localStorage.setItem('tamarisk.lang','xx'));await p.reload();
    assert.equal(await lang(),'en');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('disabled')}}));
    await p.reload();await p.click('#zh');assert.equal(await lang(),'zh-CN');
    await p.click('#en');assert.equal(await lang(),'en');
    await p.click('#import');
    await p.fill('#markup','<h1><a href="/logo">Home</a></h1><a href="/item"><img alt="Text alternative" src="/logo.png"></a><a href="#ref" aria-label="Go to ref"></a><a href="//me:pw@example.org/">bad</a>');
    await p.fill('#base','https://a.example/path');
    await p.click('#apply');await p.waitForSelector('#inputBox',{state:'hidden'});
    assert.equal(await count(),3);
    assert.match(await p.innerText('#results'),/Text alternative/);
    assert.match(await p.innerText('#results'),/Go to ref/);
    assert.match(await p.innerText('#results'),/https:\/\/a\.example\/path#ref/);
    assert.doesNotMatch(await p.innerText('#results'),/bad/);
    assert.deepEqual(failures,[]);
    console.log('PASS web',os.type(),os.release(),channel,b.version(),'offline, files, recovery, languages, keyboard, both exports');
  } finally {await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
