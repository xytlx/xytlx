'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const file=path.resolve(process.argv[2]||'LXEntityThimble.html');
const channel=process.argv[3]||'msedge';
async function run(){
  assert.ok(fs.existsSync(file),'offline page must exist');
  const browser=await chromium.launch({channel,headless:true});
  try{
    const ctx=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900}});
    const p=await ctx.newPage();
    p.setDefaultTimeout(12000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    await p.goto(pathToFileURL(file).href);
    const $=sel=>p.locator(sel), click=sel=>$(sel).first().click();
    const lang=()=>p.locator('html').getAttribute('lang');
    assert.equal(await lang(),'en');
    assert.equal(await $('.card').count(),6);
    assert.equal(await $('path.wire').count(),6);
    assert.equal(await p.evaluate(()=>localStorage.length),0);

    const key='LXEntityThimble.language';
    const shot=async name=>{
      if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,name+'.png')});
    };
    async function axe(){
      if(!process.env.AXE_PATH)return;
      if(!await p.evaluate(()=>typeof window.axe!=='undefined'))await p.addScriptTag({content:fs.readFileSync(process.env.AXE_PATH,'utf8')});
      const bad=await p.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target+' '+n.failureSummary).slice(0,4)]));
      assert.deepEqual(bad,[]);
    }
    const assertRows=async()=>{
      const drift=await p.evaluate(()=>{
        const endpoints=Array.from(document.querySelectorAll('circle[data-row]'));
        return endpoints.map(e=>{
          const r=document.getElementById(e.dataset.row).getBoundingClientRect(), dot=e.getBoundingClientRect();
          const x=dot.x+dot.width/2;
          return Math.max(Math.min(Math.abs(r.left-x),Math.abs(r.right-x)),Math.abs((r.y+r.height/2)-(dot.y+dot.height/2)));
        });
      });
      assert.equal(drift.length,12);
      assert.ok(Math.max(...drift)<1,JSON.stringify(drift));
    };
    await p.mouse.move(1,1);await shot('en');await assertRows();await axe();
    await click('#zh');assert.equal(await lang(),'zh-CN');
    await p.reload();assert.equal(await lang(),'zh-CN');
    await click('#en');
    await click('[data-rel="4"]');
    assert.equal(await $('path.wire.on').count(),2);
    await click('#trace');
    await $('#start').selectOption('customers');await $('#end').selectOption('returns');
    assert.equal(await $('path.wire.on').count(),4);
    await p.mouse.move(1,1);await shot('action');
    await click('#links');await click('[data-rel="4"]');await click('#zh');
    await p.mouse.move(1,1);await shot('zh');
    assert.equal(await $('path.wire.on').count(),2);
    await axe();
    await click('#en');
    const title=$('.card .title').first();
    const initial=(await title.boundingBox()).x;
    await title.focus();await p.keyboard.press('ArrowRight');
    assert.ok((await title.boundingBox()).x>initial);await assertRows();
    assert.equal(await $('path.wire.on').count(),2,'moving a table retains the selected relationship');
    await p.keyboard.press('Control+z');await assertRows();
    const b=await title.boundingBox();
    await p.mouse.move(b.x+26,b.y+18);await p.mouse.down();
    await p.mouse.move(b.x+62,b.y+40,{steps:6});await p.mouse.up();
    await assertRows();
    assert.ok((await title.boundingBox()).x > b.x+30,'pointer drag changes the table position');
    await click('#undo');
    async function clearRoutes(){
      const hits=await p.evaluate(()=>{
        const paths=Array.from(document.querySelectorAll('path.wire'));
        const cards=Array.from(document.querySelectorAll('.card')).map(c=>c.getBoundingClientRect());
        const hits=[];
        for(const edge of paths){
          for(let j=3;j<edge.getTotalLength()-3;j+=3){
            const z=edge.getPointAtLength(j).matrixTransform(edge.getScreenCTM());
            if(cards.some(r=>z.x>r.left+2&&z.x<r.right-2&&z.y>r.top+2&&z.y<r.bottom-2)){
              hits.push(edge.closest('g').dataset.wire);break;
            }
          }
        }
        return hits;
      });
      assert.deepEqual(hits,[],'paths must avoid table interiors');
    }
    await clearRoutes();
    await click('#arrange');await assertRows();await clearRoutes();await click('#undo');
    await click('#add');
    await $('#tableName').fill('ledger');await click('dialog #swap');
    assert.equal(await lang(),'zh-CN');assert.equal(await $('#tableName').inputValue(),'ledger');
    await click('dialog #swap');await click('#fieldAdd');
    await $('.fname').last().fill('account');await $('.ftype').last().fill('uuid');
    await click('#save');assert.equal(await $('.card').count(),7);
    await click('#connect');await $('#from').selectOption('ledger');await $('#to').selectOption('customers');
    await $('.src').first().selectOption('account');await click('#save');
    assert.equal(await $('path.wire').count(),7);
    await click('#undo');await click('#redo');assert.equal(await $('path.wire').count(),7);
    await click('#import');
    await $('#raw').fill('DROP TABLE customers;');await click('#save');
    assert.ok(await $('#error').innerText());assert.equal(await $('.card').count(),7);
    const data='table A\nkey id int\ntable B\nfield ref text\nfield other text\nfield other uuid\nlink B(ref) -> A(id)\nlink B(other) -> A(missing)';
    await $('#file').setInputFiles({name:'schema.txt',mimeType:'text/plain',buffer:Buffer.from(data)});
    await p.waitForFunction(()=>document.querySelector('#raw').value.startsWith('table A'));
    await click('#save');await click('#checks');
    assert.equal(await $('.issue').count(),3);
    await click('.issue');assert.ok(await $('dialog').isVisible());await p.keyboard.press('Escape');
    async function download(format){
      await click('#export');
      const event=p.waitForEvent('download');
      await click('#'+format);
      const d=await event;
      const bytes=fs.readFileSync(await d.path());
      await d.delete();return bytes;
    }
    const saved=await download('json');
    assert.equal(JSON.parse(saved).tables[1].fields[0].name,'ref');
    await click('#new');assert.equal(await $('.card').count(),0);
    await click('#import');await $('#file').setInputFiles({name:'map.json',mimeType:'application/json',buffer:saved});
    await p.waitForFunction(()=>document.querySelector('#raw').value.includes('version'));
    await click('#save');assert.deepEqual(await download('json'),saved);
    await click('#sample');
    const svg=String(await download('svg'));
    assert.equal((svg.match(/data-link=/g)||[]).length,6);
    assert.ok(await p.evaluate(data=>{
      const doc=new DOMParser().parseFromString(data,'image/svg+xml');
      return !doc.querySelector('parsererror,script,foreignObject')&&doc.querySelectorAll('circle').length===12;
    },svg));
    assert.ok(String(await download('txt')).includes('link returns('));
    await click('#undo');
    // Repair the three diagnosed issues and test a field rename with a live reference.
    await click('#checks');await click('.issue');
    await $('.fname').last().fill('different');await $('.ftype').first().fill('int');await click('#save');
    assert.equal(await $('.issue').count(),1);
    await click('.issue');await $('.dest').first().selectOption('id');await click('#save');
    await click('#checks');assert.equal(await $('.issue').count(),1);
    await click('#links');await click('[data-edit="1"]');await click('#delete');
    await click('#checks');assert.equal(await $('.issue').count(),0);
    await click('#r0-0');await $('.fname').first().fill('user_id');await click('#save');
    assert.equal(JSON.parse(await download('json')).links[0].pairs[0][1],'user_id');
    await click('#sample');
    await click('[data-edit="4"]');await click('#minus1');await click('#save');
    assert.equal(await $('.issue').count(),1);
    await click('.issue');await click('#pairAdd');
    await $('.src').last().selectOption('line_no');await $('.dest').last().selectOption('line_no');
    await click('#save');
    assert.equal(await $('path.wire').count(),6);
    await click('#checks');assert.equal(await $('.issue').count(),0);
    await click('#links');await click('#r4-1');await $('.pk').nth(1).uncheck();
    await click('#save');assert.equal(await $('.issue').count(),1);
    await click('#undo');await assertRows();
    await click('#r0-0');await click('#delete');await click('#save');
    assert.equal(await $('.card').count(),5);assert.equal(await $('path.wire').count(),5);
    await click('#undo');await assertRows();
    await click('#import');await $('#raw').fill('table 清单\nkey 编号 int\nfield 名称 text');
    await click('#swap');await click('#save');
    assert.equal(await $('.title span').innerText(),'清单');
    await click('#en');assert.equal(await $('.title span').innerText(),'清单');
    await click('#undo');await clearRoutes();
    await click('#import');await $('#file').setInputFiles({name:'invalid.txt',mimeType:'text/plain',buffer:Buffer.from([255,254,253])});
    await $('#error').waitFor({state:'visible'});
    await click('#example');await click('#save');assert.equal(await $('.card').count(),2);
    await click('#undo');await assertRows();
    await click('#in');await assertRows();await click('#fit');
    await click('#help');await p.keyboard.press('Escape');
    await click('#add');await axe();await p.keyboard.press('Escape');
    await click('#connect');await axe();await p.keyboard.press('Escape');
    await click('#import');await axe();await p.keyboard.press('Escape');
    await click('#export');await axe();await p.keyboard.press('Escape');
    await click('#trace');await axe();await click('#links');
    for(const width of [960,1280,1440]){
      for(const zoom of [1,1.25,2]){
        await p.setViewportSize({width:Math.floor(width/zoom),height:Math.floor(900/zoom)});
        await p.waitForTimeout(90);
        assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        await click('#add');await $('#tableName').fill('very_long_identifier_for_a_table');
        await click('#swap');await click('#swap');
        assert.ok(await $('dialog').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
        await p.keyboard.press('Escape');
      }
    }
    // Exercise additional text / element magnification at a fixed desktop window size.
    await p.setViewportSize({width:1440,height:900});
    for(const level of [1.25,2]){
      await p.evaluate(z=>document.documentElement.style.zoom=z,level);
      await p.waitForTimeout(100);
      await click('#zh');await click('#en');
      await click('#connect');
      assert.ok(await $('dialog').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
      await p.keyboard.press('Escape');
      await click('#import');await click('#example');await click('#save');
      assert.equal(await $('.card').count(),2);
      await click('#undo');
    }
    await p.evaluate(()=>document.documentElement.style.zoom=1);
    await p.evaluate(k=>localStorage.setItem(k,'bad'),key);await p.reload();assert.equal(await lang(),'en');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}}));
    await p.reload();await click('#zh');assert.equal(await lang(),'zh-CN');
    await p.reload();assert.equal(await lang(),'en');
    console.log('Desktop viewport and zoom equivalents, import, download, diagnostics, edits, undo and localization OK',process.env.AXE_PATH?'axe checked':'axe skipped');
    assert.deepEqual(errors,[]);
    console.log(channel,browser.version(),'OK');
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
