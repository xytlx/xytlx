const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const os=require('node:os'), fs=require('node:fs'), path=require('node:path');
const channel=process.argv[3]||'chrome', url=pathToFileURL(path.resolve(process.argv[2]||'LXMarkPlectranthus.html')).href;
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mark-web-'));
const capture=process.env.MARK_SHOTS;
const sample='<!DOCTYPE NETSCAPE-Bookmark-file-1><DL><p><DT><H3>Field &amp; 光</H3><DL>'+
 '<DT><A HREF="https://a.invalid/one" ICON="https://evil.invalid/a.png">Atlas</A>'+
 '<DT><A HREF="https://b.invalid/two?a=1&amp;b=2">Atlas</A>'+
 '<DT><A HREF="https://x.invalid/x">&lt;img src=x onerror=alert(1)&gt;</A>'+
 '<DT><A HREF="javascript:alert(2)">bad</A><img src=https://bad.invalid/>'+
 '<DT><H3>Empty</H3><DL></DL><DT><H3>Other</H3><DL><A HREF="https://d.invalid">Nested</A></DL></DL></DL>';
(async()=>{
  const c=await chromium.launchPersistentContext(dir,{channel,headless:true,locale:'zh-CN',offline:true,acceptDownloads:true,viewport:{width:1440,height:900}});
  const errors=[],requests=[];let confirmations=0;
  try{
    console.log(os.platform(),os.release(),channel,c.browser().version());
    const p=c.pages()[0];p.setDefaultTimeout(30000);
    p.on('pageerror',e=>errors.push(e.message));p.on('dialog',async d=>{if(d.type()==='confirm'&&d.message().startsWith('Replace the current collection')){confirmations++;if(confirmations===2)return d.accept()}else errors.push(d.type());await d.dismiss()});
    c.on('request',r=>{if(/^https?:/.test(r.url())) requests.push(r.url())});
    const $=s=>p.locator(s),lang=()=>$('html').getAttribute('lang');
    const snap=async name=>{if(capture)await p.screenshot({path:path.join(capture,name+'.png'),animations:'disabled'})};
    const width=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await p.goto(url);await $('.tile').first().waitFor();assert.equal(await lang(),'en');
    assert.ok(await $('.tile').count()>=24);await width();await snap('en');
    await $('#search').focus();await p.keyboard.press('Alt+/');await $('#commands input').fill('export');await p.keyboard.press('Escape');
    assert.equal(await p.evaluate(()=>document.activeElement.id),'search');
    await p.keyboard.press('Alt+/');await $('#commands input').fill('export');await p.keyboard.press('Enter');
    assert.equal(await p.evaluate(()=>document.activeElement.id),'export');
    await $('.tile').nth(2).click();await p.keyboard.press('ArrowRight');assert.equal(await $('.tile').nth(3).getAttribute('aria-pressed'),'true');
    await $('#colors button').nth(3).click();await $('#symbols button').nth(6).click();
    await $('#sort').selectOption('host');await $('#compact').click();assert.equal(await $('#compact').getAttribute('aria-pressed'),'true');
    await $('#compact').click();await $('.tile[title*="yose"]').click();await $('#colors button').nth(2).click();
    await p.mouse.move(0,0);await snap('action');
    await $('#zh').click();assert.equal(await lang(),'zh-CN');await $('.tile').nth(10).click();await p.mouse.move(0,0);await snap('zh');
    assert.equal(await $('#sort').inputValue(),'host');
    await p.reload();assert.equal(await lang(),'zh-CN');await $('#en').click();
    const load=async text=>$('#file').setInputFiles({name:'个人 架.html',mimeType:'text/html',buffer:Buffer.from(text)});
    await load(sample);await $('.tile').nth(0).waitFor();
    await p.waitForFunction(()=>document.querySelectorAll('.tile').length===3);
    assert.match(await $('#folder').innerText(),/Field & 光/);
    await $('#folder').selectOption({label:'Field & 光 / Empty'});assert.equal(await $('.tile').count(),0);
    await $('#folder').selectOption({label:'Field & 光'});
    await p.keyboard.press('/');await p.keyboard.type('b.invalid');assert.equal(await $('.tile').count(),1);
    await p.keyboard.press('ArrowDown');assert.match(await $('#address').textContent(),/two/);
    assert.match(await $('#duplicate').textContent(),/2.*2/);
    await $('#zh').click();assert.equal(await $('#search').inputValue(),'b.invalid');await $('#en').click();
    await $('#search').press('Escape');assert.equal(await $('.tile').count(),3);
    await $('#colors button').nth(4).click();await $('#symbols button').nth(2).click();await $('#earlier').click();
    assert.match(await $('.tile').first().getAttribute('title'),/two/);
    await load('invalid');await $('#notice[data-error="true"]').waitFor();
    assert.equal(await $('.tile').count(),3);
    await $('#search').fill('Atlas');
    const got=p.waitForEvent('download');await $('#export').click();const save=await got;
    const out=path.join(dir,'portable 便携.html');await save.saveAs(out);
    const html=fs.readFileSync(out,'utf8');assert.ok(!/<script|<img|javascript:|evil.invalid|d.invalid/i.test(html));
    const port=await c.newPage();await port.goto(pathToFileURL(out).href);
    assert.equal(await port.locator('a').count(),3);
    assert.equal(await port.locator('a').first().getAttribute('href'),'https://b.invalid/two?a=1&b=2');
    await port.close();await load(html);await p.waitForSelector('#notice[hidden]',{state:'attached'});
    assert.equal(confirmations,1);assert.equal(await $('#search').inputValue(),'Atlas');
    await load(html);await p.waitForFunction(()=>document.querySelector('#search').value==='');
    assert.equal(await $('#colors button').nth(4).getAttribute('aria-pressed'),'true');
    assert.equal(await $('#symbols button').nth(2).getAttribute('aria-pressed'),'true');
    assert.deepEqual(requests,[]);
    await c.route('https://b.invalid/**',r=>r.fulfill({body:'test'}));
    const opened=c.waitForEvent('page');await $('.tile').first().press('Enter');const target=await opened;
    await target.waitForURL('https://b.invalid/**');assert.equal(await target.evaluate(()=>window.opener===null),true);await target.close();
    await p.evaluate(()=>localStorage.setItem('lxmark.lang','xx'));await p.reload();assert.equal(await lang(),'en');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('unavailable')}}));
    await p.reload();await $('#zh').click();assert.equal(await lang(),'zh-CN');
    await p.setViewportSize({width:1024,height:768});await width();await p.evaluate(()=>document.body.style.zoom=1.5);await width();
    await $('#en').click();assert.equal(await lang(),'en');assert.deepEqual(errors,[]);
    console.log('PASS offline, bilingual, keyboard, import, customize, export, reopen, safe open, storage, zoom');
  }finally{await c.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
