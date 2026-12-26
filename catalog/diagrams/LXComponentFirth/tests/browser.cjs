'use strict';
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [file,channel='msedge']=process.argv.slice(2);
const langKey='LXComponentFirth.lang';
async function run(browser){
 const ctx=await browser.newContext({locale:'zh-CN',viewport:{width:1440,height:900},offline:true});
 const p=await ctx.newPage(), errors=[], requests=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
 p.setDefaultTimeout(4000);
 const click=sel=>p.locator(sel).first().click();
 const lang=()=>p.locator('html').getAttribute('lang');
 const shot=async name=>{if(process.env.CAPTURE_DIR)await p.screenshot({path:path.join(process.env.CAPTURE_DIR,name+'.png')})};
 async function download(sel){
   const [d]=await Promise.all([p.waitForEvent('download'),click(sel)]);
   return fs.readFileSync(await d.path(),'utf8');
 }
 const load=text=>p.setInputFiles('#file',{name:'graph.json',mimeType:'application/json',buffer:Buffer.from(text)});
 await p.goto(pathToFileURL(path.resolve(file)).href);
 assert.equal(await lang(),'en');assert.equal(await p.locator('[data-node]').count(),5);
 await shot('en');
 async function audit(page){
   const axe=process.env.AXE_PATH||process.env.AXE_JS;
   if(!axe)return;
   await page.addScriptTag({content:fs.readFileSync(axe,'utf8')});
   const result=await page.evaluate(async()=>(await window.axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target).slice(0,3)]));
   assert.deepEqual(result,[]);
 }
 await audit(p);
 const tree=await p.locator('main').ariaSnapshot();
 assert.ok(tree.includes('Order service')&&tree.includes('Checks'));
 await p.focus('#view');await p.keyboard.press('ArrowRight');
 assert.equal(await p.evaluate(()=>document.activeElement.dataset.group),'clients');
 await p.keyboard.press('Enter');assert.equal(await p.inputValue('#name'),'Client apps');
 await click('#help');await p.keyboard.press('Escape');assert.equal(await p.locator('#guide').isVisible(),false);
 await click('[data-port="payReq"]');await p.fill('#api','WrongType');await p.press('#api','Tab');
 await click('#checks');assert.match(await p.innerText('#panel'),/mismatch/i);await p.mouse.move(5,6);await shot('action');
 await click('[data-issue]');await click('#undo');await click('#redo');await click('#undo');
 await click('[data-node="orders"] text');await p.fill('#name','Order service Ω');await click('#zh');
 assert.equal(await lang(),'zh-CN');assert.equal(await p.inputValue('#name'),'Order service Ω');
 await p.fill('#note','核对订单、预留库存并请求付款。');await p.press('#note','Tab');
 await p.mouse.move(5,6);await shot('zh');await audit(p);await click('#en');
 const json=await download('#save');assert.ok(JSON.parse(json).nodes.some(n=>n.name==='Order service Ω'));
 const svg=await download('#export');assert.ok(svg.includes('Order service Ω'));
 const ok=await p.evaluate(xml=>!new DOMParser().parseFromString(xml,'image/svg+xml').querySelector('parsererror,script,foreignObject,image,a'),svg);
 assert.ok(ok);
 await load('bad');await p.waitForSelector('#notice.error');assert.equal(await p.inputValue('#name'),'Order service Ω');
 await click('#new');assert.equal(await p.locator('[data-node]').count(),0);
 assert.ok(await p.isDisabled('#export'),'Empty canvas should not export a blank image');
 await load(json);await p.waitForSelector('[data-node="orders"]');
 assert.deepEqual(JSON.parse(await download('#save')),JSON.parse(json));
 await click('#zh');await p.reload();assert.equal(await lang(),'zh-CN');
 await p.evaluate(k=>localStorage.setItem(k,'fr'),langKey);await p.reload();assert.equal(await lang(),'en');
 await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('disabled')}}));
 await p.reload();await click('#zh');assert.equal(await lang(),'zh-CN');
 assert.match(await p.innerText('#notice'),/存储不可用/);await click('#en');
 await click('#new');await click('#addGroup');await p.fill('#name','Client');
 await click('#inGroup');await p.fill('#name','Terminal');
 assert.match(await p.locator('#sheet').innerText(),/No ports yet/);
 await click('#addPort');await p.fill('#name','out');await p.fill('#api','IStatus');
 await click('#addGroup');await p.fill('#name','Backend');await click('#inGroup');
 await p.fill('#name','Service');await click('#addPort');await p.fill('#name','in');
 await p.selectOption('#role','give');await p.fill('#api','IStatus');
 await click('#portConnect');await click('[data-port="ports1"]');
 assert.equal(await p.locator('[data-link]').count(),1);assert.match(await p.innerText('#state'),/passed/);
 await p.fill('#name','local'); await p.fill('#note','Test connection');
 await click('#connect');await click('#addWire');await click('#checks');
 assert.match(await p.innerText('#panel'),/Duplicate connection/);await click('[data-issue]');await click('#remove');
 await click('[data-group="groups2"] text');await click('#earlier');
 const lane=()=>p.locator('[data-group]').first().getAttribute('data-group');
 assert.equal(await lane(),'groups2');await click('#layout');assert.equal(await lane(),'groups1');
 await click('[data-node="nodes1"] text');await click('#remove');
 assert.equal(await p.locator('[data-link]').count(),0);
 await p.keyboard.press('Control+z');assert.equal(await p.locator('[data-link]').count(),1);
 const payload=JSON.parse(await download('#save'));
 payload.nodes[0].name='"><image href="bad"/>';payload.title='</title><script>bad()</script>';
 payload.nodes[0].note='</desc><foreignObject/>';payload.links[0].to='lost';
 await load(JSON.stringify(payload));await p.waitForFunction(()=>document.querySelector('#project').value.startsWith('</title>'));
 await click('#checks');assert.match(await p.innerText('#panel'),/Missing endpoint/);await click('[data-issue]');
 await p.selectOption('#to','ports2');assert.match(await p.innerText('#state'),/passed/);
 const secure=await download('#export');
 assert.equal(await p.evaluate(xml=>{
   const doc=new DOMParser().parseFromString(xml,'image/svg+xml');
   return !doc.querySelector('parsererror,script,foreignObject,a,image,[href]')&&
     [...doc.querySelectorAll('*')].every(e=>e.getAttributeNames().every(n=>!/^on/i.test(n)));
 },secure),true);
 await click('#sample');assert.equal(await p.locator('[data-node]').count(),5);
 await click('[data-node="orders"] text');await click('#connect');
 await p.selectOption('#from','stockReq');await p.selectOption('#to','stockIn');
 await click('#zh');assert.equal(await p.inputValue('#from'),'stockReq');assert.equal(await p.inputValue('#to'),'stockIn');
 await p.keyboard.press('Escape');await click('#en');await p.fill('#project','Model 42');await p.press('#project','Tab');
 assert.equal(await p.inputValue('#project'),'Model 42');
 assert.match(await p.innerText('footer'),/Save JSON/);
 await download('#save');assert.doesNotMatch(await p.innerText('footer'),/Save JSON/);
 await click('#zoomIn');await click('#fit');
 for(const width of [960,1280,1440]){
   await p.setViewportSize({width,height:800});
   for(const id of ['zh','en']){
     await click('#'+id);
     assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('#view').clientHeight>150));
   }
 }
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
 await ctx.close();
 for(const factor of [1.25,2]){
   const page=await browser.newPage({viewport:{width:1440/factor,height:900/factor},deviceScaleFactor:factor,offline:true});
   await page.goto(pathToFileURL(path.resolve(file)).href);
   await page.click('#zh');await page.click('#addNode');await page.fill('#name','接口'.repeat(40));
   await page.click('#en');assert.equal((await page.inputValue('#name')).length,80);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('#view').clientHeight>100));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight),'Header and footer fit the desktop');
   await page.click('#undo');await page.click('#fit');
   if(process.env.CAPTURE_DIR)await page.screenshot({path:path.join(process.env.CAPTURE_DIR,'zoom'+factor+'.png')});
   await page.close();
 }
}
(async()=>{const b=await chromium.launch({channel,headless:true});try{console.log(channel,b.version());await run(b);console.log('PASS');}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
