'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const html=process.argv[2], channel=process.argv[3];
const key='LXIgnoreEspalier.language';
async function main(){
  assert.ok(html && fs.existsSync(html),'Build an offline page first');
  assert.ok(['msedge','chrome'].includes(channel));
  const browser=await chromium.launch({channel,headless:true});
  try{
    console.log(channel,browser.version());
    const ctx=await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:900}});
    const errors=[],requests=[];
    ctx.on('request',req=>{if(/^https?:/.test(req.url()))requests.push(req.url());});
    const page=await ctx.newPage();
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(6500);
    const open=()=>page.goto(pathToFileURL(path.resolve(html)).href);
    const el=s=>page.locator(s), click=s=>el(s).click(), content=s=>el(s).innerText();
    const lang=()=>el('html').getAttribute('lang');
    const capture=async name=>{
      if(process.env.ESPALIER_SHOTS)await page.screenshot({path:path.join(process.env.ESPALIER_SHOTS,name+'.png')});
    };
    async function audit(label){
      if(!process.env.ESPALIER_AXE)return;
      if(!await page.evaluate(()=>!!window.axe))await page.evaluate(fs.readFileSync(process.env.ESPALIER_AXE,'utf8'));
      const rows=await page.evaluate(async()=>(await window.axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,5).map(n=>[n.target,n.failureSummary])]));
      assert.deepEqual(rows,[],label+' '+JSON.stringify(rows));
      console.log('axe', label,rows.length);
    }
    await open();
    assert.equal(await lang(),'en');
    assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);
    assert.match(await content('#detail'),/harvest\.csv/);
    assert.match(await content('#detail'),/build\/|build/);
    assert.equal(await el('#en').isVisible(),true);
    assert.equal(await el('#zh').isVisible(),true);
    await capture('en');
    await audit('en');
    await el('#preview').focus();
    await page.keyboard.press('Enter');
    assert.match(await content('#detail'),/!\/build\/reports\/harvest\.csv/);
    assert.match(await content('#detail'),/\/build\/\*/);
    await capture('action');
    await audit('preview');
    await click('#zh');
    assert.equal(await lang(),'zh-CN');
    assert.match(await content('#detail'),/例外/);
    await click('#back');
    await click('[data-path="plots/seed.csv"]');
    assert.match(await content('#detail'),/plots\/\.gitignore/);
    await capture('zh');
    await audit('zh');
    await click('#en');
    assert.match(await content('#detail'),/seed.csv/);
    await click('#zh'); await page.reload();
    assert.equal(await lang(),'zh-CN');
    await page.evaluate(k=>localStorage.setItem(k,'xx'),key);
    await page.reload();
    assert.equal(await lang(),'en');
    await click('[data-switch=".gitignore:3"]');
    assert.ok(await el('#changes').isVisible());
    assert.match(await content('#changes'),/harvest\.csv/);
    page.once('dialog',d=>d.accept());await click('#undo');
    assert.ok(await el('#preview').isVisible());
    await click('[data-line=".gitignore:3"]');
    await el('#replacement').fill('/build/*');
    await click('#applyLine');
    assert.match(await content('#changes'),/No visibility changes/);
    assert.match(await content('#detail'),/build\/reports\//);
    await click('[data-line=".gitignore:3"]');
    await el('#replacement').fill('/build/run.log');
    await click('#applyLine');
    assert.match(await content('#changes'),/harvest\.csv/);
    page.once('dialog',d=>d.accept());await click('#undo');
    await click('[data-line=".gitignore:3"]');
    await el('#replacement').fill('/build/run.log');
    await click('#applyLine');
    await click('[data-switch=".gitignore:3"]');
    await click('[data-switch=".gitignore:3"]');
    assert.match(await content('[data-line=".gitignore:3"]'),/run\.log/);
    page.once('dialog',d=>d.accept());await click('#undo');
    await el('#filter').fill('does-not-exist');
    assert.match(await content('#tree'),/No paths/);
    await el('#filter').fill('');
    await click('#edit');
    await audit('editor');
    await el('#paths').fill('');
    await click('#analyze');
    await el('#problem:not(:empty)').waitFor();
    await el('#paths').fill('../hidden');
    await click('#analyze');
    await page.waitForFunction(()=>document.querySelector('#problem').innerText.includes('relative'));
    await el('#paths').fill('src/田.csv\nsrc/other.csv\nsrc/tmp/test.log');
    await el('.sourceText').first().fill('*.csv\n*.log');
    await el('.sourceName').nth(1).fill('src/.gitignore');
    await el('.sourceText').nth(1).fill('!田.csv');
    await click('#analyze');
    await el('#editor').waitFor({state:'hidden'});
    await click('[data-path="src/田.csv"]');
    assert.match(await content('#detail'),/Visible/);
    await click('#zh');
    assert.match(await content('#detail'),/田\.csv/);
    await click('#edit');
    assert.equal(await el('.sourceText').nth(1).inputValue(),'!田.csv');
    await click('#add');
    assert.equal(await el('.sourceName').count(),3);
    page.once('dialog',d=>d.accept());
    await page.keyboard.press('Escape');
    await click('#en');
    const dl=page.waitForEvent('download');await click('#export');
    const report=JSON.parse(fs.readFileSync(await (await dl).path(),'utf8'));
    assert.equal(report.results[0].ignored,false);
    assert.equal(report.results[1].ignored,true);
    page.once('dialog',d=>d.dismiss());
    await click('#sample');
    assert.match(await content('#detail'),/田\.csv/);
    page.once('dialog',d=>d.accept());
    await click('#sample');
    assert.match(await content('#detail'),/harvest\.csv/);
    await click('#help');await audit('guide');await page.keyboard.press('Escape');
    await click('#edit');await click('#new');
    const longPath='nested/'.repeat(18)+'长路径'.repeat(28)+'.log';
    await el('#paths').fill(longPath+'\n<img src=x>.md');
    await el('.sourceText').first().fill('[malformed');
    await click('#analyze');
    await page.waitForFunction(()=>document.querySelector('#problem').innerText.includes('.gitignore:1'));
    assert.match(await el('#paths').inputValue(),/长路径/);
    await el('.sourceText').first().fill('*.log');
    await click('#analyze');await el('#editor').waitFor({state:'hidden'});
    assert.equal(await el('img').count(),0);
    assert.match(await content('#tree'),/<img src=x>/);
    assert.ok(await page.evaluate(()=>document.querySelector('#tree').scrollWidth<=document.querySelector('#tree').clientWidth+1),'long tree clipped');
    page.once('dialog',d=>d.accept());await click('#sample');
    console.log((await el('main').ariaSnapshot()).split('\n').slice(0,10).join('\n'));
    for(const width of [960,1280,1440]){
      for(const zoom of [1,1.25,2]){
        await page.setViewportSize({width,height:900});
        await page.evaluate(z=>document.documentElement.style.zoom=z,zoom);
        for(const button of ['#zh','#en']){
          await click(button);
          const layout=await page.evaluate(()=>({
            width:document.documentElement.scrollWidth,viewport:innerWidth,
            clipped:[...document.querySelectorAll('button,input,code,h1,h2')].filter(n=>n.clientWidth && n.scrollWidth>n.clientWidth+2 && n.type!=='search').map(n=>n.outerHTML.slice(0,110))
          }));
          assert.ok(layout.width<=layout.viewport+2,JSON.stringify({width,zoom,layout}));
          assert.deepEqual(layout.clipped,[],JSON.stringify({width,zoom,layout}));
          await click('#edit');assert.ok(await el('#analyze').isVisible());await page.keyboard.press('Escape');
        }
      }
    }
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked');}}));
    await page.reload();
    assert.equal(await lang(),'en');await click('#zh');assert.equal(await lang(),'zh-CN');
    await click('#en');await click('#preview');
    assert.match(await content('#detail'),/harvest\.csv/);
    assert.deepEqual(errors,[]);
    assert.deepEqual(requests,[]);
    console.log('PASS offline, languages, storage, keyboard, sample, edits, errors, report, 18 layout checks');
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
