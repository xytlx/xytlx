const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const [,,file,channel]=process.argv;
const url=pathToFileURL(file).href;
const pref='LXKeyDamson.lang';
async function test(){
  const browser=await chromium.launch({channel});
  const errors=[],requests=[];
  try {
    console.log(channel,browser.version());
    const ctx=await browser.newContext({locale:'zh-CN',viewport:{width:1440,height:900},offline:true});
    ctx.setDefaultTimeout(12000);
    ctx.on('weberror',e=>errors.push(e.error().message));
    ctx.on('request',r=>{if(/^https?:/.test(r.url())) requests.push(r.url());});
    let page=await ctx.newPage();
    const lang=()=>page.locator('html').getAttribute('lang');
    const text=id=>page.innerText('#'+id);
    const click=id=>page.click('#'+id);
    const box=()=>page.locator('textarea');
    const count=async id=>Number(await text(id));
    async function snap(name){
      await page.mouse.move(5,5);
      if(process.env.SHOTS) await page.screenshot({path:path.join(process.env.SHOTS,name+'.png')});
    }
    async function audit(){
      if(!process.env.AXE_PATH) return;
      if(!await page.evaluate(()=>!!window.axe))
        await page.evaluate(fs.readFileSync(process.env.AXE_PATH,'utf8'));
      const violations=await page.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]));
      assert.deepEqual(violations,[]);
    }
    await page.goto(url);
    assert.match(await page.title(),/LXKeyDamson/);
    assert.equal(await lang(),'en');
    assert.equal(await page.evaluate(()=>localStorage.length),0);
    assert.equal(await box().count(),1);
    assert.ok(await page.isDisabled('#clear'));
    assert.match(await page.locator('body').ariaSnapshot(),/textbox "Practice field"/);
    await snap('en'); await audit();
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'guide');
    await page.keyboard.press('Enter');
    assert.ok(await page.isVisible('#manual'));
    await audit();
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'guide');
    await click('sample');
    const sample=await box().inputValue();
    assert.match(sample,/[\u4e00-\u9fa5]/);
    await box().press('Enter');
    assert.equal(await count('blocked'),1);
    assert.equal(await box().inputValue(),sample+'\n');
    await click('ime');
    await box().press('Enter');
    assert.equal(await count('passed'),1);
    await click('simulate');
    assert.equal(await count('blocked'),2);
    assert.match(await text('result'),/Quick Enter guarded/);
    const current=await box().inputValue();
    await click('zh');
    assert.equal(await lang(),'zh-CN');
    assert.equal(await box().inputValue(),current);
    assert.ok(await page.isChecked('#ime'));
    assert.equal(await text('result'),'已拦截选词后的回车');
    await page.waitForFunction(()=>!document.querySelector('.keys').dataset.key);
    await snap('zh');await audit();
    await click('clear');await click('cancel');
    assert.equal(await box().inputValue(),current);
    await click('sample');await page.keyboard.press('Escape');
    assert.equal(await box().inputValue(),current);
    await click('clear');await click('accept');
    assert.equal(await box().inputValue(),'');
    const raw='<img src=x> & 原样 test\n'+'键'.repeat(900);
    await box().fill(raw);
    await click('en');assert.equal(await box().inputValue(),raw);
    await click('all');await box().press('Escape');
    assert.equal(await page.getAttribute('#toggle','aria-checked'),'false');
    await click('simulate');assert.equal(await count('passed'),2);
    await click('toggle');await box().press('Shift+Enter');
    assert.equal(await count('passed'),3);
    await click('zh');await page.close();
    page=await ctx.newPage();await page.goto(url);
    assert.equal(await lang(),'zh-CN');
    assert.equal(await box().inputValue(),'');
    assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage)),[pref]);
    await page.evaluate(key=>localStorage.setItem(key,'xx'),pref);
    await page.reload();assert.equal(await lang(),'en');
    console.log('PASS offline, keyboard, simulated IME, native newline, cancel/clear, bilingual reopen and invalid preference');
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('unavailable');}}));
    await page.reload();assert.equal(await lang(),'en');
    await click('zh');await click('sample');await click('simulate');
    assert.equal(await count('blocked'),1);assert.ok(await text('storage'));
    assert.equal(await lang(),'zh-CN');
    await click('en');assert.equal(await box().inputValue(),sample);
    console.log('PASS unavailable storage and session switching');
    for(const width of [960,1280,1440]){
      for(const zoom of [1,1.25,2]){
        // Equivalent desktop layout viewport and pixel density, not mobile emulation.
        const tab=await browser.newPage({offline:true,deviceScaleFactor:zoom,
          viewport:{width:Math.floor(width/zoom),height:Math.floor(900/zoom)}});
        await tab.goto(url);
        for(const language of ['en','zh']){
          await tab.click('#'+language);
          await tab.click('#simulate');
          const check=()=>tab.evaluate(()=>{
            const clipped=[...document.querySelectorAll('button,h1,h2,label,dialog[open]')].filter(e=>
              e.clientWidth>0 && e.scrollWidth>e.clientWidth+2).map(el=>el.id||el.tagName);
            return [document.body.scrollWidth<=innerWidth+1,clipped];
          });
          assert.deepEqual(await check(),[true,[]],width+' '+zoom+' '+language);
          await tab.click('#guide');
          assert.deepEqual(await check(),[true,[]],width+' '+zoom+' dialog '+language);
          await tab.click('#done');
        }
        await tab.close();
      }
    }
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
    console.log('PASS 18 desktop layouts per browser, offline network, accessibility tree, axe:',!!process.env.AXE_PATH);
  } finally {await browser.close();}
}
test().catch(e=>{console.error(e);process.exitCode=1;});
