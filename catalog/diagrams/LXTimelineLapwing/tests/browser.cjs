'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const C = require('../src/core.js');
const url=pathToFileURL(process.argv[2]).href;
const channel=process.argv[3]||'msedge';
const issues=[];
async function launchPage(browser,width=1440,height=900,scale=1,storage=true) {
  const context=await browser.newContext({offline:true,locale:'zh-CN',acceptDownloads:true,
    viewport:{width:Math.floor(width/scale),height:Math.floor(height/scale)},deviceScaleFactor:scale});
  const p=await context.newPage();
  p.setDefaultTimeout(6000);
  p.on('pageerror',e=>issues.push(e.message));
  p.on('request',req=>{if(/^https?:/.test(req.url()))issues.push('Network request')});
  if(!storage)await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('unavailable')}}));
  await p.goto(url);
  return p;
}
async function screenshot(p,file) {
  if(!process.env.PREVIEW_DIR)return;
  await p.mouse.move(2,2);
  await p.evaluate(()=>window.scrollTo(0,0));await p.waitForTimeout(200);
  await p.screenshot({path:path.join(process.env.PREVIEW_DIR,file+'.png')});
}
async function axe(p,stage){
  const script=process.env.AXE_PATH||process.env.AXE_JS;
  if(!script)return;
  if(!await p.evaluate(()=>!!window.axe))await p.addScriptTag({path:script});
  const {violations,version}=await p.evaluate(async()=>{
    const result=await window.axe.run();
    return {violations:result.violations.map(x=>[x.id,x.nodes.map(n=>[n.target,n.failureSummary])]),version:window.axe.version};
  });
  assert.deepEqual(violations,[]);
  console.log('axe',version,stage,'0 violations');
}
async function save(p,svg=false) {
  const [download]=await Promise.all([p.waitForEvent('download'),p.click(svg?'#export':'#save')]);
  assert.equal(download.suggestedFilename(),'LXTimelineLapwing.'+(svg?'svg':'json'));
  const result=fs.readFileSync(await download.path(),'utf8');
  await download.delete();
  return svg?result:C.parse(result);
}
async function open(p,contents,ok){
  const [chooser]=await Promise.all([p.waitForEvent('filechooser'),p.click('#open')]);
  await chooser.setFiles({name:'测试.json',mimeType:'application/json',buffer:Buffer.from(contents)});
  await p.waitForFunction(shouldPass=>{
    const s=document.querySelector('#notice');
    return !document.querySelector('#open').disabled && (shouldPass?/opened|已打开/.test(s.textContent):s.classList.contains('bad'));
  },ok);
}
async function drag(p,i,left,right=left) {
  const loc=p.locator('[data-lane="'+i+'"]');
  await loc.scrollIntoViewIfNeeded();
  const box=await loc.boundingBox();
  const total=await p.locator('#drawing').evaluate(el=>parseFloat(el.style.getPropertyValue('--w')));
  const move=(x,steps=1)=>p.mouse.move(box.x+total*(x+.5),box.y+box.height/2,{steps});
  await move(left);await p.mouse.down();await move(right,5);await p.mouse.up();
}
async function layout(p){
  const result=await p.evaluate(()=>({
    overflow:document.documentElement.scrollWidth>innerWidth+1,
    clipped:[...document.querySelectorAll('button')].filter(b=>b.offsetWidth&&b.scrollWidth>b.clientWidth+2&&
      !b.matches('.head,.measure,#rename')).map(b=>b.id||b.innerText)
  }));
  assert.deepEqual(result,{overflow:false,clipped:[]});
}
async function limits(browser){
  const p=await launchPage(browser);
  const d=C.sample();
  const visible=await p.evaluate(()=>document.documentElement.scrollHeight<=innerHeight);
  d.rows[0].cells=C.clock(128,1,1,false);d.rows[1].cells=['1'];
  await open(p,JSON.stringify(d),true);
  await p.click('#fit');
  const fit=await p.locator('#scroll').evaluate(el=>el.clientWidth>=el.scrollWidth-1);
  await p.click('#percent');
  await p.focus('#drawing');await p.keyboard.press('End');
  await p.keyboard.press('z');await p.keyboard.press('b');
  const edit=await save(p);assert.equal(edit.rows[0].cells.at(-1),'Z');assert.equal(edit.b.at,127);
  await p.click('#reload');
  const r=await p.locator('[data-lane="4"]').boundingBox();
  await p.mouse.dblclick(r.x+r.width/2+5,r.y+r.height/2);
  assert.ok(await p.isVisible('#input'),'double click edits a bus');
  await p.click('#cancel');
  await p.evaluate(()=>document.body.style.zoom='1.25');
  const area=await p.locator('[data-lane="0"]').boundingBox();
  await p.mouse.click(area.x+area.width*10.5/24,area.y+area.height/2);
  await p.keyboard.press('a');
  const at=(await save(p)).a.at;
  await p.context().close();
  assert.deepEqual({visible,fit,at},{visible:true,fit:true,at:10});
  console.log('128 cells, fit, absolute endpoints, double click and pointer at CSS zoom passed');
}
async function main(browser){
  const p=await launchPage(browser);
  const key=k=>p.keyboard.press(k),click=k=>p.click('#'+k),fill=(k,v)=>p.fill('#'+k,String(v));
  const read=k=>p.locator('#'+k).textContent();
  const lang=()=>p.getAttribute('html','lang');
  const lane=i=>'[data-lane="'+i+'"]';
  const storage=()=>p.evaluate(()=>localStorage.getItem('LXTimelineLapwing.language'));
  assert.equal(await lang(),'en');assert.equal(await storage(),null);
  assert.equal(await p.locator('.lane').count(),7);
  assert.match(await p.locator('body').ariaSnapshot(),/button "Export SVG"/);
  await layout(p);await screenshot(p,'en');await axe(p,'English');
  assert.deepEqual(await save(p),C.sample());
  await click('help');await key('Escape');await click('keys');await click('apply');
  await drag(p,1,0);await key('x');await key('End');await key('z');
  let d=await save(p);
  assert.equal(d.rows[1].cells[0],'X');assert.equal(d.rows[1].cells.at(-1),'Z');
  await key('Control+z');await click('redo');await click('undo');await click('undo');
  assert.deepEqual(await save(p),C.sample());
  await p.click('[data-tool="1"]');await drag(p,2,12,9);
  assert.equal((await save(p)).rows[2].cells.slice(9,13).join(''),'1111');
  await click('undo');await p.click('[data-tool="select"]');
  await drag(p,4,12,15);await key('Enter');await fill('input','0xB4');await click('apply');
  await drag(p,5,5);await click('next');
  assert.equal((await save(p)).a.at,8);await click('prev');assert.equal((await save(p)).a.at,8);
  await click('b');await click('next');assert.equal((await save(p)).b.at,18);
  await click('prev');assert.equal((await save(p)).b.at,16);
  const f=await p.locator('[data-flag="a"]').boundingBox();
  const rr=await p.locator('#ruler').boundingBox();
  await p.mouse.move(f.x+f.width/2,f.y+10);await p.mouse.down();
  await p.mouse.move(rr.x+rr.width*10/24,rr.y+15,{steps:4});await p.mouse.up();
  assert.equal((await save(p)).a.at,10);
  await click('mark');await fill('linkName','tWAIT');await p.selectOption('#sourcea','5');
  await screenshot(p,'action');await click('apply');
  d=await save(p);assert.equal(d.links.length,2);assert.equal(C.delta(d),30);
  assert.equal(d.rows[4].cells[12],'0xB4');
  await p.locator('#drawing').focus();await key('ArrowUp');await key('ArrowRight');
  await key('Shift+ArrowRight');await key('Shift+ArrowRight');
  await click('label');await fill('input','0xD2');await click('apply');
  await click('mark');await fill('linkName','tHOLD');
  await p.selectOption('#sourcea','5');await fill('ata',16);await fill('atb',18);
  await axe(p,'Link dialog');
  await key('Escape');await p.click('[data-link="1"].head');await click('remove');
  assert.equal((await save(p)).links.length,1);await click('undo');
  assert.equal((await save(p)).links.length,2);
  await click('reload');await click('zh');assert.equal(await lang(),'zh-CN');
  assert.equal(await storage(),'zh-CN');
  await click('rename');await fill('title','并行总线读取时序');await click('apply');
  await drag(p,3,9,14);await key('Enter');await fill('input','0x40');await click('apply');
  await screenshot(p,'zh');await axe(p,'Chinese');
  await p.reload();assert.equal(await lang(),'zh-CN');
  await click('rename');const longTitle='信号 < & " > '+ '时序读写'.repeat(18);
  await fill('title',longTitle);await click('apply');await layout(p);
  await click('edit');const longName='读取控制'.repeat(18)+'_N<&';
  await fill('signalName',longName);await fill('count',4);await click('apply');
  assert.equal((await save(p)).links.length,0);
  await click('undo');assert.equal((await save(p)).links.length,1);
  await click('redo');await layout(p);
  await drag(p,3,2,5);await key('Enter');
  const raw='<g id="test">&\'中文';await fill('input',raw);await click('apply');
  await click('in');const before=await save(p);const selected=await p.locator('.focusCell').boundingBox();
  await click('en');assert.equal(await lang(),'en');assert.equal(await storage(),'en');
  assert.deepEqual(await save(p),before);assert.equal(await read('percent'),'125%');
  assert.equal((await p.locator('.focusCell').boundingBox()).width,selected.width);
  await click('out');await click('fit');await click('percent');
  const result=await save(p,true);
  assert.equal(before.rows[2].name,longName);assert.equal(before.title,longTitle);
  assert.equal(before.rows[3].cells[5],raw);
  assert.ok(result.includes('&lt;g'));assert.ok(!result.includes(raw));
  assert.ok(await p.evaluate(({source,longName,raw})=>{
    const out=new DOMParser().parseFromString(source,'image/svg+xml');
    return !out.querySelector('parsererror,script,foreignObject,#test') && out.documentElement.textContent.includes(longName)
      && out.documentElement.textContent.includes(raw);
  },{source:result,longName,raw}));
  await click('new');assert.ok(await p.isVisible('#blank'));await axe(p,'Empty');
  await open(p,JSON.stringify(before),true);assert.deepEqual(await save(p),before);
  for (const data of ['{','{}',JSON.stringify({...before,step:-5}),Buffer.alloc(1048577),Buffer.from([255])]) {
    await open(p,data,false);assert.deepEqual(await save(p),before);
  }
  await open(p,JSON.stringify(C.sample()),true);assert.deepEqual(await save(p),C.sample());
  console.log('JSON recovery, escaped SVG, links, pointer and keyboard passed');
  await click('new');await click('first');await p.selectOption('#type','clock');
  await fill('count',0);await click('apply');assert.ok(await p.isVisible('#error'));
  await fill('count',11);await fill('hi',3);await fill('lo',2);await click('apply');
  assert.deepEqual((await save(p)).rows[0].cells,C.clock(11,3,2,false));
  await click('edit');await p.selectOption('#regen','yes');await p.selectOption('#firstLevel','1');
  await click('apply');assert.deepEqual((await save(p)).rows[0].cells,C.clock(11,1,1,true));
  await click('add');await p.selectOption('#type','bus');await fill('count',1);await fill('initial','β');await click('apply');
  await key('End');await key('a');await click('delta');
  await fill('ata',1);await fill('atb',0);await click('apply');assert.equal(C.delta(await save(p)),5);
  await click('scale');await fill('step',12);await p.selectOption('#unit','µs');await click('apply');
  d=await save(p);assert.equal(C.delta(d),12);assert.equal(d.unit,'µs');
  await click('edit');await click('remove');assert.equal((await save(p)).rows.length,1);
  await click('undo');assert.equal((await save(p)).rows.length,2);
  await click('new');await click('example');await drag(p,0,1);
  await key('Home');await key('a');await key('End');await key('b');
  await p.focus('[data-flag="b"]');await key('End');
  const bound=await save(p);assert.equal(bound.a.at,0);assert.equal(bound.b.at,24);
  await click('delta');await fill('ata',0);await fill('atb',0);await click('apply');
  assert.equal(C.delta(await save(p)),0);
  await p.evaluate(()=>localStorage.setItem('LXTimelineLapwing.language','invalid'));
  await p.reload();assert.equal(await lang(),'en');assert.equal(await storage(),'invalid');
  await p.context().close();
}
async function matrix(browser) {
  for(const [width,scale] of [[960,1],[1280,1],[1440,1],[1280,1.25],[1440,2],[960,2]]){
    const p=await launchPage(browser,width,900,scale,false);
    for(const l of ['en','zh']){
      await p.click('#'+l);await layout(p);
      assert.equal(await p.getAttribute('html','lang'),l==='en'?'en':'zh-CN');
      await p.click('#add');await p.click('#cancel');
      await p.focus('#drawing');await p.keyboard.press('End');await p.keyboard.press('x');
      assert.equal((await save(p)).rows[2].cells.at(-1),'X');
      await p.click('#undo');await p.click('#in');await p.click('#fit');await p.click('#percent');
    }
    await p.reload();assert.equal(await p.getAttribute('html','lang'),'en');
    await p.context().close();
    console.log('Desktop',width,'at',scale*100+'%', 'both locales, blocked storage passed');
  }
}
(async()=>{
  const browser=await chromium.launch({channel});
  try{
    console.log(channel,browser.version(),process.platform);
    await limits(browser);await main(browser);await matrix(browser);
    assert.deepEqual(issues,[]);console.log('PASS. No page errors or HTTP requests.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
