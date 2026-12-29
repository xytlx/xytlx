'use strict';
// Run with a local HTML path and an installed desktop browser channel.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const html=path.resolve(process.argv[2]||path.join(__dirname,'../LXRefBrambling.html'));
const channel=process.argv[3]||'chrome';
// Check the colors resolved by the browser, not a particular palette variable.
function luminance(color){
  const rgb=/^rgb\((\d+), (\d+), (\d+)\)$/.exec(color);
  assert.ok(rgb,'Expected opaque sRGB, got '+color);
  const [r,g,b]=rgb.slice(1).map(x=>Number(x)/255)
    .map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4);
  return 0.2126*r+0.7152*g+0.0722*b;
}
async function contrastCheck(page,theme){
  const pairs=await page.evaluate(()=>{
    const numbers=document.querySelector('#numbers'),filter=document.querySelector('#filter');
    const lines=getComputedStyle(numbers);
    return {
      theme:getComputedStyle(document.documentElement).colorScheme,
      visible:numbers.clientWidth>0 && numbers.textContent.trim().length>0 && filter.clientWidth>0,
      colors:[
        ['#numbers',lines.color,lines.backgroundColor],
        ['#filter::placeholder',getComputedStyle(filter,'::placeholder').color,getComputedStyle(filter).backgroundColor]
      ]
    };
  });
  assert.equal(pairs.theme,theme);
  assert.ok(pairs.visible,'Expected visible line numbers and search box');
  for(const [name,fg,bg] of pairs.colors){
    const a=luminance(fg),b=luminance(bg);
    const ratio=(Math.max(a,b)+0.05)/(Math.min(a,b)+0.05);
    assert.ok(ratio>=4.5,theme+' '+name+' contrast '+ratio.toFixed(3)+':1 is below 4.5:1');
  }
}

async function run(){
  assert.ok(fs.existsSync(html),'build the offline HTML first');
  assert.ok(['msedge','chrome'].includes(channel));
  const browser=await chromium.launch({channel,headless:true,timeout:120000});
  try {
    const ctx=await browser.newContext({locale:'zh-CN',viewport:{width:1440,height:900},offline:true});
    const page=await ctx.newPage(),errors=[],net=[];
    page.setDefaultTimeout(60000);
    page.on('pageerror',e=>errors.push(String(e)));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    page.on('request',r=>{if(/^https?:/.test(r.url()))net.push(r.url());});
    const el=id=>page.locator('#'+id), click=id=>el(id).click();
    const lang=()=>page.locator('html').getAttribute('lang');
    const source=()=>el('source').inputValue();
    const size=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
    const capture=async name=>{
      if(process.env.CAPTURE_DIR){
        await page.mouse.move(2,2);
        await page.screenshot({path:path.join(process.env.CAPTURE_DIR,name+'.png')});
      }
    };
    const save=async id=>{
      const waiting=page.waitForEvent('download');await click(id);
      const file=await waiting;
      const bytes=fs.readFileSync(await file.path());
      await file.delete();
      return bytes.toString('utf8');
    };
    await page.goto(pathToFileURL(html).href);
    assert.equal(await lang(),'en');
    const sample=await source();
    assert.ok(sample.includes('{#fig:'));
    await page.waitForSelector('.entry');
    assert.ok(await size());
    await contrastCheck(page,'light');
    await capture('en');
    await click('theme');await contrastCheck(page,'dark');await click('theme');
    for(const role of ['button','textbox','searchbox']){
      const controls=page.getByRole(role);
      assert.equal(await controls.count(),await page.getByRole(role,{name:/\S/}).count());
    }
    await page.locator('.backlinks').nth(1).click();
    await page.locator('.uses button').last().click();
    assert.equal(await el('source').evaluate(x=>x.value.slice(x.selectionStart,x.selectionEnd)),'[@fig:map]');
    assert.ok(await el('source').evaluate(x=>x.scrollTop>0));
    await page.locator('.backlinks').nth(1).click();
    await el('source').press('Control+Home');
    await click('outputTab');
    assert.match(await el('output').inputValue(),/\[Figure 1\]\(#fig-/);
    await capture('action');
    await click('indexTab');
    await click('zh');
    assert.equal(await lang(),'zh-CN');
    assert.equal(await source(),sample);
    await page.locator('.backlinks').first().click();
    await contrastCheck(page,'light');
    await capture('zh');
    await click('theme');await contrastCheck(page,'dark');await click('theme');
    await page.reload();assert.equal(await lang(),'zh-CN');
    await click('en');assert.equal(await lang(),'en');
    await click('fresh');assert.equal(await source(),'');
    await el('source').fill('## Notes\n\nSalt cover');
    await el('source').press('Control+End');
    await click('anchor');await el('kind').selectOption('fig');await el('key').fill('salt');await click('addMark');
    assert.ok((await source()).endsWith('Salt cover {#fig:salt}'));
    await el('source').press('Control+Home');
    await click('cite');await click('addCite');
    assert.ok((await source()).startsWith('[@fig:salt]'));
    await click('fresh');await click('cancelReplace');assert.ok((await source()).includes('salt'));
    const doc='See [@fig:a] and [@tbl:x].\nA {#fig:a}\nB {#fig:a}\n`[@fig:y]`\n[orig](#manual)';
    await el('source').fill(doc);
    await click('issuesTab');await page.waitForSelector('.issue');
    assert.equal(await page.locator('.issue').count(),4);
    await page.locator('.issue').nth(1).click();
    const selected=()=>el('source').evaluate(x=>x.value.slice(x.selectionStart,x.selectionEnd));
    assert.equal(await selected(),'[@tbl:x]');
    await click('zh');assert.equal(await source(),doc);
    assert.equal(await selected(),'[@tbl:x]');
    await click('en');
    const fixed=doc.replace('B {#fig:a}','B {#tbl:x}');
    await el('source').fill(fixed);await click('indexTab');await page.waitForSelector('.entry');
    await el('filter').fill('tbl:x');assert.equal(await page.locator('.entry').count(),1);
    await page.locator('.entry').first().click();assert.equal(await selected(),'{#tbl:x}');
    await el('source').press('Alt+/');await el('query').fill('open');await el('query').press('Enter');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'open');
    await page.keyboard.press('Alt+/');await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'open');
    await click('outputTab');await el('labels').selectOption('zh-CN');
    const compiled=await el('output').inputValue();
    assert.ok(compiled.startsWith('See [图 1](#fig-a) and [表 1](#tbl-x).'));
    assert.ok(compiled.endsWith('`[@fig:y]`\n[orig](#manual)'));
    assert.equal(await source(),fixed);
    await click('export');assert.equal(await save('saveMd'),compiled);
    await click('export');assert.equal(JSON.parse(await save('saveIndex')).definitions[0].key,'fig:a');
    await click('export');assert.equal(await save('saveSource'),fixed);
    await el('file').setInputFiles({name:'bad.md',mimeType:'text/plain',buffer:Buffer.from([255,253])});
    await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('UTF-8'));
    assert.equal(await source(),fixed);
    const raw='见[@sec:页]\r\n## 页 {#sec:页}\r\n<script>throw 1</script>\r\n<img src="https://example.org/p">\r\n';
    await el('file').setInputFiles({name:'长 文'.repeat(35)+'.md',mimeType:'text/plain',buffer:Buffer.from(raw)});
    await click('replace');await page.waitForFunction(()=>document.querySelector('#source').value.startsWith('见'));
    await click('export');assert.equal(await save('saveSource'),raw);
    assert.equal(await page.locator('img').count(),0);
    const mixed='\uFEFFSee [@fig:x]\r\nFirst\nMap {#fig:x}\rLast';
    await el('file').setInputFiles({name:'mixed.md',mimeType:'text/plain',buffer:Buffer.from(mixed)});
    await page.waitForFunction(()=>document.querySelector('#filename').textContent==='mixed.md');
    await click('export');assert.equal(await save('saveSource'),mixed);
    await click('export');const idx=JSON.parse(await save('saveIndex'));
    const def=idx.definitions[0],ref=idx.references[0];
    assert.equal(mixed.slice(def.start,def.end),'{#fig:x}');assert.equal(mixed.slice(ref.start,ref.end),'[@fig:x]');
    await click('export');const numbered=await save('saveMd');
    assert.match(numbered,/^\uFEFFSee \[图 1\]\(#fig-x\)\r\nFirst\n/);
    await click('wrap');await page.locator('.entry').first().click();
    assert.equal(await selected(),'{#fig:x}');await click('wrap');
    await click('theme');await click('help');await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'help');
    await el('source').fill('[@fig:b]\nFirst {#fig:a}\nSecond {#fig:b}');
    await click('outputTab');assert.ok((await el('output').inputValue()).startsWith('[图 2](#fig-b)'));
    await el('source').fill('[@fig:b]\nSecond {#fig:b}\nFirst {#fig:a}');
    assert.ok((await el('output').inputValue()).startsWith('[图 1](#fig-b)'));
    await page.evaluate(()=>document.body.style.zoom='2');
    assert.ok(await size());
    await page.evaluate(()=>document.body.style.zoom='');
    const longText='Long paragraph.\n'.repeat(3300)+'Plot {#fig:last}\n[@fig:last]';
    await el('source').fill(longText,{timeout:120000});
    await click('indexTab');await page.waitForSelector('.entry');
    assert.equal(await source(),longText);
    await el('file').setInputFiles({name:'long.md',mimeType:'text/plain',buffer:Buffer.from(longText)});
    await click('replace');await page.waitForFunction(()=>document.querySelector('#filename').textContent==='long.md');
    await page.locator('.entry').first().click();
    assert.equal(await selected(),'{#fig:last}');
    assert.ok(await el('source').evaluate(x=>x.scrollTop>x.clientHeight));
    await page.setViewportSize({width:1024,height:680});assert.ok(await size());
    await page.setViewportSize({width:800,height:600});assert.ok(await size());
    await page.setViewportSize({width:1440,height:900});
    await click('fresh');
    await el('source').fill('x'.repeat(500001),{timeout:120000});await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('500'));
    await el('source').fill('Map {#fig:m}\n[@fig:m]');await click('indexTab');await page.waitForSelector('.entry');
    await page.evaluate(()=>localStorage.setItem('lxrefbrambling.lang','invalid'));await page.reload();
    assert.equal(await lang(),'en');
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked');}}));
    await page.reload();assert.equal(await lang(),'en');await click('zh');assert.equal(await lang(),'zh-CN');
    await click('outputTab');assert.match(await el('output').inputValue(),/#fig-/);
    assert.deepEqual(net,[]);assert.deepEqual(errors,[]);
    console.log(JSON.stringify({channel,version:browser.version(),os:process.platform,locale:'zh-CN',offline:true,external:net.length,errors:errors.length,result:'PASS'}));
  }finally{await browser.close();}
}
run().catch(err=>{console.error(err.name,err.message.split('\n')[0].slice(0,220),err.stack?.split('\n').find(s=>s.includes('at run (')));process.exitCode=1;});
