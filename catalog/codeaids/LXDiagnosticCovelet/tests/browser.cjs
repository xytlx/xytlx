'use strict';
const {chromium}=require('playwright');
const a=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const fs=require('node:fs');
const [file,channel='msedge']=process.argv.slice(2);
const url=pathToFileURL(file).href;
const screenshots=process.env.LX_SHOTS;
async function test(){
 const browser=await chromium.launch({channel,headless:true});
 const errors=[],external=[];
 try {
  const ctx=await browser.newContext({locale:'zh-CN',viewport:{width:1440,height:900},offline:true});
  const fresh=async()=>{
    const page=await ctx.newPage();
    page.setDefaultTimeout(6000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(/^https?:/.test(r.url()))external.push(r.url())});
    return page;
  };
  let p=await fresh();
  const l=s=>p.locator(s), click=s=>l(s).click(), fill=(s,t)=>l(s).fill(t), val=s=>l(s).inputValue();
  const lang=()=>l('html').getAttribute('lang');
  const shot=async name=>{
    await p.mouse.move(1,1);
    if(screenshots) await p.screenshot({path:path.join(screenshots,name+'.png'),animations:'disabled'});
  };
  const audit=async name=>{
    if(!process.env.LX_AXE) return;
    if (!await p.evaluate(()=>!!window.axe)) await p.addScriptTag({content:fs.readFileSync(process.env.LX_AXE,'utf8')});
    const issues=await p.evaluate(async()=> (await window.axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]));
    a.deepEqual(issues,[],name+' '+JSON.stringify(issues));
  };
  await p.goto(url);
  a.equal(await lang(),'en');
  a.equal(await p.evaluate(()=>localStorage.length),0);
  a.ok(await l('#tree [data-node]').count()>=5);
  a.ok(await l('#code mark').isVisible());
  await shot('en'); await audit('example');
  await click('#foldAll');
  a.equal(await l('#tree [data-node]:visible').count(),2);
  await click('#foldAll');
  await click('[data-node="1.2.1"]');
  await click('#preview');
  a.match(await val('#output'),/Overload 2/);
  a.doesNotMatch(await val('#output'),/Overload 1/);
  await shot('action'); await audit('export');
  const dl=p.waitForEvent('download');
  await click('#save');
  const d=await dl;
  a.equal(fs.readFileSync(await d.path(),'utf8'),await val('#output'));
  await click('#copy');await l('#copyStatus:not(:empty)').waitFor();
  await p.keyboard.press('Escape');
  await click('#zh');
  a.equal(await lang(),'zh-CN');
  a.equal(await l('[data-node="1.2.1"]').getAttribute('aria-pressed'),'true');
  await click('#byCode'); await click('#relatedTab');await l('#list .folder').nth(2).click();
  await shot('zh');await audit('Chinese');
  await click('#en');await click('#example');
  await fill('#search','zzzzunknown');
  a.ok(await l('#noResults').isVisible());
  await fill('#search','distance');
  await click('#byFile');await l('#search').press('Escape');
  await click('#rawButton');a.match(await val('#rawText'),/TS2769/);
  await p.keyboard.press('Escape');
  await click('#help'); await p.keyboard.press('Escape');
  await l('#paste').focus(); await p.keyboard.press('Enter');
  await click('#read');await l('#error:not(:empty)').waitFor();
  await fill('#input','{"messageText":');await click('#read');
  await l('#error:not(:empty)').waitFor();a.match(await l('#error').innerText(),/JSON/);
  await audit('invalid');
  const source='first\nconst x = "层";\nlast', diagnostic='src/(A):树.ts(2,7): error TS42: <svg onload=oops()>\n  片段\n    当前\n  别的';
  await fill('#input',diagnostic); await click('#dialogZh');
  a.equal(await val('#input'),diagnostic);
  await click('#sourceToggle');await fill('#fileName','src/(A):树.ts'); await fill('#sourceText',source);
  await click('#read');
  await l('[data-node="1.1.1"]').waitFor();
  await click('[data-node="1.1.1"]');await click('#preview');
  a.match(await val('#output'),/const x/);a.doesNotMatch(await val('#output'),/别的/);
  await click('#include');a.doesNotMatch(await val('#output'),/const x/);
  await p.keyboard.press('Escape');
  p.once('dialog',d=>d.dismiss()); await click('#example');
  a.ok((await l('#tree').innerText()).includes('片段'));
  await click('#paste');
  await l('#logFile').setInputFiles({name:'demo.txt',mimeType:'text/plain',buffer:Buffer.from('strange output')});
  await l('#input').evaluate(el=>new Promise(resolve=>{if(el.value==='strange output')resolve();else el.addEventListener('input',()=>resolve(),{once:true});}));
  p.once('dialog',d=>d.accept());
  await click('#read');await l('#headline').getByText('strange output').waitFor();
  await click('#paste');
  const longFile='D:\\build (1)\\'+('子目录'.repeat(40))+':unit.ts';
  const item={file:{fileName:longFile},start:5,length:3,code:999,messageText:{messageText:'main',next:[{messageText:'deep '+('x'.repeat(6500)),code:4420},{messageText:'ignore'}]}};
  await fill('#input',JSON.stringify(item));await click('#sourceToggle');await fill('#fileName',longFile);
  await l('#sourceFile').setInputFiles({name:'unit.ts',mimeType:'text/plain',buffer:Buffer.from('🌿\r\n[ABC]')});
  await l('#sourceText').evaluate(el=>new Promise(resolve=>{if(el.value)resolve();else el.addEventListener('input',()=>resolve(),{once:true});}));
  p.once('dialog',d=>d.accept());await click('#read');
  await l('#code mark').waitFor();a.equal(await l('#code mark').innerText(),'ABC');
  await fill('#search','TS4420');await click('#list .entry');
  a.equal(await l('[data-node="1.1"]').getAttribute('aria-pressed'),'true');
  await click('#en');a.equal(await val('#search'),'TS4420');
  await click('#zh');a.equal(await l('#code mark').innerText(),'ABC');
  a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await click('#preview');a.doesNotMatch(await val('#output'),/ignore/);
  await p.keyboard.press('Escape');
  await click('#rawButton');await click('#edit');a.equal(await val('#fileName'),longFile);await p.keyboard.press('Escape');
  await p.close(); p=await fresh(); await p.goto(url); a.equal(await lang(),'zh-CN');
  const other=await fresh();await other.goto(url);
  await click('#en');await other.waitForFunction(()=>document.documentElement.lang==='en');await other.close(); await p.reload(); a.equal(await lang(),'en');
  await p.evaluate(()=>localStorage.setItem('LXDiagnosticCovelet.lang','xx'));await p.reload();a.equal(await lang(),'en');
  for(const width of [960,1280,1440]){
    for(const zoom of [1,1.25,2]){
      await p.setViewportSize({width:Math.floor(width/zoom),height:Math.floor(900/zoom)});
      await p.evaluate(factor=>{document.body.style.zoom=factor},'1');
      for(const language of ['#zh','#en']){
        await click(language);
        a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' / '+zoom);
        await click('#preview');a.ok(await l('#save').isVisible());await p.keyboard.press('Escape');
      }
    }
  }
  await p.setViewportSize({width:1280,height:820});
  for (const z of [1.25,2]){
    await p.evaluate(v=>document.body.style.zoom=v,z);
    await click('#paste'); await p.keyboard.press('Escape');await click('#preview');await p.keyboard.press('Escape');
  }
  await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('storage blocked')}}));
  await p.reload();a.equal(await lang(),'en');await click('#zh');a.equal(await lang(),'zh-CN');
  await p.reload();a.equal(await lang(),'en');
  a.deepEqual(errors,[]); a.deepEqual(external,[]);
  console.log(channel,browser.version(),'PASS offline desktop UI, locales, keyboard, recovery, export, widths, zoom',process.env.LX_AXE?'and axe':'');
 } finally {await browser.close();}
}
test().catch(e=>{console.error(e);process.exitCode=1;});
