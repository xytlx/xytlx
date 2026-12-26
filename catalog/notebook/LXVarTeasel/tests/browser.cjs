'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const {compare} = require('../adapter/core.cjs');
const [file, channel='msedge'] = process.argv.slice(2);
const url = pathToFileURL(path.resolve(file || 'LXVarTeasel.html')).href;
const shots = process.env.LX_SHOTS;
const axe = process.env.AXE_PATH || process.env.AXE_JS;
const pref = 'LXVarTeasel.lang';
const fileOf = (name,s) => ({name, mimeType:'application/json',
  buffer:Buffer.from(typeof s==='string' ? s : JSON.stringify(s))});
const snapshot = (...variables)=>({format:'lxvar/1',skipped:0,variables});
const rec = (name,type,length,bytes,shape=null) => ({name,type,length,bytes,shape});
function session(second) {
  const n=second?32768:8192;
  return snapshot(
    rec('pixel_grid','memoryview',n,208,[n,128]),
    rec('pixel_buffer','bytearray',n*128,n*128+57),
    rec('class_scores','array.array',n*8,n*32+80,[n*8]),
    rec('kept_rows','list',n,n*8+56),
    rec('tile_ids',second?'tuple':'list',128,second?1064:1080),
    rec('model_tag','str',12,61),
    rec('threshold','float',null,24),
    rec('样本数量','int',null,28),
    second ? rec('result_map','dict',24,1168) : rec('tile_cache','bytes',524288,524321)
  );
}
(async()=>{
  const browser=await chromium.launch({channel,headless:true});
  try {
    const ctx=await browser.newContext({locale:'zh-CN',viewport:{width:1440,height:900},offline:true});
    const errors=[],remote=[];
    ctx.on('request',r=>{if(/^https?:/.test(r.url()))remote.push(r.url())});
    const page=await ctx.newPage();
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(6000);
    const at=s=>page.locator(s);
    const lang=()=>at('html').getAttribute('lang');
    const shot=async name=>{if(shots)await page.screenshot({path:path.join(shots,name+'.png')})};
    const audit=async()=>{
      if(!axe)return;
      if(!await page.evaluate(()=>!!window.axe))await page.evaluate(fs.readFileSync(axe,'utf8'));
      const result=await page.evaluate(async()=>(await window.axe.run()).violations.map(v=>
        [v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]));
      assert.deepEqual(result,[]);
    };
    const load=async (side,item)=>{
      await at('#file'+side).setInputFiles(item);
      await page.waitForFunction(()=>document.querySelector('main').getAttribute('aria-busy')!=='true');
    };
    const noOverflow=async()=>{
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page overflows');
    };
    await page.goto(url);
    assert.equal(await lang(),'en');
    assert.equal(await page.evaluate(k=>localStorage.getItem(k),pref),null);
    assert.equal(await at('tbody tr').count(),11);
    assert.match(await at('#detail').innerText(),/train_features/);
    await shot('en');
    await audit();
    assert.match(await at('body').ariaSnapshot(),/button "English"/);
    await at('#guide').focus();
    await page.keyboard.press('Enter');
    assert.match(await at('dialog').innerText(),/snapshot/);
    await page.keyboard.press('Escape');
    assert.equal(await at('dialog').isVisible(),false);
    await at('#search').fill('batch');
    await at('#zh').click();
    assert.equal(await lang(),'zh-CN');
    assert.equal(await at('#search').inputValue(),'batch');
    assert.match(await at('#detail').innerText(),/batch_view/);
    await at('#search').fill('unmatched');
    assert.equal(await at('tbody tr').count(),0);
    await at('#reset').click();
    await at('#types').selectOption('array.array');
    assert.equal(await at('tbody tr').count(),3);
    await at('#types').selectOption('');
    await page.reload();
    assert.equal(await lang(),'zh-CN');
    await at('#en').click();
    await page.evaluate(k=>localStorage.setItem(k,'bad'),pref);
    await page.reload();
    assert.equal(await lang(),'en');
    const a=session(false), b=session(true);
    await load('A',fileOf('inference_01.json',a));
    assert.equal(await at('#export').isDisabled(),true);
    assert.equal(await at('tbody tr').count(),9);
    await load('B',fileOf('bad.json','<script>throw 1</script>'));
    assert.match(await at('#notice').innerText(),/JSON/);
    assert.equal(await at('tbody tr').count(),9);
    await load('B',fileOf('inference_02.json',b));
    await at('[data-state="changed"]').click();
    assert.equal(await at('tbody tr').count(),5);
    await at('[data-sort="name"]').click();
    await at('tbody button').filter({hasText:'pixel_grid'}).click();
    await shot('action');
    await audit();
    await at('#zh').click();
    assert.match(await at('#detail').innerText(),/pixel_grid/);
    await at('[data-state=""]').click();
    await at('[data-sort="bytes"]').click();
    await at('tbody button').filter({hasText:'class_scores'}).focus();
    await page.keyboard.press('Enter');
    assert.match(await at('#detail').innerText(),/class_scores/);
    await shot('zh');
    await audit();
    await at('[data-state="added"]').click();
    assert.equal(await at('tbody tr').count(),1);
    const [dl]=await Promise.all([page.waitForEvent('download'),at('#export').click()]);
    assert.deepEqual(JSON.parse(fs.readFileSync(await dl.path(),'utf8')),compare(a,b));
    await at('#swap').click();
    assert.match(await at('#slotA').innerText(),/inference_02/);
    await at('#clear').click();
    assert.equal(await at('tbody tr').count(),0);
    await at('#sample').click();
    assert.equal(await at('tbody tr').count(),11);
    const huge={...rec('a'.repeat(128),'memoryview',1,188,Array(32).fill(1))};
    await load('B',fileOf('very_long_'.repeat(18)+'.json',snapshot(huge)));
    await noOverflow();
    await load('A',fileOf('empty.json',snapshot()));
    assert.equal(await at('tbody tr').count(),1);
    const [chooser]=await Promise.all([page.waitForEvent('filechooser'),at('#open').click()]);
    assert.ok(chooser.isMultiple());
    await chooser.setFiles([fileOf('pairedA.json',a),fileOf('pairedB.json',b)]);
    await page.waitForFunction(()=>document.querySelector('#slotB').textContent.includes('pairedB'));
    await load('Pair',[fileOf('wrong.json','{}'),fileOf('valid.json',b)]);
    assert.match(await at('#slotA').innerText(),/pairedA/);
    await load('Pair',[fileOf('one.json',a),fileOf('two.json',b),fileOf('three.json',a)]);
    assert.match(await at('#notice').innerText(),/8 MiB/);
    await load('Pair',fileOf('many.json',snapshot(...Array.from({length:10000},(_,i)=>
      rec('item'+i,'range',Number.MAX_SAFE_INTEGER,i+1)))));
    assert.equal(await at('tbody tr').count(),50);
    await at('tbody button').first().focus();
    await page.keyboard.press('ArrowDown');
    assert.match(await at('#detail').innerText(),/item9998/);
    await at('#nextPage').click();
    assert.match(await at('#detail').innerText(),/item9949/);
    await at('#en').click();
    assert.match(await at('#detail').innerText(),/item9949/);
    await at('#prevPage').click();
    assert.match(await at('#detail').innerText(),/item9999/);
    const cell = at('tbody tr').first().locator('td').nth(3);
    const overlapping=await cell.evaluate(e=>e.scrollWidth>e.clientWidth+1 && getComputedStyle(e).overflowX==='visible');
    assert.equal(await cell.getAttribute('title'),'9,007,199,254,740,991');
    assert.match(await at('#detail').innerText(),/9,007,199,254,740,991/);
    assert.equal(overlapping,false,'large Python length overlaps adjacent cells');
    await at('#sample').click();
    for(const width of [960,1280,1440])for(const zoom of [1,1.25,2]){
      await page.setViewportSize({width,height:900});
      await page.evaluate(z=>document.documentElement.style.zoom=z,zoom);
      for(const id of ['en','zh']){
        await at('#'+id).click();
        await noOverflow();
        assert.ok(await at('#slotA').isVisible());
        assert.ok(await at('tbody button').first().isVisible());
        await at('tbody button').first().click();
      }
    }
    await page.evaluate(()=>document.documentElement.style.zoom=1);
    await page.reload();
    assert.equal(await lang(),'zh-CN');
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',
      {get(){throw new Error('disabled')}}));
    await page.reload();
    assert.equal(await lang(),'en');
    await at('#zh').click();
    assert.equal(await lang(),'zh-CN');
    await at('#en').click();
    await page.reload();
    assert.equal(await lang(),'en');
    assert.deepEqual(errors,[]);
    assert.deepEqual(remote,[]);
    console.log(channel,browser.version(),'offline UI PASS',axe?'axe 3 scans':'axe not configured');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
