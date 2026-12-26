const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
async function nativeZoom(){
  // Use the bundled extension in a separate temporary profile exclusively as a
  // test driver for Chromium's native zoom. The primary file test has no extension.
  const ctx=await chromium.launchPersistentContext('',{channel,offline:true,headless:true,
    ignoreDefaultArgs:['--disable-extensions'],args:['--enable-extensions','--enable-unsafe-extension-debugging']});
  try{
    const cdp=await ctx.browser().newBrowserCDPSession();
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:path.resolve(__dirname,'../extension')});
    const worker=ctx.serviceWorkers().find(w=>w.url().includes(id))||await ctx.waitForEvent('serviceworker',{timeout:6000});
    const page=ctx.pages()[0];
    await ctx.route('https://zoom.invalid/**',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:fs.readFileSync(file)}));
    await page.goto('https://zoom.invalid/');
    page.setDefaultTimeout(5000);
    await page.locator('#query').waitFor();
    for(const zoom of [1.25,2]){
      const actual=await worker.evaluate(async z=>{
        const [t]=await chrome.tabs.query({active:true,lastFocusedWindow:true});
        await chrome.tabs.setZoom(t.id,z);return chrome.tabs.getZoom(t.id);
      },zoom);
      assert.ok(Math.abs(actual-zoom)<.01);
      for(const width of [960,1280,1440]){
        await page.setViewportSize({width,height:900});
        await page.waitForFunction(({width,zoom})=>Math.abs(innerWidth-width/zoom)<3,{width,zoom});
        for(const k of ['#zh','#en']){
          await page.locator(k).click();
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
          await page.locator('#new').click();
          assert.ok(await page.locator('#editor').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
          await page.keyboard.press('Escape');
        }
      }
      console.log('PASS Chromium tab zoom',actual);
    }
  }finally{await ctx.close()}
}
const file = path.resolve(process.argv[2]||'LXTabCorsage.html');
const channel = process.argv[3]||'chrome';
const snap = process.env.SHOTS;
async function run(){
  assert.ok(fs.existsSync(file),'offline artifact required');
  const b = await chromium.launch({channel,headless:true});
  console.log(channel,b.version());
  try{
    const ctx=await b.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900}});
    const p=await ctx.newPage(),errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    p.setDefaultTimeout(4500);
    const loc=s=>p.locator(s), click=s=>loc(s).click(), key=s=>p.keyboard.press(s);
    const lang=()=>loc('html').getAttribute('lang');
    const input=loc('#query');
    const status=()=>loc('#status').textContent();
    async function shot(name){
      if(snap) await p.screenshot({path:path.join(snap,name+'.png')});
    }
    async function axe(){
      const source=process.env.AXE_PATH||process.env.AXE_JS;
      if(!source)return;
      await p.addScriptTag({path:source});
      const violations=await p.evaluate(async()=>(await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]));
      assert.deepEqual(violations,[]);
      console.log('axe',await lang(),'clear');
    }
    await p.goto(pathToFileURL(file).href);
    await input.waitFor();
    assert.equal(await lang(),'en');
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    assert.ok(await loc('.row').count()>=4);
    await shot('en');await axe();
    assert.match(await loc('main').ariaSnapshot(),/button "Group 1, Jump to Research/);
    await input.fill('xyz-no-match');await key('Enter');
    assert.equal(await loc('.row').count(),0);
    await key('Escape');
    await key('ArrowDown');await key('Enter');
    assert.match(await status(),/Jumped/);
    await input.fill('Rese'); await key('F2');
    await loc('#name').fill('Studio <x> 研究');
    await click('[value="pink"]');
    await key('Escape');await key('F2');
    await loc('#name').fill('Studio <x> 研究');
    await click('[value="pink"]'); await click('#save');
    assert.ok(await p.getByText('Studio <x> 研究',{exact:true}).count());
    assert.equal(await loc('x').count(),0);
    await click('#undo');
    await input.fill('Rese');await click('#zh');
    assert.equal(await input.inputValue(),'Rese');assert.equal(await lang(),'zh-CN');
    await key('Alt+Shift+g');await key('Escape');await input.fill('');
    await click('#new');await loc('#name').fill('调研 01');
    await click('[value="green"]');
    await click('#editor .flip');assert.equal(await lang(),'en');assert.equal(await loc('#name').inputValue(),'调研 01');
    assert.equal(await loc('#swatches :checked').inputValue(),'green');
    await click('#editor .flip');assert.equal(await lang(),'zh-CN');
    await shot('zh');await axe();
    await click('#save');assert.ok((await status()).includes('调研 01'));
    await click('#undo');
    const initial=await loc('.row').count();
    await input.fill('Design');await key('Shift+Enter');
    assert.match(await status(),/加入|移入/);
    await click('#undo');assert.match(await status(),/撤销/);
    await click('#en');assert.equal(await lang(),'en');
    await input.fill('Res');await key('Home');await key('ArrowLeft');assert.match(await status(),/Collapsed/);
    await key('End');await key('ArrowRight');assert.match(await status(),/Expanded/);
    await key('Escape');
    const check=loc('#samples input:not(:disabled)').first();
    const picked=await check.isChecked();
    await check.click();assert.equal(await check.isChecked(),!picked);await check.click();
    await click('#help');await loc('#guide[open]').waitFor();await key('Escape');
    const [d]=await Promise.all([p.waitForEvent('download'),click('#export')]);
    const data=fs.readFileSync(await d.path());
    assert.ok(JSON.parse(data).groups.length===initial);
    const upload=(data)=>loc('#file').setInputFiles({name:'sample.json',mimeType:'application/json',buffer:data});
    await upload(Buffer.from('{}'));
    await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('Invalid'));
    assert.equal(await loc('.row').count(),initial);
    await upload(data);
    await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('Imported'));
    const big=JSON.parse(data);big.groups[0].title='W'.repeat(80);
    await upload(Buffer.from(JSON.stringify(big)));
    await p.waitForFunction(()=>document.body.innerText.includes('WWWW'));
    for (let width of [960,1280,1440]) for(let zoom of [1,1.25,2]){
      await p.setViewportSize({width,height:900});
      await p.evaluate(z=>document.body.style.zoom=z,zoom);
      for(const s of ['#en','#zh']){
        await click(s);
        assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+'@'+zoom+' '+s);
        await input.focus();await key('ArrowDown');await key('F2');
        await loc('#editor[open]').waitFor();await key('Escape');
      }
    }
    await p.reload();await input.waitFor();assert.equal(await lang(),'zh-CN');
    await p.evaluate(()=>localStorage.setItem('LXTabCorsage.lang','fr'));
    await p.reload();await input.waitFor();assert.equal(await lang(),'en');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('denied')}}));
    await p.reload();await input.waitFor();await click('#zh');
    assert.equal(await lang(),'zh-CN');await click('#en');assert.equal(await lang(),'en');
    await click('#new');await loc('#name').fill('  ');await click('#save');
    assert.ok(await loc('#editor[open]').count());await key('Escape');
    assert.deepEqual(errors,[]);
    console.log('PASS practice, keyboard, dialog, downloads, invalid import, languages, zoom, denied storage');
  }finally{await b.close()}
}
(async()=>{await run();await nativeZoom()})().catch(e=>{console.error(e);process.exitCode=1});
