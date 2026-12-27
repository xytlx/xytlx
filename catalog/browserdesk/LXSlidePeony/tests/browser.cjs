const {chromium}=require('playwright');
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const {pathToFileURL}=require('node:url');
const file=path.resolve(process.argv[2]||'LXSlidePeony.html');
const channel=process.argv[3]||'chrome', shots=process.env.SHOTS;
const data='title,date,duration,views,url\n"One, second",2025-06-08,13:00,3.2K,https://sample.test/a\n雪原,2024年1月1日,3:09,74万,https://sample.test/b\n<em>x</em>,,LIVE,0,\nremoved,,,,javascript:alert(1)';
async function run() {
  assert.ok(fs.existsSync(file),'Build the offline page first');
  const profile=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'peony-file-'));
  const errors=[], requests=[], ctx=await chromium.launchPersistentContext(profile,{
    channel,headless:true,offline:true,locale:'zh-CN',viewport:{width:1440,height:900}
  });
  console.log(channel,ctx.browser().version());
  await ctx.route(/^https?:/,async r=>{requests.push(r.request().url()); await r.abort();});
  ctx.setDefaultTimeout(20000);
  const p=await ctx.newPage();
  p.on('pageerror',e=>errors.push(e.message));
  const title=()=>p.locator('.row .name').allTextContents(), lang=()=>p.getAttribute('html','lang');
  const click=s=>p.locator(s).first().click(), fill=(s,t)=>p.fill(s,t);
  const axe=process.env.AXE_JS||process.env.TRACE_AXE;
  async function audit() {
    if (!axe) return;
    await p.addScriptTag({path:axe});
    const issues=await p.evaluate(async()=>(await window.axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,2).map(n=>[n.target,n.failureSummary])]));
    assert.deepEqual(issues,[]);
  }
  async function paste(text) {
    await click('#import');
    await fill('#paste',text);
    await click('#load');
  }
  try {
    await p.goto(pathToFileURL(file).href);
    await p.waitForSelector('body[data-ready]');
    assert.equal(await lang(),'en');
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    assert.match(await p.title(),/LXSlidePeony/);
    assert.ok((await title()).length>=8);
    await p.keyboard.press('Tab');
    assert.ok(await p.evaluate(()=>document.activeElement.tagName==='BUTTON'));
    await p.keyboard.press('Shift+Tab');
    if (shots) await p.screenshot({path:path.join(shots,'en.png')});
    await audit();
    await p.locator('#guide').focus();
    await p.keyboard.press('Enter');
    assert.ok(await p.isVisible('#help[open]'));
    await p.keyboard.press('Escape');
    await click('#sample');
    await click('#duration');
    await p.mouse.move(0,0);
    await click('#zh');
    assert.equal(await lang(),'zh-CN');
    if (shots) await p.screenshot({path:path.join(shots,'zh.png')});
    await audit();
    for (const width of [960,1280,1440]) for (const z of [1,1.25,2]) {
      await p.setViewportSize({width,height:900});
      await p.evaluate(z=>document.documentElement.style.zoom=z,z);
      for (const l of ['en','zh']) {
        await click('#'+l);
        const result=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
        assert.ok(result[0]<=result[1]+2,JSON.stringify({width,z,l,result}));
        await p.locator('.row .pick').first().focus();
        assert.ok(await p.locator('.row .pick').first().evaluate(e=>e===document.activeElement));
      }
    }
    // Reduced desktop viewport also exercises breakpoints at high effective zoom.
    await p.evaluate(()=>document.documentElement.style.zoom='1');
    for(const width of [480,640,720,768,1024,1152]) {
      await p.setViewportSize({width,height:570});
      for(const l of ['en','zh']){
        await click('#'+l);
        assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'effective width '+width);
        await click('.row .name');
        assert.ok(await p.evaluate(()=>document.querySelector('dialog[open]').scrollWidth<=document.querySelector('dialog[open]').clientWidth+1));
        await p.keyboard.press('Escape');
      }
    }
    await p.setViewportSize({width:1440,height:900});
    await p.reload();
    assert.equal(await lang(),'zh-CN');
    await click('#en');
    await paste('title\n"oops');
    assert.ok(await p.isVisible('#inputError'));
    await audit();
    await fill('#paste',data);
    await click('#load');
    assert.deepEqual(await title(),['One, second','雪原','<em>x</em>']);
    assert.ok(await p.innerText('#notice').then(t=>t.includes('1')));
    assert.equal(await p.locator('.row em').count(),0);
    await click('#views');
    assert.equal((await title())[0],'雪原');
    await click('#duration');
    assert.equal((await title()).at(-1),'<em>x</em>');
    await fill('#search','雪');
    await click('#zh');
    assert.deepEqual(await title(),['雪原']);
    await click('#en');
    await fill('#search','');
    await p.selectOption('#length','short');
    assert.deepEqual(await title(),['雪原']);
    await p.selectOption('#length','all');
    await click('#reset');
    await click('.row .name');
    await audit();
    await fill('#f-title','Edited');
    await fill('#f-url','javascript:alert(2)');
    await click('#save');
    assert.ok(await p.isVisible('#editError'));
    await fill('#f-url','https://sample.test/a');
    await click('#editZh');
    assert.equal(await p.inputValue('#f-title'),'Edited');
    await click('#save');
    assert.equal((await title())[0],'Edited');
    await click('#en');
    await click('#addAll');
    assert.equal(await p.locator('.queued').count(),3);
    await click('.down');
    const q=()=>p.locator('.queued .qname').allTextContents();
    assert.deepEqual(await q(),['雪原','Edited','<em>x</em>']);
    await click('#match');
    assert.deepEqual(await q(),await title());
    await click('#undo');
    await click('.queued .qname');
    await fill('#position','3');
    await click('#save');
    assert.deepEqual(await q(),['Edited','<em>x</em>','雪原']);
    await click('#undo');
    await click('.remove');
    await click('#undo');
    assert.equal((await q()).length,3);
    await click('#sample');
    assert.ok(await p.isVisible('#replace[open]'));
    await p.keyboard.press('Escape');
    assert.equal((await q()).length,3);
    const download=p.waitForEvent('download');
    await click('#export');
    const bytes=fs.readFileSync(await (await download).path());
    assert.deepEqual(JSON.parse(bytes).map(t=>t.title),await q());
    await click('#import');
    await p.setInputFiles('#file',{name:'watch.json',mimeType:'application/json',buffer:bytes});
    await p.waitForFunction(()=>document.querySelector('#paste').value.startsWith('['));
    await click('#load');
    if (await p.isVisible('#replace[open]')) await click('#confirm');
    assert.deepEqual(await title(),['雪原','Edited','<em>x</em>']);
    assert.equal(await p.evaluate(()=>localStorage.length),1);
    await p.evaluate(()=>localStorage.setItem(localStorage.key(0),'fr'));
    await p.reload();
    assert.equal(await lang(),'en');
    const blocked=await ctx.newPage();
    await blocked.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('disabled');}}));
    await blocked.goto(pathToFileURL(file).href);
    await blocked.click('#zh');
    assert.equal(await blocked.getAttribute('html','lang'),'zh-CN');
    await blocked.click('#views');
    assert.ok(await blocked.locator('.row').count()>=8);
    await p.goto(pathToFileURL(file).href);
    await paste('title,date,duration,views\n'+Array.from({length:220},(_,i)=>'Item '+i+',2026-01-01,1:00,'+i).join('\n'));
    await click('#addAll');
    await click('#views');
    await click('#match');
    assert.equal((await q())[0],'Item 219');
    assert.equal((await q()).length,220);
    await fill('#search','absent');
    assert.equal((await title()).length,0);
    await click('#reset');
    assert.equal((await title()).length,220);
    assert.deepEqual(errors,[]); assert.deepEqual(requests,[]);
    console.log('PASS offline, sample, keyboard, bilingual, preference, recovery, filter, edit, undo, download/re-import, 3 widths x 3 zoom x 2 locales'+(axe?', axe':''));
  } finally {await ctx.close();}
}
run().catch(e=>{console.error(e); process.exitCode=1;});