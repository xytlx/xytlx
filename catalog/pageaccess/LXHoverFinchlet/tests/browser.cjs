'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'), path=require('node:path'),assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(path.resolve(process.argv[2])).href;
const channel=process.argv[3]||'chrome';
const out=process.env.QA_OUT;
(async()=>{
  const b=await chromium.launch({channel});
  try {
    console.log(channel,b.version());
    const ctx=await b.newContext({locale:'zh-CN',viewport:{width:1440,height:900},offline:true});
    const errors=[];
    ctx.on('request',r=>{if(/^https?:/.test(r.url())) errors.push(r.url())});
    ctx.on('weberror',e=>errors.push(e.error().message));
    const p=await ctx.newPage();
    p.setDefaultTimeout(4500);
    const open=async p=>{await p.goto(url);await p.waitForSelector('#en');};
    const lang=p=>p.locator('html').getAttribute('lang');
    const snap=async name=>{if(out)await p.screenshot({path:path.join(out,name+'.png')});};
    const check=async()=>{
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      for (const id of ['en','zh'])assert.ok(await p.locator('button#'+id).isVisible());
    };
    await open(p);
    assert.match(await p.title(),/LXHoverFinchlet/);
    assert.equal(await lang(p),'en');
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    if(out)fs.writeFileSync(path.join(out,'practice-tree.txt'),await p.locator('body').ariaSnapshot());
    await snap('en');
    async function axe(){
      if(!process.env.AXE_PATH)return;
      await p.addScriptTag({content:fs.readFileSync(process.env.AXE_PATH,'utf8')});
      const v=await p.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]));
      assert.deepEqual(v,[]);
    }
    await axe();
    await p.keyboard.press('a');
    assert.match(await p.innerText('#result'),/Trail map/i);
    await p.click('#zh');
    assert.equal(await lang(p),'zh-CN');
    assert.match(await p.innerText('#result'),/路线图/);
    await snap('zh');
    await axe();
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('[data-selected=true]').count(),0);
    await p.keyboard.press('s');
    assert.equal(await p.locator('[data-selected=true]').count(),0);
    await p.click('#start');
    await p.keyboard.press('ArrowRight');
    await p.keyboard.press('a');
    assert.doesNotMatch(await p.innerText('#result'),/路线图/);
    await p.click('#custom');
    await p.fill('#draft','Bad line');
    await p.click('#apply');
    assert.ok(await p.isVisible('#error'));
    assert.equal(await p.locator('#draft').getAttribute('aria-invalid'),'true');
    await p.setInputFiles('#file',{name:'bad.txt',mimeType:'text/plain',buffer:Buffer.from([255])});
    await p.waitForFunction(()=>document.querySelector('#error').textContent.includes('UTF-8'));
    assert.equal(await p.inputValue('#draft'),'Bad line');
    await p.fill('#draft','');await p.click('#apply');
    assert.ok(await p.isVisible('#error'));
    const draft='Ocean | <img src=x> 海浪';
    await p.fill('#draft',draft);
    await p.press('#draft','a');
    assert.equal(await p.inputValue('#draft'),draft+'a');
    await p.fill('#draft',draft);
    await p.click('#apply');
    await p.keyboard.press('a');
    await p.click('#en');
    assert.ok((await p.innerText('#result')).includes('<img src=x> 海浪'));
    assert.equal(await p.locator('#result img').count(),0);
    await p.click('#sample');
    await p.click('#custom');
    assert.equal(await p.inputValue('#draft'),draft);
    await p.setInputFiles('#file',{name:'tips.txt',mimeType:'text/plain',buffer:Buffer.from('Mist | Haze')});
    await p.waitForFunction(()=>document.querySelector('#draft').value.includes('Mist'));
    assert.ok((await p.inputValue('#draft')).includes(draft));
    await p.click('#apply');
    await p.keyboard.press('s');
    assert.match(await p.innerText('#result'),/Haze/);
    await p.click('#custom');await p.fill('#draft','x'.repeat(80)+'|'+'Y'.repeat(600));await p.click('#apply');
    await p.keyboard.press('a');await check();
    await p.click('#guide');
    assert.ok(await p.isVisible('#install'));
    await p.keyboard.press('Escape');
    await p.click('#zh');
    const p2=await ctx.newPage(); await open(p2);
    assert.equal(await lang(p2),'zh-CN');
    await p2.click('#en');await p.waitForFunction(()=>document.documentElement.lang==='en');
    await p2.close();
    await p.evaluate(()=>localStorage.setItem('LXHoverFinchlet.lang','de'));
    await p.reload();assert.equal(await lang(p),'en');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}}));
    await p.reload();await p.click('#zh');
    assert.equal(await lang(p),'zh-CN');
    await p.keyboard.press('a');
    assert.match(await p.innerText('#result'),/路线图/);
    for(const width of [960,1280,1440])for(const zoom of [1,1.25,2]){
      await p.setViewportSize({width:Math.floor(width/zoom),height:Math.floor(900/zoom)});
      for(const l of ['en','zh']) {
        await p.click('#'+l);await check();
        await p.click('#guide');await check();
        await p.keyboard.press('Escape');
      }
    }
    assert.deepEqual(errors,[]);
    console.log('PASS file practice, draft, recovery, languages, 18 desktop CSS viewports',process.env.AXE_PATH?'and axe':'');
  } finally {await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
