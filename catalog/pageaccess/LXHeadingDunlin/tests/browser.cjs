const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {pathToFileURL}=require('node:url');
const target=path.resolve(process.argv[2]||'LXHeadingDunlin.html');
const channel=process.argv[3]||'chrome';
const capture=process.env.LX_CAPTURE;
async function run(){
  assert.ok(fs.existsSync(target),'Build the reader first');
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'dunlin-reader-'));
  const ctx=await chromium.launchPersistentContext(profile,{channel,locale:'zh-CN',offline:true,headless:true,viewport:{width:1440,height:900}});
  try{
    ctx.setDefaultTimeout(6000);
    console.log(os.platform(),os.release(),channel,ctx.browser().version());
    const page=ctx.pages()[0], errors=[];
    page.on('pageerror',x=>errors.push(String(x)));
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    await page.goto(pathToFileURL(target).href);
    const $=sel=>page.locator(sel), click=sel=>$(sel).click();
    const snap=async name=>{if(capture)await page.screenshot({path:path.join(capture,name+'.png')})};
    const metrics=await ctx.newCDPSession(page);
    const lang=()=>page.locator('html').getAttribute('lang');
    const audit=async()=>{
      if(!process.env.AXE_FILE)return;
      if(!await page.evaluate(()=>!!window.axe))await page.evaluate(fs.readFileSync(process.env.AXE_FILE,'utf8'));
      const v=await page.evaluate(async()=> (await axe.run()).violations.map(x=>[x.id,x.nodes.map(n=>n.target)]));
      assert.deepEqual(v,[]);
    };
    await $('.jump').first().waitFor();
    assert.equal(await lang(),'en');
    assert.equal(await page.evaluate(()=>localStorage.length),0);
    assert.ok(await $('.jump').count()>=10);
    await snap('en'); await audit();
    assert.match(await $('aside').ariaSnapshot(),/Find a heading/);
    await click('#help');assert.match(await $('.normal .tip').textContent(),/Alt/);await click('#help');
    await $('.fold').first().click();
    assert.equal(await $('.jump:visible').count(),1);
    await $('#query').fill('tide');
    await $('#query').press('Enter');
    await click('#zh');assert.equal(await lang(),'zh-CN');
    assert.equal(await $('#query').inputValue(),'tide');
    await $('#query').fill(''); assert.equal(await $('.jump:visible').count(),1);
    await $('.fold').first().click();
    await $('.jump').nth(3).click();await click('#export');
    await snap('zh'); await audit();
    await page.keyboard.press('Escape');
    await page.reload();await $('#zh').waitFor();
    assert.equal(await lang(),'zh-CN');
    await click('#en');await click('#install');await $('#guide[open]').waitFor();await audit();
    await page.keyboard.press('Escape');
    await click('#paste');
    await $('#raw').fill('plain text only');await click('#apply');await audit();
    assert.ok((await $('#problem').textContent()).trim());
    const long='Index'.repeat(48);
    const input='# Home\n## Creek\nHidden <img src="https://example.invalid/x">\n```js\n# Fake\n```\n#### Delta\n## Creek\n## '+long;
    await $('#raw').fill(input); await click('#zh');
    assert.equal(await $('#raw').inputValue(),input);
    await click('#apply');
    assert.equal(await $('.jump').count(),5);
    assert.equal(await $('article img').count(),0);
    await $('#query').fill('abcde');assert.equal(await $('.jump:visible').count(),0);
    await $('#query').fill('delta');await $('#query').press('Enter');
    assert.equal(await $('[aria-current=location]').textContent(),'Delta');
    await click('#en');assert.equal(await $('#query').inputValue(),'delta');
    await click('#clear');await $('#query').press('Alt+ArrowDown');
    assert.equal(await $('[aria-current=location]').getAttribute('data-index'),'3');
    await click('#export');await click('#txt');
    assert.equal(await $('#result').inputValue(),'Home\n  Creek\n    Delta\n  Creek\n  '+long);
    const saved=page.waitForEvent('download');await click('#save');
    const data=await saved;assert.equal(fs.readFileSync(await data.path(),'utf8'),await $('#result').inputValue()+'\n');
    await click('#md');assert.match(await $('#result').inputValue(),/    - Delta/);
    await page.keyboard.press('Escape');
    await click('#sample'); await click('#cancelReset');
    assert.equal(await $('.jump').count(),5);
    const setFile=(name,s)=>$('#file').setInputFiles({name,mimeType:'text/plain',buffer:Buffer.from(s)});
    page.on('dialog',d=>d.accept());await setFile('bad.txt','no headings');await $('#problem:not(:empty)').waitFor();await page.keyboard.press('Escape');
    assert.equal(await $('.jump').count(),5);
    await setFile('notes.md','# Own file\n### End');await click('#apply');
    assert.deepEqual(await $('.jump').allTextContents(),['Own file','End']);
    await click('#sample');await click('#confirmReset');
    for(const width of [960,1280,1440]){
      for(const zoom of [1,1.25,2]){
        await metrics.send('Emulation.setDeviceMetricsOverride',{width:Math.round(width/zoom),height:Math.round(900/zoom),deviceScaleFactor:zoom,mobile:false});
        await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
        assert.equal(await page.evaluate(()=>devicePixelRatio),zoom);
        if(await $('#restore').isVisible())await click('#restore');
        for(const sel of ['#zh','#en']){
          await click(sel);
          const good=await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1 &&
            [...document.querySelectorAll('button:not([hidden])')].filter(e=>e.getClientRects().length).every(e=>e.getBoundingClientRect().right<=innerWidth+2));
          assert.ok(good, [width,zoom,sel].join(' '));
        }
        await click('#export');await click('#back');await click('#minimize');
        await click('#paste');await $('#raw').fill('# Heading');await click('#apply');
        await click('#sample');await click('#confirmReset');
      }
    }
    await page.evaluate(()=>localStorage.setItem('dunlin.language','bad'));await page.reload();await $('#en').waitFor();assert.equal(await lang(),'en');
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}}));
    await page.reload();await click('#zh');assert.equal(await lang(),'zh-CN');await click('#en');
    assert.deepEqual(errors,[]);
    console.log('PASS sample, keyboard, input, export, reset, preference recovery and 18 desktop layouts');
  }finally{await ctx.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
