'use strict';
// node tests/browser.cjs HTML msedge|chrome
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path');
const {pathToFileURL}=require('node:url');
const html=path.resolve(process.argv[2]), channel=process.argv[3];
assert.ok(fs.existsSync(html));
const url=pathToFileURL(html).href;
const shot=process.env.LX_SHOTS;
const sample=process.env.LX_FIXTURE;
const loc=async(p,k)=>p.locator(k).innerText();
async function audit(p,phase){
  if(!process.env.LX_AXE) return;
  await p.addScriptTag({content:fs.readFileSync(process.env.LX_AXE,'utf8')});
  const results=await p.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]));
  assert.deepEqual(results,[],phase+' '+JSON.stringify(results));
}
async function checkWidth(p) {
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  for(const id of ['#open','#en','#zh','#search','#copy'])assert.ok(await p.locator(id).isVisible(),id);
}
async function run(browser) {
  const ctx=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900}});
  const errors=[];
  ctx.on('request',r=>{if(!/^(file|data|blob|edge|chrome):/.test(r.url()))errors.push(r.url());});
  // Check clipboard payload without changing the desktop clipboard.
  await ctx.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async v=>{
    if(window.blocked)throw Error(); window.copied=v;
  }}}));
  const p=await ctx.newPage();
  p.setDefaultTimeout(5000);
  p.on('pageerror',e=>errors.push(e.message));
  const lang=()=>p.locator('html').getAttribute('lang');
  const click=id=>p.locator('#'+id).click();
  const search=v=>p.locator('#search').fill(v);
  const capture=async name=>{
    await p.evaluate(()=>document.fonts.ready);
    if(shot)await p.screenshot({path:path.join(shot,name+'.png'),animations:'disabled'});
  };
  async function upload(data,name='snapshot.json'){
    const chooser=p.waitForEvent('filechooser');
    await click('open');
    await (await chooser).setFiles({name,mimeType:'application/json',buffer:Buffer.from(data)});
    await p.waitForFunction(()=>!document.querySelector('#open').disabled);
  }
  await p.goto(url);
  assert.equal(await lang(),'en');
  assert.ok(await p.evaluate(()=>localStorage.getItem('LXSymbolCairn.lang')===null));
  await checkWidth(p);
  await capture('en');
  assert.ok(await p.evaluate(()=>document.querySelector('#results').scrollHeight>document.querySelector('#results').clientHeight),'scrollable outline');
  await p.locator('.sym').last().click();
  assert.match(await loc(p,'#reference'),/tests\/vector/);
  await p.reload();
  await audit(p,'en');
  assert.match(await p.locator('body').ariaSnapshot(),/Open snapshot/);
  await p.keyboard.press('/');
  assert.equal(await p.evaluate(()=>document.activeElement.id),'search');
  await p.keyboard.type('reset');
  const count=await p.locator('.sym').count();
  assert.ok(count>=2);
  await p.keyboard.press('ArrowDown');
  await p.keyboard.press('Enter');
  const before=await loc(p,'#reference');
  await click('zh');
  assert.equal(await lang(),'zh-CN');
  assert.equal(await p.inputValue('#search'),'reset');
  assert.equal(await loc(p,'#reference'),before);
  await click('copy');
  assert.equal(await p.evaluate(()=>window.copied),before);
  await p.waitForTimeout(1800);
  await capture('zh');
  await audit(p,'zh');
  await p.reload();
  assert.equal(await lang(),'zh-CN');
  await click('en');
  await p.reload();
  assert.equal(await lang(),'en');
  await p.evaluate(()=>localStorage.setItem('LXSymbolCairn.lang','fr'));
  await p.reload();
  assert.equal(await lang(),'en');
  await click('help');
  assert.ok(await p.locator('dialog').isVisible());
  await p.keyboard.press('Escape');
  const download=p.waitForEvent('download');
  await click('download');
  const sampleData=fs.readFileSync(await (await download).path(),'utf8');
  assert.ok(JSON.parse(sampleData).files.length>=5);
  await p.locator('.file').first().click();
  await p.selectOption('#kind',{index:1});
  assert.ok(await p.locator('.sym').count()>0);
  await click('reset');
  const old=await loc(p,'#reference');
  await upload('bad json');
  assert.ok(await p.locator('#error').isVisible());
  assert.equal(await loc(p,'#reference'),old);
  await upload('[]');
  assert.ok(await p.locator('#empty').isVisible());
  await click('sample');
  await search('no-symbol-found-103');
  assert.ok(await p.locator('#empty').isVisible());
  await click('reset');
  const range={start:{line:0,character:0},end:{line:0,character:1}};
  const flat={name:'<b>literal</b>',kind:6,containerName:'Shelf',location:{range,uri:'file:///test-hidden/main.ts'}};
  await upload(JSON.stringify([flat]));
  assert.match(await loc(p,'#detail'),/literal/);
  assert.doesNotMatch(await loc(p,'body'),/test-hidden/);
  await upload(JSON.stringify({generatedAt:'2001-01-01T00:00:00Z',files:[{path:'demo.ts',symbols:[flat]}]}));
  assert.match(await loc(p,'#age'),/outdated/);
  assert.equal(await loc(p,'#reference'),'demo.ts:1:1');
  await p.evaluate(()=>window.blocked=true);
  await click('copy');
  await p.locator('#manual').waitFor({state:'visible'});
  await p.evaluate(()=>window.blocked=false);
  if(sample){
    await upload(fs.readFileSync(sample),'orbital-lab.json');
    await p.locator('.sym').filter({hasText:'recalculate'}).first().click();
    assert.equal(await loc(p,'#reference'),'src/orbits.ts:3:3');
    await capture('action');
    await audit(p,'export');
  }
  await upload(JSON.stringify([{...flat,name:'longName'.repeat(30)}]));
  await checkWidth(p);
  await click('zh');
  assert.equal(await p.locator('#manual').isVisible(),false);
  await click('en');
  await upload(sampleData);
  await click('sample');
  await p.locator('#fold').click();
  assert.equal(await p.locator('.file').count(),0);
  await p.locator('#fold').click();
  await p.locator('.branch').first().click();
  assert.equal(await p.locator('.sym[data-id="5"]').count(),0);
  await click('reset');
  assert.equal(await p.locator('.sym[data-id="5"]').count(),1);
  await p.locator('.sym[data-id="5"]').click();
  await p.locator('[data-goto="6"]').click();
  assert.equal(await loc(p,'#reference'),'src/core/orbit.ts:26:3');
  await click('reset');
  for(const width of [960,1280,1440]){
    for(const scale of [1,1.25,2]){
      const cdp=await ctx.newCDPSession(p);
      await cdp.send('Emulation.setDeviceMetricsOverride',{width:Math.floor(width/scale),
        height:Math.floor(900/scale),deviceScaleFactor:scale,mobile:false});
      await checkWidth(p);
      await click('zh');await checkWidth(p);
      await click('copy');
      await click('en');
      await checkWidth(p);
      await cdp.send('Emulation.clearDeviceMetricsOverride');
      await cdp.detach();
    }
  }
  await ctx.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('disabled');}}));
  await p.reload();
  assert.equal(await lang(),'en');
  await click('zh');
  assert.equal(await lang(),'zh-CN');
  await p.reload();
  assert.equal(await lang(),'en');
  assert.deepEqual(errors,[]);
  await ctx.close();
  console.log('PASS',channel,browser.version(),'offline bilingual, keyboard, failure, sample, storage, desktop 3×3',
    process.env.LX_AXE?'axe':'',sample?'VS Code import':'');
}
(async()=>{
  const browser=await chromium.launch({channel,headless:true,args:['--disable-background-networking']});
  try{await run(browser);}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
