const {chromium}=require('playwright');
const path=require('node:path'),fs=require('node:fs'),os=require('node:os'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const entry=pathToFileURL(path.resolve(process.argv[2]||'LXVolumeCrocus.html')).href;
const channel=process.argv[3]||'chrome';
const start=fs.readFileSync(new URL(entry)).subarray(0,1024).toString('utf8');
assert.ok(start.includes('<meta charset="utf-8">'),'Declare UTF-8 in the first 1024 bytes');
async function test(){
 const browser=await chromium.launch({channel,headless:true});
 console.log(process.platform,os.release(),channel,browser.version());
 try{
  const ctx=await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:900}});
  const p=await ctx.newPage(), errors=[];
  p.setDefaultTimeout(30000);
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  p.on('pageerror',e=>errors.push(e.message));
  const get=s=>p.locator(s).first(), click=async s=>{
   if(s==='#yes'||s==='#cancel'){
    await p.evaluate(()=>{window.closedDialog=new Promise(done=>document.querySelector('#confirm').addEventListener('close',()=>done(true),{once:true}))});
    await get(s).click();await p.evaluate(()=>window.closedDialog);
   }else await get(s).click();
  };
  const snap=async name=>{if(process.env.CROCUS_SHOTS)await p.screenshot({path:path.join(process.env.CROCUS_SHOTS,name+'.png')})};
  await p.goto(entry);await p.waitForSelector('.track');
  assert.equal(await get('html').getAttribute('lang'),'en');
  assert.equal(await p.evaluate(()=>localStorage.getItem('crocus.lang')),null);
  assert.equal(await p.locator('.track').count(),3);
  await p.waitForFunction(()=>document.querySelector('audio').duration>0);
  assert.ok(await p.evaluate(()=>[...document.querySelectorAll('audio')].every(a=>a.paused)));
  assert.equal(await get('#zh').innerText(),'简体中文');
  await snap('en');
  if(process.env.AXE_PATH){
   await p.addScriptTag({content:fs.readFileSync(process.env.AXE_PATH,'utf8')});
   const issues=await p.evaluate(async()=> (await axe.run()).violations.map(x=>[x.id,x.nodes[0].target]));
   console.log('HTML axe',JSON.stringify(issues));assert.deepEqual(issues,[]);
  }
  await click('#play');await p.waitForFunction(()=>document.querySelector('audio').currentTime>0);
  await click('#play');await get('#gain').fill('24');await click('#setGain');
  assert.equal(await get('audio').evaluate(a=>a.volume),.24);
  await click('#restore');await click('#cancel');assert.equal(await get('audio').evaluate(a=>a.volume),.24);
  await click('#restore');await click('#yes');
  assert.equal(await get('audio').evaluate(a=>a.volume),.42);
  await get('#site').fill('https://media.example/play');await get('#level').fill('27');await click('#save');
  await click('#example');await click('#test');
  assert.equal(await get('audio').evaluate(a=>a.volume),.27);
  await click('#restore');await get('#confirm[open]').waitFor();await snap('action');await click('#cancel');
  await p.locator('.track').nth(2).click();
  await get('#site').fill('example.org');await click('#zh');
  assert.equal(await get('#site').inputValue(),'example.org');
  assert.equal(await get('html').getAttribute('lang'),'zh-CN');await snap('zh');
  await p.reload();assert.equal(await get('html').getAttribute('lang'),'zh-CN');
  await click('#en');await get('#open').focus();await p.keyboard.press('Alt+/');
  await get('#query').fill('export');await p.keyboard.press('Enter');
  assert.equal(await p.evaluate(()=>document.activeElement.id),'export');
  await p.keyboard.press('Alt+/');await p.keyboard.press('Escape');assert.equal(await p.evaluate(()=>document.activeElement.id),'export');
  const dl=p.waitForEvent('download');await click('#export');const file=await (await dl).path();
  const raw=fs.readFileSync(file,'utf8'), rules=JSON.parse(raw).rules;
  assert.ok(rules.some(x=>x.site==='https://media.example'&&x.volume===27));
  await click('#clear');await click('#yes');assert.equal(await p.locator('.rule').count(),0);
  const upload=data=>get('#ruleFile').setInputFiles({name:'preset.json',mimeType:'application/json',buffer:Buffer.from(data)});
  await upload('bad');await p.waitForSelector('#status[data-kind=error]');
  await upload(raw);await click('#cancel');assert.equal(await p.locator('.rule').count(),0);
  await upload(raw);await click('#yes');assert.equal(await p.locator('.rule').count(),rules.length);
  const bytes=await p.evaluate(async()=>{
   const blob=await (await fetch(document.querySelector('audio').src)).blob();
   const reader=new FileReader();reader.readAsDataURL(blob);
   return new Promise(resolve=>{reader.onload=()=>resolve(reader.result.split(',')[1])});
  });
  await get('#files').setInputFiles({name:'本机 sample <1>.wav',mimeType:'audio/wav',buffer:Buffer.from(bytes,'base64')});
  await p.waitForFunction(()=>document.querySelector('#name').textContent.includes('本机'));
  assert.ok(await get('audio').evaluate(a=>a.paused));
  await click('#zh');assert.equal(await get('#name').innerText(),'本机 sample <1>.wav');
  await click('#remove');await click('#en');
  await get('#files').setInputFiles({name:'broken.wav',mimeType:'audio/wav',buffer:Buffer.from('invalid')});
  await p.waitForFunction(()=>document.querySelector('#play').disabled);
  await click('#remove');
  for(let i=0;i<3;i++)await click('#remove');
  assert.equal(await p.locator('.track').count(),0);await click('#samples');
  assert.equal(await p.locator('.track').count(),3);
  await p.setViewportSize({width:880,height:680});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.evaluate(()=>localStorage.setItem('crocus.lang','invalid'));await p.reload();
  assert.equal(await get('html').getAttribute('lang'),'en');
  await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}}));
  await p.reload();await click('#zh');await get('#site').fill('a.example');await click('#save');
  assert.equal(await p.locator('.rule').count(),1);
  assert.deepEqual(errors,[]);
  console.log('PASS offline playback, restore, local input, exchange, language, storage, keyboard');
 }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1});
