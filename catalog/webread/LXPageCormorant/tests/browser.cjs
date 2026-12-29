'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'), path=require('node:path'), {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const file=path.resolve(process.argv[2]||'LXPageCormorant.html'),channel=process.argv[3]||'chrome';
const url=pathToFileURL(file).href;
assert.ok(fs.readFileSync(file,'utf8').includes('Copyright (c) 2026 xytlx'),'MIT notice travels with the file');
async function run(){
  const browser=await chromium.launch({channel,headless:true,args:['--disable-background-networking']});
  try{
    const ctx=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900}});
    const requests=[], errors=[];
    const page=await ctx.newPage();
    page.setDefaultTimeout(45000);
    page.on('request',req=>{if(/^https?:/.test(req.url()))requests.push(req.url());});
    page.on('pageerror',error=>errors.push(error.message));
    const el=id=>page.locator('#'+id), tap=id=>el(id).click(), txt=id=>el(id).innerText();
    const language=()=>page.locator('html').getAttribute('lang');
    const shots=process.env.LX_SHOTS;
    async function snapshot(name){
      if(shots) await page.screenshot({path:path.join(shots,name+'.png')});
    }
    async function layout(width,height){
      await page.setViewportSize({width,height});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1 &&
        [...document.querySelectorAll('button:not([hidden])')].every(b=>!b.offsetWidth || b.scrollWidth<=b.clientWidth+2)),'overflow at '+width);
    }
    await page.goto(url);
    assert.equal(await language(),'en');
    assert.equal(await page.evaluate(()=>localStorage.length),0);
    await layout(1440,900);
    await snapshot('en');
    assert.equal(await page.locator('#items li').count(),5);
    await tap('next');await tap('zh');
    assert.equal(await language(),'zh-CN');
    assert.equal(await el('jump').inputValue(),'2');
    await page.locator('#items button').first().click();
    await snapshot('zh');
    await layout(1100,740);await layout(800,600);await layout(1440,900);
    await tap('marks');await tap('returnMarks');
    await page.evaluate(()=>document.documentElement.style.zoom='200%');
    assert.ok(await el('save').evaluate(e=>e.offsetHeight<55),'Save page must stay on one line at 200%');
    await page.evaluate(()=>document.documentElement.style.zoom='');
    await tap('help');await page.keyboard.press('Escape');
    await tap('paste');await el('draft').waitFor({state:'visible'});
    await el('draft').evaluate(e=>{e.value='a\n'.repeat(10001);e.dispatchEvent(new Event('input'));});
    await el('editError').waitFor({state:'visible'});
    await el('draft').fill('');await tap('cancel');
    await page.reload();assert.equal(await language(),'zh-CN');
    await tap('en');await tap('paste');
    await tap('load');
    await el('editError').waitFor({state:'visible'});assert.ok(await txt('editError'));
    const rows=['  My own list  ','<img src=x onerror=alert(1)>','自备列表','Alpha','Alpha','六','seven','x'.repeat(400),'last'];
    const draft=rows.join('\n');
    await el('draft').fill(draft);
    await page.keyboard.press('Escape');
    await tap('zh');await tap('paste');
    assert.equal(await el('draft').inputValue(),draft);
    await tap('load');await el('editor').waitFor({state:'hidden'});
    assert.equal(await page.locator('#items img').count(),0);
    assert.equal(await page.locator('#items .line').first().textContent(),rows[0]);
    await tap('en');
    await el('size').selectOption('3');
    await tap('next');
    await el('jump').fill('500');await tap('go');
    assert.match(await txt('notice'),/1.*3/);
    await el('jump').fill('3');await el('jump').press('Enter');
    assert.ok(await el('next').isDisabled());await layout(960,660);
    const download=page.waitForEvent('download');
    await tap('save');const data=await download;
    assert.equal(fs.readFileSync(await data.path(),'utf8'),rows.slice(6).join('\n')+'\n');
    await tap('prev');
    await page.locator('#items button').nth(1).click();await tap('marks');
    const saved=page.waitForEvent('download');await tap('saveMarks');
    assert.equal(fs.readFileSync(await (await saved).path(),'utf8'),'Alpha\n');
    await tap('returnMarks');
    await el('paste').focus();await page.keyboard.press('Alt+/');await el('query').fill('Next');
    await page.keyboard.press('Enter');assert.equal(await el('jump').inputValue(),'2');assert.ok(await el('next').evaluate(e=>e===document.activeElement));
    await page.keyboard.press('Alt+/');await page.keyboard.press('Escape');
    assert.ok(await el('next').evaluate(e=>e===document.activeElement));
    await tap('paste');await tap('cancel');
    assert.equal(await el('jump').inputValue(),'2');
    await page.evaluate(()=>localStorage.setItem('lxpc.lang','zh-TW'));
    await page.reload();assert.equal(await language(),'en');
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('disabled');}}));
    await page.reload();await tap('zh');await tap('next');assert.equal(await language(),'zh-CN');
    assert.equal(await el('jump').inputValue(),'2');
    assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
    console.log(channel,browser.version(),'offline, draft, plain text, export, pages, language, focus and desktop layout passed');
  }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1});
