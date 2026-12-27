'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const core=require('../adapter/core.cjs');
function invoke(name,args){
  const requests=[
    {id:1,method:'initialize',params:{protocolVersion:'2025-11-25',clientInfo:{name:'roundtrip',version:'1'},capabilities:{}}},
    {method:'notifications/initialized'},
    {id:2,method:'tools/call',params:{name,arguments:args}}
  ];
  const input=requests.map(x=>JSON.stringify({jsonrpc:'2.0',...x})).join('\n')+'\n';
  const call=require('node:child_process').spawnSync(process.execPath,[process.env.MARIGOLD_MAIN||path.join(__dirname,'../adapter/main.cjs')],{input,encoding:'utf8',windowsHide:true,timeout:30000});
  assert.equal(call.status,0,call.stderr);
  return JSON.parse(call.stdout.trim().split('\n').at(-1)).result.structuredContent;
}
const html=path.resolve(process.argv[2]||'LXQueryMarigold.html');
const channel=process.argv[3]||'msedge';
const key='LXQueryMarigold.lang';
const url=pathToFileURL(html).href;
async function main(){
  assert.ok(fs.existsSync(html),'offline HTML has not been built');
  const b=await chromium.launch({channel,headless:true});
  const errors=[],remote=[];
  try{
    console.log(channel,b.version(),process.version,process.platform);
    const ctx=await b.newContext({locale:'zh-CN',viewport:{width:1440,height:900},offline:true});
    ctx.on('request',r=>{if(/^https?:/.test(r.url()))remote.push(r.url())});
    const p=await ctx.newPage(); p.setDefaultTimeout(10000);
    p.on('pageerror',e=>errors.push(e.message));
    const click=sel=>p.locator(sel).click();
    const fill=(sel,v)=>p.locator(sel).fill(v);
    const read=sel=>p.locator(sel).innerText();
    const lang=()=>p.locator('html').getAttribute('lang');
    const shot=async name=>{
      if(process.env.MARIGOLD_SHOTS){
        await p.mouse.move(2,2);
        await p.screenshot({path:path.join(process.env.MARIGOLD_SHOTS,name+'.png'),animations:'disabled'});
      }
    };
    async function audit(label){
      if(!process.env.AXE_PATH)return;
      // CSP remains in force. Run the audit engine in the automation world.
      await p.evaluate(fs.readFileSync(process.env.AXE_PATH,'utf8'));
      const v=await p.evaluate(async()=> (await axe.run()).violations.map(x=>[x.id,x.nodes.map(n=>[n.target,n.failureSummary])]));
      assert.deepEqual(v,[],label+' '+JSON.stringify(v));
      console.log('axe',label,'clean');
    }
    const noOverflow=async()=>{
      const extra=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      assert.ok(extra<2,'overflow '+extra);
    };
    const download=async sel=>{
      const [d]=await Promise.all([p.waitForEvent('download'),click(sel)]);
      return JSON.parse(fs.readFileSync(await d.path(),'utf8'));
    };
    const load=async (data,mode='#open')=>{
      await click(mode);await fill('#raw',typeof data==='string'?data:JSON.stringify(data));await click('#load');
    };
    await p.goto(url);
    assert.equal(await lang(),'en');assert.ok((await p.title()).includes('LXQueryMarigold'));
    assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),null);
    assert.equal(await p.locator('input:checked').count(),0);
    await noOverflow();await shot('en');await audit('home');
    console.log((await p.locator('body').ariaSnapshot()).slice(0,900));
    await p.locator('#zh').focus();await p.keyboard.press('Enter');
    assert.equal(await lang(),'zh-CN');await p.reload();assert.equal(await lang(),'zh-CN');
    await click('#en');await click('#sample');await p.locator('input[type=radio]').first().focus();
    await p.keyboard.press('Space');
    assert.match(await read('#progressText'),/^0/);
    await click('#confirm');assert.match(await read('#progressText'),/^1/);
    await click('#defer');await click('#customRadio');
    await fill('#custom','Check bloom dates with the park team.');
    await click('#export');assert.ok((await read('#warning')).length);
    await click('#zh');assert.equal(await p.inputValue('#custom'),'Check bloom dates with the park team.');
    await fill('#custom','先和公园工作人员核对花期，再确定名单。');await shot('zh');
    await click('#defer');assert.ok(await p.locator('#protect[open]').count(),'do not silently clear a draft');
    await p.keyboard.press('Escape');await fill('#custom','Check bloom dates with the park team.');await audit('zh-draft');await click('#en');await click('#confirm');
    await click('#queue button:first-child');
    await p.locator('input[type=radio]').nth(1).check();await click('#confirm');
    const partial=await download('#export');
    core.resume(partial);
    assert.equal(partial.answers.length,3);
    assert.equal(partial.answers[0].choice,partial.sheet.questions[0].options[1]);
    assert.equal(partial.answers[1].deferred,true);
    assert.match(partial.answers[2].custom,/bloom dates/);
    assert.equal((await download('#original')).id,partial.sheet.id);
    await load(partial,'#verify');await p.locator('#report li').first().waitFor();
    await audit('report');await p.keyboard.press('Escape');
    const changed=structuredClone(partial);changed.sheet.questions[3].version='other';
    changed.sheet.questions[4].prompt='Different?';
    await load(changed,'#verify');
    assert.match(await read('#report'),/Stale/);assert.match(await read('#report'),/Conflict/);await shot('action');
    await p.keyboard.press('Escape');
    await p.reload();await click('#open');await p.locator('#file').setInputFiles({name:'round.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(partial))});
    await p.waitForFunction(()=>document.querySelector('#raw').value.length>20);
    await click('#load');assert.match(await read('#progressText'),/^2/);
    assert.ok(await p.isDisabled('#original'),'embedded snapshot is not an original');
    await click('#queue button:first-child');await click('#clearAnswer');
    await p.locator('#protect[open]').waitFor();await click('#replace');
    await click('#sample');await p.locator('#protect[open]').waitFor();await p.keyboard.press('Escape');
    assert.match(await read('#progressText'),/^1/);
    await load('{');assert.ok((await read('#problem')).length);await audit('error');
    const other={id:'test',title:'T'.repeat(119),version:'1',questions:[{id:'one',version:'1',prompt:'<img src=x> '+ 'Q'.repeat(390),options:[]}]};
    await fill('#raw',JSON.stringify(other));await click('#load');await click('#replace');
    assert.equal(await p.locator('#prompt img').count(),0);await noOverflow();
    await fill('#custom','  ');await click('#confirm');assert.ok((await read('#warning')).length);
    await fill('#custom','自拟文案');await click('#confirm');assert.match(await read('#progressText'),/^1/);
    await click('#pending');assert.ok((await read('#queue')).length);await click('#all');
    assert.equal((await download('#export')).answers[0].custom,'自拟文案');
    await click('#new');await fill('#sheetTitle','Book');await fill('.ask','Cover?');await fill('.variants','Green\nGreen');
    await click('#start');assert.ok((await read('#buildError')).length);
    await fill('.variants','Green\nGold');await click('#add');await p.locator('.ask').last().fill('Notes?');await click('#start');
    const own=await download('#original');assert.equal(own.questions.length,2);
    assert.equal(own.questions[0].options[1],'Gold');
    await p.evaluate(k=>localStorage.setItem(k,'fr'),key);await p.reload();assert.equal(await lang(),'en');
    await click('#help');await p.keyboard.press('Escape');
    const fromMCP=invoke('create_sheet',{sheet:own});
    await load(fromMCP);
    await click('#next');await click('#prev');
    await p.locator('input[type=radio]').first().check();await click('#confirm');
    const fromWeb=await download('#export');
    const checked=invoke('check_reply',{original:fromMCP,reply:fromWeb});
    assert.deepEqual(checked.items.map(i=>i.status),['passed','pending']);
    assert.equal(checked.items[0].answer.choice,'Green');
    await load(fromWeb);await fill('#custom','Same size');await click('#confirm');
    const completed=await download('#export');
    assert.equal(invoke('check_reply',{original:fromMCP,reply:completed}).items[1].answer.custom,'Same size');
    console.log('PASS real MCP to browser to MCP, partial and completed');
    for(const width of [960,1280,1440]){
      for(const zoom of [1,1.25,2]){
        // Reproduce the effective CSS viewport and density of desktop zoom.
        const cssWidth=Math.floor(width/zoom),cssHeight=Math.floor(900/zoom);
        const z=await b.newContext({viewport:{width:cssWidth,height:cssHeight},deviceScaleFactor:zoom,offline:true});
        const t=await z.newPage();
        await t.goto(url);
        for(const locale of ['en','zh']){
          await t.click('#'+locale);
          assert.ok(await t.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1 &&
            Array.from(document.querySelectorAll('button')).filter(x=>x.offsetWidth).every(x=>x.getBoundingClientRect().right<=innerWidth+1)));
          await t.locator('input[type=radio]').first().check();await t.click('#confirm');
        }
        await z.close(); console.log('viewport',width,zoom);
      }
    }
    const privatePage=await ctx.newPage();
    await privatePage.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('disabled')}}));
    await privatePage.goto(url);assert.equal(await privatePage.locator('html').getAttribute('lang'),'en');
    await privatePage.click('#zh');await privatePage.locator('input[type=radio]').first().check();
    await privatePage.click('#confirm');assert.match(await privatePage.innerText('#progressText'),/^1/);
    assert.equal(await privatePage.locator('html').getAttribute('lang'),'zh-CN');
    assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
    console.log('PASS offline decisions, languages, recovery, layout and exports');
  }finally{await b.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1});
