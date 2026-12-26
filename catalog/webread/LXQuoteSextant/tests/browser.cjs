const {chromium}=require('playwright');
const assert=require('node:assert/strict'), path=require('node:path'), fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const file=pathToFileURL(path.resolve(process.argv[2]||'LXQuoteSextant.html')).href;
const channel=process.argv[3]||'msedge';
async function main(){
  const browser=await chromium.launch({channel,headless:true});
  try {
    console.log(channel,browser.version());
    const ctx=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900}});
    const page=await ctx.newPage();
    const issues=[];
    page.on('pageerror',e=>issues.push(e.message));
    page.on('request',r=>{if(/^https?:/.test(r.url())) issues.push(r.url())});
    page.setDefaultTimeout(5500);
    const $=sel=>page.locator(sel);
    const click=sel=>$(sel).click();
    const lang=()=>$('html').getAttribute('lang');
    const shot=async name=>{
      if(process.env.SHOTS) await page.screenshot({path:path.join(process.env.SHOTS,name+'.png')});
    };
    const check=async()=>{
      await page.waitForFunction(()=>document.body.dataset.ready==='yes');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
      assert.ok(await $('#save').isVisible());
    };
    async function audit(){
      if(!process.env.AXE_PATH) return;
      if(!await page.evaluate(()=>!!window.axe)) await page.addScriptTag({path:process.env.AXE_PATH});
      const result=await page.evaluate(async()=>(await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]));
      assert.deepEqual(result,[]);
    }
    await page.goto(file);
    await check();
    assert.equal(await lang(),'en');
    assert.equal(await page.evaluate(()=>localStorage.getItem('lxqs.language')),null);
    assert.match(await $('#link').inputValue(),/#:~:text=/);
    await shot('en');
    // Deliberately deny writes. No system clipboard access is needed.
    await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw Error('blocked')}}}));
    await click('#copy');
    assert.equal(await $('#status').getAttribute('data-code'),'manual');
    assert.equal(await $('#link').evaluate(el=>el.selectionEnd-el.selectionStart===el.value.length),true);
    await audit();
    await $('#note').fill('Keep this draft 例');
    await $('#zh').press('Enter');
    assert.equal(await lang(),'zh-CN');
    assert.equal(await $('#note').inputValue(),'Keep this draft 例');
    await audit();
    await page.reload();
    assert.equal(await lang(),'zh-CN');
    await $('#note').fill('对照退潮前后的水位，核对石阶上的测量标记。');
    await click('#save');
    assert.equal(await $('#total').textContent(),'1');
    await shot('zh');
    await click('#en');
    await click('#install');
    assert.ok(await $('#guide').isVisible());
    await page.keyboard.press('Escape');
    await click('#edit');
    await $('#address').fill('javascript:1');
    await $('#text').fill('Red flag, blue flag. Yellow flag, blue flag.');
    await click('#apply');
    assert.ok(await $('#sourceError').textContent());
    await $('#address').fill('https://example.invalid/news?mode=draft');
    await click('#apply');
    await $('#start').fill('0');
    await $('#adjust').press('Enter');
    assert.equal(await $('#status').getAttribute('data-code'),'badRange');
    await $('#start').fill('11');
    await $('#end').fill('19');
    await click('#adjust');
    assert.equal(await $('#quote').textContent(),'blue flag');
    assert.match(await $('#count').textContent(),/2/);
    assert.ok(!(await $('#link').inputValue()).includes('draft'));
    await click('#context');
    assert.equal(await $('#link').inputValue(),'https://example.invalid/news#:~:text=blue%20flag');
    await $('#note').fill('<em>My note</em>');
    await click('#save');
    assert.equal(await $('#total').textContent(),'2');
    await click('#clear');
    assert.equal(await $('#paper mark').count(),0);
    await click('#locate');
    assert.equal(await $('#paper mark').textContent(),'blue flag');
    const download=page.waitForEvent('download');
    await click('#export');
    const backup=fs.readFileSync(await (await download).path());
    assert.equal(JSON.parse(backup).items.length,2);
    const upload=buffer=>$('#file').setInputFiles({name:'notes.json',mimeType:'application/json',buffer});
    await upload(Buffer.from('{}'));
    await page.waitForFunction(()=>document.querySelector('#status').dataset.code==='badFile');
    assert.equal(await $('#total').textContent(),'2');
    await click('#library');
    assert.equal(await $('.openItem em').count(),0);
    await $('.openItem').first().click();
    await $('#note').fill('Edited');
    await click('#save');
    assert.equal(await $('#total').textContent(),'2');
    await click('#library');
    page.once('dialog',d=>d.accept());
    await $('.remove').first().click();
    await page.keyboard.press('Escape');
    assert.equal(await $('#total').textContent(),'1');
    await upload(backup);
    await page.waitForFunction(()=>document.querySelector('#total').textContent==='2');
    await click('#sample');
    const bounds=await $('#paper').boundingBox();
    await page.mouse.move(bounds.x+1,bounds.y+17);
    await page.mouse.down();
    await page.mouse.move(bounds.x+196,bounds.y+17,{steps:10});
    await page.mouse.up();
    assert.match(await $('#quote').textContent(),/^At first/);
    const zoomSession=await ctx.newCDPSession(page);
    for(const width of [960,1280,1440]){

      for(const zoom of [1,1.25,2]){
        // Match the CSS viewport and device ratio at each desktop zoom.
        const size={width:Math.floor(width/zoom),height:Math.floor(900/zoom)};
        await page.setViewportSize(size);
        await zoomSession.send('Emulation.setDeviceMetricsOverride',{...size,deviceScaleFactor:zoom,mobile:false});
        await check();
        await click('#zh');
        await check();
        await click('#en');
      }
      await zoomSession.send('Emulation.clearDeviceMetricsOverride');
    }
    await page.evaluate(()=>localStorage.setItem('lxqs.language','bad'));
    await page.reload();
    assert.equal(await lang(),'en');
    assert.equal(await $('#total').textContent(),'2');
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('disabled')}}));
    await page.reload();
    await click('#zh');
    await click('#save');
    assert.equal(await lang(),'zh-CN');
    assert.equal(await $('#total').textContent(),'1');
    assert.ok(await $('#memory').isVisible());
    assert.deepEqual(issues,[]);
    console.log('Desktop, language, range, archive, failure recovery, layout and storage checks passed');
  } finally {await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
