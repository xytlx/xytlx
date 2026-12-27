const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {resolve,join}=require('node:path');
const fs=require('node:fs');
const path=resolve(process.argv[2]);
const channel=process.argv[3]||'chrome';
const profile=fs.mkdtempSync(join(process.env.LX_PROFILE_DIR||require('node:os').tmpdir(),'catkin-'));
const report='<table><caption>Print schedule</caption><thead><tr><th rowspan="2">Edition</th><th colspan="2">Press</th><th rowspan="2">Stock</th><th rowspan="2">Copies</th><th rowspan="2">Dispatch</th></tr><tr><th>Studio</th><th>Format</th></tr></thead><tbody>'+
 ['Tidal Atlas','Solstice','Field Notes','River Walk','In Bloom','Slow Light','Sun Dial','South Shore','Seed Bank','New Moon'].map((name,i)=>'<tr><td>'+name+'</td>'+(i%2?'':'<td rowspan="2">'+['East','North','West','East','South'][i/2]+'</td>')+'<td>'+['A4','A5','B5'][i%3]+'</td><td>'+['Silk','Matte','Recycled'][i%3]+'</td><td>'+(400+i*75)+'</td><td>May '+(10+i)+'</td></tr>').join('')+'</tbody></table>';
const nested='<table><caption>Auxiliary</caption><tr><th>Notes</th><th>Units</th></tr><tr><td>Ok<span hidden>private</span><span style="opacity:0">private</span><input value="private"><textarea>private</textarea><select><option>private</option></select><table><tr><td>Nested</td></tr></table></td><td>007</td></tr></table>';
(async()=>{
 const ctx=await chromium.launchPersistentContext(profile,{channel,headless:true,viewport:{width:1440,height:900},locale:'zh-CN',args:['--enable-unsafe-extension-debugging','--disable-background-networking','--no-first-run'],ignoreDefaultArgs:['--disable-extensions']});
 try{
 const cdp=await ctx.browser().newBrowserCDPSession();
 const {id}=await cdp.send('Extensions.loadUnpacked',{path});
 console.log(channel,ctx.browser().version(),'loaded',id);
 // Wait for the actual listener, without guessing how long a cold start takes.
 const owns=w=>w.url()==='chrome-extension://'+id+'/worker.js';
 const worker=ctx.serviceWorkers().find(owns)||await ctx.waitForEvent('serviceworker',{predicate:owns,timeout:30000});
 assert.equal(await worker.evaluate(()=>chrome.action.onClicked.hasListeners()),true);
 console.log('Toolbar listener ready');
 const requests=[];
 await ctx.route('**/*',async route=>{
  const url=route.request().url();
  if(url.startsWith('https://paper.test/'))return route.fulfill({contentType:'text/html',body:url.endsWith('virtual')?'<div role="grid">Empty</div><table aria-rowcount="200"><tr><td>virtual</td></tr></table>':url.endsWith('other')?'<table><tr><td>OtherTab</td></tr></table>':report+nested+'<table hidden><tr><td>private</td></tr></table>'});
  if(url.startsWith('chrome-extension:'))return route.continue();
  requests.push(url);await route.abort();
 });
 const page=await ctx.newPage(),other=await ctx.newPage();
 await other.goto('https://paper.test/other');await page.goto('https://paper.test/start');
 async function click(tab){
   await tab.bringToFront();
   console.log('Triggering on',tab.url().split('/').pop());
   const {targetInfos}=await cdp.send('Target.getTargets',{filter:[{type:'tab'}]});
   const {targetId}=targetInfos.find(info=>info.url===tab.url());
   const [app]=await Promise.all([ctx.waitForEvent('page',{timeout:30000}),
   cdp.send('Extensions.triggerAction',{id,targetId})]);
   await app.waitForURL('chrome-extension://'+id+'/**');
   await app.waitForSelector('body[data-ready]',{timeout:20000});
   assert.match(await app.title(),/LXTableCatkin/);return app;
 }
 assert.equal(ctx.pages().filter(p=>p.url().startsWith('chrome-extension:')).length,0);
 const app=await click(page);
 assert.equal(await app.locator('html').getAttribute('lang'),'en');
 assert.equal(await app.locator('#source option').count(),3);
 assert.match(await app.locator('#grid').innerText(),/Press \/ Format/);
 assert.doesNotMatch(await app.locator('body').innerText(),/OtherTab|private/);
 const box=async (r,c)=>app.locator('[data-r="'+r+'"][data-c="'+c+'"]').boundingBox();
 const a=await box(1,0),b=await box(5,4);
 await app.mouse.move(a.x+12,a.y+12);await app.mouse.down();await app.mouse.move(b.x+14,b.y+14,{steps:12});await app.mouse.up();
 await app.locator('#cols input').nth(2).uncheck();
 assert.equal(await app.locator('#preview').inputValue().then(s=>s.split(/\r?\n/)[0]),'Edition\tPress / Studio\tStock\tCopies');
 await app.click('#copy');await app.waitForSelector('[data-state="copied"]');
 if(process.env.LX_SHOTS)await app.screenshot({path:join(process.env.LX_SHOTS,'action.png')});
 await app.click('#blank');
 assert.equal((await app.inputValue('#preview')).split('\n')[1],'Solstice\t\tMatte\t475');
 await app.click('#repeat');
 await app.click('#zh');await app.selectOption('#source','1');
 assert.doesNotMatch(await app.locator('#grid').innerText(),/private|Nested/);
 assert.match(await app.locator('#grid').innerText(),/Ok/);
 await app.selectOption('#source','2');assert.match(await app.locator('#grid').innerText(),/Nested/);
 const second=await click(other);assert.equal(await second.locator('html').getAttribute('lang'),'zh-CN');
 assert.match(await second.locator('#grid').innerText(),/OtherTab/);
 assert.doesNotMatch(await second.locator('#grid').innerText(),/Tidal Atlas/);
 await second.click('#en');
 await app.waitForFunction(()=>document.documentElement.lang==='en',null,{timeout:4000});
 await other.goto('https://paper.test/virtual');
 const empty=await click(other);assert.match(await empty.locator('#empty').innerText(),/virtual/i);
 await other.goto('chrome://version');const restricted=await click(other);
 assert.match(await restricted.locator('#empty').innerText(),/restricted|cannot access/i);
 await other.goto('https://paper.test/start');assert.match(await (await click(other)).locator('#grid').innerText(),/Tidal Atlas/);
 for(const zoom of [1.25,2,1]){
   await app.bringToFront();
   const actual=await app.evaluate(async factor=>{
     const tab=await chrome.tabs.getCurrent();await chrome.tabs.setZoom(tab.id,factor);
     return chrome.tabs.getZoom(tab.id);
   },zoom);
   assert.ok(Math.abs(actual-zoom)<0.01);
   await app.locator('#copy').click({trial:true});
 }
 assert.deepEqual(requests,[]);console.log('MV3 checks passed');
 }finally{await ctx.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
