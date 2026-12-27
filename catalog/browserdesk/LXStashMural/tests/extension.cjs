'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const os=require('node:os');
const {chromium}=require('playwright');
const dir=path.resolve(process.argv[2]);
const m=require(path.join(dir,'manifest.json'));
assert.equal(m.manifest_version,3);
assert.deepEqual(m.permissions.slice().sort(),['tabGroups','tabs']);
assert.ok(!m.host_permissions&&!m.content_scripts&&!m.commands);
const profile=fs.mkdtempSync(path.join(process.env.LX_TEST_DIR||os.tmpdir(),'mural-'));
(async()=>{
 const pages={
   'bay.test':'Harbor observatory',
   'tide.test':'Low tide calendar',
   'reef.test':'Reef survey routes',
   'coast.test':'Coastal habitats',
   'charts.test':'Depth charts',
   'notes.test':'Crew notes',
   'spare.test':'Unrelated work'
 };
 const server=require('node:http').createServer((req,res)=>{
   const host=req.headers.host.split(':')[0];
   res.writeHead(Object.hasOwn(pages,host)?200:404,{'Content-Type':'text/html; charset=utf-8'});
   res.end('<title>'+(pages[host]||'Unknown')+'</title>');
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 server.unref();
 const mapping='--host-resolver-rules=MAP *.test 127.0.0.1:'+server.address().port+', MAP * ~NOTFOUND';
 const ctx=await chromium.launchPersistentContext(profile,{
   channel:process.argv[3],headless:true,locale:'zh-CN',viewport:{width:1440,height:1000},
   ignoreDefaultArgs:['--disable-extensions'],args:['--enable-unsafe-extension-debugging','--disable-background-networking','--no-proxy-server',mapping]
 });
 try {
   await ctx.route(/^https?:/,async route=>{
     const host=new URL(route.request().url()).hostname;
     if(!Object.hasOwn(pages,host)) return route.abort();
     await route.fulfill({contentType:'text/html',body:'<title>'+pages[host]+'</title><h1>'+pages[host]+'</h1>'});
   });
   const cdp=await ctx.browser().newBrowserCDPSession();
   console.log((await cdp.send('Browser.getVersion')).product);
   const {id}=await cdp.send('Extensions.loadUnpacked',{path:dir});
   const sw=ctx.serviceWorkers().find(x=>x.url().includes(id)) ||
     await ctx.waitForEvent('serviceworker',{predicate:x=>x.url().includes(id),timeout:10000});
   assert.equal(await sw.evaluate(()=>chrome.action.onClicked.hasListener(openBoard)),true);
   const pageEvent=ctx.waitForEvent('page');
   await sw.evaluate(()=>openBoard());
   const p=await pageEvent;
   await p.waitForLoadState();
   assert.match(await p.title(),/LXStashMural/);
   const errors=[];
   p.on('pageerror',e=>errors.push(String(e)));
   p.setDefaultTimeout(25000);
   assert.equal(await p.locator('#scan').count(),1);
   assert.equal(await p.locator('html').getAttribute('lang'),'en');
   assert.equal(await p.locator('.note').count(),0);
   const click=s=>p.locator(s).first().click();
   const load=async a=>{
     await click('#open');
     await p.setInputFiles('#file',{name:'groups.json',mimeType:'application/json',buffer:Buffer.isBuffer(a)?a:Buffer.from(JSON.stringify(a))});
     await p.waitForFunction(()=> document.querySelector('main').getAttribute('aria-busy')!=='true');
   };
   const getWindow=async id=>p.evaluate(async windowId=>{
     const tabs=await chrome.tabs.query({windowId});
     const groups=await chrome.tabGroups.query({windowId});
     return {groups:groups.map(g=>({title:g.title,color:g.color,collapsed:g.collapsed,
       tabs:tabs.filter(t=>t.groupId===g.id).map(t=>t.url||t.pendingUrl)})),tabs:tabs.map(t=>[t.id,t.url,t.groupId])};
   },id);
   async function until(fn,arg) {
     const end=Date.now()+35000;
     do {
       if(await p.evaluate(fn,arg)) return;
       await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve(true))));
     } while(Date.now()<end);
     throw Error('Timed out waiting for local fixture tabs to finish loading');
   }
   const ids=async()=>p.evaluate(async()=>(await chrome.windows.getAll({windowTypes:['normal']})).map(w=>w.id));
   const origin=await p.evaluate(async()=>{
     const windowId=(await chrome.windows.getCurrent()).id;
     const t=await chrome.tabs.create({windowId,url:'about:blank',active:false});
     const id=await chrome.tabs.group({tabIds:[t.id]});
     await chrome.tabGroups.update(id,{title:'Restricted',color:'red'});
     return windowId;
   });
   await click('#scan');
   await p.waitForSelector('#notice.error');
   assert.equal(await p.locator('.note').count(),0);
   await p.evaluate(async windowId=>{
     async function add(title,color,collapsed,urls) {
       const tabIds=[];
       for(const url of urls)tabIds.push((await chrome.tabs.create({windowId,url,active:false})).id);
       const id=await chrome.tabs.group({tabIds});
       await chrome.tabGroups.update(id,{title,color,collapsed});
     }
     await add('Ocean survey','cyan',false,['http://bay.test/lookout?day=4','http://tide.test/april','http://reef.test/map']);
     await add('Chart room','orange',true,['http://coast.test/field','http://charts.test/bay']);
     await add('Logbook','purple',false,['http://notes.test/crew']);
     await chrome.tabs.create({windowId,url:'http://spare.test/',active:false});
   },origin);
   await until(async titles=>(await chrome.tabs.query({})).filter(t=>t.url?.includes('.test/') && t.status==='complete' && titles.includes(t.title)).length===7,Object.values(pages));
   const original=await getWindow(origin);
   const before=await ids();
   assert.equal(await p.locator('.note').count(),0);
   await click('#scan');
   await p.waitForFunction(()=>document.querySelector('main').getAttribute('aria-busy')==='false');
   await p.waitForSelector('.note');
   assert.equal(await p.locator('.note').count(),3);
   assert.match(await p.innerText('#source'),/Skipped 1/);
   assert.ok(await p.isDisabled('#save'));
   await click('[data-select="0"]');
   await click('[data-select="1"]');
   await click('#strip');
   const download=p.waitForEvent('download');
   await click('#save');
   const exported=fs.readFileSync(await (await download).path());
   const data=JSON.parse(exported.toString('utf8'));
   assert.deepEqual(data.groups.map(g=>g.title),['Ocean survey','Chart room']);
   assert.equal(data.groups[0].tabs[0].url,'http://bay.test/lookout');
   assert.equal(data.groups[1].collapsed,true);
   assert.doesNotMatch(JSON.stringify(data),/spare\.test|notes\.test|about:|Restricted/);
   assert.deepEqual(await ids(),before);
   if(process.env.LX_CAPTURE)fs.writeFileSync(path.join(process.env.LX_CAPTURE,'transfer.json'),exported);
   await p.reload();
   await load({...data,groups:[{...data.groups[0],tabs:[{title:'Bad',url:'chrome://settings'}]}]});
   await p.waitForSelector('#notice.error');
   assert.ok(await p.isDisabled('#restore'));
   assert.deepEqual(await ids(),before);
   const incoming=process.env.LX_TRANSFER?fs.readFileSync(process.env.LX_TRANSFER):exported;
   assert.deepEqual(incoming,exported);
   await load(incoming);
   await p.waitForSelector('[data-source="file"]');
   await click('#restore');
   assert.match(await p.innerText('dialog'),/http:\/\/bay\.test\/lookout/);
   await click('#cancel');
   assert.deepEqual(await ids(),before);
   await click('#restore');
   await click('#apply');
   await p.waitForFunction(()=>document.getElementById('notice').textContent.includes('Created'));
   const report=await p.innerText('#notice');
   console.log(report);
   assert.match(report,/Created 5 of 5/);
   assert.ok(!await p.locator('#notice.error').count());
   const after=await ids();
   assert.equal(after.length,before.length+1);
   const newId=after.find(x=>!before.includes(x));
   await until(async ({newId,titles})=>(await chrome.tabs.query({windowId:newId})).filter(t=>t.status==='complete'&&titles.includes(t.title)).length===5,{newId,titles:Object.values(pages)});
   const restored=await getWindow(newId);
   assert.equal(restored.tabs.length,6);
   assert.deepEqual(restored.groups.map(g=>g.title).sort(),['Chart room','Ocean survey']);
   assert.deepEqual(restored.tabs.slice(1).map(t=>t[1]),data.groups.flatMap(g=>g.tabs.map(tab=>tab.url)));
   for(const g of data.groups){
     assert.deepEqual(restored.groups.find(x=>x.title===g.title),{...g,tabs:g.tabs.map(tab=>tab.url)});
   }
   assert.deepEqual(await getWindow(origin),original);
   if(process.env.LX_CAPTURE)await p.screenshot({path:path.join(process.env.LX_CAPTURE,'action.png')});
   if(process.env.LX_AXE){
     await p.evaluate(fs.readFileSync(process.env.LX_AXE,'utf8'));
     assert.deepEqual(await p.evaluate(async()=>(await axe.run()).violations.map(v=>[v.id,v.nodes[0].target])),[]);
   }
   await click('#zh');
   assert.match(await p.innerText('#notice'),/5 \/ 5/);
   await p.reload();
   assert.equal(await p.locator('html').getAttribute('lang'),'zh-CN');
   await click('#en');
   await p.evaluate(()=>localStorage.setItem('LXStashMural.lang','bad'));
   await p.reload();
   assert.equal(await p.locator('html').getAttribute('lang'),'en');
   await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('denied');}}));
   await p.reload();
   await click('#zh');
   assert.equal(await p.locator('html').getAttribute('lang'),'zh-CN');
   await click('#en');
   assert.deepEqual(errors,[]);
   console.log('PASS unpacked MV3 native group round trip and source window isolation');
 } finally { await ctx.close(); server.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
