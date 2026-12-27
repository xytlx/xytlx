'use strict';
// Optional development harness. Requires Playwright and an installed desktop browser.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const file=path.resolve(process.argv[2]||'LXPromptPentimento.html');
const channel=process.argv[3]||'msedge';
const url=pathToFileURL(file).href;
const key='LXPromptPentimento.language';
async function main(){
  assert.ok(fs.existsSync(file),'Build the offline page first');
  const browser=await chromium.launch({channel,headless:true});
  try {
    console.log(process.platform,require('node:os').release(),channel,browser.version(),process.version);
    const ctx=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900}});
    const failures=[];
    ctx.on('request',r=>{ if(/^https?:/i.test(r.url())) failures.push('network'); });
    if (process.env.AXE_JS) await ctx.addInitScript({path:process.env.AXE_JS});
    const p=await ctx.newPage();
    p.setDefaultTimeout(4500);
    p.on('pageerror',e=>failures.push(e.message));
    const $=s=>p.locator(s),click=s=>$(s).click(),fill=(s,v)=>$(s).fill(v);
    const lang=()=>p.locator('html').getAttribute('lang');
    const fit=async()=>{
      const bad=await p.evaluate(()=>[...document.querySelectorAll('button,select,input,body')].filter(e=>
        e.clientWidth && (e.getBoundingClientRect().right>innerWidth+1 ||
        (e.tagName!=='INPUT' && e.scrollWidth>e.clientWidth+2))).map(e=>e.id||e.tagName));
      assert.deepEqual(bad,[]);
    };
    const shot=async name=>{
      await fit();
      if (process.env.SHOTS) await p.screenshot({path:path.join(process.env.SHOTS,name+'.png')});
      if (process.env.AXE_JS){
        const errors=await p.evaluate(async()=> (await window.axe.run()).violations.map(v=>[v.id,
          v.nodes.slice(0,3).map(n=>n.target+' '+n.failureSummary)]));
        console.log('axe',name,JSON.stringify(errors)); if(errors.length) failures.push(...errors);
      }
    };
    const download=async s=>{
      const wait=p.waitForEvent('download');
      await click(s);
      const d=await wait;
      return fs.readFileSync(await d.path(),'utf8');
    };
    const upload=async raw=>{
      const f=p.waitForEvent('filechooser');
      await click('#open');
      await (await f).setFiles({name:'book.json',mimeType:'application/json',buffer:Buffer.from(raw)});
    };
    await p.goto(url);
    assert.equal(await lang(),'en');
    assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),null);
    assert.equal(await $('.revision').count(),4);
    assert.ok(await $('del').count() && await $('ins').count());
    console.log((await $('header').ariaSnapshot()).slice(0,500));
    assert.ok(await $('#file').isHidden());
    await shot('en');
    await click('#diffAnswers');assert.ok(await $('.answer ins').count());
    await click('#diffAnswers');assert.equal(await $('.answer ins').count(),0);
    const sampleRaw=await download('#export');
    assert.equal(JSON.parse(sampleRaw).sample,true);
    await upload(sampleRaw);await $('#feedback').getByText('Notebook loaded.').waitFor();
    assert.equal(await $('.sample').innerText(),'Sample');
    await click('#zh'); await p.reload();assert.equal(await lang(),'zh-CN');
    await $('#en').focus();await p.keyboard.press('Enter');assert.equal(await lang(),'en');
    await p.evaluate(k=>localStorage.setItem(k,'bad'),key);await p.reload();
    assert.equal(await lang(),'en');
    await click('#case5');await click('#blind');
    assert.ok((await $('h1').innerText()).includes('Blind'));
    assert.equal(await $('.sample').innerText(),'Case 01');
    assert.equal(await $('.revision,select').count(),0);
    const first=await $('.blindAnswer .copy').first().innerText();
    const reason=first.startsWith('A pale')?'The opening draws attention to the glaze in the grooves.':'The first sentence identifies the bowl and dates it clearly.';
    await fill('#reason',reason);
    await click('#zh');await click('#en');
    assert.equal(await $('#reason').inputValue(),reason);
    assert.equal(await $('.blindAnswer .copy').first().innerText(),first);
    await click('#chooseA');
    assert.ok(await $('#reveal').isVisible());
    await shot('action');
    await click('#next');assert.equal(await $('.sample').innerText(),'Case 04');
    await click('#exit');await click('#case1');
    const voted=JSON.parse(await download('#export'));
    const c=voted.cases[0];
    assert.equal(c.answers.find(a=>a.version===c.votes[0].winner).text,first);
    assert.equal(c.votes[0].reason,reason);
    await click('#editB');await fill('#answer','Corrected version');
    p.once('dialog',dialog=>dialog.accept());await click('#save');
    assert.equal(JSON.parse(await download('#export')).cases[0].votes.length,0);
    await upload(JSON.stringify(voted));
    await p.waitForFunction(()=>!!document.querySelector('.verdict'));
    await click('#results');
    assert.ok((await $('#scores').innerText()).includes('3'));
    await click('#fresh');
    await fill('#title','我的展览');
    await fill('#titleVersion','原版');
    await fill('#prompt','写一条展签。');
    await click('#modalZh');
    assert.equal(await $('#prompt').inputValue(),'写一条展签。');
    await click('#save');
    assert.equal(await $('.revision').count(),1);
    await click('#blind');await $('#feedback.error').waitFor();
    await click('#add');
    await fill('#titleVersion','聚焦釉色');
    await fill('#prompt','写一条展签。先描述釉色，再介绍器形。');
    await click('#save');
    await click('#addCase');await fill('#input','一件青釉长颈瓶，口沿处的釉色略浅。');await click('#save');
    for (const [sel,text] of [['#editA','这是一件青釉长颈瓶。'],['#editB','青釉在口沿渐淡，细长的瓶颈向下过渡到圆肩。']]){
      await click(sel);await fill('#answer',text);await click('#save');
    }
    await click('#blind');await fill('#reason','内容清楚');await click('#tie');await click('#exit');
    await click('#details');await click('#freeze');await click('#publish');
    await click('#r1');await click('#details');await click('#restore');await fill('#titleVersion','恢复第一版');await click('#save');
    await click('#details');
    assert.equal(await download('#txt'),'写一条展签。');
    await click('#r2');await click('#compare');await shot('zh');
    await $('#target').selectOption('1');
    assert.equal(await $('#base').inputValue(),'2');
    await $('#base').selectOption('1');
    assert.equal(await $('#target').inputValue(),'2');
    const raw=await download('#export');
    const book=JSON.parse(raw);
    assert.equal(book.kept,2);assert.equal(book.revisions[2].source,1);
    assert.equal(book.cases[0].votes[0].winner,0);
    await click('#sample');
    await upload(raw);await $('#r3').waitFor();
    await p.waitForFunction(()=>document.querySelector('h1').textContent.includes('我的展览'));
    assert.deepEqual(JSON.parse(await download('#export')),book);
    const broken=structuredClone(book);broken.revisions[0].parent=2;
    await upload(JSON.stringify(broken));await $('#feedback.error').waitFor();
    assert.deepEqual(JSON.parse(await download('#export')),book);
    await upload('{');await $('#feedback.error').waitFor();
    await upload(JSON.stringify({...book,revisions:[book.revisions[0],book.revisions[0]]}));await $('#feedback.error').waitFor();
    await click('#add');await fill('#titleVersion',' ');await click('#save');
    assert.ok(await $('#formError').innerText());await p.keyboard.press('Escape');
    await click('#addCase');await fill('#input','<img src="x" onerror="alert(1)">'+'w'.repeat(450));await click('#save');
    assert.equal(await $('main img').count(),0);
    p.once('dialog',dialog=>dialog.dismiss());await click('#sample');
    assert.equal(await $('.revision').count(),3);
    await download('#export');
    await click('#sample');
    for (const width of [960,1280,1440]){
      await p.setViewportSize({width,height:900});
      for (const id of ['#en','#zh']) {
        await click(id);await fit();await click('#details');await fit();await click('#results');await fit();await click('#compare');
      }
    }
    for (const zoom of [1.25,2]){
      await p.evaluate(z=>document.documentElement.style.zoom=z,zoom);
      await fit();await click('#blind');await fit();await click('#exit');
      await p.evaluate(()=>document.documentElement.style.zoom='');
      await p.setViewportSize({width:Math.floor(1440/zoom),height:Math.floor(900/zoom)});
      await fit();await click('#en');await fit();await p.setViewportSize({width:1440,height:900});
    }
    await click('#help');await p.keyboard.press('Escape');assert.equal(await $('dialog[open]').count(),0);
    await ctx.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked');}}));
    await p.reload();assert.equal(await lang(),'en');await click('#zh');assert.equal(await lang(),'zh-CN');
    await click('#en');await p.reload();assert.equal(await lang(),'en');
    assert.deepEqual(failures,[]);
    console.log('PASS offline, keyboard, locales, round-trip, guard, recovery, blind review, widths 960/1280/1440, CSS zoom and scaled viewports 125/200%');
  } finally { await browser.close(); }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
