'use strict';
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const os = require('node:os');
const html = path.resolve(process.argv[2] || 'LXRemindAlder.html');
const channel = process.argv[3] || 'msedge';
const out = process.env.ALDER_PROOF;
const axePath = process.env.AXE_PATH || process.env.AXE_JS;
async function run() {
  assert.ok(fs.existsSync(html),'standalone HTML required');
  const url = pathToFileURL(html).href;
  const browser = await chromium.launch({channel,headless:true});
  const errors=[],external=[];
  console.log('browser',channel,browser.version(),os.platform(),os.release());
  try {
    const ctx = await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900}});
    ctx.on('request',r=>{if (/^https?:/.test(r.url())) external.push(r.url());});
    ctx.on('weberror',e=>errors.push(e.error().message));
    const page = await ctx.newPage();
    page.setDefaultTimeout(6000);
    const lang = ()=>page.getAttribute('html','lang');
    const msg = key=>page.waitForFunction(k=>document.querySelector('#notice').dataset.key===k,key);
    const audit = async()=>{
      if (!axePath) return;
      await page.evaluate(fs.readFileSync(axePath,'utf8'));
      const issues = await page.evaluate(async()=>(await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]));
      assert.deepEqual(issues,[]);
    };
    await page.goto(url);
    await page.locator('#save').waitFor();
    assert.equal(await lang(),'en');
    assert.equal(await page.evaluate(()=>localStorage.getItem('alder.lang')),null);
    await audit();
    await page.click('#guide');
    await page.locator('dialog[open]').waitFor();
    await page.keyboard.press('Escape');
    await page.fill('#title','River crossings <demo>');
    await page.fill('#url','javascript:alert(9)');
    await page.click('#save');
    await msg('invalid');
    await page.fill('#url','https://river.invalid/notes?day=3#maps');
    assert.match(await page.innerText('#privacy'),/query/i);
    await page.fill('#date','2001-02-03');
    await page.click('#save');
    await msg('future');
    await page.click('[data-quick="tomorrow"]');
    await page.focus('#zh');
    await page.keyboard.press('Enter');
    assert.equal(await lang(),'zh-CN');
    assert.equal(await page.inputValue('#title'),'River crossings <demo>');
    await page.click('#save');
    await msg('saved');
    await page.reload();
    await page.locator('#save').waitFor();
    assert.equal(await lang(),'zh-CN');
    await page.click('#later');
    assert.ok((await page.innerText('#rows')).includes('<demo>'));
    await page.fill('#url','https://river.invalid/notes?day=3#maps');
    await page.click('[data-quick="tomorrow"]');
    await page.click('#save');
    await msg('duplicate');
    assert.equal(await page.locator('.entry').count(),1);
    await page.reload();
    await page.click('#later');
    await page.click('[data-action="edit"]');
    await page.fill('#title','水边笔记');
    await page.click('#en');
    assert.equal(await page.inputValue('#title'),'水边笔记');
    await page.click('#save');
    await msg('saved');
    await page.click('[data-action="done"]');
    await page.click('#done');
    await page.click('[data-action="restore"]');
    await page.click('#later');
    const download=page.waitForEvent('download');
    await page.click('#export');
    await page.click('#confirm');
    const file = await download;
    assert.ok(fs.readFileSync(await file.path(),'utf8').includes('SUMMARY:水边笔记'));
    await page.click('[data-action="remove"]');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.entry').count(),1);
    await page.fill('#title','preserve this draft');
    await page.click('#sample');
    await page.waitForFunction(()=>document.getElementById('due').textContent==='2');
    await audit();
    const tree = await page.locator('body').ariaSnapshot();
    assert.ok(tree.includes('heading "Reading list"') && tree.includes('button "Mark done"'));
    if (out) {
      fs.writeFileSync(path.join(out,'accessibility.txt'),tree);
      await page.screenshot({path:path.join(out,'en.png')});
    }
    for (const l of ['en','zh']) {
      await page.click('#'+l);
      for (const width of [960,1280,1440]) for (const zoom of [1,1.25,2]) {
        await page.setViewportSize({width,height:900});
        await page.evaluate(z=>document.documentElement.style.zoom=String(z),zoom);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,l+' '+width+' '+zoom);
        assert.ok(await page.evaluate(()=>{
          const left=document.querySelector('.list').getBoundingClientRect();
          const right=document.querySelector('.editor').getBoundingClientRect();
          return left.right<=right.left+1 || right.bottom<=left.top+1;
        }), 'list overlaps editor');
        assert.ok(await page.evaluate(()=>[...document.querySelectorAll('button')].filter(b=>b.offsetWidth)
          .every(b=>b.scrollWidth<=b.clientWidth+2)),l+' button overflow '+width+' '+zoom);
      }
    }
    await page.evaluate(()=>document.documentElement.style.zoom='1');
    await page.click('#later');
    await page.locator('[data-action="edit"]').first().click();
    await page.mouse.move(1,1);
    await page.evaluate(()=>window.scrollTo(0,0));
    await audit();
    if (out) await page.screenshot({path:path.join(out,'zh.png')});
    await page.fill('#title','ExtremelyLongTitle'.repeat(26));
    await page.click('#save');
    await msg('saved');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await page.click('#sample');
    assert.equal(await page.inputValue('#title'),'preserve this draft');
    await page.click('#later');
    assert.equal(await page.locator('.entry').count(),1);
    await page.click('[data-action="remove"]');
    await page.click('#confirm');
    await msg('removed');
    await page.evaluate(()=>localStorage.setItem('alder.lang','bad'));
    await page.reload();
    await page.locator('#save').waitFor();
    assert.equal(await lang(),'en');
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked');}}));
    await page.reload();
    await page.click('#zh');
    assert.equal(await lang(),'zh-CN');
    await page.locator('#warning').waitFor();
    await page.fill('#url','https://fresh.invalid/');
    await page.click('[data-quick="tomorrow"]');
    await page.click('#save');
    await msg('saved');
    assert.equal(await page.locator('.entry').count(),1);
    assert.deepEqual(external,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS file, keyboard, locales, draft, persistence, fallback, example isolation, errors, ICS, 18 layout checks, offline',
      axePath?'axe on 3 views':'');
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
