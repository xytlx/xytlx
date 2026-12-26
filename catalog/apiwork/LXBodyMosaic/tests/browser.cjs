'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict'), fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const [target,channel='msedge']=process.argv.slice(2);
const shots=process.env.MOSAIC_SHOTS;
const axe=process.env.AXE_JS||process.env.AXE_PATH;
(async()=>{
 const browser=await chromium.launch({channel,headless:true});
 try{
  const context=await browser.newContext({locale:'zh-CN',offline:true,acceptDownloads:true,viewport:{width:1440,height:900}});
  const external=[],errors=[];
  await context.route(/^https?:/,route=>{external.push(route.request().url());return route.abort()});
  // Capture the supplied text in this test context only. Never touch the OS clipboard.
  await context.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>{window.captured=s}}}));
  let page;
  const open=async()=>{
    page=await context.newPage();
    page.setDefaultTimeout(8500);
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL(path.resolve(target)).href);
  };
  const get=s=>page.locator(s),click=s=>get(s).click(),fill=(s,v)=>get(s).fill(v),select=(s,v)=>get(s).selectOption(v);
  const lang=async v=>assert.equal(await get('html').getAttribute('lang'),v);
  const capture=async name=>{
    await page.mouse.move(0,0);
    await page.evaluate(()=>document.fonts.ready);
    if(shots) await page.screenshot({path:path.join(shots,name+'.png'),animations:'disabled'});
  };
  async function audit(stage){
    if(!axe) return;
    if(!await page.evaluate(()=>!!window.axe)) await page.addScriptTag({content:fs.readFileSync(axe,'utf8')});
    const result=await page.evaluate(async()=> (await window.axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]));
    assert.deepEqual(result,[],stage+' '+JSON.stringify(result));
  }
  async function download(){
    const pending=page.waitForEvent('download');
    await click('#save');
    const d=await pending;
    return fs.readFileSync(await d.path(),'utf8');
  }
  const save=()=>click('#save'), cancel=()=>click('#cancel');
  await open();
  await lang('en');
  assert.equal(await page.evaluate(()=>localStorage.length),0);
  assert.equal(await get('#list button').count(),5);
  assert.ok(await get('.brand img').evaluate(el=>el.complete&&el.naturalWidth>0));
  await capture('en'); await audit('start');
  await click('#changes'); assert.ok(await get('#panel tbody tr').count()>=3);
  await audit('changes');
  await click('#duplicate');await fill('#name','Priority gift');
  await fill('#body',JSON.stringify({orderId:'ORD-2051',items:[{sku:'MUG-02',quantity:3}],delivery:{method:'priority',window:'Morning',zone:'West'},gift:true,note:'Include a card',wrap:'linen'}));
  await save();await click('#changes');
  assert.equal(await get('#panel tbody tr').count(),9);
  await capture('action');
  await click('#compare'); await click('#zh');await lang('zh-CN');
  await click('#rules');assert.equal(await get('.issue').count(),1);
  await capture('zh');await audit('Chinese');
  await click('#compare');await click('#delete');await click('#list button:nth-child(3)');
  await click('#en'); await click('#swap');
  await click('#copy'); assert.ok(JSON.parse(await page.evaluate(()=>window.captured)).items);
  const original=await get('h1').textContent();
  await page.keyboard.press('Alt+ArrowDown');
  assert.notEqual(await get('h1').textContent(),original);
  await click('#rules');await audit('rules');
  await click('#addRule');await fill('#pointer','/absent');await save();
  assert.ok(await get('#panel .issue').count()>0);
  await click('#compare');await click('#duplicate');
  await fill('#name',original);await save();
  assert.match(await get('#error').innerText(),/already/i);
  await fill('#name','Branch X');await fill('#body','{"ok":false,"id":9007199254740993}');
  await click('#dialogZh'); await lang('zh-CN');
  assert.match(await get('#body').inputValue(),/9007199254740993/);
  await click('#dialogEn'); await save();await click('#copy');
  assert.match(await page.evaluate(()=>window.captured),/9007199254740993/);
  await click('#edit');await fill('#body','{');await save();assert.ok(await get('#error').innerText());
  await fill('#body','{"a":true}');await page.keyboard.press('Control+Enter');
  await click('#delete');await click('#undo');assert.equal(await get('h1').textContent(),'Branch X');
  await click('#addSet');await fill('#name','QA');await save();await audit('empty');
  await click('#create');await fill('#name','Example');await fill('#body','{"ok":false,"code":"sample"}');await save();
  await click('#import');await select('#format','jsonl');await fill('#name','Row');
  await get('#file').setInputFiles({name:'rows.jsonl',mimeType:'text/plain',buffer:Buffer.from('false\nnull\n[true]')});
  await get('#body').evaluate(el=>new Promise(resolve=>{if(el.value)resolve();else el.addEventListener('input',resolve,{once:true})}));
  await save();assert.equal(await get('#list button').count(),4);
  await click('#import');await select('#format','json');await fill('#name','Row 1');await fill('#body','{"hi":4}');await save();
  assert.match(await get('#error').innerText(),/already/i);await cancel();
  await click('#export');await click('#mask');await fill('#keys','code');await audit('mask');
  const masked=await download();assert.ok(masked.includes('***')&&!masked.includes('sample'));
  await click('#export');const fixture=await download();assert.equal(JSON.parse(fixture).items.length,4);
  await click('#export');await select('#format','openapi');const examples=await download();
  assert.equal(JSON.parse(examples).examples.Example.value.code,'sample');
  for(const [fmt,text] of [['fixture',fixture],['openapi',examples]]){
    await click('#addSet');await fill('#name','Copy '+fmt);await save();
    await click('#import');await select('#format',fmt);await fill('#body',text);await save();
    assert.equal(await get('#list button').count(),4,fmt+' '+await get('#error').textContent());
  }
  await click('#import');await select('#format','fixture');await fill('#body',fixture);await click('#restoreGroup');await save();
  assert.match(await get('#error').innerText(),/already/);
  await fill('#body',JSON.stringify({...JSON.parse(fixture),name:'Restored'}));await save();
  assert.equal(await get('#sets option:checked').textContent(),'Restored');
  await click('#import');await fill('#body','[null,false]');await fill('#name','Single array');await save();
  assert.equal(await get('#list button').count(),5);
  await click('#rules');await click('#addRule');await fill('#pointer','/0');await select('#type','boolean');await fill('#enum','[0]');
  await save();assert.ok(await get('#error').innerText());
  await fill('#enum','[false,true]');await save();
  // Row 3 is [true], the one body that satisfies /0.
  assert.equal(await get('.issue').count(),4);
  assert.match(await get('.check:has(.pass)').textContent(),/Row 3/);
  await select('#sets','0');await click('#compare');
  await fill('#filter','does not match');assert.equal(await get('#list button').count(),0);
  await fill('#filter','');
  for(const [width,height,zoom] of [[960,720,1],[1280,800,1],[1440,900,1],[1280,800,1.25],[1440,900,2],[960,720,2]]){
    await page.setViewportSize({width,height});
    await page.evaluate(z=>document.documentElement.style.zoom=String(z),zoom);
    for(const s of ['#zh','#en']){
      await click(s);
      const size=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
      assert.ok(size[0]<=size[1]+2,JSON.stringify([width,zoom,size]));
      await click('#edit');
      assert.ok(await get('dialog').evaluate(d=>d.getBoundingClientRect().right<=innerWidth+2));
      await page.keyboard.press('Escape');assert.ok(!await get('dialog').isVisible());
    }
  }
  await click('#zh');await page.close();await open();await lang('zh-CN');
  assert.equal(await page.evaluate(()=>localStorage.length),1);
  await page.evaluate(()=>localStorage.setItem(localStorage.key(0),'xx'));
  await page.reload();await lang('en');
  await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}}));
  await page.reload();await lang('en');await click('#zh');await lang('zh-CN');await click('#en');await lang('en');
  await page.evaluate(()=>navigator.clipboard.writeText=async()=>{throw Error('disabled')});
  await click('#copy');assert.ok(await get('#body').inputValue());await cancel();
  await click('#help');await audit('help');await cancel();
  assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
  console.log('PASS',channel,browser.version(),'offline, editing, groups, clipboard stub, field checks, file round trips, recovery, languages, keyboard, desktop widths, CSS zoom',axe?'axe enabled':'');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
