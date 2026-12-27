'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {pathToFileURL}=require('node:url');
const [file,channel='chrome']=process.argv.slice(2);
assert.ok(fs.existsSync(file),'missing local HTML');
const url=pathToFileURL(file).href, shots=process.env.TEST_SHOTS_DIR;
async function audit(page,tag) {
  if (!process.env.AXE_PATH) return;
  if(!await page.evaluate(()=>!!window.axe)) await page.addScriptTag({path:process.env.AXE_PATH});
  const violations=await page.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>[n.target,n.failureSummary])]));
  assert.deepEqual(violations,[],tag+' '+JSON.stringify(violations));
}
async function run() {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'thyme-desk-'));
  const ctx=await chromium.launchPersistentContext(dir,{channel,headless:true,offline:true,locale:'zh-CN',
    viewport:{width:1440,height:900},acceptDownloads:true});
  ctx.setDefaultTimeout(6000);
  const requests=[],errors=[];
  ctx.on('request',r=>{if(/^https?:/.test(r.url())) requests.push(r.url());});
  ctx.on('weberror',e=>errors.push(e.error().message));
  try {
    const p=ctx.pages()[0];
    const q=id=>p.locator('#'+id),click=id=>q(id).click(),txt=id=>q(id).innerText();
    const lang=()=>p.locator('html').getAttribute('lang');
    const speed=async(id,n)=>{await q(id).fill(String(n));await q(id).press('Enter');};
    const upload=async(id,name,text)=>q(id).setInputFiles({name,mimeType:'text/plain',buffer:Buffer.from(text)});
    const exportFile=async()=>{
      await click('export');
      const pending=p.waitForEvent('download');
      await click('submit');
      const download=await pending;
      return JSON.parse(fs.readFileSync(await download.path(),'utf8'));
    };
    await p.goto(url);
    assert.equal(await lang(),'en');
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    assert.equal(await p.locator('.row').count(),5);
    assert.equal(await p.locator('.pick').count(),3);
    assert.match(await txt('summary'),/29 min/);
    assert.match(await p.locator('body').ariaSnapshot(),/heading "Reading list"/);
    if(shots) await p.screenshot({path:path.join(shots,'en.png')});
    await audit(p,'first screen');
    await q('zh').focus();await p.keyboard.press('Enter');
    assert.equal(await lang(),'zh-CN');
    await speed('budget',10);
    assert.equal(await p.locator('.pick').count(),2);
    await speed('words',260);
    await click('filter-reading');
    assert.equal(await p.locator('.row').count(),2);
    await click('en');
    assert.equal(await p.locator('.row').count(),2);
    assert.equal(await q('words').inputValue(),'260');
    await click('zh');await click('filter-all');
    await p.locator('.row').first().click();
    await q('percent').fill('68');await q('group').fill('林地笔记');
    await click('submit');
    assert.match(await txt('rows'),/68%/);
    await audit(p,'Chinese');
    await p.mouse.move(0,0);
    await q('toast').waitFor({state:'hidden'});
    if(shots) await p.screenshot({path:path.join(shots,'zh.png')});
    for(const width of [960,1280,1440]) {
      await p.setViewportSize({width,height:900});
      for(const zoom of [1,1.25,2]) {
        await p.evaluate(z=>document.body.style.zoom=z,zoom);
        for(const id of ['en','zh']) {
          await click(id);
          assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' '+zoom+' '+id);
          assert.ok(await p.evaluate(()=>[...document.querySelectorAll('.row,.controls,.tea')].every(e=>e.scrollWidth<=e.clientWidth+1)),width+' '+zoom);
        }
      }
      await p.evaluate(()=>document.body.style.zoom='1');
    }
    await p.reload();
    assert.equal(await lang(),'zh-CN');
    await click('en');await click('switch');
    assert.equal(await p.locator('.row').count(),0);
    await click('help');assert.equal(await p.locator('#guide li').count(),4);
    await p.keyboard.press('Escape');
    await q('add').focus();await p.keyboard.press('Enter');
    await click('submit');assert.ok(await q('error').isVisible());
    await click('sampleText');assert.match(await txt('live'),/Han/);
    await audit(p,'form');
    await click('cancel');await click('add');
    await upload('file','wrong.csv','foo');await q('error').waitFor();
    await upload('file','Cloud study.txt','海'.repeat(320)+' cloud'.repeat(440));
    await p.waitForFunction(()=>document.querySelector('#title').value==='Cloud study');
    await q('url').fill('javascript:1');await click('submit');assert.match(await txt('error'),/HTTP/);
    await q('url').fill('https://reading.test/field#paragraph');
    await q('group').fill('Notes');
    await p.click('#dialog [data-lang="zh-CN"]');
    assert.equal(await lang(),'zh-CN');
    assert.equal(await q('title').inputValue(),'Cloud study');
    assert.match(await q('text').inputValue(),/cloud cloud/);
    await p.click('#dialog [data-lang="en"]');
    await click('submit');assert.match(await txt('summary'),/3 min/);
    assert.ok(!await p.evaluate(()=>JSON.stringify(localStorage).includes('cloud cloud')));
    await click('add');await q('url').fill('https://reading.test/field#again');await click('submit');
    assert.equal(await p.locator('.row').count(),1);
    assert.match(await txt('toast'),/Already/);
    await speed('words',0);assert.equal(await q('words').inputValue(),'220');
    await speed('words',110);assert.match(await txt('summary'),/5 min/);
    await p.locator('.row').first().click();
    await p.locator('#status button').nth(1).click();assert.equal(await q('percent').inputValue(),'50');
    await q('range').press('ArrowRight');assert.equal(await q('percent').inputValue(),'51');
    await q('percent').fill('101');await click('submit');assert.ok(await q('error').isVisible());
    await q('percent').fill('60');await click('submit');
    assert.match(await txt('summary'),/2 min/);
    const saved=await exportFile();
    assert.equal(saved.items[0].progress,60);assert.equal(saved.items[0].han,320);assert.equal(saved.items[0].words,440);
    await q('search').fill('absent');await click('clear');
    await q('groups').selectOption('Notes');await click('zh');await p.reload();
    assert.match(await txt('rows'),/Cloud study/);assert.equal(await lang(),'zh-CN');await click('en');
    await p.locator('.row').first().click();
    await p.locator('#status button').last().click();await click('submit');
    assert.match(await txt('summary'),/0 min/);assert.match(await txt('picks'),/Everything/);
    await upload('json','list.json',JSON.stringify(saved));await click('submit');
    assert.match(await txt('rows'),/100%/);
    await upload('json','list.json',JSON.stringify(saved));
    await q('sync').check();await click('submit');
    assert.match(await txt('rows'),/60%/);
    await p.locator('.row').first().click();await click('remove');await click('cancel');
    await click('remove');await click('submit');assert.equal(await p.locator('.row').count(),0);
    await upload('json','invalid.json','{bad');
    await p.waitForFunction(()=>document.querySelector('#toast').textContent.includes('valid'));
    assert.equal(await p.locator('.row').count(),0);
    await upload('json','list.json',JSON.stringify(saved));await click('submit');
    assert.deepEqual(await exportFile(),saved);
    await p.evaluate(()=>localStorage.setItem('LXReadThyme.language','fr'));await p.reload();
    assert.equal(await lang(),'en');
    const blocked=await ctx.newPage();
    await blocked.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked');}}));
    await blocked.goto(url);
    await blocked.click('#zh');assert.equal(await blocked.locator('html').getAttribute('lang'),'zh-CN');
    await blocked.click('#add');
    await blocked.fill('#title','<b>'+'L'.repeat(220));
    await blocked.fill('#text','A line of original words.');await blocked.click('#submit');
    assert.equal(await blocked.locator('.row').count(),1);
    assert.equal(await blocked.locator('.row b').count(),0);
    assert.ok(await blocked.locator('#temporary').isVisible());
    await click('zh');
    await blocked.close();
    assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
    console.log(JSON.stringify({channel,version:ctx.browser().version(),offline:true,language:true,zoom:[1,1.25,2],widths:[960,1280,1440],axe:!!process.env.AXE_PATH,roundTrip:true}));
  } finally {await ctx.close();}
  const again=await chromium.launchPersistentContext(dir,{channel,headless:true,offline:true,locale:'en-US'});
  try {
    const page=again.pages()[0];await page.goto(url);
    assert.equal(await page.locator('html').getAttribute('lang'),'zh-CN');
    assert.match(await page.innerText('#rows'),/Cloud study/);
    console.log('Restart preserved the list and language.');
  } finally {await again.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
