'use strict';
// Test-only dependency: Playwright. Optional AXE_PATH points to a local axe-core script.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const assert = require('node:assert/strict');
const url = pathToFileURL(path.resolve(process.argv[2])).href;
const channel = process.argv[3] || 'msedge';
const shots = process.env.SHOTS;
const failures = [];
const pref = 'LXProjectGraftlet.lang';
async function inspect(page,label) {
  const problems = await page.evaluate(()=>{
    const root=document.documentElement;
    const issues=[];
    if(root.scrollWidth>innerWidth+1) issues.push('page overflow');
    for(const el of document.querySelectorAll('button,h1,h2,label,p')) {
      if(el.offsetWidth && el.scrollWidth > el.clientWidth+2) issues.push(el.outerHTML.slice(0,150));
    }
    return issues;
  });
  assert.deepEqual(problems,[],label+JSON.stringify(problems));
}
async function audit(page,label) {
  await inspect(page,label);
  if (process.env.AXE_PATH) {
    if (!await page.evaluate(()=>!!window.axe)) await page.evaluate(fs.readFileSync(process.env.AXE_PATH,'utf8'));
    const result=await page.evaluate(async()=> (await window.axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]));
    if(result.length) failures.push({label,result});
  }
  if(shots && ['en','action','zh'].includes(label)) await page.screenshot({path:path.join(shots,label+'.png')});
}
async function check() {
  const browser=await chromium.launch({channel,headless:true});
  console.log(channel,browser.version(),process.platform);
  try {
    async function fresh(block=false,width=1440,scale=1){
      const context=await browser.newContext({locale:'zh-CN',offline:true,acceptDownloads:true,
        viewport:{width:Math.floor(width/scale),height:Math.floor(1000/scale)},deviceScaleFactor:scale});
      await context.route(/^https?:/,route=>{failures.push('External request');return route.abort();});
      if(block) await context.addInitScript(()=>{
        Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Blocked','SecurityError');}});
      });
      const page=await context.newPage();
      page.on('pageerror',error=>failures.push(String(error)));
      page.setDefaultTimeout(6500);
      await page.goto(url);
      return page;
    }
    const page=await fresh();
    const language=()=>page.locator('html').getAttribute('lang');
    const click=id=>page.locator('#'+id).click();
    const changes=page.locator('#changes');
    const output=page.locator('#code');
    const data=async()=>JSON.parse(await output.textContent());
    const ready=()=>page.waitForSelector('#download:enabled');
    const defaultName='tsconfig.check.json';
    const rootFiles=['./src/routes/catalog.ts','./src/lib/format-price.ts'];
    const mergedFiles=[...rootFiles,'./packages/ui/Button.tsx','./packages/ui/Badge.tsx'];
    async function checkDownload(name, expected) {
      const downloadPromise=page.waitForEvent('download');
      await click('download');
      const download=await downloadPromise;
      assert.equal(download.suggestedFilename(),name);
      const text=fs.readFileSync(await download.path(),'utf8');
      assert.deepEqual(JSON.parse(text),expected);
      assert.equal(text,(await output.textContent())+'\n');
    }
    async function confirmChange({rules,groups,files,keyboard=false}) {
      await page.waitForSelector('#confirm[open]');
      // Observe the first instant the workspace is accessible again, before
      // the browser dispatches its delayed close event. Neither is mocked.
      await page.evaluate(()=>{
        const dialog=document.getElementById('confirm');
        const read=()=>({
          rules:document.querySelectorAll('#rules .rule').length,
          groups:document.querySelectorAll('#groups button').length,
          busy:document.getElementById('output').getAttribute('aria-busy'),
          download:!document.getElementById('download').disabled,
          copy:!document.getElementById('copy').disabled,
          json:document.getElementById('code').textContent
        });
        const trace=window.confirmTrace={};
        const observer=new MutationObserver(()=>{
          if(dialog.open) return;
          observer.disconnect();
          trace.unblocked=read();
        });
        observer.observe(dialog,{attributes:true,attributeFilter:['open']});
        dialog.addEventListener('close',()=>{trace.closed=read();},{once:true});
      });
      if(keyboard) await page.locator('#proceed').press('Enter');
      else await click('proceed');
      await page.waitForFunction(()=>window.confirmTrace.unblocked && window.confirmTrace.closed);
      const trace=await page.evaluate(()=>window.confirmTrace);
      const expected=files ? {extends:'./tsconfig.json',compilerOptions:{noEmit:true},files,include:[]} : null;
      for(const phase of ['unblocked','closed']) {
        const state=trace[phase];
        assert.deepEqual(state,{rules,groups,busy:'false',download:!!files,copy:!!files,
          json:expected ? JSON.stringify(expected,null,2) : ''},'Unexpected state at '+phase);
      }
      // Always wait for the expected rules AND output, not an enabled button
      // that could still refer to the previous selection.
      await page.waitForFunction(({rules,groups,expected})=>
        !document.querySelector('#confirm[open]') &&
        document.querySelectorAll('#rules .rule').length===rules &&
        document.querySelectorAll('#groups button').length===groups &&
        document.querySelector('#output[aria-busy="false"]')!==null &&
        document.getElementById('code').textContent===(expected ? JSON.stringify(expected,null,2) : ''),
        {rules,groups,expected});
      if(expected) {
        await ready();
        assert.equal(await page.locator('#destination').textContent(),defaultName);
        assert.deepEqual(await data(),expected);
        await checkDownload(defaultName,expected);
      } else {
        assert.equal(await changes.inputValue(),'');
        assert.ok(await page.locator('#download').isDisabled());
        assert.ok(await page.locator('#copy').isDisabled());
      }
    }
    assert.equal(await language(),'en');
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),pref),null);
    assert.match(await page.title(),/LXProjectGraftlet/);
    await ready();
    assert.equal(await page.locator('#groups button').count(),2);
    await audit(page,'en');
    await click('new');
    assert.equal(await changes.inputValue(),'');
    assert.ok(await page.locator('#download').isDisabled());
    await audit(page,'empty');
    await changes.fill('M "../bad.ts"');
    await page.waitForSelector('#issue:not([hidden])');
    assert.match(await page.locator('#issue').innerText(),/Line 1/);
    await audit(page,'error');
    await changes.fill("M src\\home.ts\nA \"src/new view.tsx\"\nD src/old.ts\nM src/home.ts\nnotes.md");
    await ready();
    const content=await changes.inputValue();
    await click('sample');
    await page.waitForSelector('#confirm[open]');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#confirm',{state:'hidden'});
    assert.equal(await changes.inputValue(),content);
    await click('add');
    await page.locator('[data-field="directory"]').last().fill('lib');
    assert.equal(await page.locator('[data-field="base"]').last().inputValue(),'lib/tsconfig.json');
    await page.locator('[data-field="output"]').last().fill('checks/site.json');
    await click('zh');
    await page.locator('[data-field="directory"]').last().fill('src');
    assert.equal(await page.locator('[data-field="base"]').last().inputValue(),'src/tsconfig.json');
    assert.equal(await page.locator('[data-field="output"]').last().inputValue(),'checks/site.json');
    await click('en');
    await page.locator('[data-field="base"]').last().fill('src/tsconfig.app.json');
    await page.locator('[data-field="output"]').last().fill('checks/site.json');
    await ready();
    assert.deepEqual((await data()).files,['../src/home.ts','../src/new view.tsx']);
    await checkDownload('site.json',await data());
    await click('skipped');
    assert.match(await page.locator('#omissions').innerText(),/notes.md/);
    await click('zh');
    assert.equal(await language(),'zh-CN');
    assert.equal(await changes.inputValue(),content);
    assert.match(await page.locator('#omissions').innerText(),/重复/);
    await click('en');
    await page.locator('#groups button').first().click();
    await ready();
    await click('new');
    await confirmChange({rules:1,groups:0,files:null});
    assert.ok(await changes.evaluate(el=>el===document.activeElement));
    await changes.fill('M  scripts/verify.ts\nA  apps/shop/cart.ts\nM  apps/shop/totals.ts\nM  apps/shop/Checkout.tsx\nD  apps/shop/legacy.ts\nA  scripts/audit.mts');
    await click('add');
    await page.locator('[data-field="directory"]').last().fill('apps/shop');
    await page.locator('[data-field="base"]').last().fill('apps/shop/tsconfig.app.json');
    await page.locator('[data-field="output"]').last().fill('checks/shop.json');
    await ready();
    await page.locator('#groups button').last().click();
    const before=await data();
    assert.deepEqual(before.files,['../apps/shop/cart.ts','../apps/shop/totals.ts','../apps/shop/Checkout.tsx']);
    assert.equal(before.extends,'../apps/shop/tsconfig.app.json');
    assert.equal(await page.locator('#skipped').innerText(),'Skipped line (1)');
    await click('copy');
    await page.waitForFunction(()=>document.getElementById('notice').textContent.length>0);
    await audit(page,'action');
    await page.locator('#zh').focus();
    await page.keyboard.press('Enter');
    assert.equal(await language(),'zh-CN');
    assert.deepEqual(await data(),before);
    await click('sample');
    await confirmChange({rules:2,groups:2,files:rootFiles,keyboard:true});
    assert.match(await changes.inputValue(),/packages\/ui\/Button\.tsx/);
    assert.equal(await page.locator('#skipped').innerText(),'已跳过的行（3）');
    await click('skipped');
    await audit(page,'zh');
    await page.reload();
    assert.equal(await language(),'zh-CN');
    await click('help');
    await page.waitForSelector('#guide[open]');
    await audit(page,'guide');
    await page.keyboard.press('Escape');
    await click('en');
    await page.reload();
    assert.equal(await language(),'en');
    await page.evaluate(key=>localStorage.setItem(key,'other'),pref);
    await page.reload();
    assert.equal(await language(),'en');
    await page.locator('.remove').click();
    await page.locator('#confirm button[value="cancel"]').click();
    await page.waitForSelector('#confirm',{state:'hidden'});
    assert.equal(await page.locator('.remove').count(),1);
    assert.equal(await page.locator('#groups button').count(),2);
    assert.deepEqual((await data()).files,rootFiles);
    await page.locator('.remove').click();
    await confirmChange({rules:1,groups:1,files:mergedFiles});
    assert.equal(await page.locator('.remove').count(),0);
    assert.equal(await page.locator('#groups button').count(),1);
    assert.deepEqual((await data()).files,mergedFiles);
    await changes.fill('src/'+'long-'.repeat(40)+'file.ts');
    await ready();
    await inspect(page,'long');
    await page.context().close();
    for(const [width,scale] of [[960,1],[1280,1],[1440,1.25],[1440,2],[960,2]]) {
      const p=await fresh(true,width,scale);
      assert.equal(await p.locator('html').getAttribute('lang'),'en');
      await inspect(p,width+' en '+scale);
      await p.click('#zh');
      assert.equal(await p.locator('html').getAttribute('lang'),'zh-CN');
      await inspect(p,width+' zh '+scale);
      await p.click('#new');
      await p.fill('#changes','src/文件.ts');
      await p.waitForSelector('#download:enabled');
      assert.match(await p.locator('#code').innerText(),/文件/);
      await p.context().close();
    }
    assert.deepEqual(failures,[]);
    console.log('PASS desktop, offline, keyboard, download, localization, storage, layout',process.env.AXE_PATH?'and axe':'(axe not requested)');
  } finally {await browser.close();}
}
check().catch(err=>{ console.error(err);process.exitCode=1; });
