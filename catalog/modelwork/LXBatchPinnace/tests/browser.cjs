'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const a=require('node:assert/strict'),B=require('../adapter/core.cjs');
const url=pathToFileURL(path.resolve(process.argv[2])).href,channel=process.argv[3]||'msedge';
const output=process.env.PINNACE_SHOTS, axe=process.env.AXE_PATH||process.env.AXE_JS;
const input=(name,data)=>({name,mimeType:'text/plain',buffer:Buffer.from(data)});
(async()=>{
  const browser=await chromium.launch({channel,headless:true});
  const errors=[];
  try {
    console.log(channel,browser.version());
    const context=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900}});
    await context.route(/^https?:/,r=>{errors.push(r.request().url());return r.abort()});
    const p=await context.newPage();
    p.setDefaultTimeout(6000);
    p.on('pageerror',e=>errors.push(String(e)));
    const click=id=>p.locator('#'+id).click(), lang=()=>p.locator('html').getAttribute('lang');
    const shot=async name=>{
      if(output) await p.screenshot({path:path.join(output,name+'.png')});
      if(axe) {
        if(!await p.evaluate(()=>!!window.axe)) await p.evaluate(fs.readFileSync(axe,'utf8'));
        const v=await p.evaluate(async()=> (await window.axe.run()).violations.map(x=>[x.id,x.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]));
        if(v.length) errors.push(v);
        console.log(name,'axe',v.length);
      }
    };
    async function download(id) {
      const [file]=await Promise.all([p.waitForEvent('download'),click(id)]);
      const data=fs.readFileSync(await file.path());
      a.equal(data.readUInt32LE(0),0x04034b50);
      if(output) await file.saveAs(path.join(output,(await p.locator('#fileName').innerText()==='coastal-notes.jsonl'?'sample-':'custom-')+file.suggestedFilename()));
      return data;
    }
    await p.goto(url);
    a.equal(await lang(),'en');
    a.equal(await p.evaluate(()=>localStorage.length),0);
    a.equal(await p.locator('tbody tr').count(),8);
    await shot('en');
    await click('json');a.match(await p.locator('#grid').innerText(),/custom_id/);
    await click('rows');await click('next');a.equal(await p.locator('tbody tr').count(),4);await click('prev');
    await p.locator('tbody button').first().press('Enter');a.ok(await p.locator('dialog').isVisible());await p.keyboard.press('Escape');
    a.ok((await download('export')).includes('requests-003.jsonl'));
    a.ok(await p.isVisible('#notice'));
    await click('match');
    a.match(await p.innerText('#mapName'),/Sample/);
    await click('exampleResults');
    for(const [group,count] of [['unknown',1],['duplicate',1],['missing',2],['failed',2],['all',8]]) {
      await p.selectOption('#filter',group);a.equal(await p.locator('tbody tr').count(),count);
    }
    await p.locator('input[type=checkbox]').first().check();
    await shot('action');
    await click('zh');a.equal(await lang(),'zh-CN');a.equal(await p.locator('input:checked').count(),1);
    a.ok((await download('retry')).includes('retry-001.jsonl'));
    a.ok((await download('export')).includes('issues.json'));
    await click('build');await click('json');await shot('zh');
    await p.reload();a.equal(await lang(),'zh-CN');
    await p.locator('#en').focus();await p.keyboard.press('Enter');a.equal(await lang(),'en');
    a.equal(await p.locator('#sourceButton').getAttribute('title'),'Import source');
    await p.locator('#model').fill('test-in-progress');
    await click('zh');a.equal(await p.locator('#model').inputValue(),'test-in-progress');await click('en');
    const load=async (id,files)=>{await p.locator('#'+id).setInputFiles(files);await p.waitForFunction(()=>!document.body.hasAttribute('aria-busy'));};
    await load('source',input('bad.csv','key,prompt\nx,"bad'));
    a.match(await p.locator('#notice').innerText(),/quote/i);
    a.ok(await p.locator('#sourceButton').isEnabled());
    await load('source',input('bytes.csv',Buffer.from([0xc2,0xff])));a.match(await p.innerText('#notice'),/UTF-8/);
    await load('source',input('dupe.csv','id,prompt\nx,t\nx,a'));
    a.ok(await p.locator('#export').isDisabled());a.match(await p.locator('#notice').innerText(),/duplicate/i);
    await p.selectOption('#idField','');a.ok(await p.locator('#export').isEnabled());
    await load('source',input('a'.repeat(126)+'.jsonl','{"ref":"abc","text":"海\\n风 <script>"}'));
    await p.selectOption('#idField','ref');await p.selectOption('#textField','text');
    await p.fill('#bytes','1');a.ok(await p.locator('#export').isDisabled());await p.fill('#bytes','900');
    await p.selectOption('#endpoint','responses');a.ok((await download('export')).includes('/v1/responses'));
    await click('match');
    await load('mapping',input('map.json','{}'));a.match(await p.innerText('#notice'),/Invalid map/);
    const b=B.prepare(B.parse('id,t\na,hi\nb,中\nc,water','csv'),{id:'id',text:'t',model:'m'});
    await load('mapping',input('map.json',JSON.stringify(b.map)));
    await load('results',[input('out.jsonl','{"custom_id":"c","response":{"status_code":200,"body":{"output_text":"配对"}}}'),
      input('errors.jsonl','{"custom_id":"a","error":{"message":"problem"}}\n{')]);
    a.match(await p.innerText('tbody'),/配对/);
    await click('selectFailed');a.equal(await p.locator('input:checked').count(),1);
    await p.fill('#search','none');a.equal(await p.locator('tbody button').count(),0);await p.fill('#search','');
    a.ok((await download('retry')).includes('"custom_id":"a"'));
    await click('useCurrent');a.ok(await p.locator('#export').isDisabled());
    await p.setViewportSize({width:1440,height:900});
    await click('build');
    for(const z of [1.25,2]) {
      await p.evaluate(scale=>document.documentElement.style.zoom=scale,z);
      await click('match');await click('zh');await click('en');await click('build');
      a.ok(await p.locator('#export').isVisible());
      await p.evaluate(()=>document.documentElement.style.zoom='');
    }
    await click('help');a.ok(await p.locator('dialog').isVisible());await p.keyboard.press('Escape');
    for(const [width,scale] of [[960,1],[1280,1],[1440,1],[1280,1.25],[1440,2],[960,2]]) {
      await p.setViewportSize({width:Math.floor(width/scale),height:Math.floor(900/scale)});
      for(const mode of ['match','build']) for(const code of ['en','zh']){
        await click(mode);await click(code);
        a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),[width,scale,mode,code].join('/'));
        a.ok(await p.locator('#export').isVisible());
      }
    }
    await p.evaluate(()=>localStorage.setItem('pinnace.lang','invalid'));await p.reload();a.equal(await lang(),'en');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}}));
    await p.reload();await click('zh');a.equal(await lang(),'zh-CN');await p.reload();a.equal(await lang(),'en');
    a.deepEqual(errors,[]);
    console.log('PASS offline files, export, recovery, keyboard, preferences, viewport and zoom-equivalent layout checks');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
