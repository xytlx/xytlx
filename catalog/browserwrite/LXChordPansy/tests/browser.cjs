'use strict';
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const file = path.resolve(process.argv[2] || 'LXChordPansy.html');
const channel = process.argv[3] || 'msedge';
const url = require('node:url').pathToFileURL(file).href;
const key = 'LXChordPansy.language';
async function run() {
  assert.ok(fs.existsSync(file), 'Missing standalone editor');
  const browser = await chromium.launch({channel, headless:true});
  console.log(channel,browser.version());
  try {
    const ctx = await browser.newContext({locale:'zh-CN', offline:true, viewport:{width:1440,height:900}});
    const errors = [];
    await ctx.route(/^https?:/, r=>{errors.push(r.request().url()); return r.abort()});
    const p = await ctx.newPage();
    p.setDefaultTimeout(6000);
    p.on('pageerror',e=>errors.push(e.message));
    const lang = () => p.locator('html').getAttribute('lang');
    const click = s=>p.locator(s).click();
    const shot = async name => {
      if(process.env.LX_SHOTS) await p.screenshot({path:path.join(process.env.LX_SHOTS,name+'.png')});
    };
    const audit = async () => {
      if(!process.env.AXE_PATH) return;
      await p.addScriptTag({path:process.env.AXE_PATH});
      const issues = await p.evaluate(async () => (await axe.run()).violations.map(v => [v.id,v.nodes.map(n=>n.target)]));
      assert.deepEqual(issues,[]);
    };
    await p.goto(url);
    assert.match(await p.title(),/LXChordPansy/);
    assert.equal(await lang(),'en');
    const box = p.locator('#draft');
    const first = await box.inputValue();
    assert.ok(first.length > 100);
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    await shot('en');
    await audit();
    await click('#guide');
    assert.ok(await p.locator('#instructions').isVisible());
    await p.keyboard.press('Escape');
    await click('#commands');
    assert.ok(await p.locator('#caret').isVisible());
    await p.keyboard.press('a');
    await p.keyboard.press('k');
    assert.notEqual(await box.inputValue(), first);
    await click('#zh');
    assert.equal(await lang(),'zh-CN');
    await click('[data-op=y]');
    assert.equal(await box.inputValue(),first);
    await click('#clear');
    if(await p.locator('#replace').isVisible()) await click('#replace');
    assert.equal(await box.inputValue(),'');
    await click('#save');
    assert.match(await p.locator('#notice').innerText(),/输入|空/);
    const input = '春天的海岸 👩🏾‍🚀\nBlue hour\nKeep the windows open.';
    await box.fill(input);
    const upload = (buffer)=>p.locator('#file').setInputFiles({name:'example.txt',mimeType:'text/plain',buffer});
    await upload(Buffer.from([0xff,0xfe,0]));
    await p.waitForFunction(()=>document.querySelector('#notice').innerText.includes('UTF-8'));
    assert.equal(await box.inputValue(),input);
    await upload(Buffer.from('Imported sample\r\n第二行'));
    await click('#replace');
    assert.equal(await box.inputValue(),'Imported sample\n第二行');
    await box.fill(input);
    await click('#sample');
    await click('#cancel');
    assert.equal(await box.inputValue(), input);
    await box.evaluate(el=>el.setSelectionRange(0,6));
    await click('[data-op=k]');
    await click('#en');
    assert.equal(await box.inputValue(),input.slice(6));
    await click('[data-op=u]');
    assert.equal(await box.inputValue(),input);
    await box.focus();
    await p.keyboard.press('Control+End');
    await p.keyboard.press('k');
    assert.equal(await box.inputValue(),input+'k');
    await click('[data-op=u]');
    assert.equal(await box.inputValue(),input);
    await click('#zh');
    await click('#sample'); await click('#replace');
    const example = await box.inputValue();
    assert.match(example,/[\u4e00-\u9fff]/);
    await click('[data-op=a]'); await click('[data-op=k]');
    await shot('zh');
    await audit();
    await click('[data-op=u]');
    assert.equal(await box.inputValue(),example);
    const long = '海面上有一列白帆。'.repeat(4800);
    await box.fill(long);
    await box.selectText();
    await p.keyboard.insertText('short');
    await click('[data-op=u]');
    assert.equal(await box.inputValue(),long);
    await box.fill('one two three\n'.repeat(82)+'tail');
    await box.focus();await p.keyboard.press('Control+End');
    await click('#commands');await p.keyboard.press('a');await p.keyboard.press('k');
    const inside = await p.evaluate(()=>{
      const rect=document.querySelector('#draft').getBoundingClientRect();
      const caret=document.querySelector('#caret').getBoundingClientRect();
      return caret.top>=rect.top && caret.bottom<=rect.bottom;
    });
    assert.ok(inside,'Active line scrolled out of view');
    await p.keyboard.press('Escape');
    await box.fill(input);
    const download = p.waitForEvent('download');
    await click('#save');
    assert.equal(fs.readFileSync(await (await download).path(),'utf8'),input);
    await click('#collapse');
    assert.equal(await p.locator('[data-op=k]').isVisible(),false);
    await click('#collapse');
    assert.equal(await box.inputValue(),input);
    assert.deepEqual(await p.evaluate(()=>Object.keys(localStorage)),[key]);
    await p.reload();
    assert.equal(await lang(),'zh-CN');
    assert.notEqual(await box.inputValue(),input);
    for(const width of [960,1280,1440]) {
      for(const zoom of [1,1.25,2]) {
        await p.setViewportSize({width:Math.floor(width/zoom),height:Math.floor(900/zoom)});
        for(const id of ['#en','#zh']) {
          await click(id);
          assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth &&
            [...document.querySelectorAll('button')].every(b=>b.scrollWidth<=b.clientWidth+2)),width+' / '+zoom+' '+id);
        }
      }
    }
    await p.evaluate(k=>localStorage.setItem(k,'bad'),key);
    await p.reload(); assert.equal(await lang(),'en');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('Unavailable')}}));
    await p.reload(); await click('#zh'); assert.equal(await lang(),'zh-CN');
    await click('#en'); assert.equal(await lang(),'en');
    assert.deepEqual(errors,[]);
    console.log('PASS offline editor, actual export, recovery, undo, languages, desktop layout',process.env.AXE_PATH?'and axe':'');
  } finally {await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
