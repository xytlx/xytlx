'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const [html, channel, evidence] = process.argv.slice(2);
assert.ok(html && path.isAbsolute(html) && fs.existsSync(html), 'Build the standalone HTML first');
assert.ok(['msedge','chrome'].includes(channel));
const axe = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

async function run() {
  const browser = await chromium.launch({channel, headless:true});
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(),'path-review-'));
  const errors = [], requests = [];
  let audits = 0;
  try {
    const context = await browser.newContext({offline:true, locale:'zh-CN',
      viewport:{width:1440,height:960}, acceptDownloads:true});
    context.on('request', r => { if (/^https?:/.test(r.url())) requests.push(r.url()); });
    context.on('page', p => p.on('pageerror', e => errors.push(e.message)));
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    const url = pathToFileURL(html).href;
    const $ = s => page.locator(s);
    const click = s => $(s).click();
    const lang = () => $('html').getAttribute('lang');
    const rowCount = () => $('.entry').count();
    const snap = async name => {
      if (evidence) await page.screenshot({path:path.join(evidence, name+'.png'),fullPage:name==='action'});
    };
    async function layout() {
      const bad = await page.evaluate(() => {
        const nodes = [...document.querySelectorAll('body,header,main,aside,button,.entry,.detail,code,select,.ledger')];
        return nodes.filter(n => n.clientWidth && n.scrollWidth > n.clientWidth + 2)
          .map(n => n.tagName + '#' + n.id + '.' + n.className);
      });
      assert.deepEqual(bad,[]);
    }
    async function audit() {
      await page.evaluate(axe);
      const violations = await page.evaluate(async() => (await window.axe.run(document)).violations
        .map(v=>[v.id,v.nodes.slice(0,4).map(n=>[n.target,n.failureSummary])]));
      assert.deepEqual(violations,[]);
      audits++;
    }
    async function save(selector) {
      const [d] = await Promise.all([page.waitForEvent('download'),click(selector)]);
      return fs.readFileSync(await d.path(),'utf8');
    }
    async function paste(text) {
      await click('#paste');
      await $('#paths').fill(text);
      await $('#paths').press('Control+Enter');
      await $('#editor').waitFor({state:'hidden'});
    }
    await page.goto(url);
    assert.ok(fs.readFileSync(html,'utf8').includes('Copyright (c) 2026 xytlx'));
    assert.match(await page.title(), /LXPathTonic/);
    assert.equal(await lang(),'en');
    assert.equal(await page.evaluate(() => navigator.onLine),false);
    assert.ok(await rowCount() >= 7);
    assert.match(await $('#results').innerText(), /_CON/);
    assert.equal(await $('#row3 mark').innerText(),'?');
    await layout();
    await snap('en');
    await audit();
    await click('#guide');
    await $('#help').waitFor({state:'visible'});
    await click('#guide');
    await page.keyboard.press('Tab');
    assert.ok(await $('#en').evaluate(el=>el===document.activeElement));
    await page.keyboard.press('Tab');
    assert.ok(await $('#zh').evaluate(el=>el===document.activeElement));
    await page.keyboard.press('Enter');
    assert.equal(await lang(),'zh-CN');
    await click('#risks');
    await click('#row6');
    assert.match(await $('.detail').innerText(), /U\+0301/);
    await page.mouse.move(1,1);
    await snap('zh');
    await audit();
    const reopen = await context.newPage();
    await reopen.goto(url);
    assert.equal(await reopen.locator('html').getAttribute('lang'),'zh-CN');
    await reopen.close();
    await click('#en');
    await click('#all');
    await click('#paste');
    await $('#paths').fill('x'.repeat(4097));
    await click('#check');
    await $('#inputError').waitFor({state:'visible'});
    assert.ok(await rowCount() >= 7);
    await $('#paths').press('Escape');
    const list = ['Release/CON.log','Release/_CON.log','Release/_CON (2).log',
      'Art/cover?.png','Art/cover*.png','Notes/Cafe\u0301.txt','Notes/Café.txt',
      'prints','prints/scene.tif','Final/draft. ','Files/README.md'];
    await paste(list.join('\n'));
    assert.equal(await rowCount(),list.length);
    assert.match(await $('#results').innerText(), /_CON \(3\)/);
    await click('.entry:first-child button');
    await $('.detail').first().waitFor();
    await page.evaluate(()=>window.scrollTo(0,0));
    await snap('action');
    await audit();
    await click('#conflicts');
    await $('#search').fill('prints');
    await click('#zh');
    assert.equal(await $('#search').inputValue(),'prints');
    assert.equal(await $('#conflicts').getAttribute('aria-pressed'),'true');
    assert.equal(await rowCount(),2);
    const csv = await save('#csv');
    assert.equal(csv.trimEnd().split('\r\n').length, list.length+1);
    assert.match(csv,/原路径/);
    assert.match(csv,/Release\/_CON \(3\)\.log/);
    await $('#target').selectOption('unknown');
    const report = JSON.parse(await save('#json'));
    assert.deepEqual(report.map(r=>r['原路径']),list);
    assert.ok(report.every(r=>r['状态']==='待验证'));
    await click('#en');
    await $('#target').selectOption('windows');
    await click('#clear');
    assert.equal(await rowCount(),0);
    assert.ok(await $('#csv').isDisabled());
    await click('#sample');
    assert.ok(await rowCount() >= 7);
    await click('#paste');
    await $('#paths').fill('');
    await click('#check');
    await $('#inputError').waitFor({state:'visible'});
    await $('#paths').fill('中文/原样  ');
    await click('#zh');
    assert.equal(await $('#paths').inputValue(),'中文/原样  ');
    await $('#paths').press('Escape');
    await click('#en');
    await $('#files').setInputFiles([{name:'a.txt',mimeType:'text/plain',buffer:Buffer.from('A/PRN\nA/x')},
      {name:'b.txt',mimeType:'text/plain',buffer:Buffer.from('A/X\n=cmd')}]);
    await page.waitForFunction(()=>document.querySelectorAll('.entry').length===4);
    assert.match(await save('#csv'), /"'=cmd"/);
    await $('#files').setInputFiles({name:'bad.txt', mimeType:'text/plain',buffer:Buffer.from([0xff,0xff])});
    await $('#error').waitFor({state:'visible'});
    assert.equal(await rowCount(),4);
    const root = path.join(tmp,'Kit');
    fs.mkdirSync(path.join(root,'level'),{recursive:true});
    const file = path.join(root,'level','tiny.txt');
    fs.writeFileSync(file,'contents must stay private');
    await $('#folder').setInputFiles(root);
    await page.waitForFunction(()=>document.querySelectorAll('.entry').length===1);
    const actual = await save('#json');
    assert.match(actual,/Kit\/level\/tiny.txt/);
    assert.doesNotMatch(actual,/contents must/);
    assert.equal(fs.readFileSync(file,'utf8'),'contents must stay private');
    for (const [width,height] of [[960,760],[1280,800],[1440,1000],[720,500]]) {
      await page.setViewportSize({width,height});
      await click('#sample');
      await layout();
      await click('#zh');
      await layout();
      await paste('部门/CON.pdf\n部门/_CON.pdf\na?/'+'长'.repeat(320)+'\n../escape\n' +
        'image/<img onerror=alert(1)>\nA/a\nA/A');
      await layout();
      await $('.entry button').first().focus();
      await page.keyboard.press('Enter');
      await $('.detail').first().waitFor();
      await layout();
      assert.equal(await $('#results img').count(),0);
      assert.match(await save('#csv'), /_CON \(2\)/);
      assert.equal(JSON.parse(await save('#json')).length,7);
      if (width===720) { await audit(); await snap('zoom'); }
      await click('#en');
      await layout();
      if (width===720) await audit();
    }
    await paste(Array.from({length:125},(_,i)=>'A/'+i+'.md').join('\n'));
    await click('#next');
    assert.ok(await $('#prev').isEnabled());
    assert.equal(JSON.parse(await save('#json')).length,125);
    await click('#prev');
    const large = 'sample/a.txt\n'.repeat(9999)+'sample/select-me.xlsx';
    await click('#paste');
    await $('#paths').selectText();
    // Dispatch a large plain-text paste without touching the system clipboard.
    await $('#paths').evaluate((box, data)=>{
      const clipboardData = new DataTransfer();
      clipboardData.setData('text/plain',data);
      box.dispatchEvent(new ClipboardEvent('paste',{clipboardData,bubbles:true,cancelable:true}));
    },large);
    assert.equal((await $('#paths').inputValue()).length,large.length);
    await $('#paths').press('Control+Enter');
    await $('#editor').waitFor({state:'hidden'});
    assert.match(await $('#stats').innerText(), /10000/);
    await $('#files').setInputFiles({name:'large.txt',mimeType:'text/plain',buffer:Buffer.from(large)});
    await page.waitForFunction(()=>document.querySelector('#source').textContent==='Text list');
    await $('#search').fill('select-me');
    assert.equal(await rowCount(),1);
    assert.match(await $('#results').innerText(), /10000/);
    await layout();
    await $('#search').fill('no such path');
    assert.ok(await $('#restore').isVisible());
    await click('#restore');
    assert.equal(await rowCount(),50);
    await click('#zh');
    await click('#en');
    await page.reload();
    assert.equal(await lang(),'en');
    assert.equal(await page.evaluate(()=>localStorage.length),1);
    await page.evaluate(()=>localStorage.setItem('LXPathTonic.language','fr'));
    await page.reload();
    assert.equal(await lang(),'en');
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked');}}));
    await page.reload();
    await click('#zh');
    assert.equal(await lang(),'zh-CN');
    await paste('ok\nCON');
    assert.equal(await rowCount(),2);
    await click('#en');
    assert.equal(await lang(),'en');
    assert.deepEqual(requests,[]);
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({channel,version:browser.version(),platform:os.platform(),os:os.release(),
      offline:true, widths:[960,1280,1440,720], audits, errors, requests, passed:true}));
  } finally {
    await browser.close();
    fs.rmSync(tmp,{recursive:true,force:true});
  }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
