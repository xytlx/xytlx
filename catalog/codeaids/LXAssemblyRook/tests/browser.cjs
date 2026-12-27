'use strict';
const {chromium}=require('playwright');
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const url=pathToFileURL(path.resolve(process.argv[2]||'LXAssemblyRook.html')).href;
const channel=process.argv[3]||'msedge';
const diff='--- a/src/a.ts\n+++ b/src/a.ts\n@@ -4,2 +4,3 @@\n start\n-old\n+new\n+end\n';
(async()=>{
  const browser=await chromium.launch({channel,headless:true});
  try{
    console.log(process.platform,channel,browser.version());
    const context=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900}});
    const requests=[],errors=[];
    context.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
    const p=await context.newPage();
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(15000);
    const $=s=>p.locator(s), click=s=>$(s).first().click();
    const lang=()=> $('html').getAttribute('lang');
    const shot=async name=>{
      if(process.env.ROOK_SHOTS)await p.screenshot({path:path.join(process.env.ROOK_SHOTS,name+'.png'),animations:'disabled'});
    };
    async function axe(){
      if(!process.env.AXE_FILE)return;
      await p.evaluate(fs.readFileSync(process.env.AXE_FILE,'utf8'));
      const bad=await p.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,4).map(n=>[n.target,n.failureSummary])]));
      a.deepEqual(bad,[]);
    }
    async function download(button){
      const [d]=await Promise.all([p.waitForEvent('download'),click(button)]);
      return fs.readFileSync(await d.path(),'utf8');
    }
    await p.goto(url);
    a.equal(await lang(),'en'); a.ok(await $('#en').isVisible());a.ok(await $('#zh').isVisible());
    a.equal(await p.evaluate(()=>localStorage.length),0);
    await shot('en'); await axe();
    const tree=await $('body').ariaSnapshot();
    a.match(tree,/button "Open diff"/);a.match(tree,/button "Old 8"/);
    if(process.env.AXE_FILE)console.log('axe',await p.evaluate(()=>axe.version));
    await click('#zh');a.equal(await lang(),'zh-CN');
    await p.reload();a.equal(await lang(),'zh-CN');
    await click('#sample');await $('.thread').nth(3).click();await shot('zh');await axe();
    await click('#filter-resolved');a.equal(await $('.thread').count(),1);
    await click('#filter-all');a.equal(await $('.thread').count(),4);
    await click('#help');await p.keyboard.press('Escape');
    await click('#en');await click('#threadsToggle');a.ok(!await $('#threads').isVisible());await click('#threadsToggle');
    await click('#open');await $('#source').fill('broken');
    await click('#load');a.ok(await $('#problem').innerText());await axe();
    await $('#source').fill(diff);await click('#load');
    a.equal(await $('.thread').count(),0);await axe();
    await $('#new-5').focus();await p.keyboard.press('Enter');
    await $('#draft').fill('Keep 中文 <img src=x onerror=alert(1)>');
    await $('#new-6').click({modifiers:['Shift']});
    await click('#zh');a.match(await $('#draft').inputValue(),/中文/);await click('#en');
    await axe();await click('#old-5');
    a.ok(await $('#keep').isVisible(),'do not move a draft silently');
    await click('#keep');
    await click('#post');
    await $('#reply').fill('Yes');await click('#send');await click('#resolve');
    a.ok(await $('.thread.done').count());
    await click('#resolve');
    const saved=JSON.parse(await download('#save'));
    a.equal(saved.threads[0].end,6);a.equal(saved.threads[0].anchor.lines[1].text,'end');
    a.deepEqual(saved.threads[0].replies,['Yes']);
    // Send the actual browser download, without synthesizing any anchors.
    const input={diff:saved.diff,threads:saved.threads};
    const call=(id,method,params)=>JSON.stringify({jsonrpc:'2.0',method,id,params});
    const frames=[call(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'qa',version:'1'}}),
      call(undefined,'notifications/initialized',{}),
      call(2,'tools/call',{name:'review_handoff',arguments:input}),
      call(3,'tools/call',{name:'review_handoff',arguments:{...input,diff:diff.replace('+new','+shifted')}})];
    const service=require('node:child_process').spawnSync(process.execPath,[process.env.ROOK_ADAPTER||'adapter/main.cjs'],
      {input:frames.join('\n')+'\n',encoding:'utf8',windowsHide:true});
    a.equal(service.status,0);
    const replies=service.stdout.trim().split('\n').map(x=>JSON.parse(x));
    a.deepEqual(replies[1].result.structuredContent.actionable,saved.threads);
    a.equal(replies[2].result.structuredContent.rebind.length,1);
    a.equal(await $('img[src="x"]').count(),0);
    await click('#handoff');a.match(await $('#output').inputValue(),/Yes/);
    await click('#json');a.equal(JSON.parse(await download('#export')).actionable.length,1);
    await click('#close');
    await click('#update');await $('#source').fill(diff.replace('+new','+shifted'));await click('#load');
    a.equal(await $('.thread.stale').count(),1);
    await click('.thread.stale');await click('#rebind');await click('#old-5');await click('#bind');
    a.equal(await $('.thread.stale').count(),0);
    await click('#sample');await click('#keep');a.equal(await $('.thread').count(),1);
    await click('#save');await click('#open');
    await $('#pick').setInputFiles({name:'work.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(saved))});
    await $('#load').click();
    a.equal(await $('.thread').count(),1);await click('.thread');a.match(await $('#inline').innerText(),/Yes/);
    await click('#sample');await $('.thread').nth(1).click();await click('#handoff');
    await shot('action');await axe();await click('#close');
    await click('#open');
    const long='src/'+ 'verylong'.repeat(40) + '.ts';
    await $('#source').fill('--- a/'+long+'\n+++ b/'+long+'\n@@ -12345678 +12345678 @@\n-z\n+y');
    await click('#load');
    a.ok(await $('#new-12345678').evaluate(e=>e.scrollWidth<=e.clientWidth));
    a.ok(await $('#files').evaluate(e=>e.scrollWidth<=e.clientWidth));
    await click('#new-12345678');await p.keyboard.press('Escape');await click('#sample');
    await $('#old-8').dragTo($('#old-10'));
    a.match(await $('#inline').innerText(),/8–10/);
    await p.keyboard.press('Escape');
    await p.evaluate(()=>localStorage.setItem('LXAssemblyRook.lang','bad'));await p.reload();
    a.equal(await lang(),'en');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('disabled')}}));
    await p.reload();await click('#zh');a.equal(await lang(),'zh-CN');await p.reload();a.equal(await lang(),'en');
    for(const w of [960,1280,1440]){
      for(const zoom of [1,1.25,2]){
        // CSS viewport at desktop browser zoom, plus actual CSS zoom coverage below.
        await p.setViewportSize({width:Math.floor(w/zoom),height:Math.floor(900/zoom)});
        for(const id of ['#zh','#en']){
          await click(id);
          a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
          await click('#open');a.ok(await $('#source').isVisible());await p.keyboard.press('Escape');
          await click('#handoff');a.ok(await $('#output').isVisible());await p.keyboard.press('Escape');
        }
      }
    }
    await p.setViewportSize({width:1440,height:900});
    for(const z of [1.25,2]){
      await p.evaluate(z=>document.documentElement.style.zoom=z,z);
      await p.waitForFunction(()=>document.querySelector('footer').getBoundingClientRect().bottom<=innerHeight+1,null,{timeout:1500});
      await click('#zh');await click('#en');await click('#open');await p.keyboard.press('Escape');
      await click('#handoff');a.ok(await $('#export').isVisible());await p.keyboard.press('Escape');
      a.ok(await $('#handoff').evaluate(e=>e.getBoundingClientRect().right<=innerWidth));
    }
    a.deepEqual(errors,[]);a.deepEqual(requests,[]);
    await context.close();
    console.log('PASS file, sample, language, ranges, replies, reload, stale, handoff, desktop layout, offline');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
