'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const file=path.resolve(process.argv[2] || path.join(__dirname,'../LXNoteCaladium.html'));
const channel=process.argv[3] || 'chrome';
const shots=process.env.LXCALADIUM_SHOTS;
async function run() {
  const browser=await chromium.launch({channel,headless:true,args:['--disable-background-networking']});
  const errors=[],external=[];
  try {
    const ctx=await browser.newContext({viewport:{width:1440,height:900},locale:'zh-CN',offline:true,acceptDownloads:true});
    await ctx.route(/^https?:/,r=>{external.push(r.request().url());return r.abort();});
    const page=await ctx.newPage();
    page.setDefaultTimeout(20000);
    page.on('pageerror',e=>errors.push(String(e)));
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
    const el=s=>page.locator(s), click=s=>el(s).click(), txt=s=>el(s).innerText();
    const lang=()=>el('html').getAttribute('lang');
    const shot=async name=>{
      if (shots) {
        await page.mouse.move(4,4);
        await page.screenshot({path:path.join(shots,name+'.png'),animations:'disabled'});
      }
    };
    const download=async id=>{
      const [dl]=await Promise.all([page.waitForEvent('download'),click(id)]);
      return fs.readFileSync(await dl.path(),'utf8');
    };
    const layout=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await page.goto(pathToFileURL(file).href);
    await el('#preview').waitFor();
    assert.equal(await lang(),'en');
    assert.equal(await page.evaluate(()=>localStorage.length),0);
    assert.equal(await el('.pick').count(),2);
    assert.ok((await el('body').ariaSnapshot()).includes('Open Markdown'));
    await layout(); await shot('en');
    await click('#preview'); await el('#save').waitFor(); await shot('action');
    const md=await download('#save'), map=JSON.parse(await download('#map'));
    assert.equal(map.removed,2); assert.ok(md.includes('[^1]'));
    assert.equal(md,await el('#revised').inputValue());
    await click('#back'); await el('.pick').first().uncheck();
    await click('#zh'); assert.equal(await lang(),'zh-CN');
    assert.equal(await el('.pick').first().isChecked(),false);
    await click('#issues');
    assert.ok((await txt('#list')).includes('未引用'));
    await page.reload(); assert.equal(await lang(),'zh-CN');
    await click('#en'); assert.equal(await lang(),'en');
    await el('#open').focus();
    await page.keyboard.press('Alt+/');
    await el('#query').fill('help'); await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'help');
    await page.keyboard.press('Alt+/'); await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'help');
    await click('#help'); await page.keyboard.press('Escape');
    await click('#new'); await el('#source').fill('text only');
    await click('#review'); await el('#paper').waitFor(); assert.match(await txt('#list'),/No matches|No footnotes/);
    await click('#edit');
    const user='A[^p] B[^q] `[^z]`\n[^p]: <img src=x onerror=alert(1)>\n[^q]: <img src=x onerror=alert(1)>\n[^h]: 首\n[^h]: 尾';
    await el('#source').fill(user); await click('#zh');
    assert.equal(await el('#source').inputValue(),user);
    await click('#review'); await el('#paper').waitFor(); assert.equal(await el('img').count(),0);
    assert.equal(await el('.pick').first().isChecked(),false);
    await el('.pick').first().check();
    await click('#issues');assert.match(await txt('#list'),/重名异文/);
    await click('#en'); await click('#matches'); await click('#renumber');
    await click('#preview');
    assert.equal(await el('#revised').inputValue(),user.replace('[^q]','[^p]').replace('[^q]: <img src=x onerror=alert(1)>\n',''));
    await click('#back'); await click('#renumber'); await click('#preview');
    assert.equal(await download('#save'),user.replace('[^p]','[^1]').replace('[^q]','[^1]').replace('[^p]:','[^1]:').replace('[^q]: <img src=x onerror=alert(1)>\n',''));
    await click('#back'); await click('#edit');assert.equal(await el('#source').inputValue(),user);
    await click('#review'); await el('#paper').waitFor();
    const load=async buffer=>el('#file').setInputFiles({name:'近岸研究 '.repeat(15)+'.md',mimeType:'text/markdown',buffer});
    await load(Buffer.from([255,255]));
    await el('#notice').filter({hasText:'UTF-8'}).waitFor();
    await el('#noticeClose').click();
    await load(Buffer.from('\uFEFF[^a] [^b] [^1]\r\n[^a]: 波\r\n    潮\r\n[^b]: 波\r\n    潮\r\n'));
    await click('#replace');
    await el('.pick').first().check();
    await click('#issues'); assert.match(await txt('#list'),/Missing/);
    await click('#preview');
    assert.equal(await download('#save'),'\uFEFF[^2] [^2] [^1]\r\n[^2]: 波\r\n    潮\r\n');
    await layout();
    await click('#back');
    const zhDraft=[
      '# 退潮后的滩涂调查','',
      '清晨，水线退到第一排木桩以外。[^潮位]',
      '靠近潮沟的泥面上留下了成排足迹。[^样方]',
      '九点，调查组从同一处水尺复测潮位。[^早潮]',
      '北岸的第二次观测尚未录入记录表。[^补测]','',
      '[^潮位]: 东侧水尺，零点以码头基准面为准。',
      '[^样方]: 北岸样方，边长两米。',
      '[^早潮]: 东侧水尺，零点以码头基准面为准。',
      '[^样方]: 南岸样方，边长一米。',
      '[^风向]: 东北风，阵风较弱。'
    ].join('\n');
    await el('#file').setInputFiles({name:'滩涂调查手记.md',mimeType:'text/markdown',buffer:Buffer.from(zhDraft)});
    await click('#replace'); await click('#zh'); await click('#issues');
    assert.equal(await el('.issue').count(),3);
    await el('.issue').filter({hasText:'重名异文'}).locator('button').first().click();
    assert.equal(await el('.focus').getAttribute('id'),'line9');
    await shot('zh');
    await click('#edit');
    assert.equal(await el('#source').evaluate(e=>e.value.substring(e.selectionStart,e.selectionEnd)),zhDraft.split('\n')[8]);
    await click('#review'); await el('#paper').waitFor(); await click('#en');
    await click('#new');await click('#cancel');
    assert.equal(await txt('#filename'),'滩涂调查手记.md');
    await page.setViewportSize({width:1000,height:720});await layout();
    await click('#zh');await layout();
    await page.evaluate(()=>document.documentElement.style.zoom='1.35');
    await layout();
    await page.evaluate(()=>localStorage.setItem('LXNoteCaladium.language','xx'));
    await page.reload();assert.equal(await lang(),'en');
    await page.addInitScript(()=>{Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked');}});});
    await page.reload(); assert.equal(await lang(),'en');
    await click('#zh');assert.equal(await lang(),'zh-CN');
    await page.reload();assert.equal(await lang(),'en');
    await page.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
    await layout();
    assert.deepEqual(external,[]); assert.deepEqual(errors,[]);
    console.log(JSON.stringify({channel,version:browser.version(),external,errors,checks:'sample, both downloads, editor, import, invalid UTF-8, code, issues, locale, persistence, blocked storage, zoom, keyboard'}));
  } finally { await browser.close(); }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
