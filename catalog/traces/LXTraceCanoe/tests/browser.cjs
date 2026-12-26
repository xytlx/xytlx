'use strict';
// Run against the actual self-contained HTML in a new, disconnected browser profile.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const [target,channel='msedge'] = process.argv.slice(2);
assert.ok(target && fs.statSync(target).isFile());
const url = pathToFileURL(target).href;
const shots = process.env.TRACE_SHOTS;
const axe = process.env.TRACE_AXE;
const request=(id,file,name='Read')=>JSON.stringify({type:'assistant',message:{role:'assistant',content:[
 {type:'thinking',thinking:'TEST_PRIVATE'},{type:'tool_use',id,name,input:{file_path:file,content:'TEST_PRIVATE'}}]}});
const answer=(id,err=false)=>JSON.stringify({type:'user',message:{role:'user',content:[
 {type:'tool_result',tool_use_id:id,is_error:err,content:err?'Permission denied':'TEST_PRIVATE'}]}});
const fixture=[answer('b'),request('a','src/FILE_CANARY.js'),request('b','test/FILE_CANARY.js'),answer('a',true),
 'bad TEST_PRIVATE',request('c','src/FILE_CANARY.js','Edit'),request('q','TEST_PRIVATE','Bash'),
 JSON.stringify({type:'user',message:{role:'user',content:[{type:'text',text:request('x','TEST_PRIVATE')}]}})].join('\n');

(async()=>{
 const browser=await chromium.launch({channel,headless:true});
 try {
   console.log(channel,browser.version());
   const ctx=await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:900}});
   const errors=[];
   ctx.on('page',page=>{
     page.on('pageerror',e=>errors.push(String(e)));
     // Downloads can open a browser-owned hub in a separate internal page.
     page.on('request',r=>{
       if(r.url()===url || /^(blob:|data:)/.test(r.url()))return;
       if(/^(edge|chrome):/.test(r.url()) && page.url()!==url)return;
       errors.push(r.url());
     });
   });
   let p=await ctx.newPage();
   const loc=s=>p.locator(s), click=s=>loc(s).click(), body=()=>loc('body').innerText();
   const lang=async l=>assert.equal(await loc('html').getAttribute('lang'),l);
   const capture=async name=>{if(shots) await p.screenshot({path:path.join(shots,name+'.png'),animations:'disabled'});};
   async function audit(where) {
     if(!axe)return;
     await p.evaluate(fs.readFileSync(axe,'utf8'));
     const failures=await p.evaluate(async()=> (await window.axe.run(document)).violations.map(v=>[
        v.id,v.nodes.slice(0,4).map(n=>[n.target,n.failureSummary])]));
     assert.deepEqual(failures,[],where+' '+JSON.stringify(failures));
     console.log('axe',where,'0 violations');
   }
   async function layout() {
     const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
     assert.ok(overflow<=1,'overflow '+overflow);
   }
   await p.goto(url);p.setDefaultTimeout(5000);
   await lang('en');assert.equal(await p.evaluate(()=>localStorage.length),0);
   assert.match(await body(),/File access trace/);
   assert.ok(await loc('.call').count()>=10);
   assert.match(await loc('main').ariaSnapshot(),/heading "File access trace"/);
   await layout(); await capture('en');await audit('first');
   await click('.dot.denied >> nth=0');
   assert.match(await loc('.detail').innerText(),/Request|Result/);
   await click('#reset');await click('.path >> nth=0');
   await loc('.call.denied').first().focus();await p.keyboard.press('Enter');
   assert.equal(await loc('.detail').count(),1);
   await p.setViewportSize({width:1440,height:990});
   await p.mouse.move(2,2);await p.evaluate(()=>scrollTo(0,0));await capture('action');
   const sel=await loc('.path[aria-pressed=true]').innerText();
   await click('#zh');await lang('zh-CN');
   assert.equal(await loc('.path[aria-pressed=true]').innerText(),sel);
   assert.equal(await loc('.detail').count(),1);
   await p.setViewportSize({width:1440,height:900});
   await click('#reset');await click('.call.patch >> nth=0');
   await p.mouse.move(2,2);await p.evaluate(()=>scrollTo(0,0));await capture('zh');await audit('zh-detail');
   assert.ok(await loc('.lanes span').evaluateAll(els=>els.every(e=>e.getClientRects().length===1 && e.clientHeight<30)),'lane labels must fit on one line');
   await click('#help');assert.match(await loc('dialog[open]').innerText(),/路径/);await p.keyboard.press('Escape');
   await p.close();p=await ctx.newPage();p.setDefaultTimeout(5000);await p.goto(url);
   await lang('zh-CN');await click('#en');await lang('en');
   await p.evaluate(()=>localStorage.setItem(localStorage.key(0),'fr'));
   await p.reload();await lang('en');
   await click('#clear');assert.equal(await loc('.call').count(),0);await click('#sample');
   await loc('#providers').selectOption('Codex');
   assert.equal(await loc('.call').count(),3);
   await click('#reset');
   for(const w of [960,1280,1440]) {
     await p.setViewportSize({width:w,height:900});
     for(const zoom of [1,1.25,2]) {
       await p.evaluate(z=>document.documentElement.style.zoom=z,zoom);
       await layout(); await click('#zh'); await layout();await click('#en');
     }
   }
   await p.evaluate(()=>document.documentElement.style.zoom=1);
   await click('#paste');await loc('#input').fill('broken TEST_PRIVATE');await audit('paste');
   await p.evaluate(()=>{
     const main=document.querySelector('main');
     new MutationObserver(entries=>{
       if(entries.some(e=>e.oldValue==='true')) window.observedBusy=true;
     }).observe(main,{attributeFilter:['aria-busy'],attributeOldValue:true});
   });
   await click('#analyze');
   await loc('main[aria-busy=false]').waitFor();
   assert.equal(await p.evaluate(()=>window.observedBusy),true);
   assert.ok(await loc('#inputError').innerText());assert.equal(await loc('#input').inputValue(),'broken TEST_PRIVATE');
   await loc('#input').fill(fixture);await click('#analyze');
   await loc('dialog[open]').waitFor({state:'hidden'});assert.equal(await loc('.call').count(),3);
   assert.doesNotMatch(await body(),/TEST_PRIVATE/);
   await loc('#search').fill('test/');assert.equal(await loc('.call').count(),1);
   await click('#zh');assert.equal(await loc('#search').inputValue(),'test/');
   await click('#en');await click('#reset');await loc('#outcomes').selectOption('denied');
   assert.equal(await loc('.call').count(),1);
   await click('#unknown');assert.equal(await loc('.call.unknown').count(),1);
   await click('#issues');assert.match(await loc('#rows').innerText(),/5/);
   await click('#reset');await click('#export');await audit('export');
   const pending=p.waitForEvent('download');await click('#save');
   const file=await pending;
   const raw=fs.readFileSync(await file.path(),'utf8');
   assert.doesNotMatch(raw,/CANARY|TEST_PRIVATE|src\/|test\//);
   assert.equal(JSON.parse(raw).calls.length,4);
   assert.equal(JSON.parse(raw).calls[2].files[0],'F001');
   const pick=async(name,buffer)=>{
     const choose=p.waitForEvent('filechooser');await click('#open');
     await (await choose).setFiles({name,mimeType:'application/octet-stream',buffer});
     await loc('main[aria-busy=true]').waitFor({state:'hidden'});
   };
   await pick('invalid.jsonl',Buffer.from([0xff,0xff,0]));
   assert.ok(await loc('#notice').innerText());assert.equal(await loc('.call').count(),3);
   await pick('wrong.txt',Buffer.from(fixture));
   assert.match(await loc('#notice').innerText(),/\.jsonl/);
   await pick('sample.jsonl',Buffer.from(request('x','<img src=x onerror=alert(1)>')+'\n'+answer('x')));
   await loc('.call.success').waitFor();assert.equal(await loc('.call').count(),1);
   assert.equal(await loc('img').count(),0);
   assert.match(await body(),/<img src=x/);
   await pick('lines.jsonl',Buffer.from('\n'.repeat(100000)+request('z','x.js')+'\n'+answer('z')));
   await p.setViewportSize({width:960,height:800});
   assert.ok(await loc('.line').evaluate(e=>e.scrollWidth<=e.clientWidth),'line numbers fit the row');
   await p.setViewportSize({width:1440,height:900});
   await click('#paste');await loc('#input').fill(fixture);
   await click('#importBox [lang="zh-CN"]');await lang('zh-CN');
   assert.equal(await loc('#input').inputValue(),fixture);
   await click('#importBox [lang="en"]');await p.keyboard.press('Escape');
   await p.waitForFunction(()=>document.getElementById('input').value==='');
   await pick('long.jsonl',Buffer.from(Array.from({length:210},(_,i)=>request(String(i),'sub/'+'c'.repeat(240)+i)).join('\n')));
   await layout();await click('#next');assert.ok(await loc('.call').count()>0);
   await click('#riverNext');await click('.dot >> nth=0');
   assert.match(await loc('.detail').innerText(),/sub\//);
   await click('#more');assert.ok(await loc('.path').count()>80);
   await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked');}}));
   await p.reload();await lang('en');await click('#zh');await lang('zh-CN');await p.reload();await lang('en');
   assert.deepEqual(errors,[]);
   console.log('PASS offline, keyboard, import, reset, export, preference, denied storage, EN/ZH, widths and CSS zoom');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
