'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const [html,channel='msedge']=process.argv.slice(2);
const shots=process.env.KYANITE_SHOTS, axe=process.env.KYANITE_AXE;

async function exercise(){
  const browser=await chromium.launch({channel,headless:true});
  const errors=[], external=[];
  try{
    console.log(channel,browser.version());
    const ctx=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:980}});
    const p=await ctx.newPage();
    p.setDefaultTimeout(4000);
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',r=>{if(/^https?:/.test(r.url()))external.push(r.url());});
    await p.goto(pathToFileURL(path.resolve(html)).href);
    const el=id=>p.locator('#'+id);
    const click=id=>el(id).click();
    const source=()=>el('source').inputValue();
    const lang=()=>p.locator('html').getAttribute('lang');
    const wait=()=>p.waitForFunction(()=>document.querySelector('main')?.getAttribute('aria-busy')==='false');
    async function shot(name){
      if(!shots) return;
      await p.mouse.move(2,2);
      await p.screenshot({path:path.join(shots,name+'.png'),animations:'disabled'});
    }
    async function audit(){
      if(!axe)return;
      if(!await p.evaluate(()=>!!window.axe)) await p.evaluate(fs.readFileSync(axe,'utf8'));
      const violations=await p.evaluate(async()=> (await window.axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>[n.target,n.failureSummary])]));
      assert.deepEqual(violations,[]);
    }
    assert.equal(await lang(),'en');
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    assert.match(await p.title(),/LXEscapeKyanite/);
    await wait();
    await shot('en');
    assert.ok((await el('tree').locator('button').count())>=4);
    assert.match(await el('details').innerText(),/U\+005C/);
    await audit();
    assert.ok(await el('expected').evaluate(e=>e.scrollHeight<=e.clientHeight+1),'two-line target is visible');
    assert.ok(await el('track').evaluate(e=>[...e.children].every(b=>b.querySelector('span').clientWidth>=b.clientWidth-3)),'tracks fill the column');
    const tree=await p.locator('main').ariaSnapshot();
    assert.match(tree,/textbox "JSON input"/);
    await el('examples').selectOption('unicode');
    await click('review');
    assert.equal(await p.locator('#before mark').textContent(),'\\\\u84DD');
    assert.equal(await p.locator('#after mark').textContent(),'蓝');
    await shot('action');
    await audit();
    await click('cancel');
    await el('examples').selectOption('hangul');
    const fixture=await source();
    await click('zh');
    assert.equal(await lang(),'zh-CN');
    assert.equal(await source(),fixture);
    await shot('zh');
    await audit();
    const reopened=await ctx.newPage();
    await reopened.goto(p.url());
    assert.equal(await reopened.locator('html').getAttribute('lang'),'zh-CN');
    await reopened.close();
    await p.reload();
    assert.equal(await lang(),'zh-CN');
    await click('en');
    await p.reload();
    assert.equal(await lang(),'en');
    await p.evaluate(()=>localStorage.setItem(localStorage.key(0),'invalid'));
    await p.reload();
    assert.equal(await lang(),'en');
    await click('guide');
    await p.keyboard.press('Escape');
    assert.ok(!await el('help').isVisible());
    await click('clear');
    assert.equal(await source(),'');
    assert.ok(await el('save').isDisabled());
    for(const doc of ['{"a":"\\z"}','{"a":[','"\\uD800"']){
      await el('source').fill(doc);
      await wait();
      assert.ok(await el('error').isVisible());
      assert.ok(await el('save').isDisabled());
      assert.equal(await source(),doc);
    }
    await audit();
    const s='{\n "p":"C:\\\\new", "m":"A\\\\nB\\\\t中🚀", "x":"<img src=x>"\n}';
    await el('source').fill(s);
    await wait();
    assert.ok(!await el('error').isVisible());
    assert.equal(await p.locator('img[src=x]').count(),0);
    await el('tree').locator('button').nth(1).click();
    await el('expected').fill('A\nB\t中🚀');
    await wait();
    await p.keyboard.press('Alt+ArrowRight');
    assert.ok(await p.locator('#track button:focus').count());
    await p.keyboard.press('Alt+Home');
    await click('locate');
    const selected=await el('source').evaluate(e=>e.value.slice(e.selectionStart,e.selectionEnd));
    assert.equal(selected,'\\\\');
    await click('review');
    await click('zh');
    assert.equal(await el('expected').inputValue(),'A\nB\t中🚀');
    assert.equal(await source(),s);
    await click('confirm');
    const repaired=s.replace('\\\\nB','\\nB');
    assert.equal(await source(),repaired);
    const download=p.waitForEvent('download');
    await click('save');
    assert.equal(fs.readFileSync(await (await download).path(),'utf8'),repaired);
    await click('undo');
    assert.equal(await source(),s);
    await el('options').selectOption('1');
    await click('review');
    await click('confirm');
    assert.equal(await source(),s.replace('\\\\t中','\\t中'));
    await click('review');
    await click('confirm');
    assert.equal(await source(),repaired.replace('\\\\t中','\\t中'));
    await click('undo');
    await click('undo');
    assert.equal(await source(),s);
    await click('clear');
    await click('keep');
    assert.equal(await source(),s);
    await el('examples').selectOption('hangul');
    await click('discard');
    assert.equal(await source(),fixture);
    await click('locate');
    assert.equal(await el('source').evaluate(e=>e.value.slice(e.selectionStart,e.selectionEnd)),'\\uB3C5');
    assert.ok(!await el('review').isVisible());
    await el('examples').selectOption('path');
    assert.equal(await el('expected').inputValue(),'C:\\notes\\today');
    assert.ok(await el('next').isDisabled());
    const original=await source();
    await click('review');
    await click('cancel');
    assert.equal(await source(),original);
    await el('examples').selectOption('hangul');
    const widths=[960,1280,1440];
    const cdp=await ctx.newCDPSession(p);
    for(const language of ['zh','en']){
      await click(language);
      for(const width of widths) for(const scale of [1,1.25,2]){
        // Emulate desktop zoom reflow with the equivalent CSS viewport.
        await cdp.send('Emulation.setDeviceMetricsOverride',{
          width:Math.floor(width/scale),height:Math.floor(900/scale),deviceScaleFactor:scale,mobile:false
        });
        assert.equal(await p.evaluate(()=>devicePixelRatio),scale);
        const result=await p.evaluate(()=>({
          page:document.documentElement.scrollWidth-innerWidth,
          clipped:[...document.querySelectorAll('button:not(.node),h1,h2,label')].filter(e=>
            e.clientWidth && e.scrollWidth>e.clientWidth+2).map(e=>e.outerHTML.slice(0,100))
        }));
        assert.deepEqual(result,{page:0,clipped:[]},JSON.stringify({width,scale,result}));
      }
    }
    await cdp.send('Emulation.clearDeviceMetricsOverride');
    await cdp.detach();
    await p.setViewportSize({width:1280,height:800});
    await el('source').fill('{"'+ '🧪'.repeat(450)+'":"'+ '字'.repeat(2000)+'"}');
    await wait();
    await el('expected').fill('a'.repeat(2000));
    await wait();
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await el('expected').press('Alt+Home');
    await p.keyboard.press('End');
    await click('locate');
    assert.equal(await el('source').evaluate(e=>e.selectionEnd-e.selectionStart),1);
    assert.equal(await el('source').evaluate(e=>e.value.slice(e.selectionStart,e.selectionEnd)),'字');
    await el('source').fill('{"v":"🚀"}');
    await wait();
    await el('expected').fill('🚀中');
    await click('locate');
    assert.deepEqual(await el('source').evaluate(e=>[e.selectionStart,e.selectionEnd]),[8,8]);
    await el('source').fill('{"msg":"\\\\uD83D\\\\uDE80"}');
    await wait();
    await click('review');
    await click('confirm');
    assert.equal(await source(),'{"msg":"🚀"}');
    await el('source').fill(JSON.stringify('A\\nB\\nC'));
    await wait();
    await el('options').selectOption('1');
    await click('review');
    assert.equal(await p.locator('#before mark').evaluate(m=>m.previousSibling.textContent),'"A\\\\nB');
    await click('confirm');
    assert.equal(await source(),JSON.stringify('A\\nB\nC'));
    await el('source').fill('"'+ 'x'.repeat(32769)+'"');
    await wait();
    assert.ok(await el('save').isDisabled());
    await ctx.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked');}}));
    await p.reload();
    assert.equal(await lang(),'en');
    await click('zh');
    assert.equal(await lang(),'zh-CN');
    await p.reload();
    assert.equal(await lang(),'en');
    assert.deepEqual(errors,[]);
    assert.deepEqual(external,[]);
    console.log('PASS offline, examples, errors, keyboard, selection, review, export, undo, protection, languages, zoom reflow (18), limits'+(axe?', axe (4)':''));
  } finally{await browser.close();}
}
exercise().catch(e=>{console.error(e);process.exitCode=1;});
