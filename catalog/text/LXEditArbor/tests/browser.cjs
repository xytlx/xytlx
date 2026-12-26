'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {inflateRawSync}=require('node:zlib');
const {crc32}=require('node:zlib');

const [, ,target,channel]=process.argv;
assert.ok(target && fs.existsSync(target) && ['msedge','chrome'].includes(channel),
  'Usage: node tests/browser.cjs <application.html> <msedge|chrome>');
const url=pathToFileURL(path.resolve(target)).href;
const out=process.env.ARBOR_SCREENSHOTS;
const archive=process.env.ARBOR_BATCH;
let axe;
if(process.env.AXE_PATH)axe=fs.readFileSync(process.env.AXE_PATH,'utf8');
else {
  try {axe=require('axe-core').source;}
  catch(e) {
    if(e.code!=='MODULE_NOT_FOUND')throw e;
    console.log('SKIP axe checks. Provide axe-core or set AXE_PATH to axe.min.js.');
  }
}
const sample=(name,value)=>({name,mimeType:'text/plain',buffer:Buffer.from(value)});
const view=(width,height)=>({width,height});
function unzip(data) {
  const files=new Map();
  const count=data.readUInt16LE(data.length-12);
  let pos=data.readUInt32LE(data.length-6);
  for(let i=0;i<count;i++) {
    assert.equal(data.readUInt32LE(pos),0x02014b50);
    const offset=data.readUInt32LE(pos+42), n=data.readUInt16LE(pos+28);
    const name=data.subarray(pos+46,pos+46+n).toString();
    const begin=offset+30+data.readUInt16LE(offset+26)+data.readUInt16LE(offset+28);
    let body=data.subarray(begin,begin+data.readUInt32LE(pos+20));
    if(data.readUInt16LE(pos+10)===8) body=inflateRawSync(body);
    assert.equal(crc32(body),data.readUInt32LE(pos+16));
    files.set(name,body.toString());pos+=46+n;
  }
  assert.equal(files.size,count);
  return files;
}

(async()=>{
  const browser=await chromium.launch({channel,headless:true});
  const errors=[],requests=[],audits=[];
  try {
    console.log(channel,browser.version(),process.platform);
    const context=await browser.newContext({offline:true,acceptDownloads:true,locale:'zh-CN',viewport:view(1440,900)});
    context.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
    const p=await context.newPage();
    p.setDefaultTimeout(5000);
    p.on('pageerror',e=>errors.push(e.message));
    const el=id=>p.locator('#'+id), click=id=>el(id).click(), press=k=>p.keyboard.press(k);
    const lang=async code=>assert.equal(await p.locator('html').getAttribute('lang'),code);
    const shot=async name=>{if(out)await p.screenshot({path:path.join(out,name+'.png'),animations:'disabled'});};
    const scan=async name=>{
      if(!axe)return;
      if(!await p.evaluate(()=>!!window.axe))await p.evaluate(axe);
      const v=await p.evaluate(async()=> (await window.axe.run(document)).violations.map(x=>
        [x.id,x.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]));
      console.log(name,JSON.stringify(v));audits.push(...v);
    };
    const fit=async()=>{
      const bad=await p.evaluate(()=>{
        const bad=[];
        if(document.documentElement.scrollWidth>innerWidth+1)bad.push('page');
        for(const b of document.querySelectorAll('button:not(.change):not(.inline),header,main,.paper,.rail,.bar,dialog[open]')){
          if(!b.clientWidth)continue;
          const r=b.getBoundingClientRect();
          if(r.left< -1||r.right>innerWidth+1||b.scrollWidth>b.clientWidth+2)bad.push([b.id||b.className,b.scrollWidth,b.clientWidth]);
        }
        return bad;
      });assert.deepEqual(bad,[]);
    };
    const download=async id=>{
      const [f]=await Promise.all([p.waitForEvent('download'),click(id)]);
      return {name:f.suggestedFilename(),bytes:fs.readFileSync(await f.path())};
    };
    await p.goto(url); await lang('en');assert.match(await p.title(),/LXEditArbor/);
    assert.equal(await p.evaluate(()=>navigator.onLine),false);
    assert.ok(await p.locator('.change').count()>=5);
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    await fit(); await shot('en');await scan('en');
    assert.ok(await p.locator('.inline.add').first().evaluate(b=>{
      const n=b.querySelector('sup'), text=b.querySelector('ins');
      return n.getBoundingClientRect().top < text.getBoundingClientRect().bottom;
    }),'Insertion number should stay with the word');
    await p.locator('.inline.note').focus();await press('Enter');
    assert.equal(await p.locator('.change[aria-current=true]').getAttribute('data-index'),'4');
    await p.locator('.change').first().click();
    await click('export');assert.ok(await el('clean').isDisabled());
    assert.ok(JSON.parse((await download('log')).bytes).changes.every(c=>c.decision==='pending'));
    await press('Escape');
    await el('accept').focus();await press('Enter');
    await click('reject');await press('Control+z');await press('Control+Shift+z');
    assert.equal(await p.locator('.change.accept').count(),1);
    assert.equal(await p.locator('.change.reject').count(),1);
    await click('next');await click('accept');await click('accept');
    await p.mouse.move(2,2);await shot('action');
    const chosen=await p.locator('.change[aria-current=true]').getAttribute('data-index');
    await click('zh'); await lang('zh-CN');
    assert.equal(await p.locator('.change[aria-current=true]').getAttribute('data-index'),chosen);
    assert.equal(await p.locator('.change.accept').count(),3);
    await p.mouse.move(2,2); await shot('zh');await scan('zh');await fit();
    const reopened=await context.newPage();await reopened.goto(url);
    assert.equal(await reopened.locator('html').getAttribute('lang'),'zh-CN');await reopened.close();
    await p.reload();await lang('zh-CN');await click('en');await p.reload();await lang('en');
    await p.evaluate(()=>localStorage.setItem('LXEditArbor.language','invalid'));
    await p.reload();await lang('en');
    await click('guide');await scan('guide');await press('Escape');
    for(let i=0;i<7;i++)await click('accept');
    await click('export');
    const finished=(await download('clean')).bytes.toString();
    assert.match(finished,/By dusk,/);assert.match(finished,/yellow lights/);
    assert.ok(!finished.includes('almost exactly')&&!finished.includes('Keep this detail.'));
    await press('Escape');await p.reload();
    for (const [width,height] of [[1280,800],[960,680],[720,500]]) {
      await p.setViewportSize(view(width,height));await fit();await click('zh');await fit();
      await click('en');await shot('width-'+width);
    }
    await click('paste');await scan('paste');await el('text').fill('A{++B++}{--C--}');
    await press('Escape');await click('zh');await click('paste');
    assert.equal(await el('text').inputValue(),'A{++B++}{--C--}');await click('start');await click('en');
    await press('Alt+ArrowRight');await press('Alt+r');await press('Alt+a');
    await fit();await click('export');await fit();
    assert.equal((await download('clean')).bytes.toString(),'ABC');
    assert.equal(JSON.parse((await download('log')).bytes).changes[1].decision,'reject');
    await press('Escape');await click('undo');await click('redo');
    await click('remove');await press('Escape');await click('remove');await click('confirm');
    await scan('empty');await click('example');
    await el('files').setInputFiles(sample('excess.md','\n'.repeat(10001)));
    await el('error').waitFor({state:'visible'});await click('dismiss');
    const original='\uFEFFone\r\n{~~two\r\nlines~>两行~~}\r\n`{++code++}`\r\n{==a{--b--}c==}';
    const second='{>>comment<<}<img src=x onerror=alert(1)>{++yes++}{--unfinished';
    const inputs=[sample('稿.md',original),sample('稿.md',second)];
    await el('files').setInputFiles(inputs);
    await p.waitForSelector('#docs option:nth-child(2)',{state:'attached'});
    await fit(); await click('warnings');await scan('warning');await p.locator('.issue').first().click();
    assert.ok(await el('warn0').evaluate(e=>e===document.activeElement));
    await click('raw');assert.match(await el('sheet').innerText(),/\{~~two/);await click('raw');
    await click('zh');await scan('zh narrow');await click('detail');
    assert.ok((await el('body').innerText()).includes('两行'));await press('Escape');
    await click('accept');await click('export');
    assert.ok(await el('batch').isDisabled());await press('Escape');
    await el('docs').selectOption('1');await click('reject');await click('accept');await click('en');
    assert.equal(await p.locator('#sheet img').count(),0);
    await click('export');await fit();await scan('export');
    const z=await download('batch');assert.match(z.name,/\.zip$/);
    if(archive) fs.writeFileSync(archive,z.bytes);
    const files=unzip(z.bytes);
    assert.equal(files.size,4);assert.equal(files.get('稿.clean.md'),original.replace('{~~two\r\nlines~>两行~~}','两行'));
    assert.equal(files.get('稿-2.clean.md'),'<img src=x onerror=alert(1)>yes{--unfinished');
    assert.equal(JSON.parse(files.get('稿-2.review.json')).warnings.length,1);
    assert.equal(JSON.parse(files.get('稿.review.json')).changes[0].raw,'{~~two\r\nlines~>两行~~}');
    assert.equal(inputs[0].buffer.toString(),original);
    await press('Escape');
    await el('files').setInputFiles([sample('ok.md','ok'),sample('bad.md',[255,253])]);
    await el('error').waitFor({state:'visible'});assert.equal(await el('docs').locator('option').count(),2);
    await click('dismiss');
    await el('files').setInputFiles(sample('x'.repeat(125)+'.txt',''));
    await p.waitForSelector('#docs option:nth-child(3)',{state:'attached'});await fit();
    await click('export');assert.equal((await download('clean')).bytes.length,0);await press('Escape');
    await el('files').setInputFiles(sample('long.md','{++'+'文'.repeat(500)+'++}\n'+'line\n'.repeat(50)+'{--tail--}'));
    await p.waitForSelector('#docs option:nth-child(4)',{state:'attached'});await fit();
    await click('accept');assert.ok(await el('sheet').evaluate(b=>b.scrollTop>0));
    await click('zh');await fit();await click('reject');
    await click('export');await fit();assert.equal((await download('clean')).bytes.toString(),'文'.repeat(500)+'\n'+'line\n'.repeat(50)+'tail');
    await press('Escape');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('denied');}}));
    await p.reload();await lang('en');await click('zh');await lang('zh-CN');await click('accept');await fit();
    await p.reload();await lang('en');
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);assert.deepEqual(audits,[]);
    console.log('PASS offline review, language, keyboard, exports, edge cases, viewport checks'+(axe?', axe':''));
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
