'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs'),path=require('node:path');
const [file,channel='msedge']=process.argv.slice(2);
assert.ok(path.isAbsolute(file)&&fs.existsSync(file),'Supply the absolute path of the built HTML file.');
const url=pathToFileURL(file).href;
async function run() {
  const browser=await chromium.launch({channel,headless:true});
  console.log(process.platform,channel,browser.version());
  try {
    const ctx=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900}});
    const page=await ctx.newPage();
    const errors=[],network=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if (/^https?:/.test(r.url())) network.push(r.url())});
    page.setDefaultTimeout(6000);
    const $=s=>page.locator(s);
    const click=s=>$(s).first().click();
    const lang=()=>page.locator('html').getAttribute('lang');
    async function shot(name) {
      if(process.env.BARBET_SHOTS) await page.screenshot({path:path.join(process.env.BARBET_SHOTS,name+'.png')});
    }
    async function audit() {
      const axe=process.env.AXE_JS||process.env.AXE_PATH;
      if(!axe) return;
      if(!await page.evaluate(()=>!!window.axe)) await page.addScriptTag({content:fs.readFileSync(axe,'utf8')});
      const issues=await page.evaluate(async()=>(await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>[n.target,n.failureSummary])]));
      assert.deepEqual(issues,[]);
    }
    async function checkLayout() {
      const bad=await page.evaluate(()=>[...(document.documentElement.scrollWidth>innerWidth+2?['body']:[]),
        ...[...document.querySelectorAll('button, h1, .name')].filter(b=>b.offsetWidth&&b.scrollWidth>b.clientWidth+3).map(b=>b.textContent)]);
      assert.deepEqual(bad,[]);
    }
    async function download(id) {
      const [d]=await Promise.all([page.waitForEvent('download'),click(id)]);
      return JSON.parse(fs.readFileSync(await d.path(),'utf8'));
    }
    await page.goto(url);
    assert.equal(await lang(),'en');
    assert.match(await page.title(),/LXToolBarbet/);
    assert.equal(await $('.param').count(),5);
    assert.equal(await page.evaluate(()=>localStorage.length),0);
    await checkLayout();await shot('en');await audit();
    await click('.anchor');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'doc');
    await $('.accept').first().focus();
    await page.keyboard.press('Enter');
    await click('.accept');
    await click('#review');
    await shot('action');await audit();
    const revised=await download('#save');
    assert.ok(revised.inputSchema.properties.species.description);
    await click('#changesTab');
    assert.equal((await download('#save')).length,2);
    await click('#issuesTab');
    assert.ok((await download('#save')).some(x=>x.reason==='conflict'));
    await page.keyboard.press('Escape');
    await click('#zh');
    assert.equal(await lang(),'zh-CN');
    assert.equal(await $('.undo').count(),2);
    await click('#jsonTab');
    await checkLayout();await shot('zh');await audit();
    await click('.undo');
    assert.equal(await $('.undo').count(),1);
    await click('.mapMissing');
    await click('#options input:not(:disabled)');
    await click('#applyMap');
    assert.equal(await $('.undo').count(),2);
    await click('#clear');await click('#cancel');
    assert.equal(await $('.undo').count(),2);
    await page.reload();
    assert.equal(await lang(),'zh-CN');
    await $('#en').focus();await page.keyboard.press('Space');
    await page.reload();assert.equal(await lang(),'en');
    await page.evaluate(()=>localStorage.setItem('barbet.lang','xx'));
    await page.reload();assert.equal(await lang(),'en');
    await click('#guide');await page.keyboard.press('Escape');
    await click('#clear');
    assert.equal(await $('#doc').inputValue(),'');
    await click('#compare');await $('#problem:not([hidden])').waitFor();
    await $('#doc').fill('Parameters\n----------\nold : str\n    市区 </textarea><img onerror="bad()">\n    Included.');
    await click('#jsonTab');await $('#json').fill('{oops');
    await click('#compare');await $('#problem:not([hidden])').waitFor();
    assert.match(await $('#problem').innerText(),/JSON/);
    const tool={name:'travels',inputSchema:{type:'object',required:['city'],properties:{city:{type:'string'},format:{description:'保留'}}},custom:42};
    await $('#upload').setInputFiles({name:'tool.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(tool))});
    await click('#confirm');
    await page.waitForFunction(()=>document.querySelector('#json').value.includes('travels'));
    await click('#compare');await click('.mapMissing');
    await click('#options input');await click('#applyMap');
    await click('#zh');await click('#en');
    assert.ok((await $('#doc').inputValue()).includes('市区'));
    await click('#review');
    tool.inputSchema.properties.city.description='市区 </textarea><img onerror="bad()"> Included.';
    assert.deepEqual(await download('#save'),tool);
    await page.keyboard.press('Escape');
    assert.equal(await $('img[onerror]').count(),0);
    await click('#example');await click('#confirm');
    await click('#docTab');await $('#doc').fill(':param species: Variant 1\n:param species: Variant 2');
    assert.match(await $('#sourceType').innerText(),/example tool/i);
    await click('#compare');await click('.mapDuplicate');
    await $('#options input').nth(1).check();await click('#applyMap');
    await click('#review');assert.equal((await download('#save')).inputSchema.properties.species.description,'Variant 2');
    await page.keyboard.press('Escape');
    await click('#example');await click('#confirm');
    await click('.accept');
    await $('#doc').fill('Args:\n    sample: New description');
    await click('#compare');await click('#cancel');
    await click('#restore');
    assert.equal(await $('.undo').count(),1);
    await click('.undo');
    await click('#compare');
    await $('#compare:enabled').waitFor();
    assert.equal(await $('.param').count(),5);
    await $('#filter').selectOption('attention');
    assert.ok(await $('.param').count()<5);
    await $('#filter').selectOption('all');
    for(const w of [960,1280,1440]) {
      await page.setViewportSize({width:w,height:900});
      for(const zoom of [1,1.25,2]) {
        await page.evaluate(z=>document.documentElement.style.zoom=z,zoom);
        for(const id of ['#zh','#en']) {
          await click(id);await checkLayout();await click('#review');await checkLayout();await page.keyboard.press('Escape');
        }
      }
    }
    await page.evaluate(()=>document.documentElement.style.zoom='1');
    await page.setViewportSize({width:960,height:800});
    await click('#clear');await $('#doc').fill('Args:\n    '+ 'a'.repeat(240)+': A');
    await click('#jsonTab');await $('#json').fill(JSON.stringify({name:'n',inputSchema:{type:'object',properties:{['a'.repeat(240)]:{type:'string'}}}}));
    await click('#compare');await $('.accept').waitFor();
    await checkLayout();await click('.accept');
    await click('#review');await checkLayout();await page.keyboard.press('Escape');
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}}));
    await page.reload();assert.equal(await lang(),'en');
    await click('#zh');assert.equal(await lang(),'zh-CN');
    await click('.accept');assert.equal(await $('.undo').count(),1);
    assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
    console.log('PASS sample, selection, mapping, JSON downloads, keyboard, recovery, languages, storage, offline, 960/1280/1440, CSS zoom 125/200%, axe='+!!(process.env.AXE_JS||process.env.AXE_PATH));
  } finally {await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1});
