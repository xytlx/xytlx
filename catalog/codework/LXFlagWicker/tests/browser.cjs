'use strict';
// Run with a separately provided Playwright and an installed desktop channel.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const engine=require('../adapter/core.cjs');
const url=pathToFileURL(path.resolve(process.argv[2]||'LXFlagWicker.html')).href;
const channel=process.argv[3]||'msedge';
const axe=process.env.AXE_PATH||process.env.AXE_JS;
const capture=process.env.LX_CAPTURE;
const pref='LXFlagWicker.language';
async function run(){
 const browser=await chromium.launch({channel,headless:true});
 try{
  const context=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:960}});
  const page=await context.newPage(), errors=[], requests=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
  page.setDefaultTimeout(6000);
  const at=s=>page.locator(s),click=s=>at(s).click(),read=s=>at(s).innerText(),lang=()=>at('html').getAttribute('lang');
  const shot=async name=>{if(capture)await page.screenshot({path:path.join(capture,name+'.png')});};
  async function audit(){
    if(!axe)return;
    if(!await page.evaluate(()=>!!window.axe))await page.evaluate(fs.readFileSync(axe,'utf8'));
    const list=await page.evaluate(async()=> (await window.axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,5).map(n=>[n.target,n.failureSummary])]));
    assert.deepEqual(list,[]);
  }
  await page.goto(url);
  console.log(channel,browser.version());
  assert.equal(await lang(),'en');
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),pref),null);
  assert.equal(await at('.layer').count(),3);
  assert.equal(await at('#path').inputValue(),'src/index.ts');
  assert.match(await read('#trace'),/indent_size/);
  await shot('en');
  await audit();
  await at('#path').fill('src/legacy/parser.ts');
  await at('#path').press('Enter');
  assert.match(await read('#trace'),/local.editorconfig/);
  await click('#merged');
  await at('#editor').evaluate(el=>el.scrollTop=13*24+12);
  await page.mouse.move(10,10);
  await page.waitForFunction(()=>document.querySelector('#paint').scrollTop>250);
  await shot('action');
  await click('#zh');
  assert.equal(await lang(),'zh-CN');
  assert.equal(await at('#path').inputValue(),'src/legacy/parser.ts');
  assert.equal(await at('#editor').getAttribute('readonly')!==null,true);
  await click('#source');
  await click('#trace button:last-of-type');
  assert.match(await at('#editor').inputValue(),/legacy/);
  await at('#editor').press('ArrowRight');await page.mouse.move(10,10);
  await shot('zh');
  await audit();
  await click('#en');
  await click('#zh');
  await page.reload();assert.equal(await lang(),'zh-CN');
  await at('#files').setInputFiles({name:'team.editorconfig',buffer:Buffer.from('[*]\nindent_size=9'),mimeType:'text/plain'});
  await at('#layers').getByText('team.editorconfig').waitFor();
  assert.equal(await at('.layer').count(),1);
  assert.equal(await read('[data-key="indent_size"] .val'),'9');
  await page.evaluate(k=>localStorage.setItem(k,'bad'),pref);
  await page.reload();assert.equal(await lang(),'en');
  await at('#guide').focus();await page.keyboard.press('Enter');
  assert.equal(await at('dialog[open]').count(),1);await page.keyboard.press('Escape');
  await click('#clear');await click('#confirm');
  assert.equal(await at('.layer').count(),0);
  assert.equal(await at('#export').isDisabled(),true);
  await click('#add');assert.ok(await at('#error').isHidden());await at('#editor').fill('[*]\nnot valid');
  assert.match(await read('#error'),/2/);assert.equal(await at('#export').isDisabled(),true);
  await click('#zh');assert.match(await read('#error'),/键/);
  assert.equal(await at('#editor').inputValue(),'[*]\nnot valid');
  await click('#en');
  await at('#editor').fill('[*]\nindent_size=7');
  await click('#rename');
  await at('#newname').fill('overlay.editorconfig');await click('#confirm');
  assert.match(await read('#layers'),/overlay.editorconfig/);
  await click('#remove');await click('#cancel');assert.equal(await at('.layer').count(),1);
  await click('#remove');await click('#confirm');assert.equal(await at('.layer').count(),0);
  await click('#clear');await click('#confirm');
  const inputs=[
   {name:'base.editorconfig',text:'root=true\n[*]\nindent_size=2\nx=<img onerror=bad>'},
   {name:'local.editorconfig',text:'[*.js]\nindent_size=5\nend_of_line=crlf'}];
  await at('#files').setInputFiles(inputs.map(f=>({name:f.name,buffer:Buffer.from(f.text),mimeType:'text/plain'})));
  await at('.layer').nth(1).waitFor();
  await at('#path').fill('lib/a.js');
  assert.equal(await read('[data-key="indent_size"] .val'),'5');
  await click('.layer:nth-child(2) button.pick');await click('#up');
  assert.equal(await read('[data-key="indent_size"] .val'),'2');
  await click('#down');
  await at('#path').fill('../bad');assert.match(await read('#error'),/relative/);
  await at('#path').fill('lib/a.js');await click('#pin');
  assert.match(await read('#matrix'),/lib\/a.js/);
  assert.equal(await at('.prop.changed svg').count(),1);
  await click('#merged');
  assert.equal(await at('#paint .mark').count(),2);
  const output=engine.compose(inputs).text;
  assert.equal(await at('#editor').inputValue(),output);
  assert.equal(await at('main img').count(),0);
  const waiting=page.waitForEvent('download');await click('#export');await click('#confirm');
  const file=await waiting;
  assert.equal(file.suggestedFilename(),'rules.editorconfig');
  assert.equal(fs.readFileSync(await file.path(),'utf8'),output);
  await at('#files').setInputFiles({name:'bad.editorconfig',buffer:Buffer.from([255]),mimeType:'text/plain'});
  await at('#notice').getByText(/UTF-8/).waitFor();
  assert.equal(await at('.layer').count(),2);
  await click('#sample');await click('#confirm');
  assert.equal(await at('.layer').count(),3);
  for(const width of [960,1280,1440]){
    for(const scale of [1,1.25,2]){
      // Reproduce desktop page zoom via the corresponding CSS viewport and pixel ratio.
      const cdp=await context.newCDPSession(page);
      await cdp.send('Emulation.setDeviceMetricsOverride',{width:Math.floor(width/scale),height:Math.floor(900/scale),deviceScaleFactor:scale,mobile:false});
      for(const id of ['#zh','#en']){
        await click(id);
        const spill=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
        assert.ok(spill<=1,width+'/'+scale+' spill '+spill);
        await click('#merged');await click('#source');
        assert.ok(await at('#export').isVisible());
      }
      await cdp.send('Emulation.clearDeviceMetricsOverride');await cdp.detach();
    }
  }
  await click('#add');assert.equal(await at('.layer').count(),1);
  await at('#editor').fill('[*]\nindent_size=6\n[*.md]\nindent_size=unset');
  await at('#path').fill('readme.md');
  assert.equal(await read('[data-key="indent_size"] .val'),'unset');
  await click('#zh');assert.equal(await at('#path').inputValue(),'readme.md');
  await click('#en');
  await context.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked');}}));
  await page.reload();assert.equal(await lang(),'en');await click('#zh');assert.equal(await lang(),'zh-CN');
  await click('#en');assert.equal(await lang(),'en');
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  console.log('PASS offline, trace, export bytes, recovery, preference, keyboard, 960/1280/1440 at 100/125/200%',axe?'axe passed':'axe not supplied');
 }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
