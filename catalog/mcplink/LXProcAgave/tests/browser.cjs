'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const {example}=require('../adapter/core.cjs');
const target=pathToFileURL(process.argv[2]||'LXProcAgave.html').href,channel=process.argv[3]||'msedge';
const pictures=process.env.CAPTURE_DIR;
const axe=process.env.AXE_PATH;
const viewport={width:1440,height:960};
const events=[];
async function start(){
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'agave-'+channel+'-'));
  const context=await chromium.launchPersistentContext(profile,{channel,headless:true,offline:true,
    viewport,locale:'zh-CN',acceptDownloads:true,args:['--disable-background-networking','--disable-sync']});
  context.setDefaultTimeout(6000);
  await context.route(/^https?:/,r=>{events.push('network');return r.abort()});
  const p=context.pages()[0];
  p.on('pageerror',e=>events.push(e.message));
  console.log(channel,await p.evaluate(()=>navigator.userAgent),os.release());
  return [context,p];
}
async function run(){
  assert.ok(fs.existsSync(process.argv[2]||'LXProcAgave.html'),'Build the page first');
  const [context,p]=await start();
  const click=s=>p.locator(s).click();
  const shot=async file=>{
    await p.evaluate(()=>window.scrollTo(0,0));
    if(pictures)await p.screenshot({path:path.join(pictures,file+'.png'),animations:'disabled'});
  };
  const check=async state=>{
    if(!axe)return;
    if(!await p.evaluate(()=>!!window.axe))await p.evaluate(fs.readFileSync(axe,'utf8'));
    const issues=await p.evaluate(async()=> (await window.axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target).slice(0,5)]));
    assert.deepEqual(issues,[],state+JSON.stringify(issues));
  };
  const lang=()=>p.locator('html').getAttribute('lang');
  const layout=async()=>{
    const gap=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    assert.ok(gap<=1,'overflow '+gap);
  };
  try{
    await p.goto(target);
    assert.equal(await lang(),'en');
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    await click('#sample');
    await p.mouse.move(0,0);
    await shot('en');
    assert.match(await p.locator('#inspect').innerText(),/atlas-mcp/);
    await check('overview');
    assert.match(await p.locator('main').ariaSnapshot(),/Session comparison/);
    await click('#services');
    await click('[data-key="atlas-mcp"]');
    await p.mouse.move(0,0);
    await shot('action');
    assert.match(await p.locator('#inspect').innerText(),/340/);
    await click('#roots');
    assert.match(await p.locator('#results').innerText(),/orbit-host/);
    await click('#processes');
    await click('#pivot');
    assert.match(await p.locator('#pivot').innerText(),/After/);
    await click('#uncertain');
    await click('#zh');
    assert.equal(await lang(),'zh-CN');
    assert.match(await p.locator('#inspect').innerText(),/4176/);
    await p.mouse.move(0,0);
    await click('#reset');
    await click('[data-key^="4176@"]');
    await shot('zh');
    await check('Chinese review');
    const reopened=await context.newPage();
    await reopened.goto(target);
    assert.equal(await reopened.locator('html').getAttribute('lang'),'zh-CN');await reopened.close();
    await p.reload();assert.equal(await lang(),'zh-CN');
    await click('#en');
    for(const width of [960,1280,1440]){
      await p.setViewportSize({width,height:900});
      for(const zoom of [1,1.25,2]){
        await p.evaluate(z=>document.documentElement.style.zoom=z,zoom);
        await layout();await click('#zh');await layout();await click('#en');
      }
      await p.evaluate(()=>document.documentElement.style.zoom='1');
    }
    await p.locator('#load').focus();await p.keyboard.press('Enter');
    await p.locator('#editor[open]').waitFor();
    await check('import');
    await p.fill('#before','{bad');
    await click('#compare');
    await p.waitForFunction(()=>!document.querySelector('#compare').disabled);
    await p.locator('#problem:not(:empty)').waitFor();
    console.log('recovery',await p.locator('#problem').innerText());
    p.once('dialog',d=>d.accept());
    const data=example();
    data.before.processes[1].name=data.after.processes[0].name='Echo Tool';
    const file={name:'snapshot.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data.before))};
    await p.setInputFiles('#beforeFile',file);
    await p.waitForFunction(()=>document.querySelector('#before').value.includes('Echo Tool'));
    await p.fill('#after',JSON.stringify(data.after));
    await p.fill('#host',String(data.host));
    await p.fill('#session',data.session);await p.fill('#tools','Echo Tool');
    await click('#editorZh');
    assert.equal(await p.inputValue('#before'),JSON.stringify(data.before));
    await click('#compare');await p.locator('#editor').waitFor({state:'hidden'});
    assert.match(await p.locator('#inspect').innerText(),/Echo Tool/);
    const download=p.waitForEvent('download');await click('#save');
    const result=JSON.parse(fs.readFileSync(await (await download).path(),'utf8'));
    assert.equal(result.summary.candidates,1);assert.equal(result.summary.candidateBytes,248*1048576);
    assert.match(result.review[0].check,/\p{Script=Han}/u);
    await p.fill('#search','zzzzz');assert.equal(await p.locator('#results [data-key]').count(),0);
    await click('#en');assert.equal(await p.inputValue('#search'),'zzzzz');
    await p.fill('#search','Echo');assert.equal(await p.locator('#results [data-key]').count(),1);
    p.once('dialog',d=>d.dismiss());await click('#sample');
    assert.match(await p.locator('#inspect').innerText(),/Echo Tool/);
    await click('#load');await p.keyboard.press('Escape');
    await click('#guide');await check('help');await p.keyboard.press('Escape');
    await click('#load');
    await p.fill('#before','broken');p.once('dialog',d=>d.dismiss());await click('#clear');
    assert.equal(await p.inputValue('#before'),'broken');
    const huge=example();
    huge.after.captured='2026-06-19T09:50:00Z';
    for(const side of ['before','after']){
      const worker=huge[side].processes.find(x=>x.pid===2168);
      worker.pid=4294967295;worker.rss=4194304;worker.unit='MiB';
      worker.name='Very long process name that should remain available for review';
      await p.fill('#'+side,JSON.stringify(huge[side]));
    }
    await p.fill('#tools',huge.before.processes[1].name);
    await click('#compare');await p.locator('#editor').waitFor({state:'hidden'});
    await layout();assert.match(await p.locator('#overview').innerText(),/2026-06-19/);
    assert.equal(await p.locator('td.mono').evaluateAll(nodes=>nodes.some(n=>n.scrollWidth>n.clientWidth)),false);
    await p.evaluate(()=>localStorage.setItem('LXProcAgave.language','invalid'));
    await p.reload();assert.equal(await lang(),'en');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}}));
    await p.reload();assert.equal(await lang(),'en');await click('#zh');assert.equal(await lang(),'zh-CN');
    await click('#sample');await click('#en');await layout();
    assert.deepEqual(events,[]);console.log('PASS offline desktop, keyboard, comparison, localization, recovery, JSON, layouts',axe?'and axe':'');
  }finally{await context.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
