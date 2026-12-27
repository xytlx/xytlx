'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const {spawnSync}=require('node:child_process');
const [file,channel='msedge']=process.argv.slice(2);
const url=pathToFileURL(path.resolve(file)).href;
const capture=process.env.PARTERRE_SHOTS;
const axe=process.env.PARTERRE_AXE;
const mk=(name,body)=>({name,mimeType:'text/markdown',buffer:Buffer.from(body)});
const width=1440,height=900;

(async()=>{
  const b=await chromium.launch({channel});
  console.log(process.platform,channel,b.version());
  try{
    const context=await b.newContext({offline:true,locale:'zh-CN',viewport:{width,height},reducedMotion:'reduce'});
    const errors=[];
    context.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url());});
    const page=await context.newPage();
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(5000);
    const $=s=>page.locator(s);
    const click=s=>$(s).click();
    const lang=async l=>assert.equal(await $('html').getAttribute('lang'),l);
    const shot=async name=>{
      if(capture) await page.screenshot({path:path.join(capture,name+'.png'),animations:'disabled'});
    };
    async function audit(label) {
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,label);
      if(axe) {
        if(!await page.evaluate(()=>!!window.axe)) await page.addScriptTag({content:fs.readFileSync(axe,'utf8')});
        const result=await page.evaluate(async()=>(await window.axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,4).map(n=>n.target+' '+n.failureSummary)]));
        assert.deepEqual(result,[],label+' accessibility '+JSON.stringify(result));
      }
    }
    async function download() {
      const pending=page.waitForEvent('download');
      await click('#export');
      const item=await pending;
      assert.match(item.suggestedFilename(),/\.json$/);
      return JSON.parse(fs.readFileSync(await item.path(),'utf8'));
    }
    await page.goto(url);
    await lang('en');
    assert.match(await page.title(),/LXSkillParterre/);
    assert.equal(await page.evaluate(()=>localStorage.length),0);
    assert.ok(await $('.skill input').count()>=6);
    await shot('en');
    await audit('initial');
    const first=$('.skill input').first();
    await first.focus();
    const state=await first.isChecked();
    await page.keyboard.press('Space');
    assert.equal(await first.isChecked(),!state);
    await click('#zh');
    await lang('zh-CN');
    assert.equal(await first.isChecked(),!state);
    await click('#en');
    await lang('en');
    await click('#compare');
    assert.ok(await $('tbody tr').count()>=6);
    await shot('action');
    await audit('comparison');
    await click('#workspace');
    await click('#addRole');
    await $('#roleName').fill('写作助手');
    await $('#roleName').press('Enter');
    await click('#zh');
    const visibleRoles=await $('.role span').allTextContents();
    assert.equal(new Set(visibleRoles).size,visibleRoles.length,'translated sample roles must stay distinct');
    await page.reload();
    await lang('zh-CN');
    await shot('zh');
    await audit('Chinese');
    await click('#en');
    await click('#guide');
    assert.ok(await $('dialog[open]').isVisible());
    await page.keyboard.press('Escape');
    await click('#addRole');
    await $('#roleName').fill('Temp');
    await $('#roleName').press('Enter');
    assert.deepEqual((await download()).skills,[]);
    await click('#sample');
    await click('#confirm');
    assert.ok(await $('.skill input').count()>=6);
    const docs=[mk('SKILL.md','---\nname: Orchid\ndescription: One\n---\nalpha'),
      mk('SKILL.md','---\nname: Orchid\ndescription: Two\n---\n汉字 <img src=x onerror=alert(1)>'),
      mk('Notes.md','# '+'Long'.repeat(60)+'\nOriginal')];
    const choose=items=>$('#files').setInputFiles(items);
    await choose(docs);
    await $('.sampleTag').waitFor({state:'detached'});
    await $('.skill input').nth(2).waitFor();
    assert.equal(await $('.skill input').count(),3);
    assert.equal(await $('.skill input:checked').count(),0);
    await $('.skill input').nth(1).check();
    await click('#editRole');
    await $('#roleName').fill('评审 A');
    await $('#roleName').press('Enter');
    await click('#addRole');
    await $('#roleName').fill('评审 A');
    await $('#roleName').press('Enter');
    assert.ok(await $('#roleError').innerText());
    await $('#roleName').fill('Writer');
    await $('#roleName').press('Enter');
    assert.equal(await $('.skill input:checked').count(),0);
    await first.check();
    await $('.role').first().click();
    assert.equal(await first.isChecked(),false);
    await $('#query').fill('Orchid');
    await click('#zh');
    assert.equal(await $('#query').inputValue(),'Orchid');
    assert.equal(await $('.skill input').count(),2);
    await $('.previewItem').first().click();
    assert.match(await $('dialog').innerText(),/汉字 <img/);
    assert.equal(await $('dialog img').count(),0);
    await page.keyboard.press('Escape');
    const out=await download();
    assert.equal(out.role,'评审 A');
    assert.deepEqual(out.skills,[{id:'s2',name:'Orchid',description:'Two',body:'汉字 <img src=x onerror=alert(1)>'}]);
    const temp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'parterre-export-'));
    const target=path.join(temp,'role.json');
    fs.writeFileSync(target,JSON.stringify(out));
    try {
      const main=path.resolve(process.env.PARTERRE_ADAPTER || path.join(__dirname,'../adapter'),'main.cjs');
      const input=[{id:1,method:'initialize',params:{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'browser',version:'1'}}},
        {method:'notifications/initialized'},{id:2,method:'tools/call',params:{name:'read_skill',arguments:{id:'s2'}}},
        {id:3,method:'tools/call',params:{name:'read_skill',arguments:{id:'s1'}}}]
        .map(x=>JSON.stringify({jsonrpc:'2.0',...x})).join('\n')+'\n';
      const proc=spawnSync(process.execPath,[main,'--catalog',target,'--role',out.role],{input,encoding:'utf8',timeout:6000});
      assert.equal(proc.status,0,proc.stderr);
      const replies=proc.stdout.trimEnd().split('\n').map(s=>JSON.parse(s));
      assert.deepEqual(JSON.parse(replies[1].result.content[0].text),out.skills[0]);
      assert.equal(replies[2].result.isError,true);
    }finally{fs.unlinkSync(target);fs.rmdirSync(temp);}
    await $('#query').fill('');
    await choose([docs[0],mk('SKILL.md','---\nname: Broken')]);
    await $('#error').waitFor();
    await shot('error');
    assert.equal(await $('.skill input').count(),3);
    assert.equal(await $('.skill input:checked').count(),1);
    await choose([mk('More.md','More notes')]);
    await $('.skill input').nth(3).waitFor();
    assert.equal(await $('#error').isVisible(),false);
    await click('#sample');
    await page.keyboard.press('Escape');
    assert.equal(await $('.skill input').count(),4);
    await click('#connect');
    assert.match(await $('dialog').innerText(),/评审 A/);
    await page.keyboard.press('Escape');
    await $('#filter').selectOption('off');
    assert.equal(await $('.skill input').count(),3);
    await click('#bulk');
    assert.equal(await $('.skill input').count(),0);
    await click('#restore');
    assert.equal(await $('.skill input:checked').count(),4);
    await click('#bulk');
    assert.equal(await $('.skill input:checked').count(),0);
    await choose([mk('oversize.md','a'.repeat(262145))]);
    await $('#error').waitFor();
    assert.equal(await $('.skill input').count(),4);
    await click('#dismiss');
    await choose([mk('binary.md',Buffer.from([255]))]);
    await $('#error').waitFor();
    assert.equal(await $('.skill input').count(),4);
    await click('#dismiss');
    await click('#more');
    const picker=page.waitForEvent('filechooser');
    await click('#open');
    await (await picker).setFiles(mk('role.json',JSON.stringify(out)));
    await click('#confirm');
    assert.deepEqual(await download(),out);
    await $('.details').first().click();
    await click('#remove');
    await click('#cancel');
    assert.equal(await $('.skill input').count(),1);
    await click('#more');
    await click('#blank');
    await click('#confirm');
    assert.equal(await $('.skill input').count(),0);
    await audit('empty');
    await choose(docs);
    await $('.sampleTag').waitFor({state:'detached'});
    await $('.skill input').nth(2).waitFor();
    for(const w of [960,1280,1440]){
      await page.setViewportSize({width:w,height});
      for(const z of [1,1.25,2]){
        await page.evaluate(zoom=>{document.documentElement.style.zoom=zoom;},z);
        await audit(w+' CSS zoom '+z);
        await click('#en');
        await click('#compare');
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
        await click('#workspace');
        await click('#zh');
      }
    }
    await page.evaluate(()=>{document.documentElement.style.zoom='1';localStorage.setItem('LXSkillParterre.lang','invalid');});
    await page.reload();
    await lang('en');
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('Unavailable');}}));
    await page.reload();
    await lang('en');
    await click('#zh');
    await lang('zh-CN');
    await first.check();
    await click('#en');
    await lang('en');
    assert.deepEqual(errors,[]);
    console.log('PASS offline, languages, demo, keyboard, role comparison, import recovery, export to stdio, widths and zoom. Axe:',!!axe);
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
