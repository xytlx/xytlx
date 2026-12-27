'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const file=path.resolve(process.argv[2]||'LXLogDuplex.html');
const channel=process.argv[3]||'msedge';
const snap=process.env.DUPLEX_SHOTS;
const msg=(content)=>({role:'user',content});
const ask=(...names)=>({role:'assistant',content:null,tool_calls:names.map(([name,id])=>({
  type:'function',id,function:{name,arguments:JSON.stringify({collection:'Coastal Atlas',edition:3})}
}))});
const give=(tool_call_id,content)=>({role:'tool',tool_call_id,content});
const fixture={messages:[
  msg('Check the new edition of the coastal atlas.'),ask(['find_edition','atlas_01'],['read_index','atlas_02'],['check_maps','atlas_03']),
  {role:'assistant',content:'The edition has two index entries.'},
  msg('Prepare the selected maps for print.'),ask(['get_palette','print_04'],['check_legend','print_05'],['render_proof','print_06']),
  msg('Log the print run.'),ask(['save_run','run_07'])
],events:[
  give('atlas_02','12 chapters'),give('atlas_01','Third edition'),give('print_04','Sea glass'),
  give('atlas_02','14 chapters'),give('print_06','Proof available'),give('run_07','Recorded'),
  give('other_08','Unassigned map')
]};
async function run(){
  assert.ok(fs.existsSync(file),'Offline desktop entry must exist');
  const browser=await chromium.launch({channel,headless:true});
  console.log(channel,browser.version());
  try {
    const errors=[];
    const ctx=await browser.newContext({viewport:{width:1440,height:900},offline:true,locale:'zh-CN',acceptDownloads:true});
    await ctx.route(/^https?:/,route=>{errors.push(route.request().url());return route.abort();});
    const p=await ctx.newPage();
    p.setDefaultTimeout(15000);
    p.on('pageerror',e=>errors.push(e.message));
    const el=s=>p.locator(s), click=s=>el(s).click();
    const lang=()=>el('html').getAttribute('lang');
    const shot=async name=>{
      if (snap) {await p.mouse.move(1,1);await p.screenshot({path:path.join(snap,name+'.png'),animations:'disabled'});}
    };
    const axe=async()=>{
      if(!process.env.AXE_PATH) return;
      await p.addScriptTag({path:process.env.AXE_PATH});
      const issues=await p.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>[n.target,n.failureSummary])]));
      assert.deepEqual(issues,[]);
    };
    await p.goto(pathToFileURL(file).href);
    assert.equal(await lang(),'en');
    assert.ok(await el('#offline').isVisible());
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    assert.ok(await el('.pair').count()>=6);
    const tree=await p.locator('body').ariaSnapshot();
    assert.match(tree,/button "Import JSON"/);
    assert.match(tree,/navigation "Views"/);
    assert.match(tree,/heading "Record details"/);
    await shot('en');
    await axe();
    await click('#sample');
    await click('#review');
    assert.ok(await el('.pair').count()>0);
    await click('#all');
    const chosen=el('.pair').nth(1);
    await chosen.focus();await p.keyboard.press('Enter');
    const id=await el('#detailId').textContent();
    await click('#zh');
    assert.equal(await lang(),'zh-CN');
    assert.equal(await el('#detailId').textContent(),id);
    await shot('zh');
    await axe();
    await p.reload();assert.equal(await lang(),'zh-CN');
    await click('#en');
    await p.evaluate(()=>localStorage.setItem('LXLogDuplex.lang','invalid'));
    await p.reload();assert.equal(await lang(),'en');
    await click('#import');
    await axe();
    await el('#input').fill('{');
    await click('#run');
    await el('#error').waitFor({state:'visible'});
    assert.equal(await el('#input').inputValue(),'{');
    await click('#dialogZh');
    assert.equal(await el('#input').inputValue(),'{');
    await click('#dialogEn');
    p.once('dialog',d=>d.accept());
    await el('#file').setInputFiles({name:'atlas.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});
    await click('#run');
    await el('#ingest').waitFor({state:'hidden'});
    assert.equal(await el('.pair').count(),8);
    await el('.pair').filter({hasText:'read_index'}).click();
    assert.match(await el('#details').textContent(),/12 chapters/);
    assert.match(await el('#details').textContent(),/14 chapters/);
    await el('#notice').waitFor({state:'hidden'});
    const results=el('#details pre');
    assert.match(await results.nth(0).textContent(),/12 chapters/);
    assert.match(await results.nth(1).textContent(),/14 chapters/);
    await shot('action');
    await click('#review');
    assert.equal(await el('.pair').count(),4);
    await el('#search').fill('other_08');assert.equal(await el('.pair').count(),1);
    await el('#search').fill('no-such-result');assert.equal(await el('.pair').count(),0);
    await el('#search').fill('');
    await click('#transcript');assert.match(await el('#raw').textContent(),/Third edition/);
    await click('#source');assert.match(await el('#raw').textContent(),/14 chapters/);
    await click('#edit');
    assert.deepEqual(JSON.parse(await el('#input').inputValue()),fixture);
    await el('#input').fill('{"messages":[]}');
    await click('#cancel');
    assert.match(await el('#raw').textContent(),/14 chapters/);
    await click('#desk');await click('#all');
    p.once('dialog',d=>d.dismiss());
    await click('#sample');assert.match(await el('#filename').textContent(),/atlas/);
    const dl=p.waitForEvent('download');
    await click('#export');
    const data=JSON.parse(fs.readFileSync(await (await dl).path(),'utf8'));
    assert.deepEqual(data.source,fixture);
    assert.equal(data.unresolved.length,4);
    assert.equal(data.pairs.length,4);
    await click('#help');await p.keyboard.press('Escape');
    await click('#import');
    await el('#input').fill('[]');await click('#run');await el('#ingest').waitFor({state:'hidden'});
    assert.equal(await el('.pair').count(),0);
    await click('#import');
    const long='x'.repeat(210);
    await el('#input').fill(JSON.stringify([msg('中文 <img src=x> '+long),ask([long,'id'])]));
    await el('#extra').fill(JSON.stringify([give('id','<svg onload=throw(1)>'+long)]));
    let guarded=false;
    p.once('dialog',async d=>{guarded=d.type()==='confirm';await d.accept();});
    await click('#run');await el('#ingest').waitFor({state:'hidden'});
    assert.ok(guarded);
    assert.equal(await el('.pair').count(),1);
    assert.equal(await el('main img').count(),0);
    const devtools=await ctx.newCDPSession(p);
    for(const width of [960,1280,1440]) for(const factor of [1,1.25,2]){
      await devtools.send('Emulation.setDeviceMetricsOverride',{
        width:Math.floor(width/factor),height:Math.floor(900/factor),deviceScaleFactor:factor,mobile:false
      });
      assert.equal(await p.evaluate(()=>devicePixelRatio),factor);
      for(const key of ['#zh','#en']){
        await click(key);
        assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,key+' '+width+' '+factor);
        assert.ok(await el('#import').isVisible());
      }
    }
    await devtools.send('Emulation.clearDeviceMetricsOverride');
    await p.setViewportSize({width:960,height:800});
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}}));
    await p.reload();assert.equal(await lang(),'en');await click('#zh');assert.equal(await lang(),'zh-CN');
    await click('#import');await click('#fill');await click('#run');
    await el('#ingest').waitFor({state:'hidden'});
    assert.equal(await el('.pair').count(),9);
    await click('#review');await click('#next');
    assert.equal(await el('#detailId').textContent(),'call_03A');
    await click('#prev');assert.equal(await el('#detailId').textContent(),'call_01C');
    await click('#import');await p.keyboard.press('Escape');
    assert.deepEqual(errors,[]);
    console.log('PASS offline, import, recovery, export, language, keyboard, review, desktop widths and zoom layouts');
  } finally {await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
