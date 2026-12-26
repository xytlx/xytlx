const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const file=path.resolve(process.argv[2]||'LXEndpointCove.html');
const channel=process.argv[3]||'msedge';
const dest=process.env.SNAP_DIR;
async function run(){
  assert.ok(fs.existsSync(file),'Build the offline app first');
  const browser=await chromium.launch({channel,headless:true});
  try{
    const ctx=await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:900}});
    const errors=[],requests=[];
    await ctx.route(/^https?:/,async r=>{requests.push(r.request().url());await r.abort();});
    const p=await ctx.newPage();
    p.setDefaultTimeout(6000);
    p.on('pageerror',err=>errors.push(err.message));
    const url=pathToFileURL(file).href;
    const lang=()=>p.getAttribute('html','lang');
    const shot=async name=>{
      if(!dest)return;
      await p.mouse.move(2,2);
      await p.evaluate(async()=>{await Promise.all(document.getAnimations().map(a=>a.finished.catch(()=>{})));});
      await p.screenshot({path:path.join(dest,name+'.png')});
    };
    async function audit(){
      if(!process.env.AXE_PATH)return;
      await p.evaluate(fs.readFileSync(process.env.AXE_PATH,'utf8'));
      const issues=await p.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,4).map(n=>[n.target,n.failureSummary])]));
      assert.deepEqual(issues,[]);
    }
    await p.goto(url);
    await p.waitForSelector('body[data-ready]');
    assert.equal(await lang(),'en');
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    assert.match(await p.innerText('#detail'),/stationId/);
    await shot('en');
    const tree=await p.locator('body').ariaSnapshot();
    assert.match(tree,/searchbox "Search paths/);
    assert.match(tree,/button "Import JSON"/);
    assert.match(tree,/heading "Tidewatch API"/);
    await p.locator('#detail details').first().locator('summary').press('Enter');
    await p.click('#zh');
    assert.equal(await p.locator('#detail details').first().getAttribute('open'),null);
    await p.click('#en');
    await p.locator('#detail details').first().locator('summary').press('Enter');
    await audit();
    await p.click('#help');
    await p.waitForSelector('#guide[open]');
    await audit();
    await p.waitForSelector('#guide[open]');
    await p.keyboard.press('Escape');
    await p.click('#jump');
    await p.waitForSelector('#demo[open] .opblock');
    assert.ok(await p.evaluate(()=>document.querySelector('#demo').getAnimations({subtree:true}).length));
    await p.keyboard.press('Escape');
    await p.keyboard.press('/');
    assert.equal(await p.evaluate(()=>document.activeElement.id),'query');
    await p.keyboard.type('tides');
    await p.selectOption('#method','GET');
    await p.selectOption('#tag','Stations');
    await p.keyboard.press('Tab');
    await p.click('#zh');
    assert.equal(await lang(),'zh-CN');
    assert.equal(await p.inputValue('#query'),'tides');
    assert.equal(await p.inputValue('#tag'),'Stations');
    assert.match(await p.innerText('#detail'),/stationId/);
    await p.click('#reset');
    await p.locator('#detail .typeLink').first().click();
    assert.match(await p.innerText('#detail'),/TideSeries/);
    await p.click('#models');
    await p.locator('.result').filter({hasText:'Station'}).first().click();
    await shot('zh');
    await audit();
    await p.reload();
    assert.equal(await lang(),'zh-CN');
    await p.click('#en');
    await p.reload();
    assert.equal(await lang(),'en');
    await p.evaluate(()=>localStorage.setItem('lxEndpointCove.language','invalid'));
    await p.reload();
    assert.equal(await lang(),'en');
    await p.fill('#query','missing-keyword');
    assert.equal(await p.locator('.result').count(),0);
    await p.click('#reset');
    await p.click('#import');
    await p.fill('#paste','{bad');
    await p.click('#load');
    await p.waitForSelector('#load:enabled');assert.match(await p.innerText('#error'),/syntax/);
    assert.equal(await p.inputValue('#paste'),'{bad');
    await p.keyboard.press('Escape');
    assert.match(await p.innerText('#detail'),/stationId/);
    const long='reading'.repeat(44);
    const spec={openapi:'3.0.3',info:{title:long},paths:{['/'+long]:{patch:{
      description:'<img src="https://blocked.invalid/a">',tags:[long],parameters:[{name:long,in:'query',description:'Depth'}]
    }}}};
    await p.click('#import');
    await p.setInputFiles('#file',{name:'probe.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(spec))});
    await p.waitForSelector('#importer',{state:'hidden'});
    assert.equal(await p.locator('#detail img').count(),0);
    assert.match(await p.innerText('#detail'),/Depth/);
    await p.click('#copy');
    await p.waitForSelector('#message:not(:empty)');
    for(const width of [960,1280,1440]){
      for(const zoom of [1,1.25,2]){
        await p.setViewportSize({width:Math.floor(width/zoom),height:Math.floor(900/zoom)});
        for(const id of ['zh','en']){
          await p.click('#'+id);
          const overflow=await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('main,aside,#detail,.result,header')].filter(e=>e.scrollWidth>e.clientWidth+2).map(e=>e.tagName+' '+e.className));
          assert.deepEqual(overflow,[],width+' / '+zoom+' / '+id+' '+overflow);
        }
      }
    }
    await p.click('#sample');
    await p.selectOption('#method','POST');
    await p.fill('#query','registerStation');
    assert.match(await p.innerText('#detail'),/Register a station/);
    await p.click('#reset');
    await p.click('#params');
    assert.match(await p.innerText('#detail'),/units/);
    await p.click('#import');
    await p.fill('#paste',JSON.stringify(spec));
    await p.click('#load');
    await p.waitForSelector('#importer',{state:'hidden'});
    assert.match(await p.innerText('#detail'),/Depth/);
    const b=await ctx.newPage();
    await b.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked');}}));
    await b.goto(url);
    assert.equal(await b.getAttribute('html','lang'),'en');
    await b.click('#zh');
    assert.equal(await b.getAttribute('html','lang'),'zh-CN');
    await b.reload();
    assert.equal(await b.getAttribute('html','lang'),'en');
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
    console.log(channel,browser.version(),'offline UI, language, keyboard, fixtures, recovery, storage and desktop widths passed',process.env.AXE_PATH?'with axe':'without axe');
  } finally { await browser.close(); }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
