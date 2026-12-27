'use strict';
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const url=pathToFileURL(process.argv[2]).href;
(async()=>{
 const browser=await chromium.launch({channel:process.argv[3]});
 try {
   console.log(process.argv[3],browser.version());
   const ctx=await browser.newContext({locale:'zh-CN',viewport:{width:1440,height:900},offline:true});
   const p=await ctx.newPage(), errors=[], outbound=[];
   p.on('pageerror',e=>errors.push(String(e)));
   p.on('request',r=>{if(/^https?:/.test(r.url()))outbound.push(r.url());});
   p.setDefaultTimeout(20000);
   const click=s=>p.locator(s).first().click();
   const lang=()=>p.locator('html').getAttribute('lang');
   const check=async()=>{
     assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
     if(process.env.LX_AXE) {
       if(!await p.evaluate(()=>!!window.axe)) await p.addScriptTag({path:process.env.LX_AXE});
       const violations=await p.evaluate(async()=>(await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]));
       assert.deepEqual(violations,[]);
     }
   };
   const save=async()=>{
     const download=p.waitForEvent('download');
     await click('#save');
     const d=await download;
     return JSON.parse(fs.readFileSync(await d.path(),'utf8'));
   };
   const load=async obj=>p.setInputFiles('#file',{name:'test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(obj))});
   await p.goto(url);
   assert.equal(await lang(),'en');
   assert.equal(await p.evaluate(()=>localStorage.length),0);
   await check();
   for(const width of [960,1280,1440]){
     await p.setViewportSize({width,height:900});
     for(const zoom of [1.25,2,1]){
       await p.evaluate(z=>document.body.style.zoom=z,zoom);
       await check();
       await click('#zh');
       assert.equal(await lang(),'zh-CN');
       await check();
       await click('#en');
     }
   }
   await p.evaluate(()=>document.body.style.removeProperty('zoom'));
   const shot=async name=>{if(process.env.LX_CAPTURE)await p.screenshot({path:path.join(process.env.LX_CAPTURE,name+'.png')});};
   assert.match(await p.locator('main').ariaSnapshot(),/Window preview/);
   await shot('en');
   await click('#guide');
   assert.equal(await p.locator('dialog[open]').count(),1);
   await p.keyboard.press('Escape');
   await click('#sample');
   await click('#unique');
   assert.match(await p.innerText('#notice'),/Removed 1/);
   await click('#undo');
   await click('[data-do="editGroup"]');
   await p.fill('#editTitle','New group');
   await p.check('#collapse');
   await p.selectOption('#color','red');
   await click('#apply');
   const changed=(await save()).groups[0];
   assert.ok(changed.collapsed && changed.color==='red' && changed.title==='New group');
   await click('#undo');
   const first=await save();
   assert.ok(first.groups.length>=2);
   assert.ok(first.groups[0].tabs[0].url.includes('?'));
   await click('#strip');
   await click('[data-do="down"]');
   await click('#zh');
   assert.equal(await p.isChecked('#strip'),true);
   await shot('zh');
   const second=await save();
   assert.equal(second.groups[0].title,first.groups[1].title);
   assert.ok(!JSON.stringify(second).includes('?'));
   await click('[data-do="tabDown"]');
   assert.equal((await save()).groups[0].tabs[1].title,second.groups[0].tabs[0].title);
   await click('[data-do="editTab"]');
   await p.fill('#editTitle','Notes 文档 <img>');
   await p.fill('#editUrl','file:///private');
   await click('#apply');
   assert.equal(await p.locator('dialog[open]').count(),1);
   await p.fill('#editUrl','https://lab.test/new');
   await click('#apply');
   assert.equal((await save()).groups[0].tabs[0].title,'Notes 文档 <img>');
   await click('[data-do="remove"]');
   assert.equal((await save()).groups[0].tabs.length,second.groups[0].tabs.length-1);
   await click('#undo');
   await click('#open');
   await load({version:7});
   await p.waitForSelector('#notice.error');
   assert.equal((await save()).groups[0].tabs[0].title,'Notes 文档 <img>');
   await click('#open');
   await load(first);
   await p.waitForSelector('[data-source="file"]');
   assert.deepEqual(await save(),first);
   await click('[data-do="removeGroup"]');
   await click('#sample');
   assert.ok(await p.locator('dialog').isVisible());
   await click('#cancel');
   await click('#undo');
   await click('#merge');
   await load(first);
   await p.waitForSelector('[data-source="merged"]');
   const combined=await save();
   assert.equal(combined.groups.flatMap(g=>g.tabs).length,10);
   assert.deepEqual(combined.groups,require('../extension/core.js').unique(first.groups));
   await click('#all');
   assert.ok(await p.isDisabled('#save'));
   await p.focus('#all');
   await p.keyboard.press('Enter');
   assert.ok(!await p.isDisabled('#save'));
   await click('#clear');
   await click('#cancel');
   assert.ok(!await p.isDisabled('#save'));
   await click('#clear');
   await click('#apply');
   assert.ok(await p.isDisabled('#save'));
   await check();
   await click('#undo');
   await click('#open');
   const long={...first,groups:[{...first.groups[0],title:'Q'.repeat(256),tabs:[{title:'Z'.repeat(1024),url:'https://long.test/'+'x'.repeat(4000)}]}]};
   await load(long);
   // Reading the file is asynchronous. Wait for the unsaved-work guard.
   await p.waitForSelector('dialog[open] #apply');
   await click('#apply');
   await p.waitForSelector('[data-source="file"]');
   for(const width of [960,1280,1440]) for(const scale of [1.25,2]) {
     await p.setViewportSize({width:width/scale,height:900/scale});
     assert.ok(await p.evaluate(()=>['preview','groups'].every(id=>{
       const node=document.getElementById(id);
       return node.scrollWidth<=node.clientWidth+1;
     })&&document.documentElement.scrollWidth<=innerWidth+1));
   }
   await p.setViewportSize({width:1440,height:900});
   assert.deepEqual(await save(),long);
   await p.reload();
   assert.equal(await lang(),'zh-CN');
   await p.evaluate(()=>localStorage.setItem('LXStashMural.lang','fr'));
   await p.reload();
   assert.equal(await lang(),'en');
   await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('denied');}}));
   await p.reload();
   await click('#zh');
   assert.equal(await lang(),'zh-CN');
   await click('#en');
   assert.equal(await lang(),'en');
   assert.deepEqual(errors,[]);
   assert.deepEqual(outbound,[]);
   console.log('PASS offline, layout, bilingual, editing, files, keyboard, recovery and storage');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
