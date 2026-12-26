'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'), assert=require('node:assert/strict');
const file=path.resolve(process.argv[2]||'LXLaneParcel.html'), channel=process.argv[3]||'chrome';
const url=require('node:url').pathToFileURL(file).href;
async function test(){
  assert.ok(fs.existsSync(file),'offline practice required');
  const browser=await chromium.launch({channel,headless:true});
  try {
    const ctx=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900}});
    const errors=[],net=[];
    ctx.on('request',r=>{if(/^https?:/.test(r.url()))net.push(r.url())});
    const p=await ctx.newPage();p.setDefaultTimeout(20000);
    p.on('pageerror',e=>errors.push(e.message));
    const lang=()=>p.locator('html').getAttribute('lang');
    const shot=async name=>{if(process.env.LANE_SHOTS)await p.screenshot({path:path.join(process.env.LANE_SHOTS,name+'.png')})};
    const status=async code=>p.locator('#status[data-code="'+code+'"]').waitFor();
    const checks=p.locator('#sourceList input:checked');
    await p.goto(url);await status('ready');assert.equal(await lang(),'en');
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    assert.equal(await checks.count(),2);
    const axe=process.env.AXE_PATH || process.env.AXE_JS;
    async function audit(){
      if(!axe)return;
      if(!await p.evaluate(()=>!!window.axe))await p.addScriptTag({path:axe});
      const issues=await p.evaluate(async()=> (await window.axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]));
      assert.deepEqual(issues,[]);
    }
    await shot('en');await audit();
    assert.match(await p.locator('body').ariaSnapshot(),/combobox "Source window"/);
    await p.selectOption('#target','3');assert.equal(await checks.count(),2);
    assert.equal(await p.locator('.preview').count(),2);
    await p.selectOption('#source','3');
    await p.locator('#sourceList input').first().check();await p.locator('#sourceList input').last().check();
    await status('last');assert.ok(await p.locator('#move').isDisabled());
    await p.click('#refresh');await status('ready');
    await p.click('#zh');assert.equal(await lang(),'zh-CN');assert.equal(await checks.count(),2);
    await shot('zh');await audit();
    await p.reload();await status('ready');assert.equal(await lang(),'zh-CN');
    await p.click('#en');await p.reload();assert.equal(await lang(),'en');
    const first=checks.first();await first.focus();await p.keyboard.press('Space');assert.equal(await checks.count(),1);
    await p.keyboard.press('Space');assert.equal(await checks.count(),2);
    const read=()=>p.locator('#sourceList .title').allTextContents();
    const before=await read();await p.click('#move');await status('moved');await audit();
    assert.equal((await read()).length,before.length-2);
    const download=p.waitForEvent('download');await p.click('#export');
    const content=fs.readFileSync(await (await download).path(),'utf8');
    assert.ok(content.includes(before[1]) && content.indexOf(before[1])<content.indexOf(before[3]));
    await p.click('#undo');await status('undone');assert.deepEqual(await read(),before);
    await p.click('#refresh');await p.selectOption('#exercise','fail');await p.click('#move');
    await status('restored');assert.deepEqual(await read(),before);
    await p.click('#refresh');await p.selectOption('#exercise','change');await p.click('#move');await status('changed');
    await p.click('#refresh');await p.click('#help');await p.locator('dialog[open]').waitFor();await audit();
    await p.keyboard.press('Escape');
    for(const w of [960,1280,1440]) for(const zoom of [1,1.25,2]){
      await p.setViewportSize({width:w,height:900});
      await p.evaluate(z=>document.documentElement.style.zoom=z,zoom);
      for(const key of ['zh','en']){
        await p.click('#'+key);
        assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1),'overflow '+w+' '+zoom+' '+key);
        assert.ok(await p.locator('#move').isEnabled());
      }
    }
    await p.evaluate(()=>localStorage.setItem('LXLaneParcel.lang','bad'));
    await p.reload();assert.equal(await lang(),'en');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}}));
    await p.reload();await p.click('#zh');assert.equal(await lang(),'zh-CN');
    await p.click('#move');await status('moved');await p.click('#undo');await status('undone');
    await p.reload();assert.equal(await lang(),'en');
    assert.deepEqual(errors,[]);assert.deepEqual(net,[]);
    console.log(channel,browser.version(),'PASS practice, keyboard, export, recovery, languages, storage, width/zoom, offline',axe?'axe OK':'axe not requested');
  } finally {await browser.close();}
}
test().catch(e=>{console.error(e);process.exitCode=1;});
