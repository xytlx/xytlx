'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const target=path.resolve(process.argv[2]||'LXTokenFolioChord.html');
const channel=process.argv[3]||'msedge';
const shots=process.env.SHOTS;
const axe=process.env.AXE_PATH;
const capture=async(page,name)=>{
  if(shots) await page.screenshot({path:path.join(shots,name+'.png'),animations:'disabled'});
};
async function run(){
  assert.ok(fs.existsSync(target),'offline app should be available');
  const browser=await chromium.launch({channel,headless:true});
  try{
    console.log(channel,browser.version());
    const ctx=await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:900},acceptDownloads:true});
    const errors=[], web=[];
    ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
    await ctx.route(/^https?:/,route=>{web.push(route.request().url());return route.abort()});
    const p=await ctx.newPage();
    p.setDefaultTimeout(4000);
    const url=pathToFileURL(target).href;
    const el=id=>p.locator('#'+id);
    const click=id=>el(id).click();
    const lang=()=>p.locator('html').getAttribute('lang');
    async function audit(label){
      const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      assert.ok(overflow<=1,label+' overflow '+overflow);
      if(axe){
        if(!await p.evaluate(()=>!!window.axe)) await p.addScriptTag({path:axe});
        const issues=await p.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,4).map(n=>[n.target,n.failureSummary])]));
        assert.deepEqual(issues,[],label+' '+JSON.stringify(issues));
      }
    }
    await p.goto(url);
    assert.ok((await p.locator('header').ariaSnapshot()).includes('button "English"'));
    assert.equal(await lang(),'en');
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    assert.ok(await el('total').innerText());
    await capture(p,'en');
    await audit('overview');
    await click('compare');
    await audit('date controls');
    await p.keyboard.press('Escape');
    await click('zh');
    assert.equal(await lang(),'zh-CN');
    await p.mouse.move(0,0);
    await capture(p,'zh');
    await audit('zh');
    await p.reload();
    assert.equal(await lang(),'zh-CN');
    await click('en');
    await click('prev');
    assert.equal(await p.locator('.heat:enabled').count(),30);
    await click('next');
    await el('series').selectOption('3');
    await el('plot').focus();
    await p.keyboard.press('ArrowLeft');
    assert.ok(await p.locator('#plot output').isVisible());
    await click('zh');
    assert.equal(await el('series').inputValue(),'3');
    await click('en');
    await el('series').selectOption('total');
    await el('range').focus();
    await p.keyboard.press('Enter');
    await el('from').fill('2026-11-10');
    await el('to').fill('2026-11-23');
    await el('compareFrom').fill('2026-11-01');
    await el('compareTo').fill('2026-11-09');
    await click('apply');
    await el('project').selectOption({index:1});
    const value=await el('total').innerText();
    await click('zh');
    assert.equal(await el('total').innerText(),value);
    await click('en');
    await click('legend');
    assert.equal(await el('legend').getAttribute('aria-pressed'),'false');
    await click('legend');
    await click('rates');
    const prevEstimate=await el('estimate').innerText();
    assert.equal(await p.locator('.rowEstimate').count(),4);
    await p.locator('.price').first().fill('-1');
    assert.ok(await el('validation').isVisible());
    await click('zh');
    assert.equal(await p.locator('.price').first().inputValue(),'-1');
    await click('en');
    await p.locator('.price').first().fill('7.25');
    await p.locator('.price').first().blur();
    await click('zh');
    assert.equal(await p.locator('.price').first().inputValue(),'7.25');
    await click('en');
    assert.notEqual(await el('estimate').innerText(),prevEstimate);
    await p.mouse.move(0,0);
    await capture(p,'action');
    await audit('prices');
    await click('overview');
    await click('reset');
    await click('help');
    await audit('guide');
    await p.keyboard.press('Escape');
    await p.locator('[data-day="2026-11-10"]').click();
    assert.ok((await el('range').innerText()).includes('10'));
    await click('reset');
    await click('ledger');
    await audit('ledger');
    await click('overview');
    await click('range');
    await el('from').fill('2026-12-05');
    await click('apply');
    assert.ok(await el('dateError').isVisible());
    await p.keyboard.press('Escape');
    for (const [width,zoom] of [[960,1],[1280,1],[1440,1.25],[1440,2],[960,2]]) {
      await p.setViewportSize({width,height:900});
      await p.evaluate(z=>document.documentElement.style.zoom=z,zoom);
      for(const id of ['zh','en']){
        await click(id);
        assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+'/'+zoom+' '+id);
        await click('range');
        await p.keyboard.press('Escape');
      }
    }
    await p.evaluate(()=>document.documentElement.style.zoom=1);
    for(const width of [1152,720,480]){
      await p.setViewportSize({width,height:520});
      await click('zh');
      await click('rates');
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await click('overview');
      await click('en');
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    }
    await p.setViewportSize({width:1440,height:900});
    await p.evaluate(()=>scrollTo(0,0));
    await el('model').selectOption({index:1});
    await click('costView');
    assert.equal(await el('costView').getAttribute('aria-pressed'),'true');
    await click('reset');
    const prior=await el('total').innerText();
    const load=async text=>{
      const pick=p.waitForEvent('filechooser');
      await click('import');
      await (await pick).setFiles({name:'example.jsonl',mimeType:'text/plain',buffer:Buffer.from(text)});
      await p.waitForFunction(()=>document.querySelector('#notice')?.textContent.length>0 && !document.querySelector('#import').disabled);
    };
    await load('broken');
    assert.equal(await el('total').innerText(),prior);
    assert.ok(await el('notice').isVisible());
    await audit('error');
    const fixture=[
      {type:'assistant',timestamp:'2026-02-01T23:00:00Z',cwd:'/test/one',message:{id:'r',model:'Example',content:'SECRET-CONTENT',usage:{input_tokens:10,output_tokens:3}}},
      {type:'session_meta',payload:{id:'session',cwd:'/test/two'}},
      {type:'turn_context',payload:{model:'Beta'}},
      {type:'event_msg',timestamp:'2026-02-02T11:00:00+08:00',payload:{type:'token_count',info:{total_token_usage:{input_tokens:12,cached_input_tokens:2,output_tokens:4}}}}
    ];
    await load([...fixture,...fixture].map(x=>JSON.stringify(x)).join('\n')+'\n{bad');
    assert.equal(await el('total').innerText(),'29');
    assert.doesNotMatch(await p.locator('body').innerText(),/SECRET-CONTENT/);
    assert.match(await el('amount').innerText(),/Unknown/);
    await el('zone').selectOption('Asia/Shanghai');
    await el('project').selectOption({label:'one'});
    assert.equal(await el('total').innerText(),'13');
    await el('model').selectOption({label:'Beta'});
    assert.ok(await el('empty').isVisible());
    await click('reset');
    await click('rates');
    for(const field of await p.locator('.price').all()) await field.fill('1');
    await p.locator('.price').last().blur();
    await click('overview');
    const wait=p.waitForEvent('download');
    await click('export');
    const csv=fs.readFileSync(await (await wait).path(),'utf8');
    assert.match(csv,/0\.000013/);
    assert.doesNotMatch(csv,/SECRET-CONTENT|\/test/);
    const one={type:'usage',id:'row-1',timestamp:'2026-01-02T23:12:13+01:00',project:'样例 Project',model:'<b>Model</b>'+'x'.repeat(145),input:187,output:12};
    await load(JSON.stringify(one));
    assert.equal(await el('total').innerText(),'199');
    assert.equal(await p.locator('.modelName b').count(),0);
    await click('zh');
    assert.match(await el('project').innerText(),/样例 Project/);
    await click('ledger');
    await audit('long names');
    await click('en');
    assert.equal(await p.evaluate(()=>localStorage.length),1);
    await click('sample');
    assert.equal(await el('total').innerText(),prior);
    await p.evaluate(()=>localStorage.setItem('LXTokenFolioChord.lang','bad'));
    await p.reload();
    assert.equal(await lang(),'en');
    const b=await ctx.newPage();
    await b.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}}));
    await b.goto(url);
    await b.click('#zh');
    assert.equal(await b.locator('html').getAttribute('lang'),'zh-CN');
    await b.reload();
    assert.equal(await b.locator('html').getAttribute('lang'),'en');
    assert.deepEqual(web,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS offline, keyboard, languages, storage, rates, comparison, heatmap, filters, recovery, export, zoom',axe?'and axe':'');
  } finally {await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
