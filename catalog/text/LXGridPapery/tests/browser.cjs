'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const [, , file, channel] = process.argv;
assert.ok(file && fs.existsSync(file), 'Expected a built HTML file');
assert.ok(['msedge','chrome'].includes(channel));
const url = pathToFileURL(path.resolve(file)).href;
const evidence = process.env.GRID_EVIDENCE;
let axe = process.env.AXE_PATH;
if (!axe) {
  try { axe = require.resolve('axe-core/axe.min.js'); }
  catch { console.log('axe-core unavailable. Accessibility checks skipped.'); }
}

async function run(browser) {
  console.log(channel, browser.version(), process.platform);
  const context = await browser.newContext({locale:'zh-CN',offline:true,acceptDownloads:true,
    viewport:{width:1440,height:960}});
  const errors = [];
  context.on('request',r => {if (/^https?:/.test(r.url())) errors.push(r.url());});
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  page.on('pageerror',e=>errors.push(e.message));
  const click = id => page.locator('#'+id).click();
  const edit = (id,value) => page.locator('#'+id).fill(String(value));
  const set = (id,value) => page.locator('#'+id).selectOption(value);
  const value = id => page.inputValue('#'+id);
  const lang = () => page.getAttribute('html','lang');
  const shot = async name => {
    if (evidence) await page.screenshot({path:path.join(evidence,name+'.png')});
  };
  const audit = async label => {
    if (!axe) return;
    if (!await page.evaluate(()=>!!window.axe)) await page.addScriptTag({path:axe});
    const result = await page.evaluate(async()=>{
      const {violations} = await window.axe.run(document);
      return violations.map(v=>[v.id,v.nodes.map(n=>n.target),v.nodes[0].failureSummary]);
    });
    assert.deepEqual(result,[],label+' accessibility '+JSON.stringify(result));
  };
  async function checkBounds() {
    const issues = await page.evaluate(()=>{
      const found = [];
      if (document.documentElement.scrollWidth>innerWidth) found.push('horizontal overflow');
      for (const e of document.querySelectorAll('input[type=number]')) {
        if (e.scrollWidth>e.clientWidth+1) found.push(e.id+' value');
      }
      for (const e of document.querySelectorAll('button,label,h1,h2,select,header,footer,.row,.field')) {
        const r=e.getBoundingClientRect();
        if (!r.width) continue;
        if (r.x < -1 || r.right > innerWidth+1 || e.scrollWidth>e.clientWidth+2) {
          found.push(e.id || e.textContent.slice(0,25));
        }
      }
      return found;
    });
    assert.deepEqual(issues,[],JSON.stringify(page.viewportSize())+' clipped '+issues.join(', '));
  }
  async function download(id,ext,tag) {
    const [d] = await Promise.all([page.waitForEvent('download'),click(id)]);
    assert.ok(d.suggestedFilename().endsWith('.'+ext));
    const bytes = fs.readFileSync(await d.path());
    assert.ok(bytes.length>80);
    if (evidence) fs.writeFileSync(path.join(evidence,tag+'.'+ext),bytes);
    return bytes;
  }
  await page.goto(url);
  assert.equal(await lang(),'en');
  assert.match(await page.title(),/LXGridPapery/);
  assert.equal(await page.getAttribute('meta[name="version"]','content'),'0.1.1');
  assert.equal(await value('gap'),'5');
  assert.match(await page.innerText('#cells'),/55 × 38/);
  await checkBounds();
  await shot('en');
  await audit('en');
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'guide');
  await page.keyboard.press('Enter');
  assert.ok(await page.isVisible('#help'));
  await audit('guide');
  await page.keyboard.press('Escape');
  const pdf = await download('pdf','pdf','print');
  assert.match(pdf.toString(),/MediaBox \[0 0 841\.88976/);
  await click('batch');
  await click('add');
  await click('closeBatch');
  await edit('gap','6.25');
  await page.focus('#zh');
  await page.keyboard.press('Enter');
  assert.equal(await lang(),'zh-CN');
  assert.equal(await value('gap'),'6.25');
  await click('en');
  assert.equal(await value('gap'),'6.25');
  await set('unit','in');
  assert.equal(await value('gap'),'0.246063');
  await set('unit','mm');
  assert.equal(await value('gap'),'6.25');
  await click('rotate');
  assert.equal(await value('w'),'210');
  await set('preset','a5');
  assert.equal(await value('w'),'148');
  await click('white');
  await click('zh');
  await checkBounds();
  await shot('zh');
  await audit('zh');
  await page.reload();
  assert.equal(await lang(),'zh-CN');
  await page.evaluate(()=>localStorage.setItem('LXGridPapery.language','fr'));
  await page.reload();
  assert.equal(await lang(),'en');
  await click('batch');
  await click('add');
  await click('closeBatch');
  await click('board');
  assert.equal(await value('w'),'1920');
  await set('ppi','192');
  const board = await download('png','png','board');
  assert.equal(board.readUInt32BE(16),3840);
  assert.equal(board.readUInt32BE(20),2160);
  await shot('action');
  // Place the exported bitmap on a separate drawing surface. Count line groups
  // away from crossings, and check both pitch and alpha under resampling.
  const samples = await page.evaluate(async src=>{
    const img = new Image();
    img.src='data:image/png;base64,'+src;
    await img.decode();
    return [0.25,0.5,1,2].map(k=>{
      const canvas=document.createElement('canvas');
      canvas.width=img.width*k;
      canvas.height=20;
      const ctx=canvas.getContext('2d');
      ctx.imageSmoothingQuality='high';
      ctx.drawImage(img,0,-120*k+10,img.width*k,img.height*k);
      const row=ctx.getImageData(0,10,canvas.width,1).data;
      const lines=[];
      for (let x=0;x<canvas.width;x++) {
        if (row[x*4+3]>25 && !(row[x*4-1]>25)) lines.push(x);
      }
      return [lines.length,lines[5]-lines[0],row[3]];
    });
  },board.toString('base64'));
  assert.deepEqual(samples,[[47,100,0],[47,200,0],[47,400,0],[47,800,0]]);
  await click('batch');
  await click('add');
  await audit('batch');
  const zip = await download('bundle','zip','batch');
  assert.equal(zip.readUInt32LE(0),0x04034b50);
  assert.equal(zip.readUInt16LE(zip.length-12),4);
  assert.ok(zip.includes(board) && zip.includes(pdf));
  await page.locator('#queue button').first().click();
  assert.equal(await page.locator('#queue li').count(),1);
  await page.keyboard.press('Escape');
  await edit('w','96');
  await edit('h','64');
  await edit('gap','8');
  await edit('margin','8');
  await edit('every','3');
  await set('ppi','96');
  const tiny = await download('png','png','tiny');
  assert.equal(tiny.readUInt32BE(16),96);
  assert.equal(tiny.readUInt32BE(20),64);
  const alpha = await page.evaluate(async src=>{
    const img = new Image();
    img.src='data:image/png;base64,'+src;
    await img.decode();
    const c=document.createElement('canvas').getContext('2d');
    c.drawImage(img,0,0);
    return [0,8,12,16].map(x=>c.getImageData(x,12,1,1).data[3]);
  },tiny.toString('base64'));
  assert.ok(!alpha[0] && alpha[1] && !alpha[2] && alpha[3]);
  await page.focus('#slider');
  await page.keyboard.press('ArrowRight');
  assert.equal(await value('margin'),'9');
  await edit('gap','');
  assert.ok(await page.isDisabled('#pdf'));
  await click('zh');
  assert.equal(await value('gap'),'');
  assert.match(await page.innerText('#error'),/格/);
  await edit('gap','8');
  await edit('margin','32');
  assert.ok(await page.isDisabled('#png'));
  await edit('margin','5');
  assert.ok(await page.isEnabled('#png'));
  await edit('w','4400');
  await set('ppi','192');
  assert.ok(await page.isDisabled('#png'));
  assert.ok(await page.isEnabled('#pdf'));
  await click('reset');
  await click('paper');
  await click('reset');
  assert.equal(await value('gap'),'5');
  await set('ppi','600');
  assert.ok(await page.isDisabled('#png'));
  await click('batch');
  assert.ok(await page.isDisabled('#add'));
  await click('closeBatch');
  await set('ppi','150');
  assert.ok(await page.isEnabled('#png'));
  await click('berry');
  assert.equal(await value('bold'),'#b04a63');
  await edit('minor','0.2');
  await edit('major','0.4');
  await edit('every','0');
  const uniform = (await download('pdf','pdf','uniform')).toString();
  assert.match(uniform,/0\.566929 w/);
  assert.match(uniform,/1\.133858 w\nS/);
  await click('reset');
  for (const [width,height] of [[1280,800],[960,720],[720,500]]) {
    await page.setViewportSize({width,height});
    for (const l of ['zh','en']) {
      await click(l);
      for (const unit of ['in','px','mm']) {
        await set('unit',unit);
        await checkBounds();
      }
      await checkBounds();
      await click('plus');
      await click('fit');
      await edit('gap','4');
      await click('rotate');
      await download('pdf','pdf','zoom');
      await download('png','png','zoom');
      await click('guide');
      await page.keyboard.press('Escape');
      if (width===720) await audit(l+' zoom');
    }
    console.log('Both languages',width,height);
  }
  assert.deepEqual(errors,[]);
  await context.close();
  const blocked = await browser.newContext({offline:true});
  await blocked.addInitScript(()=>Object.defineProperty(window,'localStorage',{
    get(){throw new DOMException('Storage disabled','SecurityError');}
  }));
  const p = await blocked.newPage();
  await p.goto(url);
  assert.equal(await p.getAttribute('html','lang'),'en');
  await p.click('#zh');
  assert.equal(await p.getAttribute('html','lang'),'zh-CN');
  await p.reload();
  assert.equal(await p.getAttribute('html','lang'),'en');
  await blocked.close();
  console.log('PASS',channel,axe?'including axe':'without axe');
}

(async()=>{
  const browser = await chromium.launch({channel,headless:true});
  try { await run(browser); } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
