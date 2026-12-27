'use strict';
const {chromium}=require('playwright');
const a=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');
const path=require('node:path');
const [, , file,channel='msedge']=process.argv;
const url=pathToFileURL(file).href;
const sample={title:'Greenhouse',messages:[
  {role:'user',content:'What can grow here?',id:'q'},
  {role:'assistant',content:'How much sunlight?',id:'s'},
  {role:'user',content:'Six hours',id:'u'},
  {role:'assistant',content:'Try tomatoes.',id:'r'}
]};
async function run(){
  const browser=await chromium.launch({channel,headless:true});
  try{
    const errors=[];
    const context=await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:900}});
    await context.route(/^https?:/,route=>{errors.push('External request');return route.abort()});
    const page=await context.newPage();
    page.setDefaultTimeout(4500);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('dialog',d=>d.dismiss());
    const click=s=>page.locator(s).first().click();
    const lang=()=>page.locator('html').getAttribute('lang');
    const text=s=>page.locator(s).innerText();
    const fill=(s,value)=>page.fill(s,value);
    const shot=async name=>{
      if(process.env.CAPTURE_DIR){
        await page.mouse.move(1,1);await page.locator('#status:empty').waitFor({state:'attached'});
        await page.screenshot({fullPage:true,path:path.join(process.env.CAPTURE_DIR,name+'.png')});
      }
    };
    async function audit(){
      if(!process.env.AXE_FILE) return;
      await page.evaluate(fs.readFileSync(process.env.AXE_FILE,'utf8'));
      const issues=await page.evaluate(async()=> (await window.axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]));
      a.deepEqual(issues,[]);
    }
    async function download(id){
      await click('#export');
      const wait=page.waitForEvent('download');
      await click(id);
      return JSON.parse(fs.readFileSync(await (await wait).path(),'utf8'));
    }
    async function upload(data){
      await click('#import');
      await page.setInputFiles('#file',{name:'example.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
    }
    await page.goto(url);
    const treeUI=await page.locator('body').ariaSnapshot();
    a.match(treeUI,/heading "Branch map"/);
    a.match(treeUI,/button "Import JSON"/);
    a.match(treeUI,/combobox "Path B"/);
    a.equal(await lang(),'en');
    a.equal(await page.evaluate(()=>localStorage.length),0);
    a.ok(await page.locator('.node').count()>=6);
    await shot('en');await audit();
    await click('#sample');
    await click('#zh');a.equal(await lang(),'zh-CN');
    a.match(await text('#title'),/Kyoto/);
    await click('#sample');
    a.match(await text('#title'),/京都/);
    await shot('zh');await audit();
    await page.reload();a.equal(await lang(),'zh-CN');
    await page.evaluate(()=>localStorage.setItem('LXDraftBranchlet.lang','unknown'));
    await page.reload();a.equal(await lang(),'en');
    await click('#shared');
    await click('.turn .rewrite');
    const original=await page.inputValue('#draft');
    a.ok(original.length);
    await fill('#draft','A quieter weekend in Kyoto, with two short walks.');
    await click('#apply');
    await page.locator('dialog[open]').waitFor({state:'hidden'});
    a.match(await text('#rows'),/quieter weekend/);
    await click('#sample');
    await click('#cancelLoss');
    a.match(await text('#rows'),/quieter weekend/);
    await click('#sample');await click('#discard');
    await click('.turn .rewrite');
    await fill('#draft','Focus on the craft markets and tiny pottery shops. Keep the route walkable.');
    await click('#apply');
    await shot('action');
    const tree=await download('#whole');
    a.equal(tree.nodes.at(-1).draft,true);
    await upload(sample);
    await page.getByText('Greenhouse',{exact:true}).first().waitFor();
    await click('[data-node="u"]');
    a.equal(await page.inputValue('#draft'),'Six hours');
    await fill('#draft','Two hours  🌱\n二');
    await page.keyboard.press('Escape');
    await click('#cancelLoss');
    await click('#editor .zh');
    a.equal(await lang(),'zh-CN');
    a.equal(await page.inputValue('#draft'),'Two hours  🌱\n二');
    await audit();
    await click('#apply');
    a.match(await text('#rows'),/Six hours/);
    await click('#appendB');await fill('#draft','Try shade.<b>草稿</b>');
    await page.selectOption('#role','assistant');
    await page.locator('#apply').focus();await page.keyboard.press('Enter');
    a.equal(await page.locator('#rows b').count(),0);
    await click('#en');
    const route=await download('#pathB');
    a.deepEqual(route.messages.map(m=>m.content),['What can grow here?','How much sunlight?','Two hours  🌱\n二','Try shade.<b>草稿</b>']);
    a.equal(route.messages.at(-1).draft,true);
    a.equal((await download('#pathA')).messages.at(-1).content,'Try tomatoes.');
    const saved=await download('#whole');
    await upload({nodes:[{id:'x',parent:'x',content:'loop',role:'user'}]});
    await page.locator('#importError:not(:empty)').waitFor();
    await audit();
    await fill('#json',JSON.stringify(tree));await click('#load');
    await page.getByText('Greenhouse',{exact:true}).first().waitFor({state:'hidden'});
    await upload(saved);
    await page.getByText('Greenhouse',{exact:true}).first().waitFor();
    a.deepEqual(await download('#whole'),saved);
    await click('#swap');
    a.deepEqual(await download('#pathA'),route);
    await click('#new');await click('#start');
    a.ok((await text('#newError')).trim());
    await fill('#first','First');await click('#start');
    a.equal(await page.locator('.node').count(),1);
    await click('#sample');await click('#discard');
    await click('#zoomIn');await click('#zoomOut');await click('#fit');
    await click('#help');await page.keyboard.press('Escape');
    await click('[data-node="m3"]');await click('#setB');
    a.equal((await download('#pathB')).messages.at(-1).id,'m3');
    await click('[data-node="m6"]');await click('#setA');
    a.equal((await download('#pathA')).messages.at(-1).id,'m6');
    await click('#sample');
    await upload({mapping:{
      root:{parent:null,message:null,children:['art']},
      art:{parent:'root',message:{author:{role:'user'},content:{parts:['Sky?']}}},
      blue:{parent:'art',message:{role:'assistant',content:'Blue.'}},
      fog:{parent:'art',message:{role:'assistant',content:'Grey.'}}
    }});
    await page.locator('[data-node="fog"]').waitFor();
    await page.selectOption('#left','art');
    a.deepEqual((await download('#pathA')).messages.map(v=>v.id),['art']);
    await click('#sample');
    for(const w of [960,1280,1440]) for(const scale of [1,1.25,2]){
      await page.setViewportSize({width:w,height:900});
      await page.evaluate(z=>document.documentElement.style.zoom=z,scale);
      for(const language of ['#zh','#en']){
        await click(language);
        const check=await page.evaluate(()=>[document.body.scrollWidth,document.documentElement.clientWidth,
          ...[...document.querySelectorAll('header button,main button:not(.node)')].filter(b=>b.clientWidth && b.scrollWidth>b.clientWidth+2).map(x=>x.id||x.textContent)]);
        a.ok(check[0]<=check[1]+2 && check.length===2,JSON.stringify([w,scale,check]));
      }
    }
    await page.reload();
    await page.locator('#zh').focus();await page.keyboard.press('Space');
    a.equal(await lang(),'zh-CN');
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('disabled')}}));
    await page.reload();a.equal(await lang(),'en');
    await click('#zh');a.equal(await lang(),'zh-CN');
    await click('.turn .rewrite');await fill('#draft','不保存设置');await click('#apply');
    a.match(await text('#rows'),/不保存设置/);
    a.deepEqual(errors,[]);
    console.log('PASS',channel,browser.version(),'Windows file, offline, languages, recovery, export, keyboard, CSS zoom 100/125/200 x 960/1280/1440',process.env.AXE_FILE?'axe':'');
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
