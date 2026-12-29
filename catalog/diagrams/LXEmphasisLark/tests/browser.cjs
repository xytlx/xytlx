'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const [, ,html,channel]=process.argv;
a.ok(path.isAbsolute(html) && fs.existsSync(html),'Provide the built HTML path');
a.ok(['msedge','chrome'].includes(channel));
async function main(){
  const browser=await chromium.launch({channel,headless:true,timeout:90000});
  try {
    const context=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900}});
    const page=await context.newPage(), errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('Network request')});
    page.setDefaultTimeout(30000);
    const loc=s=>page.locator(s), click=s=>loc(s).click();
    const language=()=>loc('html').getAttribute('lang');
    const key='LXEmphasisLark.language';
    const {render}=require('../adapter/core.cjs');
    async function download(id){
      const [d]=await Promise.all([page.waitForEvent('download'),click(id)]);
      const bytes=fs.readFileSync(await d.path(),'utf8');
      await d.delete();
      return bytes;
    }
    const load=content=>loc('#file').setInputFiles({
      name:'标注 文件.json',mimeType:'application/json',buffer:Buffer.from(content)
    });
    const fits=async()=>a.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    async function checkPreview(name){
      const regions=page.getByRole('region',{name,exact:true});
      a.deepEqual(await regions.evaluateAll(els=>els.map(e=>e.id)),['stage'],
        'The scrollable preview must own its unique localized region name');
      a.equal(await loc('.live').innerText(),name);
      await loc('#paper').focus();
      await page.keyboard.press('Tab');
      a.equal(await page.evaluate(()=>document.activeElement.id),'stage');
      a.ok(await loc('#stage').evaluate(el=>el.matches(':focus-visible') && getComputedStyle(el).outlineStyle!=='none'));
      await page.keyboard.press('Shift+Tab');
      a.equal(await page.evaluate(()=>document.activeElement.id),'paper');
    }
    await page.goto(pathToFileURL(html).href);
    a.equal(await loc('html').getAttribute('lang'),'en');
    a.ok(await loc('#sheet svg text').count()>3);
    a.ok(await loc('#sheet text').evaluateAll(rows=>rows.every(e=>e.getNumberOfChars()===e.textContent.length)),
      'SVG must preserve spaces on both sides of a highlight');
    a.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);
    a.equal(await loc('button:visible').evaluateAll(els=>els.filter(e=>!e.textContent.trim()&&!e.getAttribute('aria-label')).length),0);
    await fits();
    await checkPreview('Live preview');
    await loc('#source').focus();
    await page.keyboard.press('Alt+/');await loc('#query').fill('export');
    await page.keyboard.press('Enter');a.equal(await page.evaluate(()=>document.activeElement.id),'export');
    await page.keyboard.press('Alt+/');await page.keyboard.press('Escape');
    a.equal(await page.evaluate(()=>document.activeElement.id),'export');
    await click('#newDoc');
    a.equal(await loc('#source').inputValue(),'');
    a.ok(await loc('#export').isDisabled());
    const raw='Cloud 云层 Cloud and light <script>&';
    await loc('#source').fill(raw);
    await click('#add');await loc('#phrase').fill('cloud');a.ok(await loc('#apply').isDisabled());
    await page.keyboard.press('Escape');
    await click('#add');await loc('#phrase').fill('Cloud');await loc('#nth').fill('2');
    await click('#apply');a.equal(await loc('#sheet svg rect[data-mark]').count(),1);
    await loc('#source').evaluate(el=>el.setSelectionRange(6,12));await click('#selection');
    a.equal(await loc('#from').inputValue(),'7');a.equal(await loc('#to').inputValue(),'12');
    await click('#apply');
    await loc('.edit').nth(1).click();await loc('#to').fill('14');await click('#apply');
    await loc('#width').fill('240');await page.keyboard.press('Tab');
    await loc('#paper').selectOption('clear');
    a.ok(await loc('#sheet svg text').count()>3);
    await click('#lang');a.equal(await loc('html').getAttribute('lang'),'zh-CN');
    await checkPreview('实时预览');
    a.equal(await loc('#source').inputValue(),raw);
    await fits();
    const json=await download('#save'), project=JSON.parse(json);
    a.equal(project.width,240);a.equal(project.marks[0].occurrence,2);
    a.equal(project.marks[1].start,7);a.equal(project.marks[1].end,14);
    const svg=await download('#export');
    a.equal(svg,render(project).svg);a.ok(!svg.includes('<script>'));
    a.ok(await page.evaluate(s=>!new DOMParser().parseFromString(s,'image/svg+xml').querySelector('parsererror'),svg));
    await click('#newDoc');await page.keyboard.press('Escape');
    a.equal(await loc('#source').inputValue(),raw);
    await load('{"text":');
    await loc('#status').filter({hasText:'请检查'}).waitFor();
    a.equal(await loc('#source').inputValue(),raw);
    await loc('.remove').first().click();await click('#undo');
    a.equal(await loc('.edit').count(),2);await click('#redo');a.equal(await loc('.edit').count(),1);
    await load(json);await click('#yes');
    a.equal(await download('#export'),svg);
    await page.reload();a.equal(await language(),'zh-CN');
    await click('#lang');a.equal(await language(),'en');
    await page.evaluate(k=>localStorage.setItem(k,'unknown'),key);
    await page.reload();a.equal(await language(),'en');
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('disabled')}}));
    await page.reload();await click('#lang');a.equal(await language(),'zh-CN');
    await click('#lang');a.equal(await language(),'en');
    await page.emulateMedia({colorScheme:'dark'});
    await page.setViewportSize({width:1024,height:690});await fits();
    await click('#newDoc');await loc('#source').fill('long'.repeat(125));
    await loc('#source').selectText();await click('#selection');await click('#apply');
    a.ok(await loc('#sheet svg rect[data-mark]').count()>5);
    await checkPreview('Live preview');
    await page.keyboard.press('Tab');
    a.ok(await loc('#stage').evaluate(el=>el.scrollHeight>el.clientHeight));
    await page.keyboard.press('PageDown');
    await page.waitForFunction(()=>document.getElementById('stage').scrollTop>0);
    await page.keyboard.press('Tab');
    a.equal(await page.evaluate(()=>document.activeElement.id),'minus');
    await page.setViewportSize({width:720,height:520});await fits();
    await click('#help');await page.keyboard.press('Escape');
    a.deepEqual(errors,[]);
    console.log(channel,browser.version(),'PASS');
  } finally {await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
