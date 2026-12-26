'use strict';
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs'), path=require('node:path'), a=require('node:assert/strict');
const {Queue}=require('../adapter/queue.cjs');
const file=pathToFileURL(path.resolve(process.argv[2]||'LXSwarmTides.html')).href;
const channel=process.argv[3]||'msedge';
const output=process.env.SCREEN_DIR;
const axe=process.env.AXE_PATH||process.env.AXE_JS;
(async()=>{
  const browser=await chromium.launch({channel,headless:true});
  try{
    const ctx=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:1010}});
    const page=await ctx.newPage(), errors=[];
    page.setDefaultTimeout(4500);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url());});
    const el=s=>page.locator(s),click=s=>el(s).click(),text=s=>el(s).innerText();
    const lang=()=>el('html').getAttribute('lang');
    async function snap(name){
      if(output)await page.screenshot({path:path.join(output,name+'.png'),animations:'disabled'});
    }
    async function audit(name){
      if(!axe)return;
      if(!await page.evaluate(()=>!!window.axe))await page.addScriptTag({path:axe});
      const violations=await page.evaluate(async()=>(await window.axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,4).map(n=>[n.target,n.failureSummary])]));
      console.log('axe',name,JSON.stringify(violations));a.deepEqual(violations,[]);
    }
    async function download(sel){
      await click('#export');
      const [d]=await Promise.all([page.waitForEvent('download'),click(sel)]);
      return JSON.parse(fs.readFileSync(await d.path(),'utf8'));
    }
    await page.goto(file);
    a.equal(await lang(),'en');a.match(await page.title(),/LXSwarmTides/);
    a.equal(await page.evaluate(()=>localStorage.length),0);
    a.equal(await el('.lane').count(),3);a.equal(await el('#rows tr').count(),12);
    a.match(await page.locator('body').ariaSnapshot(),/heading "Release pipeline"/);
    await snap('en'); await audit('initial');
    await el('#next').focus(); const before=await text('#clock');await page.keyboard.press('Enter');
    a.notEqual(await text('#clock'),before);
    await click('#compare');a.equal(await el('#choices button').count(),8);
    await snap('action');await audit('comparison');
    await page.keyboard.press('Escape');
    await click('#zh');a.equal(await lang(),'zh-CN');a.notEqual(await text('#clock'),before);
    await click('#rows [data-task="T04"]');await click('#fail');
    a.match(await text('#detail'),/2/);
    await snap('zh');await audit('zh');
    await page.reload();a.equal(await lang(),'zh-CN');
    await click('#en');await page.reload();a.equal(await lang(),'en');
    await page.evaluate(()=>localStorage.setItem('LXSwarmTides.lang','xx'));await page.reload();
    a.equal(await lang(),'en');
    await click('#compare');await click('#choices button:first-child');
    a.equal(await el('.lane').count(),1);await click('#plus');a.equal(await el('.lane').count(),2);
    await click('#minus');await click('#finish');
    a.equal((await download('#state')).tasks.filter(t=>t.state==='done').length,12);
    await click('#reset');await click('#play');await page.waitForTimeout(520);
    await click('#play');a.notEqual(await text('#clock'),'00:00');
    await click('#edit');await audit('editor');await click('#jsonMode');
    const bad='{"tasks":[{"id":"q","deps":["q"]}]}';
    await el('#source').fill(bad);await click('#apply');
    a.match(await text('#invalid'),/cycle/);
    a.equal(await el('#source').inputValue(),bad);
    await click('#toggleEditor');a.match(await text('#invalid'),/循环/);
    a.equal(await el('#source').inputValue(),bad);
    await click('#toggleEditor');
    const graph={limit:1,leaseSeconds:2,maxAttempts:2,tasks:[
      {id:'q',title:'<&> 测试',seconds:3},{id:'r',deps:['q']},{id:'s',seconds:1}]};
    await el('#openFile').setInputFiles({name:'graph.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(graph))});
    await page.waitForFunction(()=>document.querySelector('#source').value.includes('测试'));
    await click('#apply');await click('#finish');
    const state=await download('#state');
    a.deepEqual(state.tasks.map(t=>t.state),['failed','blocked','done']);
    a.equal(state.tasks[0].lastFailure,'timeout');a.equal(state.tasks[0].title,'<&> 测试');
    a.ok(!JSON.stringify(state).includes('receipt'));
    const def=await download('#definition');
    a.deepEqual(def,new Queue(graph).definition);
    // Replay the file downloaded through the UI in a fresh, unrelated stdio process.
    const entry=path.resolve(process.env.ADAPTER_DIR||path.resolve(__dirname,'../adapter'),'main.cjs');
    const packets=[
      {id:1,method:'initialize',params:{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'local-test',version:'1'}}},
      {method:'notifications/initialized'},
      {id:2,method:'tools/call',params:{name:'submit',arguments:def}},
      {id:3,method:'tools/call',params:{name:'claim',arguments:{worker:'worker-1'}}}
    ];
    const actual=require('node:child_process').spawnSync(process.execPath,[entry],{
      input:packets.map(p=>JSON.stringify({jsonrpc:'2.0',...p})).join('\n')+'\n',encoding:'utf8',timeout:7000});
    a.equal(actual.status,0);
    const replies=actual.stdout.trim().split('\n').map(s=>JSON.parse(s));
    a.equal(replies.length,3);
    a.equal(JSON.parse(replies[2].result.content[0].text).claim.title,graph.tasks[0].title);
    await click('#zh');a.deepEqual(await download('#definition'),def);await click('#en');
    await click('#edit');await click('#add');await click('#apply');
    a.equal((await download('#definition')).tasks.length,4);
    await click('#edit');await click('#example');await click('#apply');
    await click('#filterProblems');a.equal(await el('#rows tr').count(),0);
    await click('#filterAll');await click('#guide');await audit('guide');await page.keyboard.press('Escape');
    const layout=async()=>{
      a.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'window overflow');
      a.ok(await el('#play').isVisible());
    };
    for(const width of [960,1280,1440]){
      await page.setViewportSize({width,height:900});
      for(const l of ['zh','en']){
        await click('#'+l);await layout();
        for(const factor of [1.25,2]){
          await page.evaluate(f=>document.body.style.zoom=String(f),factor);
          await layout();await click('#next');await click('#reset');
          await page.evaluate(()=>document.body.style.zoom='');
        }
      }
    }
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked');}}));
    await page.reload();a.equal(await lang(),'en');await click('#zh');a.equal(await lang(),'zh-CN');
    await click('#next');await page.reload();a.equal(await lang(),'en');
    a.deepEqual(errors,[]);
    console.log('PASS',channel,browser.version(),'offline / keyboard / language / queue / export / 960 1280 1440 / CSS zoom 125% 200%');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
