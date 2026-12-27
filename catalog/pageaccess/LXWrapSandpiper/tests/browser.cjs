const path=require('node:path');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const {session,shot}=require('./session.cjs');
const entry=path.resolve(process.argv[2]||'LXWrapSandpiper.html');
assert.ok(fs.existsSync(entry),'standalone file required');
const url=pathToFileURL(entry).href;

session(async ctx=>{
  const page=ctx.pages()[0];
  const network=[];
  ctx.on('request',r=>{if(/^https?:/.test(r.url())) network.push(r.url());});
  const language=()=>page.locator('html').getAttribute('lang');
  const source=page.locator('#source');
  const after=()=>page.locator('#after').textContent();
  async function audit() {
    if(!process.env.WRAP_AXE) return;
    const result=await page.evaluate(fs.readFileSync(process.env.WRAP_AXE,'utf8')+
      '\n;axe.run().then(r=>r.violations.map(v=>[v.id,...v.nodes.map(n=>n.target)]))');
    assert.deepEqual(result,[]);
  }
  async function fits() {
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'page width');
    for(const item of await page.locator('button:visible').all()) {
      assert.ok(await item.evaluate(e=>e.scrollWidth<=e.clientWidth+2),await item.innerText());
    }
  }
  await page.goto(url);
  assert.equal(await language(),'en');
  assert.match(await page.title(),/LXWrapSandpiper/);
  assert.equal(await page.evaluate(()=>localStorage.getItem('lxwrap.lang')),null);
  const sample=await source.inputValue();
  assert.ok(sample.length>240);
  assert.equal(await after(),'0 px');
  assert.notEqual(await page.locator('#before').textContent(),'0 px');
  await fits();
  await shot(page,'en');
  await audit();
  await page.click('#install');
  assert.ok(await page.locator('dialog').isVisible());
  await audit();
  await page.keyboard.press('Escape');
  await page.click('#word');
  assert.notEqual(await after(),'0 px');
  await page.locator('#anywhere').focus();
  await page.keyboard.press('Enter');
  assert.equal(await after(),'0 px');
  await page.click('#clear');
  assert.equal(await source.inputValue(),'');
  assert.ok(await page.isVisible('#blank'));
  await page.click('#sample');
  assert.equal(await source.inputValue(),sample);
  await page.click('#clear');
  const own='<img src=x onerror=alert(1)>\n\t  日志 & mouseover  '+ 'token'.repeat(60)+'\n';
  await source.fill(own);
  assert.equal(await page.locator('#preview img').count(),0);
  await page.locator('#width').focus();
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowRight');
  const width=+(await page.inputValue('#width'));
  await page.selectOption('#tabs','8');
  await page.selectOption('#leading','1.8');
  await page.click('#zh');
  assert.equal(await language(),'zh-CN');
  assert.equal(await source.inputValue(),own);
  assert.equal(+(await page.inputValue('#width')),width);
  assert.equal(await page.inputValue('#tabs'),'8');
  assert.equal(await page.inputValue('#leading'),'1.8');
  await page.click('#en');
  assert.equal(await source.inputValue(),own);
  const pending=page.waitForEvent('download');
  await page.click('#export');
  const download=await pending;
  const exported=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
  assert.deepEqual(exported,{version:1,mode:'anywhere',widthPx:width,tabSize:8,lineHeight:1.8});
  page.once('dialog',d=>d.dismiss());
  await page.click('#sample');
  assert.equal(await source.inputValue(),own);
  const file=async buffer=>page.setInputFiles('#file',{name:'test.log',mimeType:'text/plain',buffer});
  await file(Buffer.from([255,255,0,3]));
  await page.waitForSelector('#error:visible');
  assert.equal(await source.inputValue(),own);
  await file(Buffer.alloc(262145,65));
  assert.ok(await page.isVisible('#error'));
  assert.equal(await source.inputValue(),own);
  page.once('dialog',d=>d.accept());
  await file(Buffer.from('line 1\n\tdata <pre>\n'));
  await page.waitForFunction(()=>document.querySelector('#source').value==='line 1\n\tdata <pre>\n');
  assert.ok(!await page.isVisible('#error'));
  await page.click('#zh');
  const again=await ctx.newPage();
  await again.goto(url);
  assert.equal(await again.locator('html').getAttribute('lang'),'zh-CN');
  await again.close();
  await page.reload();
  assert.equal(await language(),'zh-CN');
  await page.selectOption('#tabs','2');
  await page.selectOption('#leading','1.8');
  await page.locator('#width').focus();
  for(let i=0;i<6;i++) await page.keyboard.press('ArrowLeft');
  await page.click('#word');
  await page.mouse.move(2,2);
  await fits();
  await shot(page,'zh');
  await audit();
  await page.click('#reset');
  assert.equal(await after(),'0 px');
  const cdp=await ctx.newCDPSession(page);
  for(const w of [960,1280,1440]) for(const scale of [1,1.25,2]) {
    // Desktop zoom equivalent: contract the CSS viewport and increase pixel density.
    await cdp.send('Emulation.setDeviceMetricsOverride',{width:Math.floor(w/scale),height:Math.floor(900/scale),
      deviceScaleFactor:scale,mobile:false});
    for(const lang of ['en','zh']) {
      await page.click('#'+lang);
      await fits();
      await page.click('#anywhere');
      assert.equal(await after(),'0 px');
      assert.ok(await page.locator('#preview').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    }
  }
  await cdp.send('Emulation.clearDeviceMetricsOverride');
  await page.evaluate(()=>localStorage.setItem('lxwrap.lang','xx'));
  await page.reload();
  assert.equal(await language(),'en');
  await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('Unavailable');}}));
  await page.reload();
  assert.equal(await language(),'en');
  await page.click('#zh');
  assert.equal(await language(),'zh-CN');
  assert.ok(await page.isVisible('#temporary'));
  await page.click('#word');
  assert.notEqual(await after(),'0 px');
  assert.deepEqual(network,[]);
});
