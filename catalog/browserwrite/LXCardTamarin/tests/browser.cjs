'use strict';
const {pathToFileURL}=require('node:url');
const {session,input,save,audit,assert,photo,fs}=require('./common.cjs');
const url=pathToFileURL(input).href;
async function run(){
  assert.ok(fs.existsSync(input),'missing offline build');
  const ctx=await session();
  const net=[],errors=[];
  await ctx.route(/^https?:/,r=>{net.push(r.request().url());return r.abort()});
  await ctx.setOffline(true);
  try{
    const p=ctx.pages()[0];p.on('pageerror',e=>errors.push(e.message));
    const click=s=>p.locator('#'+s).click();
    const val=s=>p.inputValue('#'+s);
    const lang=()=>p.locator('html').getAttribute('lang');
    p.on('pageerror',e=>console.error(e.message));
    await p.goto(url,{timeout:30000});
    await p.waitForSelector('#strip button:nth-child(4)');
    assert.match(await p.locator('main').ariaSnapshot(),/heading "Photo to alt text"/);
    assert.equal(await lang(),'en');assert.equal(await p.evaluate(()=>localStorage.length),0);
    await save(p,'en');await audit(p);
    await click('guide');await p.waitForSelector('#help[open]');await p.keyboard.press('Escape');
    await click('zoom');await p.waitForSelector('#large[open]');await p.keyboard.press('Escape');
    await p.selectOption('#source','1');assert.match(await val('draft'),/灯塔/);
    await p.selectOption('#source','0');
    await p.fill('#draft','A white lighthouse above a turquoise bay.');
    await p.focus('#zh');await p.keyboard.press('Enter');assert.equal(await lang(),'zh-CN');
    assert.match(await val('draft'),/^A white/);
    await p.selectOption('#target',{index:1});
    assert.ok(await p.isDisabled('#preview'));
    await p.check('#review');await audit(p);
    await click('copy');await p.waitForSelector('#notice[data-code="copied"],#notice[data-code="copyFail"]');
    await click('preview');assert.equal(await val('field'),'');
    await click('apply');assert.equal(await val('field'),await val('draft'));
    await click('undo');assert.equal(await val('field'),'');
    await click('closePreview');
    await p.locator('#strip button').nth(1).click();
    await p.fill('#draft','一艘白帆船驶过橘红色的海面，落日映在船左侧的水面上。');
    assert.ok(await p.isHidden('#notice'),'previous photo copy notice must clear');
    await p.check('#review');await save(p,'zh');
    const file=p.waitForEvent('download');await click('export');
    const pairs=JSON.parse(fs.readFileSync(await (await file).path(),'utf8'));
    assert.equal(pairs.length,2);assert.equal(pairs[0].alt,'A white lighthouse above a turquoise bay.');
    await p.reload();await p.waitForSelector('#strip button');assert.equal(await lang(),'zh-CN');
    await click('en');assert.equal(await lang(),'en');
    for(const [width,z] of [[960,1],[1280,1.25],[1440,2],[1440,1]]){
      await p.setViewportSize({width,height:900});
      await p.evaluate(z=>document.documentElement.style.zoom=z,z);
      for(const id of ['zh','en']){
        await click(id);
        assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow at '+width+' / '+z);
        await click('guide');await p.keyboard.press('Escape');
      }
    }
    await p.setViewportSize({width:1280,height:680});await p.reload();await p.waitForSelector('#strip button');
    assert.ok(await p.evaluate(()=>document.getElementById('en').getBoundingClientRect().top>=0),'first screen must keep language controls visible');
    await p.setViewportSize({width:1440,height:900});
    await p.setInputFiles('#files',{name:'bad.jpg',mimeType:'image/jpeg',buffer:Buffer.from('bad')});
    await p.waitForSelector('#notice[data-code="invalid"]');
    const hostile='<img src=x onerror=alert(1)> Ocean';
    const first=await photo(p,[[270,hostile],[0x110,'Do not expose']],'shore.jpg');
    const second=await photo(p,[],'long-'.repeat(35)+'.jpg');
    await p.setInputFiles('#files',[first,second]);await p.waitForSelector('#strip button:nth-child(2)');
    await p.waitForFunction(t=>document.querySelector('#draft').value===t,hostile);
    assert.doesNotMatch(await p.innerText('body'),/Do not expose/);
    assert.equal(await p.locator('#original img').count(),0);
    await p.check('#review');await p.fill('#draft','New');assert.equal(await p.isChecked('#review'),false);
    await p.locator('#strip button').nth(1).click();
    assert.equal(await val('draft'),'');await p.fill('#draft','Manual');await p.check('#review');
    const real=p.waitForEvent('download');await click('export');
    assert.deepEqual(JSON.parse(fs.readFileSync(await (await real).path(),'utf8')),[{file:second.name,alt:'Manual'}]);
    await click('reset');await click('keep');assert.equal(await val('draft'),'Manual');
    await click('reset');await click('discard');await p.waitForSelector('#empty');await audit(p);
    await click('samples');await p.waitForSelector('#strip button:nth-child(4)');
    await p.evaluate(()=>localStorage.setItem('LXCardTamarin.lang','de'));
    await p.reload();await p.waitForSelector('#strip button');assert.equal(await lang(),'en');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}}));
    await p.reload();await p.waitForSelector('#strip button');await click('zh');assert.equal(await lang(),'zh-CN');
    await click('en');assert.equal(await lang(),'en');assert.deepEqual(errors,[]);assert.deepEqual(net,[]);
    console.log('PASS offline review, practice, pairing, locale, recovery, keyboard and desktop zoom');
  } finally {await ctx.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
