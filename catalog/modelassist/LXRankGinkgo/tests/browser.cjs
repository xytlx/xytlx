'use strict';
// Optional AXE_PATH points to an existing local axe-core script.
// Set CAPTURE_DIR to an empty directory to save three viewport captures.
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const {rank}=require('../adapter/core.cjs');
const [file,channel='msedge']=process.argv.slice(2);
assert.ok(file && fs.existsSync(file),'Supply the built offline HTML');
const url=pathToFileURL(path.resolve(file)).href;
const check={query:'reef',sources:[{name:'A',results:[{id:1,text:'sea'},{id:2,text:'reef'}]},
 {name:'B',results:[{id:2,text:'reef'}]}],topK:1};
async function run() {
  const browser=await chromium.launch({channel,headless:true});
  try {
    console.log(channel,browser.version());
    const ctx=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900}});
    const errors=[];
    ctx.on('request',r=>{if(/^https?:/.test(r.url())) errors.push(r.url());});
    const p=await ctx.newPage();
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(5000);
    const at=s=>p.locator(s), click=s=>at(s).click();
    const lang=async name=>assert.equal(await at('html').getAttribute('lang'),name);
    const capture=async name=>{
      if(process.env.CAPTURE_DIR) {
        await p.mouse.move(2,2);
        await p.screenshot({path:path.join(process.env.CAPTURE_DIR,name+'.png'),animations:'disabled'});
      }
    };
    async function audit() {
      if(!process.env.AXE_PATH) return;
      const src=fs.readFileSync(process.env.AXE_PATH,'utf8');
      const violations=await p.evaluate(src+'\n;axe.run().then(x=>x.violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]))');
      assert.deepEqual(violations,[]);
    }
    const download=async selector=>{
      const pending=p.waitForEvent('download');
      await click(selector);
      const dl=await pending;
      return JSON.parse(fs.readFileSync(await dl.path(),'utf8'));
    };
    const json=async obj=>{
      await click('#edit');
      await click('#jsonMode');
      await at('#json').fill(JSON.stringify(obj));
      await click('#apply');
    };
    await p.goto(url);
    await lang('en');
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    assert.equal(await at('.after').count(),7);
    await capture('en');
    assert.ok(await p.evaluate(()=>document.querySelector('.foot').getBoundingClientRect().bottom<=innerHeight),'Show the ranking note at 1440x900');
    assert.match(await at('body').ariaSnapshot(),/slider "Text weight"/);
    await audit();
    await at('.after').nth(2).focus();
    await p.keyboard.press('Enter');
    await at('#weight').focus();
    await p.keyboard.press('Home');
    for(let tick=0;tick<35;tick++) await p.keyboard.press('ArrowRight');
    await at('#minus').click();
    await click('.after >> nth=1');
    await click('#details');
    await capture('action');
    await audit();
    await p.keyboard.press('Escape');
    const saved=await at('#query').inputValue();
    const selected=await at('.after[aria-pressed=true]').innerText();
    await click('#zh');
    await lang('zh-CN');
    assert.equal(await at('#query').inputValue(),saved);
    assert.equal(await at('.after[aria-pressed=true]').innerText(),selected);
    assert.equal(Number(await at('#weight').inputValue()),35);
    await p.reload();
    await lang('zh-CN');
    const bodies=['城市公园布局\n社区绿地连通步道，公园周边气温更低。','屋顶绿化试验\n种植层遮挡日照，屋顶表面降温。','街道树荫测量\n城市街道的树荫面积影响午后体感。','城市热岛与降温\n连续树冠能遮挡阳光，缓解城市热岛。对照街区的降温幅度随树冠覆盖率变化。','夜间热岛观测\n气象站记录城市和郊区的夜间温差。','透水铺装与积水\n记录不同铺装在雨后的排水时间。','蓝绿空间降温效应\n城市河道与树荫共同形成降温带。'];
    const cn={query:'城市热岛 降温',topK:7,textWeight:0.45,sources:[['全文检索',[1,2,3,4,5,6,7]],['研究笔记',[7,4,5,1]],['项目档案',[5,4,2]]].map(([name,ids])=>({name,results:ids.map(i=>({id:'CT-0'+i,text:bodies[i-1]}))}))};
    await json(cn);
    await click('.after >> nth=1');
    await capture('zh');
    await audit();
    await click('#en');
    await click('#edit');
    await click('#jsonMode');
    await at('#json').fill('{bad');
    await click('#apply');
    assert.ok(await at('#problem').isVisible());
    assert.equal(await at('#json').inputValue(),'{bad');
    await audit();
    await at('#json').fill(JSON.stringify(check));
    await click('#apply');
    assert.deepEqual(await download('#export'),rank(check));
    await click('#edit');
    await click('#manualMode');
    await click('#add');
    await at('.source').last().fill('C');
    await at('.docId').last().fill('03');
    await at('.body').last().fill('珊瑚 <img src=x onerror=alert(1)>');
    await click('#apply');
    await at('#query').fill('珊瑚');
    await at('#query').press('Enter');
    await click('#plus');
    const out=await download('#export');
    assert.equal(out.results[0].id,'03');
    assert.equal(await at('main img').count(),0);
    await click('#edit');
    p.once('dialog',d=>d.accept());
    await at('#file').setInputFiles({name:'hits.json',mimeType:'application/json',buffer:Buffer.from('[]')});
    await at('#json').waitFor({state:'visible'});
    await p.waitForFunction(()=>document.querySelector('#json').value.trim()==='[]');
    await click('#apply');
    assert.equal(await at('.after').count(),0);
    assert.ok(await at('#empty').isVisible());
    await audit();
    await json([{source:'a',id:'x',text:'first'},{source:'a',id:'x',text:'first'},{source:'b',id:'x',text:'other'}]);
    assert.ok(await at('#warnings').isVisible());
    let dialogs=0;
    const cancel=d=>{dialogs++;return d.dismiss();};
    p.on('dialog',cancel);
    await click('#sample');
    assert.equal(dialogs,1);
    assert.equal(await at('.after').count(),2);
    p.off('dialog',cancel);
    p.once('dialog',d=>d.accept());
    await click('#sample');
    assert.equal(await at('.after').count(),7);
    await json({query:'sea',sources:[{name:'X',results:[{id:42,text:'sea\r\nshore'},{id:'42',text:'sea\nshore'}]}]});
    await click('#edit');
    const reread=await download('#save');
    assert.equal(reread.sources[0].results[0].text,'sea\r\nshore');
    await p.keyboard.press('Escape');
    await click('#edit');
    p.once('dialog',d=>d.accept());
    await click('#clear');
    await click('#jsonMode');
    assert.ok(await at('#json').isVisible());
    p.once('dialog',d=>d.accept());
    await p.keyboard.press('Escape');
    await click('#guide');
    assert.ok(await at('#report').innerText().then(text=>text.includes('BM25')));
    await audit();
    await p.keyboard.press('Escape');
    await json({query:'',sources:[{name:'Long label '.repeat(7),results:Array.from({length:500},(_,i)=>({id:'X'.repeat(150)+i,text:'a'.repeat(900)}))}],topK:100});
    assert.equal(await at('.after').count(),100);
    assert.ok(await at('#weight').isDisabled());
    await at('.after').last().click();
    assert.equal(await at('#badge').textContent(),'Rank #100');
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await p.evaluate(()=>localStorage.setItem('LXRankGinkgo.lang','bad'));
    await p.reload();
    await lang('en');
    for(const [width,zoom] of [[1440,1],[1280,1],[960,1],[1440,1.25],[1440,2],[960,2]]) {
      // Browser layout at the corresponding CSS viewport and pixel ratio.
      const page=await browser.newPage({offline:true,viewport:{width:Math.floor(width/zoom),height:Math.floor(900/zoom)},deviceScaleFactor:zoom});
      await page.goto(url);
      for(const id of ['en','zh']) {
        await page.click('#'+id);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+' '+zoom+' '+id);
        await page.click('#edit');
        assert.ok(await page.evaluate(()=>document.querySelector('dialog[open]').scrollWidth<=document.querySelector('dialog[open]').clientWidth+1));
        await page.keyboard.press('Escape');
      }
      await page.close();
    }
    await ctx.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked');}}));
    await p.reload();
    await lang('en');
    await at('#zh').focus();
    await p.keyboard.press('Space');
    await lang('zh-CN');
    await click('#en');
    await lang('en');
    assert.deepEqual(errors,[]);
    console.log('PASS offline desktop, language, input, rank, export, recovery, scaling, keyboard',process.env.AXE_PATH?'and axe':'');
  } finally {await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
