'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const core=require('../adapter/core.cjs');
const file=process.argv[2]||path.join(__dirname,'..','LXRecallFresco.html');
const channel=process.argv[3]||'msedge';
const url=pathToFileURL(file).href;
const snapshots=process.env.CAPTURE_DIR;
const key='LXRecallFresco.lang';
async function run(){
  assert.ok(fs.existsSync(file),'offline reader required');
  const browser=await chromium.launch({channel,headless:true});
  try{
    console.log(channel,browser.version());
    const ctx=await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:900}});
    const bad=[];
    ctx.on('request',r=>{if(/^https?:/.test(r.url()))bad.push('network')});
    const p=await ctx.newPage();
    p.setDefaultTimeout(15000);
    p.on('pageerror',e=>bad.push(e.message));
    const el=s=>p.locator(s);
    const click=s=>el(s).click();
    const lang=()=>el('html').getAttribute('lang');
    const snap=async n=>{
      if(snapshots){
        await p.mouse.move(1,1);
        await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
        await p.screenshot({path:path.join(snapshots,n+'.png'),animations:'disabled'});
      }
    };
    const check=async where=>{
      if(!process.env.AXE_PATH)return;
      await p.evaluate(fs.readFileSync(process.env.AXE_PATH,'utf8'));
      const problems=await p.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]));
      assert.deepEqual(problems,[],where+JSON.stringify(problems));
    };
    await p.goto(url);assert.equal(await lang(),'en');
    assert.ok(fs.readFileSync(file,'utf8').includes('Copyright (c) 2026 xytlx'),'single-file license notice');
    assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),null);
    assert.ok((await el('.note').count())>=3);
    assert.equal(await el('#source mark').count(),2);
    await snap('en');await check('English');
    await click('#excerpts');await el('.excerpt').first().waitFor();
    assert.equal(await el('.excerpt').count(),2);
    await el('#context').selectOption('40');await snap('action');
    await check('Excerpts');
    assert.match(await el('.excerpt blockquote').first().textContent(),/^… /);
    await el('.locate').last().click();
    assert.equal(await el('#full').getAttribute('aria-pressed'),'true');
    assert.ok(await el('#source mark').last().evaluate(e=>{
      const rect=e.getBoundingClientRect(),box=e.closest('#reading').getBoundingClientRect();
      return rect.top>=box.top && rect.top<box.bottom;
    }));
    await click('#full');await el('.note').nth(1).click();
    await click('#zh');assert.equal(await lang(),'zh-CN');
    await click('#sample');await snap('zh');await check('Chinese');
    await p.reload();assert.equal(await lang(),'zh-CN');
    await el('#en').focus();await p.keyboard.press('Enter');assert.equal(await lang(),'en');
    for(const width of [960,1280,1440]){
      await p.setViewportSize({width,height:800});
      for(const zoom of [1,1.25,2]){
        await p.evaluate(f=>document.body.style.zoom=f,zoom);
        assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+width+' x '+zoom);
        await click('#excerpts');await click('#full');
      }
    }
    await p.evaluate(()=>document.body.style.zoom=1);
    await p.setViewportSize({width:1280,height:800});
    await click('#open');await check('Import');await click('#apply');
    await el('#inputError:not(:empty)').waitFor();
    const original='A: amber tide\n\nB: <script>sun</script> 晚🙂';
    await el('#raw').fill(original);await click('#apply');
    await el('#empty').waitFor();await check('Empty');
    // Drag across the first word using the actual rendered glyph positions.
    const pos=await p.evaluate(()=>{
      const node=document.querySelector('#source').firstChild;
      const r=new Range();r.setStart(node,3);r.setEnd(node,8);
      const b=r.getBoundingClientRect();return [b.left+1,b.right-1,b.top+b.height/2];
    });
    await p.mouse.move(pos[0],pos[2]);await p.mouse.down();await p.mouse.move(pos[1],pos[2],{steps:8});await p.mouse.up();
    await click('#use');await el('#summary').fill('Dawn 晨');
    await click('#zh');assert.equal(await el('#summary').inputValue(),'Dawn 晨');
    await click('#en');await click('#range');
    await el('#passageText').focus();
    await p.keyboard.press('Control+Home');
    for(let i=0;i<5;i++)await p.keyboard.press('ArrowRight');
    for(let i=0;i<8;i++)await p.keyboard.press('Shift+ArrowRight');
    assert.equal(await el('#posPreview').textContent(),'ber tide');
    await el('#end').fill('9999');await click('#take');
    await el('#posError:not(:empty)').waitFor();
    await el('#start').fill('5');await el('#end').fill('13');
    await el('#take').focus();await p.keyboard.press('Enter');
    await check('Draft');await click('#save');await el('.note').first().waitFor();
    await click('#excerpts');assert.deepEqual(await el('.excerpt mark').allTextContents(),['amber','ber tide']);
    const download=async selector=>{
      await click('#export');await check('Export');const wait=p.waitForEvent('download');await click(selector);
      return fs.readFileSync(await (await wait).path(),'utf8');
    };
    assert.equal(await download('#share'),'Dawn 晨');
    const content=await download('#private');
    const archive=await core.verify(JSON.parse(content));
    assert.equal(archive.source,original);
    // Drive the actual adapter with the browser's downloaded bytes, outside the workspace.
    const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'note-roundtrip-'));
    const saved=path.join(tmp,'note.json');
    fs.writeFileSync(saved,content);
    try{
      const rpc=(id,method,params)=>JSON.stringify({jsonrpc:'2.0',id,method,params});
      const input=[
        rpc(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'reader',version:'1'}}),
        rpc(undefined,'notifications/initialized'),
        rpc(2,'tools/call',{name:'list_notes',arguments:{}}),
        rpc(3,'tools/call',{name:'recall_note',arguments:{id:'n1',passage:2}})
      ].join('\n')+'\n';
      const entry=path.join(process.env.ADAPTER_DIR||path.join(__dirname,'..','adapter'),'main.cjs');
      const proc=require('node:child_process').spawnSync(process.execPath,[entry,'--archive',saved],{input,encoding:'utf8',timeout:20000});
      assert.equal(proc.status,0,proc.stderr);
      const replies=proc.stdout.trim().split('\n').map(line=>JSON.parse(line));
      assert.equal(replies.length,3);
      assert.ok(!JSON.stringify(replies[1]).includes('amber'));
      const result=JSON.parse(replies[2].result.content[0].text);
      assert.equal(result.passages.length,1);assert.equal(result.passages[0].quote,'ber tide');
    }finally{fs.unlinkSync(saved);fs.rmdirSync(tmp)}
    const upload=async(name,data)=>{
      await click('#open');
      await el('#file').setInputFiles({name,mimeType:'application/json',buffer:Buffer.from(data)});
    };
    await upload('bad.json',content.replace('amber tide','amber time'));
    await el('#inputError').filter({hasText:/match/i}).waitFor();
    assert.match(await el('#inputError').textContent(),/match/i);
    await p.keyboard.press('Escape');assert.equal(await el('.note').count(),1);
    await upload('valid.json',content);await el('#input').waitFor({state:'hidden'});
    await click('#excerpts');assert.equal(await el('.excerpt').count(),2);
    await el('.edit').first().click();await el('#summary').fill('changed');await click('#save');
    p.once('dialog',d=>d.dismiss());await click('#sample');
    assert.match(await el('.note').first().textContent(),/changed/);
    await el('.edit').first().click();p.once('dialog',d=>d.accept());await click('#remove');
    await el('#empty').waitFor();
    p.once('dialog',d=>d.accept());
    await upload('talk.jsonl','{"role":"user","content":"Hello"}\n{"role":"assistant","content":"Hi"}');
    await el('#input').waitFor({state:'hidden'});
    assert.equal(await el('#source').textContent(),'user: Hello\n\nassistant: Hi');
    await click('#new');await click('#save');await el('#editError:not(:empty)').waitFor();
    await click('#cancel');
    p.once('dialog',d=>d.accept());
    await upload('original.txt','abc\r\n🙂next');
    await el('#input').waitFor({state:'hidden'});
    await click('#range');await check('Range');
    await el('#passageText').focus();await p.keyboard.press('Control+End');
    for(let i=0;i<5;i++)await p.keyboard.press('Shift+ArrowLeft');
    assert.equal(await el('#start').inputValue(),'5');
    assert.equal(await el('#posPreview').textContent(),'🙂next');
    await click('#take');await el('#summary').fill('last');await click('#save');
    assert.equal(JSON.parse(await download('#private')).notes[0].refs[0].start,5);
    await p.evaluate(k=>localStorage.setItem(k,'es'),key);
    await p.reload();assert.equal(await lang(),'en');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}}));
    await p.reload();await click('#zh');assert.equal(await lang(),'zh-CN');
    await click('#help');await check('Help');await p.keyboard.press('Escape');await p.reload();assert.equal(await lang(),'en');
    assert.deepEqual(bad,[]);
    console.log('PASS file UI, sample, keyboard, zoom, draft, archive, export, recovery, offline, language'+(process.env.AXE_PATH?', axe':''));
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
