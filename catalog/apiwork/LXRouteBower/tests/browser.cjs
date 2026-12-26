'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path');
const {pathToFileURL}=require('node:url');
const app=path.resolve(process.argv[2]||'LXRouteBower.html');
const channel=process.argv[3]||'msedge';
const schema='https://schema.getpostman.com/json/collection/v2.1.0/collection.json';
const data={info:{name:'PRIVATE-LABEL',schema},extra:{unknown:42},item:[
  {name:'Long folder '+ 'X'.repeat(80),item:[]},
  {name:'Z-private',request:{method:'POST',url:'https://example.invalid/secret-path?x=hidden-query',body:{raw:'hidden-content'}},event:[{script:{exec:['globalThis.unwanted=true']}}]},
  {name:'A <svg onload="globalThis.unwanted=true">',request:{method:'GET',url:{path:['item','x']}}}
]};
const file=(text,name='demo.json')=>({name,mimeType:'application/json',buffer:Buffer.from(text)});
(async()=>{
  const browser=await chromium.launch({channel,headless:true});
  try{
    console.log(channel,browser.version());
    const ctx=await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:900},acceptDownloads:true});
    const p=await ctx.newPage(),errors=[],network=[];
    p.setDefaultTimeout(4500);
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',r=>{if(/^https?:/.test(r.url())) network.push(r.url())});
    const el=s=>p.locator(s), click=s=>el(s).click(), txt=s=>el(s).innerText();
    const shot=async name=>{
      if(process.env.SHOTS) {
        await p.mouse.move(1,1);
        await p.screenshot({path:path.join(process.env.SHOTS,name+'.png'),animations:'disabled'});
      }
    };
    async function access(phase){
      const src=process.env.AXE_PATH;
      if(!src)return;
      if(!await p.evaluate(()=>!!window.axe))await p.evaluate(fs.readFileSync(src,'utf8'));
      const v=await p.evaluate(async()=> (await axe.run()).violations.map(x=>[x.id,x.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]));
      assert.deepEqual(v,[],phase+' '+JSON.stringify(v));
    }
    const lang=()=>el('html').getAttribute('lang');
    const rows=()=>el('#requests tbody tr');
    async function output(){
      await click('#export');
      assert.match(await txt('dialog'),/private|私密/);
      const dl=p.waitForEvent('download');
      await click('#download');
      return JSON.parse(fs.readFileSync(await (await dl).path(),'utf8'));
    }
    assert.ok(fs.existsSync(app),'offline artifact missing');
    await p.goto(pathToFileURL(app).href);
    assert.equal(await lang(),'en');assert.equal(await p.evaluate(()=>localStorage.length),0);
    assert.equal(await txt('h1'),'Orders');assert.equal(await rows().count(),8);
    assert.equal(await el('#zh').getAttribute('aria-pressed'),'false');
    await shot('en');await access('workspace');
    assert.match(await el('#requests').ariaSnapshot(),/columnheader "Click to choose a position/);
    const first=await txt('#requests tbody tr:first-child .reqname');
    const initial=await txt('#requests tbody');
    await click('#preview');await el('dialog[open] .pair').first().waitFor();
    await shot('action');await access('comparison');
    await el('.pair').nth(1).focus();assert.equal(await el('.pair.lit').count(),2);
    await click('#modalLanguage');assert.equal(await txt('#modalTitle'),'排序预览');
    await click('#modalLanguage');
    await click('#apply');assert.notEqual(await txt('#requests tbody'),initial);
    assert.equal(await txt('#requests tbody tr:first-child .reqname'),first);
    await click('#undo');assert.equal(await txt('#requests tbody'),initial);
    const row=i=>rows().nth(i);
    await row(1).locator('button.grip').press('ArrowDown');await click('#apply');
    assert.notEqual(await txt('#requests tbody'),initial);await click('#undo');
    await row(1).locator('button.grip').dragTo(row(4).locator('.reqname'));
    await click('#apply');assert.notEqual(await txt('#requests tbody'),initial);await click('#undo');
    await row(1).locator('button.grip').click();
    await el('#slot').selectOption({index:2});
    await click('#reviewMove');await click('#apply');
    assert.notEqual(await txt('#requests tbody'),initial);await click('#undo');
    await row(1).locator('.pin').click();await row(1).locator('button.edit').click();
    await el('#alias').fill('01 Delivery');
    await click('#modalLanguage');assert.equal(await lang(),'zh-CN');
    assert.equal(await el('#alias').inputValue(),'01 Delivery');
    await click('#modalLanguage');assert.equal(await lang(),'en');await click('#saveAlias');
    await click('[data-sort=alias]');await click('#direction');
    await row(2).locator('input').check();await row(3).locator('input').check();
    await click('#zh');assert.equal(await lang(),'zh-CN');
    assert.equal(await el('#requests tbody input:checked').count(),2);
    assert.match(await txt('#requests'),/01 Delivery/);await shot('zh');await access('Chinese');
    await click('#copy');await el('#target').selectOption({index:1});
    await click('#modalLanguage');assert.equal(await el('#target').evaluate(x=>x.selectedIndex),1);
    await click('#modalLanguage');await click('#reviewCopy');await click('#apply');
    const copied=await output();assert.equal(copied.item[0].item.length,3);
    await click('#undo');assert.equal((await output()).item[0].item.length,1);
    await p.reload();assert.equal(await lang(),'zh-CN');await click('#en');assert.equal(await lang(),'en');
    await click('#folderLock');assert.ok(await el('#preview').isDisabled());await click('#folderLock');
    await click('#help');await p.keyboard.press('Escape');assert.equal(await el('dialog[open]').count(),0);
    const upload=async entries=>{
      const chooser=p.waitForEvent('filechooser');await click('#import');
      await (await chooser).setFiles(entries);
      await el('#import:enabled').waitFor();
    };
    await upload([file(JSON.stringify(data)),file('{"broken"','bad.json')]);
    await el('[role=alert]').waitFor();assert.equal(await txt('h1'),'Orders');
    await upload(file(JSON.stringify(data)));
    await el('#requests tbody tr:nth-child(3):last-child').waitFor();
    assert.doesNotMatch(await txt('body'),/PRIVATE-LABEL|secret-path|Z-private|hidden-query|hidden-content/);
    await click('#mask');assert.match(await txt('body'),/PRIVATE-LABEL/);
    assert.doesNotMatch(await txt('body'),/hidden-content|hidden-query/);
    assert.equal(await p.evaluate(()=>window.unwanted),undefined);
    await click('#preview');await click('#apply');
    const out=await output();
    assert.deepEqual(out,{...data,item:[data.item[0],data.item[2],data.item[1]]});
    await click('#undo');assert.deepEqual(await output(),data);
    await el('#requests tbody .folderOpen').click();assert.ok(await el('#empty').isVisible());
    await click('#reset');await click('#confirmReset');
    const origin=structuredClone(data);
    origin.item[1].id='sample-id';
    origin.item[1].event[0].script.exec=['// pm.execution.setNextRequest reference only'];
    const target={info:{name:'Second',schema},item:[{name:'Nested',item:[{name:'First',id:'sample-id',request:'/start'}]}]};
    await upload([file(JSON.stringify(origin)),file(JSON.stringify(target),'two.json')]);
    await el('#requests tbody tr:nth-child(3):last-child').waitFor();
    assert.match(await txt('#main'),/script references request flow/);
    await click('#all');await click('#copy');
    await el('#target').selectOption({index:await el('#target option').count()-1});
    await click('#reviewCopy');assert.match(await txt('dialog'),/Duplicate IDs/);
    assert.doesNotMatch(await txt('dialog'),/Z-private|secret-path/);await click('#apply');
    target.item[0].item.push(...origin.item.slice(1));
    assert.deepEqual(await output(),target);
    assert.equal(await p.evaluate(()=>window.unwanted),undefined);
    await click('#reset');await click('#confirmReset');
    await row(1).locator('button.edit').click();await el('#alias').fill('00 Priority');
    await el('#alias').press('Enter');await click('[data-sort=alias]');
    await click('#preview');await click('#apply');
    const sorted=await output();
    assert.equal(sorted.item[1].item[1].name,'Update delivery');
    assert.ok(!JSON.stringify(sorted).includes('00 Priority'));
    await click('#undo');await click('#undo');
    await click('[data-sort=path]');await click('#preview');await click('#cancel');
    await click('[data-sort=method]');await click('#preview');await click('#apply');await click('#undo');
    await click('#reset');await click('#confirmReset');
    for(const width of [960,1280,1440]){
      await p.setViewportSize({width,height:900});
      for(const zoom of [1,1.25,2]){
        await p.evaluate(z=>document.documentElement.style.zoom=String(z),zoom);
        for(const id of ['#zh','#en']){
          await click(id);await click('#preview');
          assert.ok(await el('dialog #apply').isVisible());
          await p.keyboard.press('Escape');
          assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),width+' at '+zoom);
        }
      }
    }
    await p.evaluate(()=>document.documentElement.style.zoom='1');
    for(const factor of [1.25,2]){
      await p.setViewportSize({width:Math.floor(960/factor),height:Math.floor(820/factor)});
      await click('#preview');
      assert.ok(await p.evaluate(()=>{
        const r=document.querySelector('#apply').getBoundingClientRect();
        return r.bottom<=innerHeight && r.right<=innerWidth && document.documentElement.scrollWidth<=innerWidth+2;
      }));
      await click('#apply');await click('#undo');
    }
    await p.setViewportSize({width:1280,height:800});
    await p.evaluate(()=>localStorage.setItem('LXRouteBower.lang','invalid'));
    await p.reload();assert.equal(await lang(),'en');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get:()=>{throw new Error('unavailable')}}));
    await p.reload();await el('#zh').press('Enter');assert.equal(await lang(),'zh-CN');
    await click('#preview');await click('#apply');await click('#undo');
    await p.reload();assert.equal(await lang(),'en');
    assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
    console.log('PASS synthetic offline import, masking, order, locks, snapshots, download, undo, language, keyboard, zoom',process.env.AXE_PATH?'and axe':'');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
