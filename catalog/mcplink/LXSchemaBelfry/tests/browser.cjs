'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');

async function run(){
  const [file,channel='msedge']=process.argv.slice(2);
  assert.ok(file&&fs.existsSync(file),'Supply the offline HTML path');
  const browser=await chromium.launch({channel,headless:true});
  const errors=[],web=[];
  try {
    const ctx=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900}});
    await ctx.route(/^https?:/,route=>{web.push(route.request().url());return route.abort()});
    const url=pathToFileURL(path.resolve(file)).href;
    const page=await ctx.newPage();
    page.setDefaultTimeout(4200);
    page.on('pageerror',e=>errors.push(e.message));
    const at=sel=>page.locator(sel).first();
    const click=sel=>at(sel).click();
    const language=()=>at('html').getAttribute('lang');
    const capture=async name=>{
      await page.evaluate(async()=>{await Promise.all(document.getAnimations().map(a=>a.finished.catch(()=>{})))});
      if(process.env.CAPTURE) await page.screenshot({path:path.join(process.env.CAPTURE,name+'.png')});
    };
    async function audit(){
      if(!process.env.AXE_PATH)return;
      // Run axe from the isolated tester without changing the application file.
      await page.evaluate(fs.readFileSync(process.env.AXE_PATH,'utf8'));
      const v=await page.evaluate(async()=> (await axe.run()).violations.map(x=>[x.id,x.nodes.slice(0,3).map(y=>y.target)]));
      assert.deepEqual(v,[]);
    }
    const noOverflow=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
    await page.goto(url);
    assert.equal(await language(),'en');
    assert.equal(await page.evaluate(()=>localStorage.length),0);
    assert.ok(await page.locator('.edge').count()>=5);
    await capture('en');
    if(process.env.CAPTURE)fs.writeFileSync(path.join(process.env.CAPTURE,'accessibility.txt'),await page.locator('body').ariaSnapshot());
    await audit();
    await click('#follow');
    assert.ok(await page.locator('#crumbs button').count()>=2);
    await click('.edge[data-status="missing"]');
    await at('#detail .missing').waitFor();
    assert.match(await at('#detail').textContent(),/Missing anchor/);
    await at('[data-anchor]').waitFor();
    await capture('action');
    const ref=await at('#detail .raw').textContent();
    await click('#zh');
    assert.equal(await language(),'zh-CN');
    assert.equal(await at('#detail .raw').textContent(),ref);
    await click('[data-anchor]');
    assert.match(await at('#crumbs').textContent(),/Region/);
    await click('#back');
    await click('#back');
    await click('.edge[data-status="cycle"]');
    await capture('zh');
    assert.match(await at('#docs').textContent(),/草案/);
    await audit();
    await page.reload();
    assert.equal(await language(),'zh-CN');
    await at('#en').focus();
    await page.keyboard.press('Enter');
    assert.equal(await language(),'en');
    await page.evaluate(()=>localStorage.setItem('LXSchemaBelfry.lang','fr'));
    await page.reload();
    assert.equal(await language(),'en');
    await click('#paste');
    await at('#name').fill('path/main.json');
    await at('#json').fill('{');
    await click('#save');
    await at('#problem').waitFor();
    await at('#json').fill('{"$ref":"../other.json#part","title":"<img src=x onerror=alert(1)>"}');
    await click('#save');
    await at('.edge[data-status="missing"]').waitFor();
    const upload=(name,content)=>at('#files').setInputFiles({name,mimeType:'application/json',buffer:Buffer.from(content)});
    await upload('other.json','{"$anchor":"part","type":"integer"}');
    await at('.edge[data-status="ok"]').waitFor();
    assert.equal(await page.locator('main img').count(),0);
    await click('#follow');
    assert.match(await at('#detail').textContent(),/integer/);
    await click('#back');
    await upload('error.json','{bad}');
    await at('#notice[role=alert]').waitFor();
    assert.equal(await page.locator('.edge').count(),1);
    const dl=page.waitForEvent('download');
    await click('#export');
    const download=await dl;
    assert.equal(JSON.parse(fs.readFileSync(await download.path(),'utf8')).links[0].status,'ok');
    page.once('dialog',d=>d.dismiss());
    await click('#clear');
    assert.equal(await page.locator('.edge').count(),1);
    page.once('dialog',d=>d.accept());
    await click('#clear');
    assert.equal(await page.locator('.edge').count(),0);
    await click('#sample');
    await click('[data-set="broken"]');
    assert.equal(await page.locator('.edge').count(),2);
    await at('#query').fill('district');
    assert.equal(await page.locator('.edge').count(),1);
    await click('#zh');
    assert.equal(await at('#query').inputValue(),'district');
    await click('#en');
    await click('#back');
    await click('#toggle');
    assert.match(await at('#code').textContent(),/place.json/);
    await click('#toggle');
    await click('[data-edit="0"]');
    await at('#json').fill('{}');
    page.once('dialog',d=>d.dismiss());
    await page.keyboard.press('Escape');
    assert.equal(await at('#editor').isVisible(),true);
    page.once('dialog',d=>d.accept());
    await page.keyboard.press('Escape');
    await click('#help');
    await page.keyboard.press('Escape');
    for(const width of [960,1280,1440]){
      await page.setViewportSize({width,height:820});
      for(const zoom of [1,1.25,2]){
        await page.evaluate(z=>document.documentElement.style.zoom=z,zoom);
        for(const locale of ['#zh','#en']){
          await click(locale);
          await noOverflow();
          await click('.edge');
          await click('#follow');
          await click('#back');
        }
        await page.evaluate(()=>document.documentElement.style.zoom='',null);
      }
    }
    // Reflow at the logical desktop width corresponding to 125% and 200% zoom.
    for(const zoom of [1.25,2]){
      await page.setViewportSize({width:Math.floor(1280/zoom),height:Math.floor(900/zoom)});
      await click('#zh');
      await noOverflow();
      await click('#en');
      await noOverflow();
    }
    await page.setViewportSize({width:960,height:760});
    await click('[data-set="versions"]');
    assert.equal(await page.locator('.edge').count(),4);
    await click('[data-location]');
    await click('#paste');
    await at('#name').fill('long'+('a'.repeat(200))+'.json');
    await at('#json').fill('{"$schema":"https://example.invalid/custom","$dynamicRef":"#node","$ref":"file:///example"}');
    await click('#save');
    await click('[data-set="limits"]');
    assert.equal(await page.locator('.edge').count(),3);
    await noOverflow();
    await click('#zh');
    await noOverflow();
    const privatePage=await ctx.newPage();
    await privatePage.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('disabled')}}));
    await privatePage.goto(url);
    await privatePage.click('#zh');
    assert.equal(await privatePage.locator('html').getAttribute('lang'),'zh-CN');
    await privatePage.reload();
    assert.equal(await privatePage.locator('html').getAttribute('lang'),'en');
    assert.deepEqual(errors,[]);
    assert.deepEqual(web,[]);
    console.log(channel,browser.version(),'PASS offline, language, trace, error recovery, export, keyboard, CSS zoom, storage, axe='+!!process.env.AXE_PATH);
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
