const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('../src/core.js');
const [target, channel, captures] = process.argv.slice(2);
const sample = (name, content) => ({ name, mimeType:'text/csv', buffer: Buffer.from(content) });

async function run(browser) {
  const context = await browser.newContext({
    locale:'zh-CN', offline:true, acceptDownloads:true, viewport:{width:1440,height:1000}
  });
  const errors = [];
  context.on('request', r => { if (/^https?:/.test(r.url())) errors.push(r.url()); });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror',e => errors.push(e.message));
  const $ = s=>page.locator(s);
  const click = s=>$(s).first().click();
  const lang = async code=>assert.equal(await $('html').getAttribute('lang'),code);
  const shot = async name=>{
    if (captures) await page.screenshot({path:path.join(captures,name+'.png'), animations:'disabled'});
  };
  async function audit(label) {
    if (!await page.evaluate(()=>!!window.axe)) {
      const js = fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8');
      await page.evaluate(js);
    }
    const issues = await page.evaluate(async()=>{
      const a = await axe.run();
      return a.violations.map(v=>[v.id,v.nodes.map(n=>[n.target,n.failureSummary])]);
    });
    assert.deepEqual(issues,[],label+' '+JSON.stringify(issues));
  }
  async function width(w){
    await page.setViewportSize({width:w,height:w===720?500:1000});
    const overflow = await page.evaluate(()=>{
      const list = [...document.querySelectorAll('button,td,th,h1,h2,p,.amount')];
      return [document.documentElement,...list].filter(el=>el.clientWidth && el.scrollWidth>el.clientWidth+1)
        .map(el=>el.tagName+' '+el.className+' '+el.clientWidth+' / '+el.scrollWidth);
    });
    assert.deepEqual(overflow,[],w+' overflow '+JSON.stringify(overflow));
  }
  async function download(){
    const [d] = await Promise.all([page.waitForEvent('download'),click('#export')]);
    assert.equal(await d.failure(),null);
    return parse(fs.readFileSync(await d.path(),'utf8'));
  }
  async function attach(s,files) {
    await $(s).setInputFiles(files);
    await $('main[aria-busy=false]').waitFor();
  }
  const url=pathToFileURL(path.resolve(target)).href;
  await page.goto(url);
  assert.match(fs.readFileSync(target,'utf8'),/MIT License[\s\S]*Copyright \(c\) 2026 xytlx/);
  assert.match(await page.title(),/LXEntrySieve/);
  await lang('en');
  const count = await $('tbody input').count();
  assert.ok(count>=6);
  assert.ok(await $('#export').isDisabled());
  assert.match(await $('.total strong').textContent(),/1,145\.95/);
  const purchases=await $('.inspect > bdi:first-child').allTextContents();
  assert.notEqual(purchases[0],purchases[1]);
  await shot('en');
  await click('[data-filter="old"]');
  assert.equal(await $('tbody tr').count(),2);
  assert.equal(await $('tbody input').count(),0);
  await click('[data-detail]');
  assert.equal(await $('[data-toggle]').count(),0);
  await page.keyboard.press('Escape');
  await click('[data-filter="all"]');
  await audit('English');
  await $('tbody input').first().focus();
  await page.keyboard.press('Space');
  await $('tbody input').nth(1).check();
  await click('[data-detail]');
  await $('dialog[open]').waitFor();
  await audit('detail');
  await shot('action');
  await page.keyboard.press('Escape');
  await click('#zh');
  await lang('zh-CN');
  assert.equal(await $('tbody :checked').count(),2);
  await shot('zh');
  await audit('Chinese');
  for (const w of [1440,1280,960,720]) await width(w);
  const exported=await download();
  assert.equal(exported.length,3);
  assert.equal(exported[1][1],exported[2][1]);
  await page.reload();
  await lang('zh-CN');
  await click('#en');
  await lang('en');
  await page.reload();
  await lang('en');
  await page.evaluate(()=>localStorage.setItem('LXEntrySieve.lang','bad'));
  await page.reload();
  await lang('en');
  await click('#clear');
  assert.equal(await $('tbody input').count(),0);
  await attach('#newFiles',[sample('broken.csv','date,amount\n"oops,1')]);
  assert.ok(await $('#error').isVisible());
  const name = 'Long'.repeat(35)+'中文.csv';
  const first = sample(name,'When;Value;Description\n04/05/2026;12,34;=2+2');
  const second = sample('next.csv','日期,金额,备注\n2026-05-04,0.10,"隔离 <img src=x>"');
  await attach('#newFiles',[first,second]);
  assert.equal(await $('tbody input').count(),2);
  assert.ok(await $('tbody input').first().isDisabled());
  await click('[data-map]');
  await $('#m-date').selectOption('0');
  await $('#m-amount').selectOption('1');
  await $('#decimal').selectOption(',');
  await click('[data-locale="zh-CN"]');
  await lang('zh-CN');
  assert.equal(await $('#decimal').inputValue(),',');
  assert.equal(await $('#m-amount').inputValue(),'1');
  await click('[data-locale="en"]');
  await click('#apply');
  assert.ok(await $('tbody input').first().isDisabled());
  await click('[data-map]');
  await $('#order').selectOption('dmy');
  await width(720);
  await $('#m-date').focus();
  const controls=await $('.modalBody :is(select,input):enabled').count();
  assert.equal(controls,8);
  assert.ok(await $('#refundIn').isDisabled());
  for(let i=0;i<controls;i++) {
    if (i) await page.keyboard.press('Tab');
    assert.ok(await page.evaluate(()=>{
      const el=document.activeElement;
      const rect=el.getBoundingClientRect();
      return el.matches('select,input') && rect.top>=document.querySelector('.modalTop').getBoundingClientRect().bottom-1
        && rect.bottom<=document.querySelector('.modalBottom').getBoundingClientRect().top+1;
    }), 'focused control '+i+' must be visible');
  }
  await audit('mapping');
  await click('#apply');
  await page.evaluate(()=>{
    const dt=new DataTransfer();
    dt.items.add(new File(['date,amount\n2026-05-04,12.34'],'history.csv',{type:'text/csv'}));
    document.querySelector('#oldDrop').dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true}));
  });
  await page.getByText('history.csv',{exact:true}).first().waitFor();
  assert.equal(await $('tbody input').count(),2);
  assert.equal(await $('tbody img').count(),0);
  await $('tbody input').first().check();
  await $('tbody input').last().check();
  await click('#zh');
  assert.match(await $('#selectedNet').innerText(),/12\.44/);
  assert.equal(await $('tbody :checked').count(),2);
  await width(720);
  const rows=await download();
  assert.equal(rows.length,3);
  assert.deepEqual(rows[1].slice(0,4),['2026-05-04','12.34','in',"'=2+2"]);
  assert.ok(rows[2].includes('隔离 <img src=x>'));
  await click('#en');
  await width(720);
  await attach('#newFiles',[sample('empty.csv','')]);
  assert.ok(await $('#error').isVisible());
  assert.equal(await $('tbody :checked').count(),2);
  await click('[data-map]');
  await $('#order').selectOption('mdy');
  await click('#apply');
  assert.equal(await $('tbody :checked').count(),1);
  await click('#clear');
  assert.ok(!(await $('body').textContent()).includes(name));
  await click('#demo');
  assert.equal(await $('tbody input').count(),count);
  for (const w of [720,960,1280,1440]) await width(w);
  await click('[data-filter="refund"]');
  assert.equal(await $('tbody tr').count(),1);
  await click('#batch');
  await click('[data-filter="all"]');
  assert.match(await $('#selectedNet').textContent(),/18\.50/);
  await click('#deselect');
  await click('[data-map]');
  await $('#refundIn').check();
  await click('#apply');
  assert.match(await $('.total strong').textContent(),/1,182\.95/);
  await width(720);
  await click('#help');
  await $('.modalBody').focus();
  await page.keyboard.press('End');
  await page.waitForFunction(()=>document.querySelector('.modalBody').scrollTop>0);
  await audit('help at desktop zoom');
  await click('[data-locale="zh-CN"]');
  await audit('help Chinese');
  await page.keyboard.press('Escape');
  await click('#en');
  await attach('#newFiles',[sample('forty-one.csv','date,amount\n'+'2026-01-03,-1.001\n'.repeat(41))]);
  assert.equal(await $('tbody input').count(),40);
  await click('#batch');
  await click('[data-step="1"]');
  await click('#batch');
  assert.match(await $('#selectedNet').textContent(),/41\.041/);
  assert.equal((await download()).length,42);
  await click('[data-remove]');
  assert.ok(await $('#export').isDisabled());
  // Exercise native chooser, a second file by drop, and immutable source bytes.
  const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'entrysieve-'));
  const original=path.join(dir,'only-fixture.csv');
  const originalBytes='date,amount,direction,description\n2026-02-18,19.02,out,Fixture';
  try {
    fs.writeFileSync(original,originalBytes);
    const [pick]=await Promise.all([page.waitForEvent('filechooser'),click('#newDrop')]);
    await pick.setFiles(original);
    await page.getByText('only-fixture.csv',{exact:true}).first().waitFor();
    await page.evaluate(()=>{
      const dt=new DataTransfer();
      dt.items.add(new File(['Date,Amount\n2026/02/18,0.02'],'extra.csv'));
      document.querySelector('#newDrop').dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true}));
    });
    await page.getByText('extra.csv',{exact:true}).first().waitFor();
    await click('#batch');
    assert.match(await $('#selectedNet').textContent(),/−19\.00/);
    assert.equal((await download()).length,3);
    assert.equal(fs.readFileSync(original,'utf8'),originalBytes);
    assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage)),['LXEntrySieve.lang']);
  } finally {
    if (fs.existsSync(original)) fs.unlinkSync(original);
    fs.rmdirSync(dir);
  }
  await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked');}}));
  await page.reload();
  await lang('en');
  await click('#zh');
  await lang('zh-CN');
  await $('tbody input').first().check();
  await click('#en');
  assert.equal(await $('tbody :checked').count(),1);
  await page.reload();
  await lang('en');
  assert.deepEqual(errors,[]);
  console.log(channel,browser.version(),'PASS offline | en zh-CN | axe | 720 960 1280 1440 | keyboard | mapping | downloads | storage');
  await context.close();
}
(async()=>{
  const b = await chromium.launch({channel, headless:true});
  try { await run(b); } finally { await b.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
