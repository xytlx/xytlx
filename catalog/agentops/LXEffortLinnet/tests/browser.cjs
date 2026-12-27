'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const file=process.argv[2]||path.join(__dirname,'..','LXEffortLinnet.html');
const channel=process.argv[3]||'msedge';
const url=pathToFileURL(file).href;
const capture=process.env.LX_CAPTURE;
async function main(){
  assert.ok(fs.existsSync(file),'Missing standalone HTML');
  const browser=await chromium.launch({channel,headless:true});
  const errors=[];
  try{
    const context=await browser.newContext({viewport:{width:1440,height:1090},locale:'zh-CN',offline:true,acceptDownloads:true});
    const page=await context.newPage();
    page.setDefaultTimeout(12000);
    const $=s=>page.locator(s);
    const click=s=>$(s).click();
    const lang=()=>page.locator('html').getAttribute('lang');
    const value=s=>$(s).inputValue();
    const shot=async name=>{
      if(capture) await page.screenshot({path:path.join(capture,name+'.png'),animations:'disabled'});
    };
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push('External request');});
    async function audit(){
      if(!process.env.LX_AXE)return;
      await page.addScriptTag({path:process.env.LX_AXE});
      const issues=await page.evaluate(async()=>(await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]));
      assert.deepEqual(issues,[]);
    }
    async function download(sel){
      const pending=page.waitForEvent('download'); await click(sel);
      const d=await pending;
      return JSON.parse(fs.readFileSync(await d.path(),'utf8'));
    }
    async function layout(){
      const over=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      assert.ok(over<=1,'document overflow '+over);
    }
    await page.goto(url);
    assert.equal(await lang(),'en');assert.equal(await page.evaluate(()=>localStorage.length),0);
    assert.equal(await $('#winner').innerText(),'Cedar Pro');
    assert.equal(await $('.taskRow').count(),4);
    await shot('en');await audit();
    await $('#zh').focus();await page.keyboard.press('Enter');assert.equal(await lang(),'zh-CN');
    await page.reload();assert.equal(await lang(),'zh-CN');await click('#en');
    await $('#tokens').fill('999999');assert.equal(await $('#result').getAttribute('data-status'),'stopped');
    await click('#zh');assert.equal(await value('#tokens'),'999999');
    await $('#tokens').fill('');assert.ok(await $('#export').isDisabled());assert.doesNotMatch(await $('#queue').innerText(),/NaN/);
    await click('#en');assert.equal(await value('#tokens'),'');
    await $('#tokens').fill('12500');
    await click('#pin');await $('#pinModel').selectOption('Atlas Max');await $('#pinEffort').selectOption('high');
    await click('#apply');assert.equal(await $('#winner').innerText(),'Atlas Max');
    await click('#pin');await $('#pinModel').selectOption('');await click('#apply');
    await click('#compare');await $('#priority').selectOption('quota');
    assert.ok(await $('.changed').count()>0);await click('#heading');await shot('action');await audit();await click('#apply');
    const report=await download('#export');assert.equal(report.routes[0].model,'Atlas Max');
    assert.ok(report.comparison[0].changed);
    const setup=await download('#save'); assert.equal(setup.tasks[0].tokens,12500);
    await click('#zh'); await click('.taskRow:nth-child(3) .pickTask');await click('h1');await shot('zh');await audit();
    for(const language of ['en','zh']){
      await click('#'+language);
      for(const width of [960,1280,1440]){
        await page.setViewportSize({width,height:900});
        for(const zoom of [1,1.25,2]){
          await page.evaluate(z=>{document.documentElement.style.zoom=z;},zoom);
          await layout();
          await click('#compare');await layout();await page.keyboard.press('Escape');
          if(zoom>1){
            // Also reflow at the corresponding effective desktop width.
            await page.evaluate(()=>document.documentElement.style.zoom='1');
            await page.setViewportSize({width:Math.floor(width/zoom),height:Math.floor(900/zoom)});
            await layout();await click('#compare');await layout();await page.keyboard.press('Escape');
            await page.setViewportSize({width,height:900});
          }
        }
        await page.evaluate(()=>document.documentElement.style.zoom='1');
      }
    }
    await click('#en');await click('#models');await click('.editModel >> nth=0');
    await $('#modelName').fill('New model');await click('#apply');
    await page.keyboard.press('Escape');assert.equal((await download('#save')).models[0].name,'New model');
    await click('#import');await $('#payload').fill('{');await click('#apply');assert.ok(await $('#problem').innerText());
    const user={tasks:[{name:'<img src=x> 中文',complexity:2,tokens:400}],models:[{name:'My pick',available:true,context:500,efforts:['low'],cost:1,quota:2}]};
    await $('#file').setInputFiles({name:'work.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(user))});
    await page.waitForFunction(()=>document.querySelector('#payload').value.includes('My pick'));
    page.once('dialog',d=>d.accept());await click('#apply');assert.equal(await $('#winner').innerText(),'My pick');
    assert.equal(await $('img[src=x]').count(),0);
    assert.equal((await download('#export')).routes[0].task,user.tasks[0].name);
    page.once('dialog',d=>d.dismiss());await click('#sample');assert.equal(await $('#winner').innerText(),'My pick');
    page.once('dialog',d=>d.accept());await click('#new');assert.equal(await $('.taskRow').count(),0);
    await click('#models');await click('#addModel');
    await $('#modelName').fill('Local 试验');await $('#quota').fill('1');await $('#context').fill('4096');
    await click('#apply');assert.ok(await $('#problem').innerText());
    await click('#effort-medium');await click('#swap');
    assert.equal(await value('#modelName'),'Local 试验');assert.ok(await $('#effort-medium').isChecked());
    await click('#apply');await click('#done');await click('#first');await $('#taskName').fill('本地');await click('#apply');
    assert.equal(await $('#winner').innerText(),'Local 试验');
    await click('[data-level="4"]');assert.equal(await $('#result').getAttribute('data-status'),'stopped');
    await click('#en');await click('#rules');await $('#floor4').selectOption('medium');await click('#apply');
    assert.equal(await $('#winner').innerText(),'Local 试验');
    await click('#models');await click('#importModels');
    await $('#payload').fill(JSON.stringify(user.models));page.once('dialog',d=>d.accept());await click('#apply');
    assert.equal(await $('#result').getAttribute('data-status'),'stopped');
    await click('#level1');await click('.candidate');await click('#apply');
    assert.equal((await download('#save')).tasks[0].pin.model,'My pick');
    await click('#models');page.once('dialog',d=>d.accept());await click('#delete0');await click('#done');
    assert.ok(await $('#export').isDisabled());
    page.once('dialog',d=>d.accept());await click('#sample'); assert.equal(await $('#winner').innerText(),'Cedar Pro');
    await click('#addTask');await $('#taskName').fill('Custom task');await click('#apply');assert.equal(await $('.taskRow').count(),5);
    await page.evaluate(()=>localStorage.setItem('LXEffortLinnet.language','xx'));
    await page.reload();assert.equal(await lang(),'en');
    await context.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked');}}));
    await page.reload();assert.equal(await lang(),'en');await click('#zh');assert.equal(await lang(),'zh-CN');
    await page.reload();assert.equal(await lang(),'en');assert.deepEqual(errors,[]);
    console.log('PASS',process.platform,channel,browser.version(),'file offline, edits, comparison, import/export, keyboard, locales, storage, 960/1280/1440, CSS zoom 125/200%',process.env.LX_AXE?'axe checked':'');
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
