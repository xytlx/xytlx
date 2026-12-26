'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const [target,channel='msedge']=process.argv.slice(2);
const url=pathToFileURL(path.resolve(target)).href;
const errors=[], external=[];
const shot=async(p,name)=>{
  if(process.env.RILL_SHOTS)await p.screenshot({path:path.join(process.env.RILL_SHOTS,name+'.png')});
};
async function axe(p){
  const file=process.env.AXE_PATH||process.env.AXE_JS;
  if(!file)return;
  await p.evaluate(fs.readFileSync(file,'utf8'));
  const issues=await p.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>n.target+' '+n.failureSummary)]));
  assert.deepEqual(issues,[]);
}
async function main(){
  const browser=await chromium.launch({channel,headless:true});
  try{
    console.log(process.platform,channel,browser.version());
    const ctx=await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:900},acceptDownloads:true});
    ctx.on('request',r=>{if(!['file:','blob:','edge:','chrome:'].includes(new URL(r.url()).protocol))external.push(r.url())});
    const p=await ctx.newPage();
    p.setDefaultTimeout(4500);
    p.on('pageerror',e=>errors.push(e.message));
    const el=s=>p.locator(s);
    const click=s=>el(s).click();
    const lang=()=>el('html').getAttribute('lang');
    const get=async s=>{
      const [download]=await Promise.all([p.waitForEvent('download'),click(s)]);
      return fs.readFileSync(await download.path(),'utf8');
    };
    const send=async map=>{
      await el('#picker').setInputFiles(Object.entries(map).map(([name,data])=>({name,mimeType:'text/plain',buffer:Buffer.from(data)})));
      await p.waitForFunction(()=>!document.querySelector('#import').disabled);
    };
    await p.goto(url);
    assert.equal(await lang(),'en');
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    assert.equal(await el('h1').innerText(),'ProductDetails');
    assert.equal(await el('.branch').count(),6);
    await shot(p,'en');
    const accessibility=await el('body').ariaSnapshot();
    assert.match(accessibility,/button "Import files"/);
    assert.match(accessibility,/heading "ProductDetails"/);
    await click('[data-fold="0-1"]');
    assert.equal(await el('[data-fold="0-1"]').getAttribute('aria-expanded'),'false');
    const full=await get('#export');
    assert.ok(full.includes('fragment AuthorInfo')&&!full.includes('ShippingInfo'));
    await click('[data-fold="0-1"]');
    await el('#notice').waitFor({state:'hidden',timeout:7000});
    await axe(p);
    await click('#fold');
    assert.equal(await el('.codeblock:visible').count(),0);
    await click('#fold');
    await click('#format');
    await el('[data-op="1"]').focus();
    await p.keyboard.press('Enter');
    const second=await el('h1').innerText();
    assert.notEqual(second,'ProductDetails');
    await click('#zh');
    assert.equal(await lang(),'zh-CN');
    assert.equal(await el('h1').innerText(),second);
    assert.equal(await el('#format').getAttribute('aria-pressed'),'true');
    await shot(p,'zh');
    await axe(p);
    await p.reload();
    assert.equal(await lang(),'zh-CN');
    await click('#en');
    await p.evaluate(()=>localStorage.setItem('LXFragmentRill.lang','xx'));
    await p.reload();
    assert.equal(await lang(),'en');
    await click('#guide');await p.keyboard.press('Escape');
    await send({'entry.gql':'query Launch { ...Card }','parts.graphql':'fragment Card on Q {\n  ...Lost\n}'});
    assert.equal(await el('#export').isDisabled(),true);
    await click('[data-issue="missing"]');
    assert.equal(await el('.highlight .number').innerText(),'2');
    await click('#edit');
    await el('#text').fill('fragment Card on Q { key(value:"...Lost") }');
    await click('#apply');
    await click('#assembled');
    assert.equal(await el('#export').isEnabled(),true);
    const raw=await get('#export');
    assert.equal(raw,'query Launch { ...Card }\n\nfragment Card on Q { key(value:"...Lost") }\n');
    await click('#format');
    const formatted=await get('#export');
    assert.match(formatted,/\n  key\(value:"?\s*"\.\.\.Lost"\)/);
    // Exercise the permission-denied path without changing a real clipboard.
    await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:undefined}));
    await click('#copy');
    await el('#manual').waitFor();
    assert.equal(await el('#manual').inputValue(),formatted);
    await p.keyboard.press('Escape');
    const saved=await get('#save');
    assert.equal(JSON.parse(saved).files.length,2);
    await send({'broken.json':'{'});
    assert.match(await el('#notice').innerText(),/import/i);
    assert.equal(await el('h1').innerText(),'Launch');
    await click('#more');await click('#clear');await p.keyboard.press('Escape');
    assert.equal(await el('h1').innerText(),'Launch');
    await click('#more');await click('#clear');await click('#confirm');
    assert.equal(await el('#export').isDisabled(),true);
    await send({'library.json':saved});
    assert.equal(await el('h1').innerText(),'Launch');
    await send({'evil.gql':'query Other { x(arg:"<img src=x>") }'});
    await click('[data-op="1"]');
    assert.equal(await el('main img').count(),0);
    await click('#new');
    await el('#filename').fill('example.gql');
    await el('#text').fill('query Extra { id }');
    await click('#apply');
    await el('#search').fill('extra');
    assert.equal(await el('[data-op]').count(),1);
    await click('[data-op]');
    assert.equal(await el('h1').innerText(),'Extra');
    await el('#search').fill('');
    await click('#more');await click('#sample');await click('#confirm');
    await send({
      'travel.graphql':'query TripOverview($code: ID!) {\n  trip(code: $code) {\n    ...TripCard\n    ...Fare\n  }\n}\nquery Stations { stations { ...Station } }',
      'routes.graphql':'fragment TripCard on Trip {\n  name\n  duration\n  stops {\n    ...Station\n  }\n  departures {\n    ...TimeSlot\n  }\n}\n\nfragment Station on Stop {\n  code\n  city\n  zone\n}',
      'fares.graphql':'fragment Fare on Trip {\n  amount\n  currency\n  ...Fare\n}\nfragment FareNotes on Trip { notes }'
    });
    await click('[data-issue="missing"]');
    assert.equal(await el('.highlight .number').innerText(),'8');
    assert.equal(await el('[data-issue="cycle"]').count(),1);
    assert.equal(await el('#export').isDisabled(),true);
    await p.mouse.move(5,5);
    if(process.env.RILL_SHOTS)await el('#notice').waitFor({state:'hidden',timeout:7000});
    await shot(p,'action');
    await axe(p);
    await click('[data-op="1"]');
    assert.equal(await el('#export').isEnabled(),true);
    await click('#more');await click('#sample');await click('#confirm');
    const session=await ctx.newCDPSession(p);
    for(const [width,scale] of [[960,1],[1280,1],[1440,1],[1440,1.25],[1440,2]]){
      await session.send('Emulation.setDeviceMetricsOverride',{
        width:Math.floor(width/scale),height:Math.floor(900/scale),deviceScaleFactor:scale,mobile:false
      });
      for(const key of ['zh','en']){
        await click('#'+key);
        const fits=await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&
          ['import','export','copy','save','guide','en','zh'].every(id=>{
            const b=document.getElementById(id),r=b.getBoundingClientRect();
            return r.left>=0&&r.right<=innerWidth+1&&r.width>0&&b.scrollWidth<=b.clientWidth+1;
          }));
        assert.ok(fits,JSON.stringify([width,scale,key]));
        await click('#source');await click('#assembled');
        assert.equal(await p.evaluate(()=>devicePixelRatio),scale);
        assert.ok(await p.evaluate(()=>['source','assembled','format','fold'].every(id=>{
          const b=document.getElementById(id).getBoundingClientRect(),r=document.getElementById('viewer').getBoundingClientRect();
          return b.left>=r.left&&b.right<=r.right;
        })));
      }
    }
    await send({'long.graphql':'query Long {\n'+'  x\n'.repeat(2800)+'  ...Unknown\n}'});
    await click('[data-issue="missing"]');
    assert.equal(await el('.highlight .number').innerText(),'2802');
    assert.ok(await el('.row').count()<=600);
    await send({'piece.gql':'fragment Unknown on Q { f }'});
    assert.equal(await el('#export').isEnabled(),true);
    await send({'more.gql':'fragment Unknown on Q { g }'});
    assert.equal(await el('[data-issue="duplicate"]').count(),2);
    assert.equal(await el('#export').isEnabled(),false);
    await el('[data-issue="duplicate"]').last().click();
    await click('#remove');await click('#confirm');
    assert.equal(await el('#export').isEnabled(),true);
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('disabled')}}));
    await p.reload();assert.equal(await lang(),'en');
    await click('#zh');assert.equal(await lang(),'zh-CN');
    await click('#en');assert.equal(await lang(),'en');
    assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
    console.log('PASS offline desktop checks; axe:',!!(process.env.AXE_PATH||process.env.AXE_JS));
  } finally {await browser.close()}
}
main().catch(err=>{console.error(err);process.exitCode=1});
