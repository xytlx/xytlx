'use strict';
const {chromium}=require('playwright');
const a=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const url=require('node:url').pathToFileURL(path.resolve(process.argv[2])).href;
const channel=process.argv[3]||'msedge';
const shots=process.env.CIVET_SHOTS;
const axe=process.env.AXE_JS||process.env.AXE_PATH;
async function check(){
  a.ok(fs.existsSync(process.argv[2]),'offline build required');
  const browser=await chromium.launch({channel,headless:true,args:['--disable-background-networking']});
  console.log(process.platform,require('node:os').release(),process.version,channel,browser.version());
  try{
    const ctx=await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:900}});
    const p=await ctx.newPage(),network=[],errors=[];
    p.setDefaultTimeout(4800);
    p.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url())});
    p.on('pageerror',e=>errors.push(e.message));
    const el=s=>p.locator(s),click=s=>el(s).click(),fill=(s,x)=>el(s).fill(x);
    const language=()=>el('html').getAttribute('lang');
    const shot=async name=>{
      if(shots)await p.screenshot({path:path.join(shots,name+'.png'),animations:'disabled'});
    };
    async function audit(){
      if(!axe)return;
      await p.evaluate(fs.readFileSync(axe,'utf8'));
      const bad=await p.evaluate(async()=> (await window.axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(b=>[b.target,b.failureSummary])]));
      a.deepEqual(bad,[]);
    }
    async function download(selector){
      const [d]=await Promise.all([p.waitForEvent('download'),click(selector)]);
      return JSON.parse(fs.readFileSync(await d.path(),'utf8'));
    }
    await p.goto(url);a.equal(await language(),'en');a.ok(await el('.issue').count()>=5);
    a.equal(await p.evaluate(()=>localStorage.length),0);
    await shot('en');await audit();
    await el('#zh').focus();await p.keyboard.press('Enter');a.equal(await language(),'zh-CN');
    await p.reload();a.equal(await language(),'zh-CN');
    await click('#en');await click('#confirm');await click('#claim');
    a.equal(await el('#claim').count(),0);
    await shot('action');await audit();
    const pack=await download('#packet');a.equal(pack.claimed,true);a.ok(pack.task.checks.length);
    await click('#zh');await el('.issue').nth(1).click();await click('#source');
    await shot('zh');await audit();
    await el('#sheet').focus();await p.keyboard.press('PageDown');
    await click('#help');a.ok(await el('#guide').isVisible());await p.keyboard.press('Escape');
    await click('#edit');await click('#add');a.equal(await el('.check').count(),2);
    await el('.iconButton').last().click();a.equal(await el('.check').count(),1);
    await click('#next');await click('#previous');await click('#source');
    await click('#en');
    for(const width of [960,1280,1440]){
      await p.setViewportSize({width,height:900});
      for(const zoom of [1,1.25,2]){
        await p.evaluate(z=>{document.body.style.zoom=z},zoom);
        for(const lang of ['zh','en']){
          await click('#'+lang);
          a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'document overflow '+width+' '+zoom);
          a.deepEqual(await p.evaluate(()=>Array.from(document.querySelectorAll('button,header,footer,main,aside')).filter(b=>b.clientWidth&&b.scrollWidth>b.clientWidth+3).map(b=>b.id||b.className)),[]);
        }
      }
    }
    await p.evaluate(()=>{document.body.style.zoom=1});
    await click('#load');await fill('#raw','{bad');await click('#inspect');
    a.ok((await el('#problem').innerText()).length);
    await fill('#raw','ref,Title,Owner,Status,Description\nB9,Fix,Fin,Open,"<img src=x onerror=alert(1)>"\nB10,Later,Bo,Open,note');
    await click('#inspect');await el('#map-id').selectOption('ref');await fill('#owner','fin');
    await click('#apply');a.equal(await el('.issue').count(),1);
    await click('#source');a.ok((await el('#sheet').innerText()).includes('<img'));a.equal(await el('#sheet img').count(),0);
    await click('#edit');await click('#confirm');a.ok((await el('#feedback').innerText()).length);
    await fill('#goal','Keep edits');await fill('#scope','Only list');await fill('.check','Renders');
    await click('#zh');a.equal(await el('#goal').inputValue(),'Keep edits');
    await click('#en');await click('#confirm');
    const ledger=await download('#save');a.equal(ledger.rows[0].confirmed,true);
    await click('#claim');a.equal((await download('#packet')).id,'B9');
    p.once('dialog',d=>d.dismiss());await click('#sample');a.equal(await el('.issue').count(),1);
    await click('#save');await click('#load');
    await el('#file').setInputFiles({name:'ledger.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(ledger))});
    await click('#inspect');await click('#apply');
    a.match(await el('.summary').innerText(),/Keep edits/);
    a.equal(await el('#claim').count(),1);
    await click('#load');await fill('#raw',JSON.stringify([{id:'B9',title:'Fix',owner:'Bo',state:'open'}]));
    await click('#inspect');await click('#compare');await click('#apply');
    a.equal(await el('#claim').count(),0);a.match(await el('#sheet').innerText(),/Reassigned/);
    await click('#save');await click('#load');await fill('#raw','[]');await click('#inspect');
    await fill('#owner','fin');await click('#apply');a.equal(await el('.issue').count(),0);
    await click('#sample');a.ok(await el('.issue').count()>=5);
    await fill('#query','API-113');a.equal(await el('.issue').count(),1);
    await fill('#query','');await el('.filter').nth(2).click();a.equal(await el('.issue').count(),3);
    await click('#load');
    const real=[{id:'ID-99',title:'Screen reader labels',owner:'Fin',state:'open',
      description:'x'.repeat(3000),acceptance:['Controls have names','Use the Tab key']}];
    await fill('#raw',JSON.stringify(real));await click('#inspect');await fill('#owner','Fin');
    await click('#apply');await audit();
    a.equal(await el('#goal').inputValue(),'');a.equal(await el('.check').inputValue(),'');
    await click('#useTitle');await click('#useChecks');
    a.equal(await el('#goal').inputValue(),'Screen reader labels');
    a.equal(await el('.check').nth(1).inputValue(),'Use the Tab key');
    await fill('#scope','Form only');await click('#confirm');await click('#revise');
    await click('#confirm');await click('#save');
    await click('#load');real[0].description='Reason changed';
    await fill('#raw',JSON.stringify(real));await click('#inspect');await click('#compare');await click('#apply');
    a.equal(await el('#claim').count(),0);a.equal(await el('#scope').inputValue(),'Form only');
    await click('#source');a.match(await el('.diff').innerText(),/Reason changed/);
    await click('#save');
    await p.evaluate(()=>localStorage.setItem('LXInboxCivet.lang','bad'));
    await p.reload();a.equal(await language(),'en');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}}));
    await p.reload();await click('#zh');a.equal(await language(),'zh-CN');await click('#en');
    a.deepEqual(errors,[]);a.deepEqual(network,[]);
    console.log('Offline UI passed. axe:',Boolean(axe),'external requests:',network.length);
  }finally{await browser.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1});
