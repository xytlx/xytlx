const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path');
const {pathToFileURL}=require('node:url');
const [, , target, channel='msedge']=process.argv;
const capture=process.env.CAPTURE_DIR;
(async()=>{
  assert.ok(fs.existsSync(target),'Offline build required');
  const browser=await chromium.launch({channel,headless:true});
  try{
    console.log(channel,browser.version());
    const ctx=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900}});
    const requests=[], errors=[];
    await ctx.route(/^https?:/,r=>{requests.push(r.request().url());return r.abort()});
    const p=await ctx.newPage(), q=s=>p.locator(s);
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(5000);
    const url=pathToFileURL(target).href;
    const lang=()=>q('html').getAttribute('lang');
    const check=async label=>{
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1 &&
        [...document.querySelectorAll('button,select,.caption,.item')].every(e=>
          !e.clientWidth||e.scrollWidth<=e.clientWidth+2)), 'Overflow '+label);
      if(process.env.AXE_PATH){
        if(!await p.evaluate(()=>!!window.axe))await p.evaluate(fs.readFileSync(process.env.AXE_PATH,'utf8'));
        const violations=await p.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]));
        assert.deepEqual(violations,[],label+' axe '+JSON.stringify(violations));
      }
    };
    const shot=async name=>{if(capture)await p.screenshot({path:path.join(capture,name+'.png')})};
    await p.goto(url);
    assert.equal(await lang(),'en');
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    assert.ok(await q('.item').count()>=5);
    await check('English'); await shot('en');
    await q('#mode').selectOption('any');
    assert.ok(await q('.reveal').count()>=2);
    await q('#zh').focus(); await p.keyboard.press('Enter');
    assert.equal(await lang(),'zh-CN');
    assert.equal(await q('#mode').inputValue(),'any');
    await check('Chinese'); await shot('zh');
    await q('.reveal').first().click(); assert.ok(await q('.reveal').count()>=1);
    await q('#mode').selectOption('off');
    await q('[data-filter="missing"]').click();
    assert.ok(await q('.item').count()>0);
    assert.equal(await q('.item:not([data-kind="missing"])').count(),0);
    await q('#sample').click();
    await q('#guide').click(); await q('#help[open]').waitFor(); await p.keyboard.press('Escape');
    await p.reload(); assert.equal(await lang(),'zh-CN');
    await q('#en').click(); await q('#import').click();
    await check('input dialog');
    const run=async s=>{await q('#draft').fill(s); await q('#scan').click()};
    await run('');
    await q('#problem:not(:empty)').waitFor();
    await run('[bad');
    await q('#problem:not(:empty)').waitFor(); assert.equal(await q('#draft').inputValue(),'[bad');
    await q('#dismiss').click(); await q('#zh').click(); await q('#import').click();
    assert.equal(await q('#draft').inputValue(),'[bad');
    const html='<article><img src="https://offline.invalid/a" onerror="window.bad=1" alt="灯 &amp; A" aria-describedby="note"><img><p id="note">A lake</p></article>'+
      '<article><img alt=""><img role="none"></article><script>window.bad=2</script><iframe src="https://offline.invalid/"></iframe>';
    await run(html); await q('#editor').waitFor({state:'hidden'});
    assert.equal(await q('.item').count(),4);
    assert.match(await q('#feed').innerText(),/灯 & A/); assert.match(await q('#feed').innerText(),/A lake/);
    assert.equal(await p.evaluate(()=>window.bad),undefined);
    await q('#mode').selectOption('all'); assert.equal(await q('.reveal').count(),1);
    await q('#mode').selectOption('any'); assert.equal(await q('.reveal').count(),2);
    await q('#en').click(); assert.equal(await q('.reveal').count(),2);
    await q('#sample').click(); await q('#import').click(); assert.equal(await q('#draft').inputValue(),html);
    p.once('dialog',alert=>alert.dismiss());
    await q('#file').setInputFiles({name:'lost.txt',mimeType:'text/plain',buffer:Buffer.from('replaced')});
    assert.equal(await q('#draft').inputValue(),html);
    await q('#draft').fill('');
    await q('#file').setInputFiles({name:'test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify([{alt:'w'.repeat(300)},{role:'presentation'}]))});
    await p.waitForFunction(()=>document.querySelector('#draft').value.includes('www'));
    await q('#scan').click(); await q('#editor').waitFor({state:'hidden'});
    assert.equal(await q('.item').count(),2);
    await q('#import').click(); await run('<p>no images</p>');
    await q('#editor').waitFor({state:'hidden'}); assert.equal(await q('.item').count(),0);
    await q('#import').click();
    await run('<article><div role="img"></div></article>');
    await q('#editor').waitFor({state:'hidden'});
    assert.equal(await q('.item.unknown').count(),1,'Role-only image has no confirmed name');
    await q('#sample').click();
    for(const [width,scale] of [[960,1],[1280,1],[1440,1],[1280,1.25],[1440,2],[960,2]]){
      await p.setViewportSize({width:Math.floor(width/scale),height:Math.floor(900/scale)});
      for(const id of ['en','zh']){
        await q('#'+id).click(); await check(width+' / '+scale+' '+id);
      }
    }
    await p.evaluate(()=>localStorage.setItem('LXAltBracken.lang','invalid'));
    await p.reload(); assert.equal(await lang(),'en');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}}));
    await p.reload(); await q('#zh').click(); assert.equal(await lang(),'zh-CN');
    await q('#import').click(); await run('[{"alt":"valid"}]');
    await q('#editor').waitFor({state:'hidden'}); assert.match(await q('#feed').innerText(),/valid/);
    assert.deepEqual(requests,[]); assert.deepEqual(errors,[]);
    console.log('PASS offline, input, filters, languages, keyboard, storage, layouts, zero external requests',process.env.AXE_PATH?'axe enabled':'');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
