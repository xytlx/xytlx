'use strict';
const {chromium}=require('playwright');
const a=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const [, ,file,channel='msedge']=process.argv;
const url=pathToFileURL(path.resolve(file)).href;
const shot=process.env.LX_SHOTS;
const errors=[],external=[];
async function main(){
 const browser=await chromium.launch({channel,headless:true,args:['--disable-background-networking']});
 try{
  console.log(channel,browser.version(),process.version);
  const context=await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:900}});
  await context.route(/^https?:/,route=>{external.push(route.request().url());return route.abort();});
  const p=await context.newPage();
  p.setDefaultTimeout(6000);
  p.on('pageerror',e=>errors.push(e.message));
  const el=s=>p.locator(s);
  const click=s=>el(s).first().click();
  const lang=()=>el('html').getAttribute('lang');
  const shotPage=async n=>{if(shot)await p.screenshot({path:path.join(shot,n+'.png')});};
  async function layout(){
    const size=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
    a.ok(size[0]<=size[1]+1,'overflow '+size);
  }
  async function audit(){
    if(!process.env.LX_AXE)return;
    await p.evaluate(fs.readFileSync(process.env.LX_AXE,"utf8")); const report=await p.evaluate(async ()=>{
      // The local test runner supplies the audit library. Production has no dependency.

      const result=await window.axe.run(document);
      return result.violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]);
    });
    a.deepEqual(report,[]);
  }
  await p.goto(url);a.equal(await lang(),'en');
  a.equal(await p.evaluate(()=>localStorage.length),0);
  a.ok(await el('.entry').count()>=5);
  await layout();await shotPage('en');await audit();
  await click('#next');a.equal(await el('#pages').innerText(),'2 / 2');await click('#prev');
  await click('#sort');a.match(await el('.entry').first().innerText(),/search_notes/);await click('#sort');
  await click('#shared');
  a.equal(await el('.entry').count(),2);
  a.match(await el('#list').innerText(),/get_metadata/);
  await click('#shared');
  await click('#sample');await p.keyboard.press('/');
  a.equal(await p.evaluate(()=>document.activeElement.id),'query');
  await el('#query').fill('search');
  await click('.entry .pick');
  await click('.entry summary');
  a.match(await el('details[open] pre').innerText(),/inputSchema/);
  await el('#notice').waitFor({state:'hidden'});await p.mouse.move(2,2);await shotPage('action');await audit();
  await click('#zh');
  a.equal(await lang(),'zh-CN');
  a.equal(await el('#query').inputValue(),'search');
  a.equal(await el('details[open]').count(),1);
  a.equal(await el('#chosen li').count(),1);
  await el('#query').fill('');
  await click('#sources button:nth-child(2)');
  await click('.entry:nth-child(2) .pick');
  await p.mouse.move(2,2);await shotPage('zh');await audit();
  await p.reload();a.equal(await lang(),'zh-CN');
  await click('#en');a.equal(await lang(),'en');
  await p.reload();a.equal(await lang(),'en');
  await p.evaluate(()=>localStorage.setItem(localStorage.key(0),'bad'));
  await p.reload();a.equal(await lang(),'en');
  await click('#help');await el('#guide').waitFor();await p.keyboard.press('Escape');
  await click('#import');await el('#paste').fill('{bad');await audit();
  await click('#apply');await el('#problem').waitFor();await audit();a.match(await el('#problem').innerText(),/JSON/);
  await el('#paste').fill('{"source":"A","tools":[],"nextCursor":"B"}');await click('#apply');
  await el('#problem').getByText(/Missing page/).or(p.getByText(/Missing page/)).first().waitFor();
  await el('#paste').fill('');
  const t={name:'lookup',description:'资料 <img src=x onerror=alert(1)>',inputSchema:{type:'object',properties:{term:{type:'string'}}}};
  const files=[{source:'纸',cursor:'B',tools:[t]},{source:'纸',tools:[],nextCursor:'B'},{source:'Map',tools:[t]}]
    .map((data,i)=>({name:i+'.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))}));
  await el('#files').setInputFiles(files);
  await click('#apply');await el('#loader').waitFor({state:'hidden'});
  a.equal(await el('.entry').count(),2);a.equal(await el('.entry img').count(),0);
  await el('#query').fill('资料');a.equal(await el('.entry').count(),2);
  await click('.pick');
  const download=p.waitForEvent('download');await click('#export');
  const json=JSON.parse(fs.readFileSync(await (await download).path(),'utf8'));
  a.deepEqual(json.pages[0].tools,[t]);a.equal(json.pages.length,1);
  const temp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'catalog-'));
  const exported=path.join(temp,'selection.json');
  await (await download).saveAs(exported);
  const adapter=process.env.LX_ADAPTER||path.resolve(__dirname,'../adapter/main.cjs');
  const value=require('node:child_process').execFileSync(process.execPath,[adapter,'--source',exported,'get',json.pages[0].source,'lookup'],{encoding:'utf8',timeout:10000});
  a.deepEqual(JSON.parse(value).definition,t);
  const full=p.waitForEvent('download');await click('#all');
  a.equal(JSON.parse(fs.readFileSync(await (await full).path(),'utf8')).pages.length,2);
  p.once('dialog',d=>d.dismiss());await click('#sample');
  a.equal(await el('.entry').count(),2);
  await el('#query').fill('missing');await el('#noHits').waitFor();await click('#reset');
  await click('#import');await el('#paste').fill(JSON.stringify({source:'More',tools:[{...t,name:'a'.repeat(128)}]}));
  await el('#append').check();await click('#apply');await el('#loader').waitFor({state:'hidden'});
  a.equal(await el('.entry').count(),3);
  for(const width of [960,1280,1440]){
   await p.setViewportSize({width,height:900});
   for(const zoom of [1,1.25,2]){
    await p.evaluate(z=>document.documentElement.style.zoom=z,zoom);
    await layout();await click('#zh');await layout();await click('#en');
   }
  }
  await p.evaluate(()=>document.documentElement.style.zoom=1);
  await click('#import');await el('#paste').fill('{"source":"Empty","tools":[]}');
  await el('#append').uncheck();
  p.once('dialog',d=>d.accept());await click('#apply');
  await el('#noHits').waitFor();await layout();await audit();
  await click('#zh');await click('#import');
  await el('#paste').fill('{"result":{"tools":[]}}');await click('#apply');
  await el('#problem').waitFor();a.match(await el('#problem').innerText(),/来源/);
  await el('#fallback').fill('Custom');p.once('dialog',d=>d.accept());await click('#apply');
  await el('#loader').waitFor({state:'hidden'});a.match(await el('#sources').innerText(),/Custom/);
  await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('disabled');}}));
  await p.reload();a.equal(await lang(),'en');await click('#zh');a.equal(await lang(),'zh-CN');
  await p.reload();a.equal(await lang(),'en');
  a.deepEqual(errors,[]);a.deepEqual(external,[]);
  console.log('PASS: offline, language, keyboard, sample, selection, import and recovery, export, desktop widths, CSS zoom, storage'+(process.env.LX_AXE?', axe':''));
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
