'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const url=pathToFileURL(path.resolve(process.argv[2])).href;
const channel=process.argv[3]||'msedge';
const target=process.env.SCREENSHOTS;
const axe=process.env.AXE_PATH||process.env.AXE_JS;
const issues=[];
async function check(p,label) {
 const errors=await p.evaluate(()=>[...document.querySelectorAll('body,main,header,dialog[open],#lanes,aside')].filter(n=>n.scrollWidth>n.clientWidth+2).map(n=>n.tagName+'#'+n.id));
 assert.deepEqual(errors,[],label+' overflow '+errors);
 if (axe) {
  if (!await p.evaluate(()=>!!window.axe)) await p.addScriptTag({content:fs.readFileSync(axe,'utf8')});
  const result=await p.evaluate(async()=> (await window.axe.run()).violations.map(x=>[x.id,x.nodes.slice(0,3).map(n=>n.target+' '+n.failureSummary)]));
  assert.deepEqual(result,[],label+' axe '+JSON.stringify(result));
 }
}
async function main(){
 const browser=await chromium.launch({channel,headless:true,args:['--disable-background-networking']});
 try {
 console.log(process.platform,channel,browser.version(),process.version,axe?'axe enabled':'axe unavailable');
 const ctx=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:960}});
 const page=await ctx.newPage();page.setDefaultTimeout(4000);
 page.on('pageerror',e=>issues.push(String(e)));
 page.on('request',r=>{if(/^https?:/.test(r.url()))issues.push('network');});
 const get=s=>page.locator(s),click=s=>get(s).click();
 const lang=()=>get('html').getAttribute('lang');
 const shot=async name=>{if(target) await page.screenshot({path:path.join(target,name+'.png')});};
 await page.goto(url);
 assert.equal(await lang(),'en');
 assert.equal(await get('.lane').count(),5);
 await check(page,'first');await shot('en');
 await get('.lane').nth(1).click(); await get('#zh').focus();await page.keyboard.press('Enter');
 assert.equal(await lang(),'zh-CN');
 assert.match(await get('aside').innerText(),/scan_assets/);
 await click('#issues');
 assert.match(await get('#logRows').innerText(),/进度倒退/);
 await get('#threshold').selectOption('30 s');
 assert.equal(await get('.lane .stalled').count(),0);
 await get('#threshold').selectOption('10 s');
 assert.equal(await get('.lane .stalled').count(),1);
 await get('#filter').selectOption('2');
 assert.equal(await get('button.row').count(),1);
 await get('button.row').first().click();assert.match(await get('#json').innerText(),/scan_assets/);
 await page.keyboard.press('Escape');await get('#filter').selectOption('');
 await check(page,'Chinese');await shot('zh');
 await page.reload();assert.equal(await lang(),'zh-CN');await click('#en');
 await click('#play');await page.waitForFunction(()=>document.querySelector('#seek').valueAsNumber>=2);
 await click('#play');const pos=await get('#seek').inputValue();
 await click('#step');assert.equal(+await get('#seek').inputValue(),+pos+1);
 await get('#seek').press('End');assert.equal(await get('#seek').inputValue(),'24');
 await click('#add');
 await get('#file').setInputFiles({name:'big.txt',mimeType:'text/plain',buffer:Buffer.alloc(524289)});
 await get('#problem').getByText(/combined size/).waitFor();assert.equal(await get('.lane').count(),5);
 await get('#input').fill('broken');
 await click('#apply');assert.ok(await get('#problem').innerText());assert.equal(await get('#input').inputValue(),'broken');
 await check(page,'error');
 const first=JSON.stringify({jsonrpc:'2.0',ts:0,id:5,method:'tools/call',params:{name:'review_你好',_meta:{progressToken:0}}});
 await get('#input').fill(first);await click('#apply');
 assert.equal(await get('.lane').count(),1);
 const next=JSON.stringify({jsonrpc:'2.0',ts:2100,method:'notifications/progress',params:{progressToken:0,progress:1,total:2,message:'<img src=x> 现场'}});
 await click('#add');await get('#input').fill(next);
 await get('#input').press('Control+Enter');
 assert.match(await get('#lanes').innerText(),/50%/);assert.equal(await page.locator('img').count(),0);
 await click('#zh');assert.match(await get('#lanes').innerText(),/现场/);
 const [file]=await Promise.all([page.waitForEvent('download'),click('#export')]);
 const report=JSON.parse(fs.readFileSync(await file.path(),'utf8'));
 assert.equal(report.calls[0].message,'<img src=x> 现场');assert.equal(report.events[1].deltaMs,2100);
 page.once('dialog',d=>d.dismiss());await click('#clear');assert.equal(await get('.lane').count(),1);
 page.once('dialog',d=>d.accept());await click('#clear');assert.equal(await get('.lane').count(),0);
 await check(page,'clear');await click('#sample');await click('#en');
 const probe=require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'../adapter/probe.cjs')]);
 await click('#add');await get('#file').setInputFiles({name:'probe.jsonl',mimeType:'text/plain',buffer:probe});
 await page.waitForFunction(()=>document.querySelector('#input').value.includes('probe-21'));
 await click('#apply');assert.equal(await get('.lane').count(),2);
 assert.match(await get('aside').innerText(),/probe-21/);
 assert.match(await get('.lane').nth(1).innerText(),/No token/);
 assert.match(await get('#logRows').innerText(),/T\+\d+ ms/);
 await check(page,'probe');await shot('action');
 await click('#help');await check(page,'help');await page.keyboard.press('Escape');
 await click('#zh'); await page.evaluate(()=>localStorage.setItem('lx-trace-dahlia-lang','unsupported'));await page.reload();
 assert.equal(await lang(),'en');
 await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('denied');}}));
 await page.reload();await click('#zh');assert.equal(await lang(),'zh-CN');await click('#en');
  await ctx.close();
 for(const [width,zoom] of [[960,1],[1280,1],[1440,1.25],[1440,2]]) {
   const p=await browser.newPage({offline:true,deviceScaleFactor:zoom,viewport:{width:Math.floor(width/zoom),height:Math.floor(960/zoom)}});
   p.on('pageerror',e=>issues.push(String(e)));
   await p.goto(url);
   for(const id of ['en','zh']){
    await p.click('#'+id);await check(p,width+' @ '+zoom+' '+id);
   }
   if(width===960) {
    await p.click('#add');
    const long={jsonrpc:'2.0',id:'R'.repeat(180),method:'tools/call',params:{name:'long_name_'.repeat(20),_meta:{progressToken:'令'.repeat(100)}}};
    await p.fill('#input',JSON.stringify(long)+'\n'+'not json');
    await p.click('#apply');
    assert.match(await p.innerText('#logRows'),/无效行/);
    await check(p,'long label');
    assert.equal(await p.locator('.tool small').evaluate(n=>n.clientWidth<=n.parentNode.clientWidth),true,'long id contained');
   }
   await p.close();
 }
 assert.deepEqual(issues,[]);
 console.log('PASS offline, sample, replay, keyboard, recovery, append, file, probe, export, language, storage, desktop layouts');
 } finally {await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
