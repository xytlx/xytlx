'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright');
const dir=path.resolve(process.argv[2]||'extension'), channel=process.argv[3]||'chrome';
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'tamarisk-ext-'));
const site='https://reading.invalid/topic/page';
(async()=>{
  const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
  assert.deepEqual(manifest.permissions,['activeTab','scripting']);
  assert.ok(!manifest.host_permissions&&!manifest.content_scripts);
  const ctx=await chromium.launchPersistentContext(temp,{channel,headless:true,offline:true,locale:'zh-CN',
    ignoreDefaultArgs:['--disable-extensions'],args:['--enable-extensions','--enable-unsafe-extension-debugging','--disable-background-networking']});
  try {
    const cdp=await ctx.browser().newBrowserCDPSession();
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:dir});
    const p=await ctx.newPage();const requests=[];
    await ctx.route('**/*',async r=>{
      if(r.request().url()===site) return r.fulfill({contentType:'text/html; charset=utf-8',body:
        '<title>Field list</title><style>.absent{display:none}</style><h1>Atlas</h1>'+
        '<a href="/a">Outside</a><article><h2>中文</h2><p><a href="/a">A</a> <a href="next">B</a></p></article>'+
        '<div class="absent"><a href="/hidden">Hidden</a></div><a href="javascript:void(0)">Ignore</a><a href="/c">Final</a>'});
      if(/^https?:/.test(r.request().url())){requests.push(r.request().url());return r.abort()}
      return r.continue();
    });
    await p.goto(site);
    assert.equal(await p.locator('h2').textContent(),'中文','fixture must render in UTF-8 before collection');
    await p.evaluate(()=>getSelection().selectAllChildren(document.querySelector('p')));
    async function clickAction(page) {
      await page.bringToFront();
      const list=await cdp.send('Target.getTargets',{filter:[{type:'tab'}]});
      const target=list.targetInfos.find(t=>t.url===page.url());
      assert.ok(target);
      const [result]=await Promise.all([ctx.waitForEvent('page'),cdp.send('Extensions.triggerAction',{id,targetId:target.targetId})]);
      await result.waitForURL('chrome-extension://'+id+'/**');
      await result.waitForSelector('body[data-ready]');
      return result;
    }
    const app=await clickAction(p);
    assert.equal(await app.getAttribute('html','lang'),'en');
    assert.equal(await app.inputValue('#region'),'-1');
    assert.equal(await app.locator('.entry').count(),2);
    assert.doesNotMatch(await app.innerText('#results'),/Outside|Final|Hidden/);
    await app.selectOption('#region','0');
    assert.equal(await app.locator('.entry').count(),3);
    await app.locator('.multi summary').click();
    assert.match(await app.innerText('#results'),/Outside/);
    await app.click('#zh');assert.equal(await app.getAttribute('html','lang'),'zh-CN');
    await app.fill('#query','next');await app.click('#export');
    const [d]=await Promise.all([app.waitForEvent('download'),app.click('#txt')]);
    const txt=fs.readFileSync(await d.path(),'utf8');
    assert.match(txt,/https:\/\/reading\.invalid\/topic\/next/);assert.match(txt,/中文/);
    assert.doesNotMatch(txt,/Outside|Final|Hidden/);
    const again=await clickAction(p);
    assert.equal(await again.getAttribute('html','lang'),'zh-CN');
    await again.click('#en');
    await app.waitForFunction(()=>document.documentElement.lang==='en');
    await again.reload();await again.waitForSelector('body[data-ready]');
    assert.equal(await again.locator('.entry').count(),0);
    assert.match(await again.innerText('#results'),/Cannot read/);
    await p.evaluate(()=>getSelection().removeAllRanges());
    const full=await clickAction(p);
    assert.equal(await full.inputValue('#region'),'0');
    assert.equal(await full.locator('.entry').count(),3);
    await full.selectOption('#region','1');
    assert.equal(await full.locator('.entry').count(),2);
    await full.click('#export');
    const [html]=await Promise.all([full.waitForEvent('download'),full.click('#html')]);
    assert.doesNotMatch(fs.readFileSync(await html.path(),'utf8'),/Outside|Final|Hidden/);
    assert.deepEqual(requests,[]);
    console.log('PASS MV3',os.type(),os.release(),channel,ctx.browser().version(),'real action, selection, whole page, export, language');
  } finally {await ctx.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
