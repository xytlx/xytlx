'use strict';
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {image,png,result}=require('./fixtures.cjs');
const {crc32}=require('node:zlib');
function checkZip(zip) {
  const parts={};
  let p=0;
  while(zip.readUInt32LE(p)===0x04034b50) {
    const len=zip.readUInt32LE(p+18), nameLength=zip.readUInt16LE(p+26);
    const key=zip.toString('ascii',p+30,p+30+nameLength);
    const start=p+30+nameLength+zip.readUInt16LE(p+28);
    const bytes=zip.subarray(start,start+len);
    assert.equal(crc32(bytes),zip.readUInt32LE(p+14));
    assert.equal(zip.readUInt16LE(p+8),0);
    parts[key]=bytes; p=start+len;
  }
  assert.equal(zip.readUInt32LE(zip.length-6),p);
  for (const name of Object.keys(parts)) {
    assert.equal(zip.readUInt32LE(p),0x02014b50);
    const length=zip.readUInt16LE(p+28);
    assert.equal(zip.toString('ascii',p+46,p+46+length),name);
    const entry=zip.readUInt32LE(p+42);
    assert.equal(zip.readUInt32LE(entry),0x04034b50);
    assert.equal(zip.readUInt32LE(entry+14),crc32(parts[name]));
    p+=46+length;
  }
  assert.equal(p,zip.length-22);
  return parts;
}
const [file,channel]=process.argv.slice(2);
assert.ok(path.isAbsolute(file) && fs.existsSync(file),'Supply an existing absolute HTML file');
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch({channel,headless:true,timeout:90000});
  try {
    const ctx=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900}});
    const page=await ctx.newPage(), errors=[];
    page.setDefaultTimeout(45000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{ if(/^https?:/i.test(r.url())) errors.push('unexpected network'); });
    page.on('console',m=>{ if(m.type()==='error') errors.push(m.text().slice(0,110)); });
    const click=id=>page.locator('#'+id).click();
    const ready=()=>page.waitForSelector('#strip button');
    const shot=async key=>{
      if (!process.env.DUNLIN_SHOTS) return;
      await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
      await page.screenshot({path:path.join(process.env.DUNLIN_SHOTS,key+'.png')});
    };
    const download=async id=>{
      const event=page.waitForEvent('download');
      await click(id);
      return fs.readFileSync(await (await event).path());
    };
    const lang=async l=>assert.equal(await page.locator('html').getAttribute('lang'),l);
    const noScroll=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await page.goto(pathToFileURL(file).href);
    await ready(); await lang('en'); await noScroll();
    assert.equal(await page.locator('#strip button').count(),5);
    await shot('en');
    await click('next');
    await click('zoomIn');
    assert.ok((await download('save')).length>500);
    await shot('action');
    await click('fit');
    await page.keyboard.press('ArrowRight');
    await click('language');
    await lang('zh-CN');
    await page.locator('#filename').filter({hasText:'003'}).waitFor();
    await shot('zh');
    await click('expand');
    await page.keyboard.press('Escape');
    assert.ok(!await page.locator('#viewer').evaluate(el=>el.classList.contains('expanded')));
    const zip=await download('all');
    assert.equal(zip.readUInt32LE(0),0x04034b50);
    assert.equal(zip.readUInt16LE(zip.length-12),6);
    assert.ok(zip.includes(Buffer.from('manifest.json')));
    checkZip(zip);
    await page.reload(); await ready(); await lang('zh-CN'); await click('language');
    await click('help'); await page.keyboard.press('Escape');
    await page.keyboard.press('Alt+/'); await page.fill('#query','save image');
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'save');
    await page.keyboard.press('Alt+/'); await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'save');
    await click('clear');
    assert.equal(await page.locator('#strip button').count(),0);
    const mixed=[JSON.stringify(result(image('broken'),{type:'text',text:'<script>'},image())), 'bad json',
      JSON.stringify(result(image('PHN2Zy8+','image/svg+xml'),image(png(2,3).toString('base64'))))].join('\n');
    await click('paste'); await page.fill('#input',mixed); await click('editorLang');
    assert.equal(await page.inputValue('#input'),mixed);
    await click('extract'); await ready();
    const report=JSON.parse(await download('manifest'));
    assert.deepEqual(report.images.map(x=>[x.index,x.block,x.line]),[[2,3,1],[4,2,3]]);
    assert.deepEqual(report.issues.map(x=>x.code),['base64','json','type']);
    assert.deepEqual(await download('save'),png());
    const parts=checkZip(await download('all'));
    assert.deepEqual(parts['image-002.png'],png());
    assert.deepEqual(parts['image-004.png'],png(2,3));
    assert.deepEqual(JSON.parse(parts['manifest.json']),report);
    await click('issues'); await page.keyboard.press('Escape');
    await click('paste'); await page.fill('#input','{broken'); await click('extract');
    await page.waitForSelector('#empty');
    assert.equal(await page.isDisabled('#save'),true);
    await click('paste'); assert.equal(await page.inputValue('#input'),'{broken');
    await page.keyboard.press('Escape');
    const blocks=await page.evaluate(()=>{
      const c=document.createElement('canvas'); c.width=22; c.height=19;
      const g=c.getContext('2d'); g.fillStyle='#2745ab'; g.fillRect(0,0,22,19);
      return ['image/jpeg','image/webp','image/png'].map(mimeType=>({type:'image',mimeType,data:c.toDataURL(mimeType).split(',')[1]}));
    });
    await page.setInputFiles('#file',{name:'本地 图像.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(result(...blocks)))});
    await ready();
    const report2=JSON.parse(await download('manifest'));
    assert.deepEqual(report2.images.map(x=>x.mimeType),blocks.map(x=>x.mimeType));
    assert.deepEqual(await download('save'),Buffer.from(blocks[0].data,'base64'));
    await page.setInputFiles('#file',{name:'输入.jsonl',mimeType:'text/plain',buffer:Buffer.alloc(16*1024*1024+1)});
    await page.locator('#reason').filter({hasText:'16 MiB'}).waitFor();
    assert.equal(await page.isDisabled('#save'),true);
    await page.setInputFiles('#file',{name:'再试.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(result(image())))});
    await ready();
    assert.deepEqual(await download('save'),png());
    await page.setViewportSize({width:1024,height:768}); await noScroll();
    await page.evaluate(()=>document.body.style.zoom='150%'); await noScroll();
    await page.evaluate(()=>localStorage.setItem('dunlin.lang','unsupported'));
    await page.reload(); await ready(); await lang('en');
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('disabled');}}));
    await page.reload(); await ready(); await lang('en'); await click('language'); await lang('zh-CN');
    await click('sample'); await ready();
    assert.deepEqual(errors,[]);
    console.log('PASS',channel,browser.version(),process.platform,require('node:os').release(),'offline / locales / import / preview / downloads / keyboard / recovery');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e); process.exitCode=1;});
