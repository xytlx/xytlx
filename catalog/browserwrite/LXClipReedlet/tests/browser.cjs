'use strict';
const {open,shot,audit,save,base,assert,path,fs}=require('./harness.cjs');
const {pathToFileURL}=require('node:url');
const {article,forbidden}=require('./fixture.cjs');
(async()=>{
  const file=path.resolve(process.argv[2]);
  assert.ok(fs.existsSync(file),'Single-file edition required');
  const {ctx,finish}=await open();
  try{
    const p=ctx.pages()[0];
    const click=id=>p.click('#'+id);
    const value=()=>p.inputValue('#md');
    const lang=()=>p.getAttribute('html','lang');
    const load=async()=>{await p.goto(pathToFileURL(file).href);await p.waitForSelector('body[data-ready]')};
    const reload=async()=>{await p.reload();await p.waitForSelector('body[data-ready]')};
    const ok=async()=>{assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1 && [...document.querySelectorAll('button:not([hidden])')].filter(b=>b.offsetWidth).every(b=>b.scrollWidth<=b.clientWidth+2)),'No page or button overflow')};
    await load();assert.equal(await lang(),'en');assert.match(await p.title(),/LXClipReedlet/);
    assert.ok((await value()).length>300);
    await shot(p,'en');await audit(p);
    for(const id of ['zh','en']){
      await p.focus('#'+id);await p.keyboard.press('Enter');
      assert.equal(await lang(),id==='en'?id:'zh-CN');
      for(const width of [960,1280,1440]){
        await p.setViewportSize({width,height:900});
        for(const zoom of [1,1.25,2]){
          await p.evaluate(z=>document.body.style.zoom=z,zoom);await ok();
        }
        await p.evaluate(()=>document.body.style.zoom='');
      }
    }
    await click('guide');await p.waitForSelector('#instructions[open]');await p.keyboard.press('Escape');
    await click('sample');await click('import');
    await p.fill('#input','<form><p>ignore</p></form>');await click('convert');
    await p.waitForSelector('#problem[data-key=empty]');
    assert.match(await p.innerText('#problem'),/readable|visible/i);
    await p.fill('#base',base);
    await p.fill('#input',article.replace('</article>',`<img src="https://never.test/image" alt="sand" onerror="alert(1)"><script>throw Error(1)</script><iframe src="https://never.test/frame"></iframe><style>@import url(https://never.test/x)</style><link rel=stylesheet href="https://never.test/sheet"><video src="https://never.test/v"></video></article>`));
    await click('convert');await p.waitForSelector('#importer',{state:'hidden'});
    const initial=await value();assert.doesNotMatch(initial,forbidden);
    for(const text of ['# Reading a tidal clock','## Along the quay','> A still','   - Check','| Hour |','```js','East pier','sand','https://harbor.test/gauge'])assert.ok(initial.includes(text),text+' in '+initial);
    assert.doesNotMatch(initial,/Bonus paragraph|never.test/);
    await click('trim');assert.match(await value(),/Bonus paragraph/);
    await click('trim');await click('source');assert.doesNotMatch(await value(),/notes\/day/);
    await click('source');await click('details');await p.fill('#title','潮位观测 · Tide');await click('apply');
    await p.focus('#md');await p.keyboard.press('Control+End');await p.keyboard.insertText('\n\n## 补记\n\n已复核。');
    const edited=await value();assert.match(edited,/^# 潮位/);
    await click('zh');assert.equal(await lang(),'zh-CN');assert.equal(await value(),edited);
    await click('preview');assert.match(await p.innerText('#proof'),/已复核/);
    await p.mouse.move(2,2);await shot(p,'zh');await audit(p);
    await click('edit');await click('sample');await p.waitForSelector('#protect[open]');await p.keyboard.press('Escape');
    assert.equal(await value(),edited);
    await click('copy');await p.waitForFunction(()=>/复制|Ctrl/.test(document.getElementById('status').textContent));
    await save(p);
    await reload();assert.equal(await lang(),'zh-CN');
    await p.evaluate(()=>localStorage.setItem('reedlet.lang','xx'));await reload();assert.equal(await lang(),'en');
    await click('import');
    await p.fill('#input','<p>Keep this draft</p>');await p.fill('#base','javascript:void(0)');await click('convert');
    assert.match(await p.innerText('#problem'),/HTTP/);
    await p.fill('#base','');
    await p.setInputFiles('#file',{name:'bad.html',mimeType:'text/html',buffer:Buffer.from([255,254,255])});
    await p.waitForFunction(()=>document.querySelector('#problem').textContent.includes('UTF'));
    await p.setInputFiles('#file',{name:'field.html',mimeType:'text/html',buffer:Buffer.from('<main><h1>访谈</h1><p>静水</p></main>')});
    await p.waitForFunction(()=>document.querySelector('#input').value.includes('静水'));
    await click('convert');await p.waitForSelector('#importer',{state:'hidden'});assert.match(await value(),/静水/);
    await save(p);await click('import');
    await p.locator('#input').evaluate(el=>{
      const dt=new DataTransfer();dt.setData('text/html','<p><em>Rich paste</em></p>');dt.setData('text/plain','fallback');
      el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}));
    });
    await click('convert');await p.waitForSelector('#importer',{state:'hidden'});assert.match(await value(),/\*Rich paste\*/);
    await save(p);
    await click('import');await p.fill('#input','<style>.cloak { display: none; }</style><p class="cloak">MASKED</p><p><a href="guide">Map</a></p>');
    await click('convert');await p.waitForSelector('#importer',{state:'hidden'});
    assert.doesNotMatch(await value(),/MASKED/);
    await click('details');await p.fill('#address',base);await click('apply');
    assert.match(await value(),/\[Map\]\(https:\/\/harbor.test\/notes\/guide\)/);
    await p.fill('#md','New draft');await click('source');await p.waitForSelector('#protect[open]');
    await click('cancel');assert.equal(await value(),'New draft');
    await p.fill('#md','');assert.equal(await p.isDisabled('#save'),true);
    await click('sample');await click('replace');assert.match(await value(),/fieldnotes/);
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('unavailable')}}));
    await reload();assert.equal(await lang(),'en');await click('zh');assert.equal(await lang(),'zh-CN');await save(p);
    finish();
  }finally{await ctx.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
