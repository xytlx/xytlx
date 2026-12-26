'use strict';
// Use a temporary Chromium profile. No existing profile or network is needed.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const file=path.resolve(process.argv[2]||'LXGrantGleam.html');
const channel=process.argv[3]||'msedge';
const source=(v, grant, body)=>[
  '// ==UserScript==','// @name Snow &amp; <img src=x>', '// @version '+v,
  '// @grant '+grant,'// @require https://example.invalid/lib.js',
  '// ==/UserScript==',body,...Array.from({length:22},(_,i)=>'// line '+i),'end '+v
].join('\n');
const a=source(1,'none','let value = "<b>";');
const b=source(2,'GM_getValue','let value = "&lt;b&gt;";');
const input=(name,text)=>({name,buffer:Buffer.from(text),mimeType:'text/plain'});
async function suite(){
  assert.ok(fs.existsSync(file),'Build the HTML before running the browser suite');
  const browser=await chromium.launch({channel,headless:true});
  console.log(channel,browser.version(),process.platform);
  const errors=[];
  try {
    const ctx=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900}});
    await ctx.route(/^https?:/,route=>{errors.push('network');return route.abort()});
    let p=await ctx.newPage();
    const el=id=>p.locator('#'+id);
    const click=id=>el(id).click();
    const lang=()=>p.locator('html').getAttribute('lang');
    const shot=async name=>{
      if(process.env.CAPTURE_DIR) await p.screenshot({path:path.join(process.env.CAPTURE_DIR,name+'.png')});
    };
    const open=async()=>{
      p.setDefaultTimeout(30000);
      p.on('filechooser',()=>console.log('File chooser opened'));
      p.on('pageerror',err=>errors.push(err.message));
      await p.goto(pathToFileURL(file).href);
      await el('open').waitFor();
    };
    async function axe(){
      if(!process.env.AXE_PATH)return;
      await p.evaluate(fs.readFileSync(process.env.AXE_PATH,'utf8'));
      const result=await p.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.length,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]));
      assert.deepEqual(result,[]);
    }
    await open();
    assert.equal(await lang(),'en');
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    assert.ok(await p.locator('#viewer .pair').count()>5);
    await shot('en');
    await click('filter');
    assert.equal(await p.locator('[data-key="name"]').count(),0);
    await click('filter');
    await click('fold');
    assert.equal(await p.locator('#viewer button.fold').count(),0);
    await click('fold');
    await axe();
    await p.locator('[data-key="grant"]').click();
    await el('detail').waitFor();
    await shot('action');
    await axe();
    assert.match(await el('values').textContent(),/GM_setValue/);
    await p.locator('#values button').first().click();
    assert.ok((await p.locator('#viewer .target').innerText()).includes('GM_getValue'));
    await click('zh');
    assert.equal(await lang(),'zh-CN');
    assert.equal(await p.locator('[data-key="grant"]').getAttribute('aria-pressed'),'true');
    await click('bodyOnly');
    await shot('zh');
    await el('line').fill('99999');
    await el('line').press('Enter');
    await el('error').waitFor();
    await el('line').fill('4');
    await el('line').press('Enter');
    await p.locator('#viewer .target').waitFor();
    assert.equal(await el('full').getAttribute('aria-pressed'),'true');
    await click('bodyOnly');
    await axe();
    await p.close();
    p=await ctx.newPage();
    await open();
    assert.equal(await lang(),'zh-CN');
    await click('en');
    await p.evaluate(()=>localStorage.setItem(localStorage.key(0),'invalid'));
    await p.reload();
    assert.equal(await lang(),'en');
    await click('help');
    await p.keyboard.press('Escape');
    await click('clear');
    await el('empty').waitFor();
    await axe();
    assert.ok(await el('export').isDisabled());
    await el('picker').setInputFiles([input('bad.js','')]);
    await el('error').waitFor();
    await el('picker').setInputFiles([input('too-big.js','x'.repeat(1048577))]);
    await p.getByText(/1 MiB/).first().waitFor();
    await click('clear');
    await el('open').focus();
    assert.equal(await p.evaluate(()=>document.activeElement.id),'open');
    const [choice]=await Promise.all([p.waitForEvent('filechooser'),el('open').press('Enter')]);
    await choice.setFiles(input('old.user.js',a));
    await p.getByText('old.user.js',{exact:true}).waitFor();
    await p.evaluate(text=>{
      const dt=new DataTransfer();
      dt.items.add(new File([text],'new.user.js',{type:'text/plain'}));
      document.querySelector('#right').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));
    },b);
    await p.getByText('new.user.js',{exact:true}).waitFor();
    assert.ok((await el('viewer').innerText()).includes('Snow &amp; <img src=x>'));
    assert.equal(await p.locator('#viewer img').count(),0);
    await click('swap');
    assert.equal(await el('leftName').textContent(),'new.user.js');
    await click('swap');
    await click('bodyOnly');
    await p.locator('#viewer .fold').first().click();
    await click('next');
    await click('prev');
    await el('line').fill('16');
    await el('line').press('Enter');
    await p.locator('#viewer .target').waitFor();
    await click('notes');
    await el('memo').fill('Compare 雪');
    await p.keyboard.press('Escape');
    await click('zh');
    assert.equal(await el('memo').inputValue(),'Compare 雪');
    assert.equal(await el('bodyOnly').getAttribute('aria-pressed'),'true');
    const cnDownload=p.waitForEvent('download');
    await click('export');
    const cn=fs.readFileSync(await (await cnDownload).path(),'utf8');
    assert.ok(cn.includes('审阅笔记')&&cn.includes('Compare 雪')&&cn.includes('不能证明脚本安全'));
    p.once('dialog',d=>d.dismiss());
    await click('clear');
    assert.equal(await el('memo').inputValue(),'Compare 雪');
    await click('en');
    const download=p.waitForEvent('download');
    await click('export');
    const record=await download;
    assert.ok(record.suggestedFilename().endsWith('.txt'));
    const text=fs.readFileSync(await record.path(),'utf8');
    for(const fragment of ['Compare 雪','- 7 | let','+ 7 | let','@require','&amp;'])assert.ok(text.includes(fragment),fragment);
    await el('picker').setInputFiles([input('broken.js','\0')]);
    await el('error').waitFor();
    assert.equal(await el('leftName').textContent(),'old.user.js');
    p.once('dialog',d=>d.accept());
    await el('picker').setInputFiles([input('a.js','const text = 1;'),input('b.js','// ==UserScript==\n// @grant none')]);
    await el('warning').waitFor();
    await axe();
    await p.evaluate(([a,b])=>{
      const dt=new DataTransfer();
      dt.items.add(new File([a],'x'.repeat(180)+'.user.js'));
      dt.items.add(new File([b],'second.user.js'));
      document.querySelector('main').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));
    },[a,b]);
    await p.getByText('second.user.js').waitFor();
    assert.equal(await el('leftName').textContent(),'x'.repeat(180)+'.user.js');
    await el('picker').setInputFiles([input('same-a.js',a),input('same-b.js',a)]);
    await p.getByText('same-b.js').waitFor();
    assert.ok(await el('next').isDisabled());
    await click('sample');
    for(const width of [960,1280,1440]){
      console.log('Checking desktop width',width);
      await p.setViewportSize({width,height:850});
      for(const zoom of [1,1.25,2]){
        await p.evaluate(z=>document.documentElement.style.zoom=z,zoom);
        for(const id of ['zh','en']){
          await click(id);
          const over=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
          assert.ok(over<=2,[width,zoom,id,over].join('/'));
          await el('next').click();
          await el('prev').click();
          const size=await el('viewer').boundingBox();
          assert.ok(size.height>=120&&size.width>=350,'usable comparison space');
          assert.ok(await p.evaluate(()=>document.querySelector('aside').getBoundingClientRect().height<=innerHeight),'accessible index height '+width+' '+zoom+' '+id);
        }
      }
    }
    assert.ok(await p.evaluate(()=>Object.keys(localStorage).every(k=>k==='LXGrantGleam.language')));
    console.log('Layout checks passed');
    await ctx.close();
    const blocked=await browser.newContext({offline:true});
    await blocked.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('unavailable')}}));
    p=await blocked.newPage();
    await open();
    assert.equal(await lang(),'en');
    await click('zh');
    assert.equal(await lang(),'zh-CN');
    await p.reload();
    assert.equal(await lang(),'en');
    assert.deepEqual(errors,[]);
    console.log('PASS offline comparison, language, keyboard, errors, report and layout',process.env.AXE_PATH?'with axe':'without axe');
  }finally{await browser.close()}
}
suite().catch(e=>{console.error(e);process.exitCode=1});
