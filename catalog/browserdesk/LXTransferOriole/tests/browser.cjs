'use strict';
const {chromium}=require('playwright');
const path=require('node:path');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const target=path.resolve(process.argv[2] || 'LXTransferOriole.html');
const channel=process.argv[3] || 'chrome';
const capture=process.env.ORIOLE_CAPTURE;
const sample=JSON.stringify([{name:'Data <img> 数据.json',ms:0,bytes:16,total:4000},
  {name:'Data <img> 数据.json',ms:2000,bytes:2016,total:4000}]);
async function run(){
  assert.ok(fs.existsSync(target),'offline artifact exists');
  const browser=await chromium.launch({channel,headless:true});
  try{
    const ctx=await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:900}});
    const errors=[];
    ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
    ctx.on('request',r=>{if(/^https?:/.test(r.url())) errors.push(r.url())});
    const url=pathToFileURL(target).href;
    const page=await ctx.newPage();
    page.setDefaultTimeout(6500);
    const el=id=>page.locator('#'+id);
    await page.goto(url);
    console.log(channel,browser.version(),(await page.title()));
    const lang=()=>page.evaluate(()=>document.documentElement.lang);
    assert.equal(await lang(),'en');
    assert.equal(await page.evaluate(()=>localStorage.length),0);
    assert.ok((await page.title()).includes('LXTransferOriole'));
    assert.equal(await page.locator('.job').count(),4);
    await page.evaluate(()=>document.fonts.ready);
    if(capture){
      await page.screenshot({path:path.join(capture,'en.png')});
      fs.writeFileSync(path.join(capture,'offline-languages.json'),JSON.stringify(await page.evaluate(()=>{
        const lang=i=>Object.fromEntries(Object.entries(UI.words).map(([key,pair])=>[key,pair[i]]));
        return {en:lang(0),'zh-CN':lang(1)};
      })));
      fs.writeFileSync(path.join(capture,'offline-a11y.txt'),await page.locator('body').ariaSnapshot());
    }
    const axe=async()=>{
      if (!process.env.ORIOLE_AXE)return;
      if(!await page.evaluate(()=>!!window.axe))await page.addScriptTag({path:process.env.ORIOLE_AXE});
      const issues=await page.evaluate(async()=>(await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>n.target)]));
      assert.deepEqual(issues,[]);
    };
    await axe();
    await page.locator('.job').nth(1).click();
    const name=await el('filename').textContent();
    await el('cursor').focus();
    const end=Number(await el('cursor').inputValue());
    await page.keyboard.press('ArrowLeft');
    assert.equal(Number(await el('cursor').inputValue()),end-1);
    await el('zh').click();
    assert.equal(await lang(),'zh-CN');
    assert.equal(await el('filename').textContent(),name);
    assert.equal(Number(await el('cursor').inputValue()),end-1);
    await page.locator('.job').first().click();
    await page.locator('#insight button').click();
    assert.equal(await el('time').textContent(),'00:30');
    await el('cursor').evaluate(el=>el.blur());
    if(capture)await page.screenshot({path:path.join(capture,'zh.png')});
    await axe();
    await page.reload();
    assert.equal(await lang(),'zh-CN');
    await el('en').focus();
    await page.keyboard.press('Enter');
    assert.equal(await lang(),'en');
    await el('setup').click();
    assert.ok(await el('guide').isVisible());
    await page.keyboard.press('Escape');
    await el('import').click();
    await el('input').fill('{');
    await el('apply').click();
    await el('error').waitFor({state:'visible'});
    await page.keyboard.press('Escape');
    await el('zh').click();
    await el('import').click();
    assert.equal(await el('input').inputValue(),'{');
    await page.keyboard.press('Escape');
    await el('en').click();
    await el('import').click();
    await el('input').fill(sample);
    await el('apply').click();
    assert.equal(await el('filename').textContent(),'Data <img> 数据.json');
    assert.ok((await el('speed').innerText()).includes('1000'));
    await el('zh').click();
    await el('import').click();
    assert.equal(await el('input').inputValue(),sample);
    await el('input').fill('[{"ms":0,"bytes":4,"total":2}]');
    await el('apply').click();
    assert.ok(await el('error').isVisible());
    assert.match(await el('error').innerText(),/[\u4e00-\u9fff]/);
    await page.keyboard.press('Escape');
    assert.equal(await el('filename').textContent(),'Data <img> 数据.json');
    await el('en').click();
    await el('import').click();
    const real=capture && path.join(capture,channel+'-sample.json');
    await el('file').setInputFiles(real && fs.existsSync(real)?real:
      {name:'sample.json',mimeType:'application/json',buffer:Buffer.from(sample)});
    await el('reader').waitFor({state:'hidden'});
    if(real && fs.existsSync(real))assert.equal(await page.locator('.job').count(),4);
    await el('import').click();
    await el('file').setInputFiles({name:'oversize.json',mimeType:'application/json',buffer:Buffer.alloc(2097153)});
    await el('error').waitFor({state:'visible'});
    await el('input').fill(JSON.stringify([{ms:0,bytes:0,name:'a'.repeat(246)+'.txt'}]));
    await el('apply').click();
    assert.ok(await el('play').isDisabled());
    assert.equal(await el('speed').innerText(),'—');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await el('demo').click();
    assert.equal(await page.locator('.job').count(),4);
    await el('play').click();
    await page.waitForFunction(()=>Number(document.querySelector('#cursor').value)>0 && Number(document.querySelector('#cursor').value)<10);
    await el('play').click();
    for (const w of [960,1280,1440])for(const scale of [1,1.25,2]){
      // Equivalent desktop CSS viewport and raster scale, including layout reflow.
      const cdp=await ctx.newCDPSession(page);
      await cdp.send('Emulation.setDeviceMetricsOverride',{width:Math.floor(w/scale),height:Math.floor(900/scale),deviceScaleFactor:scale,mobile:false});
      for (const id of ['zh','en']){
        await el(id).click();
        const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
        assert.ok(overflow<=1,'horizontal overflow '+w+' '+scale+' '+overflow);
        await el('import').click();
        await el('apply').waitFor();
        await page.keyboard.press('Escape');
      }
      await cdp.detach();
    }
    await page.evaluate(()=>localStorage.setItem('oriole.language','fr'));
    await page.reload();
    assert.equal(await lang(),'en');
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('disabled')}}));
    await page.reload();
    await el('zh').click();
    assert.equal(await lang(),'zh-CN');
    await page.reload();
    assert.equal(await lang(),'en');
    assert.deepEqual(errors,[]);
    console.log('PASS file, locales, keyboard, errors, recovery, import, playback, 18 desktop layouts');
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
