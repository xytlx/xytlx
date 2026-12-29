'use strict';
// node tests/browser.cjs <absolute HTML path> <chrome|msedge>
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const [file,channel]=process.argv.slice(2);
assert.ok(path.isAbsolute(file)&&fs.existsSync(file),'Build and supply the standalone HTML first');
assert.ok(['chrome','msedge'].includes(channel));
const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'tansy-'));
const url=pathToFileURL(file).href;
const key='LXBudgetTansy.lang';
const errors=[],external=[];
(async()=>{
  const browser=await chromium.launch({channel,headless:true,downloadsPath:tmp});
  try{
    console.log(channel,browser.version(),process.platform,require('node:os').release(),process.version);
    const ctx=await browser.newContext({locale:'zh-CN',viewport:{width:1440,height:900},offline:true});
    ctx.on('request',r=>{if(/^https?:/.test(r.url()))external.push(r.url())});
    ctx.on('weberror',e=>errors.push(e.error().message));
    ctx.setDefaultTimeout(45000);
    const page=await ctx.newPage();
    const el=s=>page.locator(s);
    const click=s=>el(s).click();
    const press=s=>page.keyboard.press(s);
    const value=s=>el(s).inputValue();
    const lang=()=>el('html').getAttribute('lang');
    const widthOK=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const shot=async name=>{
      if(process.env.TANSY_SHOTS)await page.screenshot({path:path.join(process.env.TANSY_SHOTS,name+'.png'),animations:'disabled'});
    };
    await page.goto(url);
    assert.equal(await lang(),'en');
    assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);
    assert.equal(await el('.row').count(),7);
    assert.ok((await page.locator('body').ariaSnapshot()).includes('Context packer'));
    await widthOK();
    // The vertical legend must follow the same visual order as the actual segments.
    const chart=await page.evaluate(()=>{
      const topDown=selector=>Array.from(document.querySelectorAll(selector))
        .sort((a,b)=>a.getBoundingClientRect().top-b.getBoundingClientRect().top)
        .map(e=>getComputedStyle(e).backgroundColor);
      return [topDown('#bar>div'),topDown('#legend .swatch')];
    });
    assert.deepEqual(chart[0],chart[1]);
    assert.match(await el('#rows').innerText(),/1 tool call\b(?!\()/);
    await shot('en');
    await el('.rowName').nth(3).click();
    assert.match(await el('#body').innerText(),/tool_call_id/);
    await press('Escape');
    await click('#review');
    assert.ok(JSON.parse(await value('#payload')).messages.some(m=>m.role==='tool'));
    await shot('action');
    await press('Escape');
    await click('#zh');
    assert.equal(await lang(),'zh-CN');
    await click('#omitted');
    assert.ok(await el('.row').count()>0);
    await click('#all');
    await click('#pin-turn-2');
    assert.equal(await el('#left').innerText(),'304');
    await page.mouse.move(0,0);
    await shot('zh');
    console.log('PASS chart, preview, tool detail and pin');
    await page.reload();
    assert.equal(await lang(),'zh-CN');
    await click('#en');
    await el('#limit').focus();
    await press('Alt+/');
    await el('#query').fill('reserve');
    await press('Enter');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'reserve');
    await press('Alt+/');
    await press('Escape');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'reserve');
    await click('#import');
    await el('#draft').fill('not json');
    await click('#apply');
    assert.ok(await el('#issue').isVisible());
    assert.equal(await value('#draft'),'not json');
    await press('Escape');
    assert.equal(await el('.row').count(),7);
    const data={window:22,reserve:4,requiredTurns:[2],messages:[
      {role:'system',tokens:3,content:'保留输入'},
      {role:'user',content:'skip',tokens:20},
      {role:'user',tokens:11,content:'<img src=x onerror=alert(1)>'}],
      attachments:[{turn:2,name:'笔记.txt',text:'附录',tokens:4}]};
    const json=JSON.stringify(data);
    const local=path.join(tmp,'我的 会话.json');
    fs.writeFileSync(local,json);
    await click('#import');
    await el('#file').setInputFiles(local);
    await page.waitForFunction(()=>document.querySelector('#draft').value.includes('附录'));
    await click('#apply');
    assert.equal(await value('#limit'),'22');
    assert.equal(await el('.row img').count(),0);
    assert.equal(await el('.row').count(),3);
    await click('#pin-turn-1');
    assert.ok(await el('#review').isDisabled());
    assert.match(await el('#notice').innerText(),/20/);
    await click('#zh');
    assert.equal(await value('#limit'),'22');
    assert.equal(await el('#pin-turn-1').getAttribute('aria-pressed'),'true');
    await click('#pin-turn-1');
    await click('#pin-system-1');
    await click('#review');
    const download=page.waitForEvent('download');
    await click('#save');
    const dl=await download;
    const saved=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));
    assert.deepEqual(saved.messages,[{role:'user',content:'<img src=x onerror=alert(1)>\n\n[笔记.txt]\n附录'}]);
    assert.equal(fs.readFileSync(local,'utf8'),json);
    await press('Escape');
    await click('#en');
    await el('#limit').fill('0');
    assert.ok(await el('#review').isDisabled());
    await el('#limit').fill('100');
    await click('#import');
    await el('#draft').fill('[{"role":"user","content":"abc 中文"}]');
    await click('#apply');
    assert.match(await el('#basis').innerText(),/estimat/i);
    await click('#omitted');
    assert.ok(await el('#empty').isVisible());
    await click('#all');
    await click('#edit');
    assert.ok((await value('#draft')).includes('abc 中文'));
    await press('Escape');
    await click('#undo');
    assert.equal(await value('#limit'),'100');
    await click('#import');
    const reference={window:30,reserve:4,messages:[
      {role:'user',content:'omitted',tokens:99},
      {role:'user',content:'deliver',tokens:7}],
      attachments:[{turn:2,name:'表格'.repeat(90)+'.csv',tokens:18}]};
    await el('#draft').fill(JSON.stringify(reference));
    await click('#apply');
    await widthOK();
    await click('#review');
    assert.match(await el('#warnings').innerText(),/Attach/);
    await click('#report');
    const report=JSON.parse(await value('#payload'));
    assert.equal(report.references,1);
    assert.equal(report.remaining,1);
    assert.equal(report.attachments[0].messageIndex,0);
    assert.equal(report.omitted[0].shortfall,98);
    await press('Escape');
    await click('#edit');
    await el('#draft').fill(JSON.stringify({messages:[{role:'user',content:'test'},
      {role:'assistant',content:null,tool_calls:[{id:'z',type:'function',function:{name:'z',arguments:'{}'}}]}]}));
    await click('#apply');
    assert.match(await el('#issue').innerText(),/tool/);
    await press('Escape');
    await click('#help');
    assert.match(await el('#body').innerText(),/tokens/);
    await press('Escape');
    console.log('PASS JSON, undo, reference-only attachments and failure recovery');
    await page.setViewportSize({width:1280,height:800});
    await page.evaluate(()=>{document.documentElement.style.zoom='2'});
    await widthOK();
    await click('#import');
    await el('#draft').fill(JSON.stringify({window:1000000000,reserve:0,messages:[
      {role:'user',tokens:1000000000,content:'Large amount'},
      {role:'assistant',tokens:1000000000,content:'Long answer'}]}));
    await click('#apply');
    await widthOK();
    assert.ok(await el('#rows').evaluate(e=>e.scrollWidth<=e.clientWidth+1),'zoomed list fits');
    const edges=await el('.row').evaluate(r=>{
      const cost=r.querySelector('.rowCost');
      return [cost.scrollWidth,cost.clientWidth];
    });
    assert.ok(edges[0]<=edges[1]+1,'full token cost fits its cell '+edges);
    console.log('PASS zoomed Apply and wide count', edges);
    await page.evaluate(k=>localStorage.setItem(k,'fr'),key);
    await page.reload();
    assert.equal(await lang(),'en');
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('unavailable')}}));
    await page.reload();
    await click('#zh');
    assert.equal(await lang(),'zh-CN');
    await click('#en');
    assert.equal(await lang(),'en');
    assert.deepEqual(external,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS offline, aria, language, pins, recovery, clipboard-independent download, input integrity, 200% CSS zoom');
  } finally {
    await browser.close();
    fs.rmSync(tmp,{force:true,recursive:true});
  }
})().catch(e=>{console.error(e);process.exitCode=1});
