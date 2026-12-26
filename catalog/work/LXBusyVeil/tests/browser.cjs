'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const [file,channel]=process.argv.slice(2);
const dest=process.env.LX_EVIDENCE;
let axePath=process.env.AXE_PATH;
if(!axePath) {
  try { axePath=require.resolve('axe-core/axe.min.js'); }
  catch { console.warn('No axe-core found. Skipping accessibility scans. See docs/testing.md for the full suite.'); }
}
const axe=axePath && fs.readFileSync(axePath,'utf8');
const url=file.startsWith('file:')?new URL(file).href:pathToFileURL(file).href;
const key='LXBusyVeil.language';
const envelope=(events)=>'BEGIN:VCALENDAR\r\nVERSION:2.0\r\n'+events.map(s=>'BEGIN:VEVENT\r\n'+s+'\r\nEND:VEVENT').join('\r\n')+'\r\nEND:VCALENDAR';
const input=(name,data)=>({name,mimeType:'text/calendar',buffer:Buffer.from(data)});
const marker='SyntheticOwner823';
const main='DTSTART:20260601T083000Z\nDURATION:PT2H\nRRULE:FREQ=DAILY;COUNT=5\nEXDATE:20260602T083000Z';
const extra='\nSUMMARY:'+marker+'\nLOCATION:844 Fictional Crescent\nATTENDEE;CN="Imaginary Guest":mailto:guest@example.invalid\nDESCRIPTION:https://meet.example.invalid/room456\nURL:https://example.invalid/room456';
function batch(privateData) {
  return [input(privateData?marker.repeat(8)+'.ics':'a.ics',envelope([main+(privateData?extra:''),
    'DTSTART:20260604T233000Z\nDURATION:PT2H'])),
    input('b.ics',envelope(['DTSTART:20260601T101500Z\nDURATION:PT1H','DTSTART:20260602T130000Z\nDURATION:PT4H']))];
}
function verifyPNG(bytes) {
  assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  const chunks=[];
  let i=8;
  while(i<bytes.length) {
    const n=bytes.readUInt32BE(i);
    chunks.push(bytes.toString('ascii',i+4,i+8));
    i+=n+12;
  }
  assert.equal(i,bytes.length);
  assert.match(chunks.join(' '),/^IHDR (IDAT )+IEND$/);
  for (const secret of [marker,'Fictional','example.invalid','room456','Imaginary']) assert(!bytes.includes(secret));
}
async function run(browser) {
  const ctx=await browser.newContext({offline:true,locale:'zh-CN',timezoneId:'Asia/Shanghai',
    viewport:{width:1440,height:940},reducedMotion:'reduce'});
  const errors=[];
  ctx.on('request',r=>{if(/^https?:/.test(r.url())) errors.push(r.url());});
  const p=await ctx.newPage();
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(15000);
  const $=s=>p.locator('#'+s);
  const lang=async v=>assert.equal(await p.locator('html').getAttribute('lang'),v);
  const shot=async name=>{
    if(!dest) return;
    await p.mouse.move(10,10);
    await p.evaluate(()=>window.scrollTo(0,0));
    await p.screenshot({fullPage:true,path:path.join(dest,name+'.png')});
  };
  const ranges=async(a,b)=>{
    await $('from').fill(a); await $('to').fill(b);
    await $('zone').selectOption('UTC');
  };
  const upload=async files=>{
    await $('files').setInputFiles(files);
    await p.waitForFunction(()=>document.querySelector('main').getAttribute('aria-busy')==='false');
  };
  async function layout(w,h) {
    await p.setViewportSize({width:w,height:h});
    const bad=await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('button, label,summary,h1,h2,p,section')].filter(
      e=>e.clientWidth && e.scrollWidth>e.clientWidth+2).map(e=>e.id||e.tagName));
    assert.deepEqual(bad,[],'Overflow '+w+' '+bad.join(','));
  }
  async function audit(label) {
    if(!axe) return;
    const violations=await p.evaluate(async code=>{
      if(!window.axe) (0,eval)(code);
      return (await window.axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target+' '+n.failureSummary)]);
    }, axe);
    assert.deepEqual(violations,[]);
    console.log('axe',label,0);
  }
  async function save() {
    const wait=p.waitForEvent('download');
    await $('save').focus();
    await p.keyboard.press('Enter');
    const d=await wait;
    assert.equal(d.suggestedFilename(),'busy-times.png');
    const bytes=fs.readFileSync(await d.path());
    verifyPNG(bytes);
    const same=await p.evaluate(async b=>{
      const src=document.querySelector('canvas');
      const bitmap=await createImageBitmap(new Blob([Uint8Array.from(atob(b),x=>x.charCodeAt(0))]));
      const tmp=document.createElement('canvas');
      tmp.width=bitmap.width; tmp.height=bitmap.height;
      tmp.getContext('2d').drawImage(bitmap,0,0);
      return src.toDataURL()===tmp.toDataURL();
    },bytes.toString('base64'));
    assert(same,'pixel mismatch');
    return bytes;
  }
  await p.goto(url);
  await lang('en');
  assert.match(await p.title(),/LXBusyVeil/);
  assert(await $('save').isEnabled() && await $('sheet').isVisible());
  assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),null);
  await shot('en');
  await p.evaluate(()=>{
    const read=File.prototype.arrayBuffer;
    File.prototype.arrayBuffer=function() {
      return new Promise(resolve=>{window.resumeRead=()=>resolve(read.call(this));});
    };
  });
  await $('files').setInputFiles(batch(true));
  assert.equal(await p.locator('main').getAttribute('aria-busy'),'true');
  assert(await $('save').isDisabled());
  await $('clear').click();
  await p.evaluate(()=>window.resumeRead());
  assert.equal(await p.locator('main').getAttribute('aria-busy'),'false','clear must end reading');
  assert(await $('save').isDisabled());
  await p.reload();
  for(const w of [960,1110,1280]) {
    await layout(w,800);
    const size=await $('sheet').evaluate(c=>c.clientWidth*26/c.width);
    assert(size>=11,'Time labels too small at '+w+'px: '+size);
  }
  await layout(1440,940);
  await audit('sample en');
  await save();
  await $('zh').focus(); await p.keyboard.press('Space'); await lang('zh-CN');
  await p.reload(); await lang('zh-CN');
  await audit('sample zh-CN');
  await $('help').click(); assert(await p.locator('dialog').isVisible());
  await p.keyboard.press('Escape');
  await p.evaluate(k=>localStorage.setItem(k,'invalid'),key);
  await p.reload(); await lang('en');
  await $('clear').click(); assert(await $('save').isDisabled());
  await $('demo').click(); assert(await $('save').isEnabled());
  await ranges('2026-06-01','2026-06-05');
  await upload(batch(true));
  assert.equal(await $('list').locator('li').count(),5);
  const text=await $('list').textContent();
  for(const t of ['08:30–11:15','13:00–17:00','23:30–24:00','00:00–01:30']) assert(text.includes(t),t);
  assert(!(await p.locator('body').innerText()).includes(marker));
  const png=await save();
  await p.mouse.move(10,10);
  await shot('action');
  await upload(batch(false));
  assert.deepEqual(await save(),png);
  await $('zone').selectOption('Asia/Shanghai');
  assert((await $('list').textContent()).includes('16:30–19:15'));
  await $('zh').click();
  await lang('zh-CN');
  assert.equal(await $('from').inputValue(),'2026-06-01');
  assert.equal(await $('zone').inputValue(),'Asia/Shanghai');
  await p.locator('summary').click();
  await shot('zh');
  await p.locator('summary').click();
  await audit('loaded zh-CN');
  await $('en').click(); await lang('en');
  assert.equal(await $('zone').inputValue(),'Asia/Shanghai');
  await audit('loaded en');
  for (const [w,h] of [[960,760],[1280,840],[1440,1000],[720,500]]) {
    await layout(w,h);
    await $('zh').click(); await layout(w,h);
    await $('en').click();
  }
  const chooser=p.waitForEvent('filechooser');
  await $('clear').click();
  await $('pick').focus();
  assert.equal(await p.evaluate(()=>document.activeElement.id),'pick');
  await p.keyboard.press('Enter');
  await (await chooser).setFiles(batch(true));
  await ranges('2026-06-01','2026-06-05');
  await p.waitForFunction(()=>!document.querySelector('#save').disabled);
  assert.deepEqual(await save(),png);
  await layout(720,500);
  await shot('zoom');
  await audit('zoom en');
  await $('help').click();
  await audit('help en');
  await $('close').click();
  const tree=await p.locator('main').ariaSnapshot();
  for (const word of ['Choose ICS files','Download PNG','Display time zone','Calendar of busy times']) assert(tree.includes(word),word);
  await $('zh').click(); await audit('zoom zh-CN');
  await $('help').click(); await audit('help zh-CN'); await p.keyboard.press('Escape');
  await save();
  for(const bad of [envelope([main.replace('DAILY','HOURLY')]),envelope([main.replace('DTSTART:20260601T083000Z','DTSTART;TZID=Unknown/Mars:20260601T083000')]),
    envelope([main]).slice(0,-10),Buffer.from([255,254,0])]) {
    await upload([...batch(true),input('bad.ics',bad)]);
    assert(await $('save').isDisabled());
    assert(!(await $('sheet').isVisible()));
    assert(await $('notice').isVisible());
    assert.match(await $('notice').innerText(),/第 3 个/);
  }
  await audit('blocked zh-CN');
  await upload(batch(false));
  await ranges('2026-03-08','2026-03-08');
  await $('zone').selectOption('America/New_York');
  assert(await $('save').isDisabled());
  await $('utc').click(); assert.equal(await $('zone').inputValue(),'UTC');
  await ranges('2026-06-01','2026-07-02');
  assert(await $('save').isDisabled());
  await ranges('2026-06-01','2026-07-01');
  assert(await $('save').isEnabled()); await save();
  await ranges('2026-09-01','2026-09-07');
  assert(await $('save').isDisabled());
  await $('jump').click(); assert(await $('save').isEnabled());
  await $('demo').click();
  await $('next').click(); assert(await $('save').isDisabled());
  await $('prev').click(); assert(await $('save').isEnabled());
  await ranges('2026-06-01','2026-06-07');
  const split=envelope([main+'\nSUMMARY:样本']);
  const bytes=Buffer.from(split);
  const i=bytes.indexOf('样')+1;
  await upload([input('folded.ICS',Buffer.concat([bytes.subarray(0,i),Buffer.from('\r\n '),bytes.subarray(i)]))]);
  assert(await $('save').isEnabled());
  await $('clear').click();
  await $('pick').evaluate((el,data)=>{
    const drop=new DataTransfer();
    drop.items.add(new File([data],'sample.ics'));
    el.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:drop}));
  },split);
  await p.waitForFunction(()=>!document.querySelector('#save').disabled);
  assert.equal(await $('list').locator('li').count(),4);
  assert.deepEqual(await p.evaluate(()=>Object.keys(localStorage)),[key]);
  await ctx.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('storage blocked');}}));
  await p.reload(); await lang('en'); await $('zh').click(); await lang('zh-CN');
  await save();
  await p.reload(); await lang('en');
  assert.deepEqual(errors,[]);
  await ctx.close();
  const zoom=await browser.newContext({offline:true,locale:'en-US',viewport:{width:720,height:500},deviceScaleFactor:2});
  const q=await zoom.newPage();
  await q.goto(url);
  await q.locator('#from').fill('2026-06-01');
  await q.locator('#to').fill('2026-06-05');
  await q.locator('#files').setInputFiles(batch(true));
  await q.waitForFunction(()=>!document.querySelector('#save').disabled);
  assert(await q.evaluate(()=>document.documentElement.scrollWidth===720 && devicePixelRatio===2));
  await q.locator('#save').focus();
  const pending=q.waitForEvent('download');
  await q.keyboard.press('Enter');
  verifyPNG(fs.readFileSync(await (await pending).path()));
  await q.locator('#zh').click();
  assert.equal(await q.locator('html').getAttribute('lang'),'zh-CN');
  assert(await q.evaluate(()=>document.documentElement.scrollWidth===720));
  await zoom.close();
  console.log('PASS',channel,browser.version(),'offline, bilingual, keyboard, storage, layouts, batch, exceptions, PNG, recovery');
}
(async()=>{
  assert(['msedge','chrome'].includes(channel));
  const browser=await chromium.launch({channel,headless:true});
  try { await run(browser); } finally { await browser.close(); }
})().catch(e=>{console.error(e); process.exitCode=1;});
