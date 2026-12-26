// Exercise the supplied file directly in a fresh, offline profile.
const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const [html,channel] = process.argv.slice(2);
if (!html || !['chrome','msedge'].includes(channel)) throw Error('Pass the HTML file and chrome or msedge');
const url = pathToFileURL(fs.realpathSync(html)).href;
const capture = process.env.CAPTURE_DIR;
let axe = process.env.AXE_PATH;
if (!axe) {
  try {axe=require.resolve('axe-core/axe.min.js');}
  catch {console.log('axe-core unavailable. Skipping automated accessibility scans.');}
}
const upload = (name,text) => ({name,mimeType:'text/plain',buffer:Buffer.from(text)});

async function main() {
  const browser = await chromium.launch({channel,headless:true});
  try {
    console.log(channel,browser.version(),process.platform);
    const ctx = await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:1000}});
    const errors = [];
    ctx.on('request',req=>{ if (/^https?:/.test(req.url())) errors.push(req.url()); });
    ctx.on('page',p=>p.on('pageerror',err=>errors.push(err.message)));
    let page;
    const open = async () => {
      page = await ctx.newPage();
      page.setDefaultTimeout(6000);
      await page.goto(url);
      if (axe) await page.evaluate(fs.readFileSync(axe,'utf8'));
      assert.match(await page.title(), /LXOwnerBough/);
      assert.equal(await page.locator('#en').isVisible(),true);
    };
    const lang = async code => assert.equal(await page.locator('html').getAttribute('lang'),code);
    const shot = async name => {
      if (capture) await page.screenshot({path:path.join(capture,name+'.png'),fullPage:true,animations:'disabled'});
    };
    async function audit(stage) {
      if (!axe) return;
      const issues = await page.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,4).map(n=>[n.target,n.failureSummary])]));
      console.log('axe',stage,JSON.stringify(issues));
      assert.deepEqual(issues,[]);
    }
    const fit = async (width,height) => {
      await page.setViewportSize({width,height});
      const result = await page.evaluate(()=>[document.documentElement.scrollWidth,
        ...Array.from(document.querySelectorAll('button,main,section,.file,.source,.workbench,header')).filter(n=>n.clientWidth && n.scrollWidth > n.clientWidth+2).map(n=>n.id || n.className)]);
      assert.deepEqual(result,[width]);
    };
    async function download() {
      const event = page.waitForEvent('download');
      await page.click('#export');
      const file = await event;
      assert.equal(file.suggestedFilename(),'LXOwnerBough.json');
      return JSON.parse(fs.readFileSync(await file.path(),'utf8'));
    }
    await open();
    await lang('en');
    const sample = await page.locator('.file').count();
    assert.ok(sample >= 7);
    assert.ok(await page.locator('.winner').count());
    await shot('en');
    await audit('sample en');
    assert.equal((await download()).rows.length,sample);
    await page.click('#guide');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('dialog').isVisible(),false);
    await page.click('#fold');
    assert.equal(await page.locator('.file:visible').count(),1);
    await page.click('#zh');
    assert.equal(await page.locator('.file:visible').count(),1);
    await page.click('#fold');
    await page.click('#en');
    assert.equal(await page.locator('.file:visible').count(),sample);
    await page.click('#unowned');
    assert.equal(await page.locator('.file').count(),2);
    await page.click('#zh');
    await lang('zh-CN');
    assert.equal(await page.locator('#unowned').getAttribute('aria-pressed'),'true');
    await page.click('#all');
    await page.locator('.file').first().click();
    await page.evaluate(()=>window.scrollTo(0,0));
    await shot('zh');
    await audit('sample zh-CN');
    for (const width of [960,1280,1440,720]) {
      await fit(width,width===720?500:900);
      await page.click('#en');
      await fit(width,width===720?500:900);
      await page.click('#zh');
    }
    const firstPage=page;
    await open();
    await firstPage.close();
    await lang('zh-CN');
    await page.click('#en');
    await page.evaluate(()=>localStorage.setItem('LXOwnerBough.lang','invalid'));
    await page.reload();
    await lang('en');
    if (axe) await page.evaluate(fs.readFileSync(axe,'utf8'));
    await fit(720,500);
    await page.focus('#edit');
    await page.keyboard.press('Enter');
    await page.click('#clear');
    const pick = async (selector,files) => {
      const opened=page.waitForEvent('filechooser');
      await page.click(selector);
      const chooser=await opened;
      assert.equal(chooser.isMultiple(),Array.isArray(files));
      await chooser.setFiles(files);
    };
    await page.click('#run');
    await page.waitForSelector('#error[data-code=missing]');
    await page.setInputFiles('#ruleFile',upload('bad',Buffer.from([255,255])));
    await page.waitForSelector('#error[data-code="binary"]');
    const rules = '# Delta workspace\n*.ts @delta/lang\n/lib/ @delta/build\n/lib/engine/ @delta/compute @delta/qa\n/lib/engine/tmp/\n/field\\ notes/ @delta/docs\n!legacy @delta/safe\n*.cfg nobody\n/*.md notes@example.test';
    const a = ['lib/engine/radar.ts','lib/engine/tmp/seed.ts','lib/tools.ts','field notes/log.txt'];
    const b = ['settings.cfg','maps/tiles.svg','index.md','legacy/track.ts'];
    await pick('#pickRules',upload('CODEOWNERS',rules));
    await page.waitForFunction(()=>document.querySelector('#rules').value.startsWith('# Delta'));
    await pick('#pickPaths',[upload('a.txt',a.join('\r\n')),upload('b.txt',b.join('\n'))]);
    await page.waitForFunction(()=>document.querySelector('#paths').value.includes('legacy/track.ts'));
    await page.click('#zh');
    assert.equal(await page.inputValue('#rules'),rules);
    await fit(720,500);
    await audit('editor zh-CN');
    await page.click('#en');
    await page.focus('#run');
    await page.keyboard.press('Space');
    await page.waitForSelector('.file');
    await fit(720,500);
    await page.locator('.file').first().click();
    assert.equal(await page.locator('#trace').evaluate(n=>document.activeElement===n),true);
    await page.click('.back');
    assert.equal(await page.locator('.file').first().evaluate(n=>document.activeElement===n),true);
    const data = await download();
    assert.deepEqual(data.rows.map(x=>x.path),a.concat(b));
    assert.deepEqual(data.rows.map(x=>x.line),[4,5,3,6,8,null,9,2]);
    assert.deepEqual(data.rows.map(x=>x.status),['owned','unowned','owned','owned','unknown','unowned','owned','owned']);
    assert.deepEqual(data.issues.map(x=>x.line),[7,8]);
    await page.click('#unknown');
    await page.click('.file');
    assert.equal((await download()).rows.length,8);
    await page.click('#all');
    await page.click('#issues summary');
    await page.locator('.file').nth(1).focus();
    await page.keyboard.press('Enter');
    await fit(1440,1000);
    await page.evaluate(()=>window.scrollTo(0,0));
    await shot('action');
    await audit('batch en');
    await page.fill('#search','delta/docs');
    assert.equal(await page.locator('.file').count(),1);
    await page.click('#zh');
    assert.equal(await page.inputValue('#search'),'delta/docs');
    const localized=await download();
    assert.equal(localized.language,'zh-CN');
    assert.deepEqual(localized.rows.map(row=>row.path),a.concat(b));
    await page.click('#edit');
    await page.fill('#paths','one');
    await page.click('#cancel');
    assert.equal((await download()).rows.length,8);
    await page.click('#edit');
    await page.fill('#rules','* @leaf');
    await page.fill('#paths','sample.md');
    await page.click('#run');
    await page.waitForSelector('.file');
    await page.fill('#search','no-such-file');
    assert.equal(await page.locator('.file').count(),0);
    await page.click('#tree .empty button');
    assert.equal(await page.locator('.file').count(),1);
    await page.click('#edit');
    const long = 'long/'.repeat(22)+'u'.repeat(380);
    await page.fill('#paths',['<img src=bad>','../bad',long,...Array.from({length:180},(_,i)=>'item'+i)].join('\n'));
    await page.click('#run');
    await page.waitForSelector('.file');
    assert.equal(await page.locator('main img').count(),0);
    await page.locator('.file').nth(2).click();
    await fit(720,500);
    assert.equal((await download()).rows.length,183);
    await page.click('#next');
    await page.click('#prev');
    await page.click('#edit');
    await page.click('#example');
    await page.click('#run');
    await page.waitForSelector('.file');
    assert.equal(await page.locator('.file').count(),sample);
    await page.click('#edit');
    await page.setInputFiles('#ruleFile',upload('CODEOWNERS','\n'.repeat(10002)+'lib/ @leaf'));
    await page.waitForFunction(()=>document.getElementById('rules').value.endsWith('@leaf') && document.getElementById('rules').value.length>10000);
    const many=Array.from({length:10000},(_,i)=>['lib/','misc/','../'][i%3]+i);
    await page.setInputFiles('#pathFiles',upload('bulk.txt',many.join('\n')));
    await page.waitForFunction(()=>document.getElementById('paths').value.endsWith('9999'));
    await page.click('#run');
    await page.waitForSelector('.file');
    await page.click('#en');
    await fit(960,840);
    assert.deepEqual((await download()).rows.map(r=>r.path),many);
    const clearance=await page.locator('.winner').evaluate(n=>{
      const number=n.querySelector('.number'), code=n.querySelector('code');
      const range=document.createRange();
      range.selectNodeContents(number);
      return code.getBoundingClientRect().left-range.getBoundingClientRect().right;
    });
    assert.ok(clearance>=6,'space after five-digit line number: '+clearance);
    assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage)),['LXOwnerBough.lang']);
    await ctx.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked');}}));
    await open();
    await lang('en');
    await page.click('#zh');
    await lang('zh-CN');
    await page.click('#en');
    await lang('en');
    await page.reload();
    await lang('en');
    assert.equal(await page.isVisible('#preference'),true);
    assert.deepEqual(errors,[]);
    console.log('PASS',channel,'offline preview, imports, trace, keyboard, language, output, widths and storage');
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
