'use strict';
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const file=path.resolve(process.argv[2] || 'LXPaneCamarine.html');
const channel=process.argv[3] || 'chrome';
const url=pathToFileURL(file).href;
const key='LXPaneCamarine.language';
async function run(){
  assert.ok(fs.existsSync(file),'Offline HTML required');
  const browser=await chromium.launch({channel});
  try{
    console.log(channel,browser.version());
    const ctx=await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:900}});
    const page=await ctx.newPage(),errors=[];
    page.setDefaultTimeout(6000);
    page.setDefaultNavigationTimeout(12000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url());});
    const $=s=>page.locator(s), click=s=>$(s).click(),lang=()=>page.evaluate(()=>document.documentElement.lang);
    const progress=s=>$(s).evaluate(e=>e.scrollTop/(e.scrollHeight-e.clientHeight||1));
    const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))));
    async function shot(name) {
      if(process.env.PANE_SHOTS)await page.screenshot({path:path.join(process.env.PANE_SHOTS,name+'.png')});
    }
    async function audit(){
      console.log('Audit',await lang(),await page.locator('dialog[open]').count());
      if(!process.env.PANE_AXE)return;
      const source=fs.readFileSync(process.env.PANE_AXE,'utf8');
      await page.waitForFunction(()=>!document.getAnimations().some(a=>a.playState==='running' && Number.isFinite(a.effect.getComputedTiming().endTime)));
      await page.evaluate(source);
      const problems=await page.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>n.target)]));
      assert.deepEqual(problems,[]);
    }
    await page.goto(url);
    assert.equal(await lang(),'en');
    assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);
    assert.match(await page.title(),/LXPaneCamarine/);
    assert.ok((await $('#read0').innerText()).length>1000);
    await shot('en');
    await audit();
    await $('#zh').focus();await page.keyboard.press('Enter');
    assert.equal(await lang(),'zh-CN');
    await page.reload();
    assert.equal(await lang(),'zh-CN');
    await click('#guide');await audit();
    assert.ok(await $('#install').isVisible());
    await page.keyboard.press('Escape');
    await click('#en');
    await $('#divider').focus();await page.keyboard.press('ArrowLeft');
    assert.ok(await $('#divider').getAttribute('aria-valuenow')<50);
    const box=await $('#divider').boundingBox();
    await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
    await page.mouse.down();await page.mouse.move(box.x+85,box.y+100);await page.mouse.up();
    assert.ok(await $('#divider').getAttribute('aria-valuenow')>50);
    await click('#larger');await click('#reset');await settle();
    assert.equal(await $('#divider').getAttribute('aria-valuenow'),'50');
    await $('#read0').hover();await page.mouse.wheel(0,410);
    await page.waitForFunction(()=>document.querySelector('#read1').scrollTop>30);await settle();
    assert.ok(Math.abs(await progress('#read0')-await progress('#read1'))<.02);
    const saved=await progress('#read1');
    await click('#sync');
    await $('#read0').focus();await page.keyboard.press('End');
    await page.waitForFunction(()=>{const e=document.querySelector('#read0');return e.scrollTop+e.clientHeight>=e.scrollHeight-2;});
    assert.ok(Math.abs(await progress('#read1')-saved)<.02);
    await click('#sync');await settle();
    assert.ok(await progress('#read1')>.97);
    await click('#sample');await settle();await click('#zh');await settle();
    await shot('zh');
    await audit();
    await click('#edit0');await audit();
    await $('#draft').fill('  ');await click('#apply');
    assert.ok(await $('#issue').innerText());
    await $('#file').setInputFiles({name:'bad.txt',mimeType:'text/plain',buffer:Buffer.from([255,254,0])});
    await page.waitForFunction(()=>document.querySelector('#issue').textContent.includes('UTF-8'));
    const value='<b>Not markup</b>   示例\n  line';
    await $('#draft').fill('');
    await $('#file').setInputFiles({name:'notes.txt',mimeType:'text/plain',buffer:Buffer.from(value)});
    await page.waitForFunction(v=>document.querySelector('#draft').value===v,value);
    await click('#apply');await click('#en');
    assert.equal(await $('#read0 .plain').textContent(),value);
    assert.equal(await $('#read0 b').count(),0);
    const saving=page.waitForEvent('download');
    await click('#save0');
    const download=await saving;
    assert.equal(download.suggestedFilename(),'LXPaneCamarine-A.txt');
    assert.equal(fs.readFileSync(await download.path(),'utf8'),value);
    await click('#edit0');
    await $('#draft').fill('unsaved');
    page.once('dialog',d=>d.dismiss());
    await click('#cancel');
    assert.equal(await $('#draft').inputValue(),'unsaved');
    page.once('dialog',d=>d.accept());
    await page.keyboard.press('Escape');
    assert.equal(await $('#read0 .plain').textContent(),value);
    await click('#swap');assert.equal(await $('#read1 .plain').textContent(),value);
    page.once('dialog',d=>d.dismiss());await click('#sample');
    assert.equal(await $('#read1 .plain').textContent(),value);
    await click('#edit0');
    const long='longword'.repeat(80)+'\n\n'+'A second text.\n'.repeat(400);
    await $('#draft').fill(long);await click('#apply');
    console.log('Draft and file passed');
    for(const width of [960,1280,1440]){
      await page.setViewportSize({width,height:800});
      for(const zoom of [1,1.25,2]){
        await page.evaluate(z=>document.documentElement.style.zoom=z,zoom);
        for(const language of ['#en','#zh']){
          await click(language);await settle();
          assert.equal(await $('#read1 .plain').textContent(),value);
          const overflow=await page.evaluate(()=>Array.from(document.querySelectorAll('main,header,article,.controls,.bar,.read,body')).filter(e=>e.clientWidth+2<e.scrollWidth).map(e=>e.className||e.tagName));
          assert.deepEqual(overflow,[],width+' @ '+zoom+language);
        }
      }
    }
    await page.evaluate(k=>localStorage.setItem(k,'bad'),key);
    console.log('Zoom passed');
    const fresh=await ctx.newPage();await fresh.goto(url);
    assert.equal(await fresh.evaluate(()=>document.documentElement.lang),'en');
    await fresh.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('Denied');}}));
    await fresh.reload();
    await fresh.click('#zh');
    assert.equal(await fresh.evaluate(()=>document.documentElement.lang),'zh-CN');
    await fresh.click('#en');
    assert.deepEqual(errors,[]);
    console.log('PASS offline, languages, storage, dialogs, keyboard, drag, scroll, text, files, widths and zoom');
  }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
