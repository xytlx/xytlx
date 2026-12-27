'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const channel=process.argv[3]||'chrome';
const file=path.resolve(process.argv[2]||'LXDraftChicory.html');
const shots=process.env.STUDIO_SHOTS;
const pref='LXDraftChicory.language';
async function run(){
  assert.ok(fs.existsSync(file),'standalone HTML');
  const browser=await chromium.launch({channel,headless:true});
  console.log(channel,browser.version());
  try {
    const c=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900}});
    const p=await c.newPage(), errors=[], requests=[];
    p.setDefaultTimeout(5000);
    p.on('request',r=>{if(/^https?:/.test(r.url())) requests.push(r.url())});
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    const get=id=>p.locator('#'+id);
    const click=id=>get(id).click();
    const lang=()=>p.locator('html').getAttribute('lang');
    const capture=async name=>{if(shots) await p.screenshot({path:path.join(shots,name+'.png')})};
    async function audit(){
      if(!process.env.STUDIO_AXE)return;
      const axe=fs.readFileSync(process.env.STUDIO_AXE,'utf8');
      await p.evaluate(axe);
      const failures=await p.evaluate(async()=> (await window.axe.run()).violations.map(v=>[v.id,...v.nodes.map(n=>n.target)]));
      assert.deepEqual(failures,[]);
    }
    await p.goto(pathToFileURL(file).href);
    assert.equal(await lang(),'en');
    assert.match(await p.title(),/LXDraftChicory/);
    assert.equal(await p.evaluate(k=>localStorage.getItem(k),pref),null);
    assert.ok((await get('source').inputValue()).startsWith('# '));
    const tree=await p.locator('body').ariaSnapshot();
    assert.match(tree,/textbox "Markdown"/);assert.match(tree,/button "Copy post"/);
    if(shots) fs.writeFileSync(path.join(shots,'accessibility.txt'),tree);
    await capture('en');
    await audit();
    await click('guide');assert.ok(await p.locator('dialog[open]').isVisible());
    await p.keyboard.press('Escape');
    await click('install');assert.equal(await p.locator('.step').count(),4);
    await p.keyboard.press('Escape');
    await click('practice');
    await get('sandbox').fill('Try OLD now');
    await get('sandbox').evaluate(el=>el.setSelectionRange(4,7));
    await click('tryInsert');assert.match(await get('sandbox').inputValue(),/^Try The Sunday sketch walk/);
    await click('tryUndo');assert.equal(await get('sandbox').inputValue(),'Try OLD now');
    await p.keyboard.press('Escape');
    await click('clear');
    assert.equal(await get('source').inputValue(),'');
    assert.ok(await get('copy').isDisabled());
    await click('sample');
    await click('end');await click('plain');
    assert.match(await get('result').innerText(),/\[1\]/);
    const input='# A new draft\n\n**Hello** <img src=x>\n\n[Here](https://example.org)\n\n'+'你👩🏿‍🚀'.repeat(48);
    await get('source').fill(input);
    await get('limit').fill('48');
    await click('next');
    const prior=await get('result').innerText();
    await get('zh').focus(); await p.keyboard.press('Enter');
    assert.equal(await lang(),'zh-CN');
    assert.equal(await get('source').inputValue(),input);
    assert.equal(await get('result').innerText(),prior);
    assert.equal(await get('result').locator('img').count(),0);
    await click('clear');await click('cancel');
    assert.equal(await get('source').inputValue(),input);
    const download=p.waitForEvent('download');
    await click('save');
    const output=fs.readFileSync(await (await download).path(),'utf8');
    assert.match(output,/Hello <img src=x>/);assert.match(output,/\n---\n/);
    await get('limit').fill('0');assert.ok(await get('save').isDisabled());
    await get('limit').fill('5');await get('source').fill('`long code`');
    assert.equal(await get('copy').isDisabled(),true);
    await get('source').fill('test');
    assert.ok(await get('copy').isEnabled());
    await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{async writeText(value){window.copied=value}}}));
    await click('copy');assert.equal(await p.evaluate(()=>window.copied),'test');
    await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:null}));
    await click('copy');assert.equal(await p.evaluate(()=>getSelection().toString()),'test');
    assert.equal(await get('copy').innerText(),'复制本帖');
    await click('sample');await click('confirm');
    await get('limit').fill('125');
    await click('plain');
    assert.equal(await get('copy').innerText(),'复制本帖');
    await capture('zh');await audit();
    for(const width of [960,1280,1440])for(const zoom of [1,1.25,2]){
      await p.setViewportSize({width,height:900});
      await p.evaluate(z=>document.documentElement.style.zoom=z,zoom);
      for(const l of ['en','zh']){
        await click(l);
        assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' / '+zoom);
        assert.ok(await get('source').isVisible());
      }
    }
    await p.reload(); assert.equal(await lang(),'zh-CN');
    await click('en');await p.reload();assert.equal(await lang(),'en');
    await p.evaluate(k=>localStorage.setItem(k,'bad'),pref);
    await p.reload();assert.equal(await lang(),'en');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('denied')}}));
    await p.reload();await click('zh');assert.equal(await lang(),'zh-CN');
    await click('en');await click('read');
    await get('source').fill('a'.repeat(30001));assert.ok(await get('save').isDisabled());
    await get('source').fill('sample');assert.ok(await get('save').isEnabled());
    await get('source').selectText();await click('bold');assert.equal(await get('source').inputValue(),'**sample**');
    for(const id of ['head','quote','list','code','link']){
      await get('source').fill('word');await get('source').selectText();await click(id);
      assert.ok((await get('source').inputValue()).length>4);
    }
    assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
    console.log('PASS file, preference, keyboard, sample, confirmation, split, export, bounds, no requests, layout 3×3×2, axe='+!!process.env.STUDIO_AXE);
  } finally { await browser.close(); }
}
run().catch(e=>{console.error(e);process.exitCode=1});
