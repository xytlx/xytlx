'use strict';
// Test the supplied file in an isolated profile. Never touch the host clipboard.
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const [file,selected] = process.argv.slice(2);
assert.ok(file && path.isAbsolute(file) && (!selected || ['chrome','msedge'].includes(selected)),
  'Supply an absolute HTML path and optionally chrome or msedge.');
const url = pathToFileURL(file).href;
const shots = process.env.SCREEN_DIR;
const pref = 'LXTurnParcel.lang';

async function run(channel) {
  const browser = await chromium.launch({channel,headless:true});
  try {
    console.log(channel, browser.version(), process.platform, 'offline');
    const ctx = await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:1000}});
    const errors = [];
    ctx.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()); });
    await ctx.addInitScript(() => {
      Object.defineProperty(navigator,'clipboard',{value:{
        write: async ([item]) => {
          if (window.deny) throw Error('blocked');
          window.clip = {};
          for (const type of item.types) window.clip[type] = await (await item.getType(type)).text();
        }
      }});
    });
    const page = await ctx.newPage();
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(5500);
    const loc = q => page.locator(q);
    const click = q => loc(q).click();
    const fill = (q,v) => loc(q).fill(v);
    const lang = () => loc('html').getAttribute('lang');
    const rows = loc('#turns .turn');
    const shot = async name => {
      if (shots) await page.screenshot({path:path.join(shots,name+'.png'),animations:'disabled'});
    };
    async function layout() {
      const bad = await page.evaluate(() => {
        const issues = [];
        if (document.documentElement.scrollWidth > innerWidth) issues.push('page overflow');
        for (const el of document.querySelectorAll('button,.pane,.toolbar,dialog[open],#paper')) {
          if (!el.clientWidth) continue;
          if (el.scrollWidth > el.clientWidth+2 || el.matches('button') && el.scrollHeight > el.clientHeight+2)
            issues.push(el.id || el.textContent.slice(0,30));
        }
        return issues;
      });
      assert.deepEqual(bad,[]);
    }
    async function axe() {
      const axeFile = process.env.AXE_PATH || (()=>{try{return require.resolve('axe-core/axe.min.js');}catch{return null;}})();
      if (!axeFile) { console.log('axe skipped, set AXE_PATH'); return; }
      if (!await page.evaluate(()=>!!window.axe)) await page.evaluate(fs.readFileSync(axeFile,'utf8'));
      const violations = await page.evaluate(async () => (await axe.run(document)).violations
        .map(v=>[v.id,v.nodes.slice(0,4).map(n=>[n.target,n.failureSummary])]));
      console.log('axe',await lang(),JSON.stringify(violations));
      assert.deepEqual(violations,[]);
    }
    async function download() {
      const event = page.waitForEvent('download');
      await click('#save');
      const dl = await event;
      assert.equal(dl.suggestedFilename(),'handoff.md');
      const s = fs.readFileSync(await dl.path(),'utf8');
      await dl.delete();
      return s;
    }
    const inputFile = (name,body) => ({name,mimeType:'text/plain',buffer:Buffer.from(body)});
    async function importFiles(files) {
      const pick = page.waitForEvent('filechooser');
      await click('#open');
      await (await pick).setFiles(files);
    }
    await page.goto(url);
    assert.match(await page.title(),/LXTurnParcel/);
    assert.equal(await lang(),'en');
    assert.equal(await rows.count(),4);
    assert.equal(await loc('#paper table').count(),1);
    await layout();
    await shot('en');
    assert.equal(await loc('#editNotes').count(),1);
    await click('#editNotes');
    assert.ok(await loc('#decisions').evaluate(el=>document.activeElement===el));
    await loc('#decisions').blur();
    await axe();
    await click('#zh');
    assert.equal(await lang(),'zh-CN');
    await layout();
    await shot('zh');
    await axe();
    await page.reload();
    assert.equal(await lang(),'zh-CN');
    await click('#en');
    await page.reload();
    assert.equal(await lang(),'en');
    for (const width of [960,1280,1440]) {
      await page.setViewportSize({width,height:width===960?680:900});
      await layout();
      await click('#zh');
      await layout();
      await click('#en');
    }
    await page.setViewportSize({width:1440,height:1000});
    await loc('#paste').focus();
    await page.keyboard.press('Enter');
    assert.ok(await loc('#source').evaluate(el=>el===document.activeElement));
    await fill('#source','   ');
    await click('#useText');
    assert.ok(await loc('#pasteError').isVisible());
    const raw = ['User: Plan a seed library for the spring fair.',
      'Remove this line', 'Assistant: Keep each packet dry.','',
      '| Seed | Packs |', '| --- | ---: |', '| Basil | 12 |','| Sage | 8 |','',
      '1. Label the trays','   - Include 播种日期','   - Add a date in مارس','',
      'User: omit this turn','Assistant: `sample`','```js','User: example only','```',
      '<img src="https://example.invalid/">'].join('\n');
    await fill('#source',raw);
    await click('#useText');
    assert.equal(await rows.count(),4);
    await rows.first().locator('button.edit').click();
    await fill('#speaker','Facilitator');
    await loc('#bodyText').evaluate(el=>el.setSelectionRange(el.value.length,el.value.length));
    await click('#remove');
    assert.doesNotMatch(await loc('#bodyText').inputValue(),/Remove/);
    await click('#apply');
    const skipped = rows.nth(2).locator('input');
    await skipped.focus();
    await page.keyboard.press('Space');
    assert.equal(await skipped.isChecked(),false);
    await fill('#docTitle','Spring seed library');
    await fill('#decisions','Prepare 20 seed packets for the spring fair.');
    await fill('#tasks','Print bilingual labels and check the tray sizes.');
    await click('#zh');
    assert.equal(await loc('#docTitle').inputValue(),'Spring seed library');
    assert.equal(await skipped.isChecked(),false);
    assert.equal(await loc('#decisions').inputValue(),'Prepare 20 seed packets for the spring fair.');
    assert.match(await loc('#paper').innerText(), /播种日期/);
    assert.equal(await loc('#paper img').count(),0);
    await click('#en');
    await click('#markdown');
    const md = await loc('#raw').textContent();
    assert.match(md,/Facilitator/);
    assert.doesNotMatch(md,/Remove this|omit this/);
    assert.ok(md.includes('Assistant'));
    await click('#preview');
    await click('#hide');
    assert.equal(await download(),md.replace(/ · (Facilitator|Assistant)/g,''));
    await click('#copy');
    await page.waitForFunction(()=>window.clip?.['text/plain'] && window.clip?.['text/html']);
    const clip = await page.evaluate(()=>window.clip);
    assert.match(clip['text/html'],/<table/);
    assert.match(clip['text/html'],/<ul/);
    assert.match(clip['text/html'],/<pre/);
    assert.doesNotMatch(clip['text/html'], /<img\b/i);
    assert.match(clip['text/plain'], /<img src="https:/);
    for (const content of Object.values(clip)) {
      assert.doesNotMatch(content,/Remove this|omit this|Facilitator/);
      assert.match(content,/播种日期/);
    }
    await page.evaluate(()=>{window.deny=true;});
    await click('#copy');
    await loc('#manual[open]').waitFor();
    assert.match(await page.evaluate(()=>getSelection().toString()),/20 seed/);
    await page.keyboard.press('Escape');
    await click('#all');
    if (!await loc('#save').isDisabled()) await click('#all');
    assert.ok(await loc('#save').isDisabled());
    assert.ok(await loc('#copy').isDisabled());
    await click('#all');
    await click('#clear');
    await page.keyboard.press('Escape');
    assert.equal(await rows.count(),4);
    await click('#clear');
    await click('#confirm');
    assert.equal(await rows.count(),0);
    await axe();
    await click('#example');
    assert.equal(await rows.count(),4);
    {
      await click('#paste');
      await fill('#source',[
        'User: How many seed packets should we bring to the library fair?',
        'Assistant: A first batch of 20 should cover the morning.','',
        '| Variety | Packets | Seeds per pack |','| --- | ---: | ---: |',
        '| Basil | 12 | 10 |','| Sage | 8 | 5 |','User: Which color should we use for the sign?',
        'Assistant: Pack the seeds in paper envelopes.','',
        '1. Add a bilingual label.','   - Name the variety.','   - Include the sowing month.',
        '2. Keep a few empty envelopes for swaps.'
      ].join('\n'));
      await click('#useText');
      await rows.nth(2).locator('input').uncheck();
      await fill('#docTitle','Spring seed library');
      await fill('#decisions','Prepare 20 packets for the fair on Saturday.');
      await fill('#tasks','Print bilingual labels and count the spare envelopes.');
      await click('#hide');
      await click('#markdown');
      assert.doesNotMatch(await download(),/Which color/);
      await shot('action');
      await click('#clear');
      await click('#confirm');
      await click('#example');
    }
    await importFiles([inputFile('roundtrip.md',md)]);
    await loc('#docTitle').evaluate(el=>el.blur());
    await page.waitForFunction(()=>document.querySelector('#docTitle').value==='Spring seed library');
    assert.equal(await download(),md);
    for (const bad of [inputFile('empty.md','   '), inputFile('broken.txt',[0xff]), inputFile('large.md','a'.repeat(530000))]) {
      await importFiles([inputFile('keep.txt','ok'),bad]);
      await loc('#notice.error').waitFor();
      assert.equal(await download(),md);
    }
    await page.setViewportSize({width:720,height:500});
    await importFiles([inputFile('private-名字'.repeat(12)+'.txt','User: 早安'),inputFile('second.md','助手：你好 🌱')]);
    await click('#confirm');
    assert.equal(await rows.count(),2);
    await click('#zh');
    await layout();
    await axe();
    await click('#editNotes');
    assert.ok(await loc('#decisions').evaluate(el=>document.activeElement===el));
    await click('#paste');
    await layout();
    await fill('#source','User: new');
    await page.keyboard.press('Escape');
    assert.equal(await rows.count(),2);
    await rows.nth(1).locator('button.edit').click();
    await layout();
    await axe();
    assert.ok(await loc('#apply').evaluate(el=>el.getBoundingClientRect().bottom <= el.closest('dialog').getBoundingClientRect().bottom-4),'Apply button should fit at 720x500');
    await fill('#bodyText','你好 🌱\n'+'W'.repeat(320));
    await click('#apply');
    await layout();
    await fill('#decisions','保留两份文件');
    await fill('#tasks','次日复查');
    await click('#markdown');
    await layout();
    const merged = await download();
    assert.match(merged,/早安[\s\S]*你好 🌱/);
    assert.match(merged,/保留两份文件/);
    assert.doesNotMatch(merged,/private|second.md/);
    await click('#en');
    await layout();
    await click('#preview');
    await layout();
    await axe();
    await click('#copy');
    await loc('#manual[open]').waitFor();
    assert.match(await page.evaluate(()=>getSelection().toString()),/保留两份文件/);
    await page.keyboard.press('Escape');
    await click('#editNotes');
    await fill('#tasks','Follow up');
    await click('#markdown');
    assert.match(await download(), /Follow up/);
    assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage)),[pref]);
    await page.evaluate(k=>localStorage.setItem(k,'invalid'),pref);
    await page.reload();
    assert.equal(await lang(),'en');
    assert.equal(await rows.count(),4);
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('off');}}));
    await page.reload();
    await click('#zh');
    assert.equal(await lang(),'zh-CN');
    await page.reload();
    assert.equal(await lang(),'en');
    await click('#help');
    await layout();
    await page.keyboard.press('Escape');
    await page.setViewportSize({width:720,height:500});
    await click('#paste');
    await fill('#source','User: second draft\nAssistant: two');
    await click('#useText');
    await rows.first().locator('button.edit').click();
    await fill('#bodyText','');
    await click('#apply');
    assert.ok(await loc('#editError').isVisible());
    await page.keyboard.press('Escape');
    assert.match(await download(), /second draft/);
    await click('#markdown');
    await click('#zh');
    assert.match(await download(), /## 对话/);
    assert.equal(await loc('#markdown').getAttribute('aria-pressed'),'true');
    assert.deepEqual(errors,[]);
    console.log('PASS sample, languages, keyboard, formats, copy payload/fallback, redaction, round trip, files, 720/960/1280/1440, storage, zero web requests');
  } finally { await browser.close(); }
}
async function main() {
  for (const channel of selected ? [selected] : ['chrome','msedge']) await run(channel);
}
main().catch(e=>{console.error(e);process.exitCode=1;});
