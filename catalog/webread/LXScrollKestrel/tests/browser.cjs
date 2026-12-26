const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const channel=process.argv[3]||'chrome';
const url=pathToFileURL(path.resolve(process.argv[2]||'LXScrollKestrel.html')).href;
async function main(){
 const b=await chromium.launch({channel});
 try{
  const context=await b.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:900}});
  const p=await context.newPage(), errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(5500);
  const el=id=>p.locator('#'+id), click=id=>el(id).click();
  const lang=()=>p.locator('html').getAttribute('lang');
  const top=()=>el('track').evaluate(n=>n.scrollTop);
  const snap=async name=>{
    if(process.env.QA_DIR && channel==='chrome')await p.screenshot({path:path.join(process.env.QA_DIR,name+'.png')});
  };
  async function axe(){
    if(!process.env.AXE_PATH)return;
    await p.evaluate(require('node:fs').readFileSync(process.env.AXE_PATH,'utf8'));
    const issues=await p.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>[n.target,n.failureSummary]).slice(0,4)]));
    assert.deepEqual(issues,[]);
  }
  await p.goto(url);
  console.log(channel,b.version());
  assert.equal(await lang(),'en');
  assert.equal(await p.evaluate(()=>localStorage.length),0);
  await snap('en');await axe();
  const tree=await p.locator('main').ariaSnapshot();
  assert.ok(tree.includes('slider "Wheel speed"') && tree.includes('button "Test scroll"'));
  await el('speed').focus();await p.keyboard.press('End');
  assert.equal(await el('speed').inputValue(),'4');
  await el('track').hover();await p.mouse.wheel(0,65);
  await p.waitForFunction(()=>document.querySelector('#track').scrollTop>=255);
  await click('pause');assert.equal(await el('pause').getAttribute('aria-pressed'),'true');
  const old=await top();await click('zh');
  assert.equal(await lang(),'zh-CN');assert.equal(await el('speed').inputValue(),'4');
  assert.ok(Math.abs((await top())-old)<3);
  await click('pause');await click('reset');await click('long');await click('fast');
  await click('step');await p.waitForFunction(()=>document.querySelector('#track').scrollTop>80);
  await click('home');await el('unit').selectOption('1');await click('step');await p.waitForFunction(()=>document.querySelector('#track').scrollTop===80);await p.mouse.move(5,5);await snap('zh');await axe();
  await p.reload();assert.equal(await lang(),'zh-CN');await click('en');
  await click('nested');await el('inside').hover();await p.mouse.wheel(0,50);
  await p.waitForFunction(()=>document.querySelector('#inside').scrollTop>0);
  assert.equal(await top(),0);
  await el('inside').evaluate(n=>n.scrollTop=n.scrollHeight);await p.mouse.wheel(0,50);
  await p.waitForFunction(()=>document.querySelector('#track').scrollTop>0);
  await click('long');
  const inFlight=await p.evaluate(async()=>{
    const box=document.getElementById('track');
    for(let i=0;i<8;i++){
      await new Promise(resolve=>requestAnimationFrame(()=>resolve()));
      box.dispatchEvent(new WheelEvent('wheel',{deltaY:8,cancelable:true,bubbles:true}));
    }
    return box.scrollTop;
  });
  assert.ok(inFlight>0,'continuous input must move before the burst ends');
  await p.waitForFunction(()=>document.getElementById('track').scrollTop===96);
  await click('custom');await click('useText');assert.ok(await el('textError').isVisible());
  const raw='<svg onload="throw 1"> Test 试读';
  await el('draft').fill(raw);await p.click('#text [data-lang="zh-CN"]');assert.equal(await el('draft').inputValue(),raw);
  await click('useText');assert.ok((await el('track').textContent()).includes(raw));
  await click('custom');
  await el('textFile').setInputFiles({name:'big.txt',mimeType:'text/plain',buffer:Buffer.alloc(100001)});
  assert.ok(await el('textError').isVisible());assert.equal(await el('draft').inputValue(),raw);
  await el('textFile').setInputFiles({name:'sample.txt',mimeType:'text/plain',buffer:Buffer.from('Sample note')});
  await p.waitForFunction(()=>document.querySelector('#draft').value==='Sample note');
  await click('useText');await click('share');
  const good=await el('code').inputValue();
  await el('code').fill('broken');await click('apply');assert.ok(await el('codeError').isVisible());
  await el('code').fill('SK1/2/24/0');await click('apply');assert.equal(await el('speed').inputValue(),'2');
  await click('short');await el('unit').selectOption('1');await click('step');assert.equal(await top(),48);
  await el('unit').selectOption('2');await click('step');assert.ok(await top()>100);
  await click('share');await el('code').fill(good);await click('apply');
  await click('install');await axe();await p.keyboard.press('Escape');assert.ok(!(await p.locator('dialog[open]').count()));
  for(const width of [960,1280,1440])for(const zoom of [1,1.25,2]){
    await p.setViewportSize({width,height:900});
    await p.evaluate(z=>document.documentElement.style.zoom=z,zoom);
    for(const l of ['en','zh']){
      await click(l);
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2 && [...document.querySelectorAll('button')].every(n=>!n.offsetWidth||n.scrollWidth<=n.clientWidth+2)),width+' at '+zoom+' '+l);
    }
  }
  await p.evaluate(()=>localStorage.setItem('lxsk.lang','fr'));await p.reload();assert.equal(await lang(),'en');
  await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('unavailable')}}));
  await p.reload();assert.equal(await lang(),'en');await click('zh');assert.equal(await lang(),'zh-CN');
  await click('step');await p.waitForFunction(()=>document.querySelector('#track').scrollTop>0);
  await p.emulateMedia({reducedMotion:'reduce'});await p.waitForFunction(()=>document.querySelector('#smooth').disabled);
  await click('home');await click('step');assert.equal(await top(),120);
  assert.deepEqual(errors,[]);
  console.log('Offline reader, input, calibration, bilingual, keyboard, storage, sizes, CSS zoom OK',process.env.AXE_PATH?'axe OK':'axe skipped');
 }finally{await b.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
