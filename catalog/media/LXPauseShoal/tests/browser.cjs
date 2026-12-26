'use strict';
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const fs = require('node:fs');
const path = require('node:path');
const [target,channel] = process.argv.slice(2);
assert.ok(path.isAbsolute(target) && ['chrome','msedge'].includes(channel));
assert.ok(fs.existsSync(target), 'Build the HTML first');
const base = pathToFileURL(target).href;
const axe = process.env.AXE_PATH || require.resolve('axe-core/axe.min.js');
function wav(name, blocks) {
  const rate = 24000;
  const samples = blocks.flatMap(([ms,v])=>Array(ms*24).fill(v));
  const b = Buffer.alloc(44+samples.length*2);
  b.write('RIFF'); b.writeUInt32LE(b.length-8,4); b.write('WAVEfmt ',8);
  b.writeUInt32LE(16,16); b.writeUInt16LE(1,20); b.writeUInt16LE(1,22);
  b.writeUInt32LE(rate,24); b.writeUInt32LE(2*rate,28);
  b.writeUInt16LE(2,32); b.writeUInt16LE(16,34);
  b.write('data',36); b.writeUInt32LE(b.length-44,40);
  samples.forEach((v,i)=>b.writeInt16LE(Math.round(v*Math.sin(2*Math.PI*i/80)),44+i*2));
  return {name,mimeType:'audio/wav',buffer:b};
}
const checked = [];
(async()=>{
  const browser = await chromium.launch({channel,headless:true});
  try {
    const ctx = await browser.newContext({offline:true,locale:'zh-CN',acceptDownloads:true});
    let p;
    const errors = [];
    const start = async () => {
      p = await ctx.newPage();
      p.setDefaultTimeout(8000);
      p.on('pageerror',e=>errors.push(e.message));
      p.on('request',r=>{if(/^https?:/.test(r.url())) errors.push(r.url());});
      await p.addInitScript(()=>{
        window.scheduled=[];
        const original=AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start=function(when,offset,duration) {
          window.scheduled.push([offset,duration]);
          return original.apply(this,arguments);
        };
      });
      await p.goto(base);
    };
    const lang = () => p.locator('html').getAttribute('lang');
    const click = id => p.locator(id).first().click();
    const rows = () => p.locator('#rows .pause');
    const first = selector => rows().first().locator(selector);
    const resize = (width,height=900) => p.setViewportSize({width,height});
    const layout = async()=>{
      const bad = await p.evaluate(()=>[...document.querySelectorAll('html, body, header, main, section, button, .pause, .cell, h1, h2, label, p, .toolbar')]
        .filter(el=>el.clientWidth && (el.scrollWidth>el.clientWidth+2 || el.scrollHeight>el.clientHeight+2 && el.matches('button,label')))
        .map(el=>el.tagName+'#'+el.id+'.'+el.className+' '+el.scrollWidth+' / '+el.clientWidth));
      assert.deepEqual(bad,[]);
    };
    const audit = async() => {
      if (!await p.evaluate(()=>!!window.axe)) await p.addScriptTag({content:fs.readFileSync(axe,'utf8')});
      const findings = await p.evaluate(async()=> (await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}}))
        .violations.map(v=>[v.id,v.nodes.slice(0,4).map(n=>[n.target,n.failureSummary])]));
      assert.deepEqual(findings,[]);
      checked.push(await lang());
    };
    const download = async() => {
      const done = p.waitForEvent('download');
      await click('#export');
      const file = await done;
      assert.match(file.suggestedFilename(),/\.csv$/);
      return fs.readFileSync(await file.path(),'utf8');
    };
    await start();
    assert.equal(await lang(),'en');
    assert.match(await p.title(),/LXPauseShoal/);
    assert.equal(await rows().count(),4);
    assert.notEqual(await p.locator('#message').textContent(),await p.locator('#sum').textContent(),'avoid duplicating the review hint');
    assert.ok(await first('.skip').isDisabled());
    await resize(1440);
    await audit();
    await click('#help');
    await audit();
    assert.ok(await p.locator('dialog').isVisible());
    await p.keyboard.press('Escape');
    for (const w of [1440,1280,960,720]) {
      await resize(w,w===720?500:900);
      await layout();
      await click('#zh'); assert.equal(await lang(),'zh-CN');
      await layout();
      await click('#en');
    }
    // Real tab navigation at the 200% equivalent desktop viewport, in both directions.
    async function keyboardSweep() {
      await p.locator('#en').focus();
      for (const key of ['Tab','Shift+Tab']) {
        for (let i=0;i<45;i++) {
          await p.keyboard.press(key);
          const marker=await p.evaluate(()=>{
            const el=document.activeElement;
            if (el===document.body || el.closest('header')) return el.id || 'top';
            const box=el.getBoundingClientRect();
            const bar=document.querySelector('header').getBoundingClientRect();
            return box.top<bar.bottom || box.bottom>innerHeight || box.left<0 || box.right>innerWidth ?
              {element:el.id||el.className,top:box.top,bottom:box.bottom,header:bar.bottom} : 'visible';
          });
          assert.equal(typeof marker,'string',JSON.stringify(marker));
          if (marker==='top'||marker==='en') break;
        }
      }
    }
    await keyboardSweep();
    await click('#zh');
    await keyboardSweep();
    await click('#en');
    await click('#next');
    await click('#prev');
    await p.locator('#seek').press('ArrowRight');
    await p.locator('#seek').press('End');
    assert.equal(+await p.locator('#seek').inputValue(),22);
    await p.locator('#seek').press('Home');
    await p.locator('#seek').press('ArrowRight');
    const at = await p.locator('#seek').inputValue();
    assert.ok(+at>0);
    await first('.listen').press('Enter');
    await p.waitForFunction(()=>document.querySelector('#play').dataset.mode==='preview');
    const [offset, duration] = await p.evaluate(()=>window.scheduled.at(-1));
    assert.ok(Math.abs(offset-1.2)<1e-6 && Math.abs(duration-5.35)<1e-6);
    await click('#zh');
    assert.equal(await p.locator('#play').getAttribute('data-mode'),'preview');
    await click('#play');
    assert.ok(await first('.skip').isDisabled(),'interrupted review');
    await first('.listen').press('Space');
    await p.waitForFunction(()=>!document.querySelector('.skip').disabled, null,{timeout:14000});
    await first('.skip').press('Enter');
    assert.ok(await p.locator('#skipMode').isChecked());
    await click('#en');
    assert.equal(await rows().first().getAttribute('data-choice'),'skip');
    await layout();
    assert.match(await download(),/Skip/);
    await click('#undo');
    assert.equal(await rows().first().getAttribute('data-choice'),'pending');
    await first('.keep').click();
    assert.equal(await rows().first().getAttribute('data-choice'),'keep');
    await p.locator('#limit').press('ArrowLeft');
    await click('#scan');
    assert.equal(await rows().first().getAttribute('data-choice'),'pending');
    await click('#zh');
    await audit();
    await p.close();
    await start();
    assert.equal(await lang(),'zh-CN');
    await resize(720,500);
    const name='访谈_1,'+'sample'.repeat(16)+'.wav';
    const clip=wav(name,[[100,1600],[900,0],[200,1200]]);
    const noise=wav('steady.wav',[[1500,1500]]);
    const bad={name:'broken.wav',mimeType:'audio/wav',buffer:Buffer.from('invalid')};
    await p.locator('#files').setInputFiles([bad,clip,noise]);
    await p.waitForFunction(()=>document.querySelectorAll('#track option').length===2 && !document.querySelector('#export').disabled);
    assert.match(await p.locator('#errors').innerText(),/broken.wav/);
    await layout();
    await audit();
    assert.equal(await rows().count(),1);
    await first('.listen').click();
    await p.waitForFunction(()=>!document.querySelector('.skip').disabled);
    await first('.skip').click();
    assert.deepEqual(await p.evaluate(()=>window.scheduled.at(-1)),[0,1.2]);
    await p.locator('#seek').press('Home');
    await click('#play');
    await p.waitForFunction(()=>Number(document.querySelector('#seek').value)>=1);
    assert.ok(await p.locator('#skipMode').isChecked());
    const spans=await p.evaluate(()=>window.scheduled.slice(-2));
    assert.deepEqual(spans.map(([a,b])=>[a,Math.round(b*1000)]),[[0,100],[1,200]]);
    const csv=await download();
    assert.ok(csv.includes(name) && csv.includes('steady.wav') && csv.includes('跳过') && csv.includes('0.900'));
    assert.equal(csv.trim().split('\n').length,3);
    await click('#en');
    assert.equal(await lang(),'en');
    await layout();
    await p.locator('#track').selectOption({index:1});
    assert.equal(await rows().count(),0);
    await layout();
    await p.locator('#track').selectOption({index:0});
    assert.equal(await rows().first().getAttribute('data-choice'),'skip');
    await click('#remove'); await click('#remove');
    assert.equal(await rows().count(),4);
    await p.locator('#files').setInputFiles([wav('blank.wav',[[1000,0]])]);
    await p.waitForFunction(()=>document.querySelectorAll('.pause').length===1);
    await first('.listen').click();
    await p.waitForFunction(()=>!document.querySelector('.skip').disabled);
    await first('.skip').click();
    await click('#play');
    await p.waitForFunction(()=>document.querySelector('#play').dataset.mode==='idle');
    await click('#skipMode');
    await click('#play');
    await p.waitForFunction(()=>document.querySelector('#play').dataset.mode==='play');
    await click('#play');
    await click('#remove');
    const sequence=wav('repeat.wav',Array.from({length:12},()=>[[200,1300],[1000,0]]).flat());
    await p.locator('#files').setInputFiles([sequence,sequence]);
    await p.waitForFunction(()=>document.querySelectorAll('#track option').length===2 && !document.querySelector('#export').disabled);
    await click('#forward');
    assert.equal(await rows().count(),2);
    await first('.keep').click();
    await click('#back');
    assert.equal(await rows().count(),10);
    const multi=await download();
    assert.equal(multi.trim().split('\n').length,25);
    assert.match(multi,/"repeat.wav",2,/);
    await click('#undo');
    assert.equal(await rows().count(),2);
    await p.evaluate(()=>localStorage.setItem('LXPauseShoal.language','xx'));
    await p.reload();
    assert.equal(await lang(),'en');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('unavailable');}}));
    await p.reload();
    assert.equal(await lang(),'en');
    await click('#zh'); assert.equal(await lang(),'zh-CN');
    await p.reload(); assert.equal(await lang(),'en');
    assert.deepEqual(errors,[]);
    console.log(channel,browser.version(),'PASS offline review, undo, playback, CSV, recovery, languages, layouts, axe',checked);
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
