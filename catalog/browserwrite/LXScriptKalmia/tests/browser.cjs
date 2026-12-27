const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const url = pathToFileURL(path.resolve(process.argv[2] || 'LXScriptKalmia.html')).href;
const channel = process.argv[3] || 'chrome';
async function desktopZoom(scale){
  const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'studio-'));
  const profile=path.join(dir,'Default');
  fs.mkdirSync(profile);
  const level=Math.log(scale)/Math.log(1.2);
  fs.writeFileSync(path.join(profile,'Preferences'),JSON.stringify({
    partition:{default_zoom_level:{x:level}},profile:{default_zoom_level:level}
  }));
  const ctx=await chromium.launchPersistentContext(dir,{
    channel,headless:true,locale:'zh-CN',offline:true,viewport:{width:1440,height:900}
  });
  try{
    const p=ctx.pages()[0];
    p.setDefaultTimeout(6000);
    await p.goto(url);
    assert.ok(Math.abs(await p.evaluate(()=>devicePixelRatio)-scale)<.01,'native zoom '+scale);
    for(const width of [960,1280,1440]){
      await p.setViewportSize({width,height:900});
      assert.ok(Math.abs(await p.evaluate(()=>innerWidth)-width/scale)<=1);
      for(const locale of ['zh','en']){
        await p.locator('#'+locale).click();
        await p.locator('#rows button').nth(1).click();
        await p.locator('#rtl').click();
        assert.equal(await p.locator('#rtl').getAttribute('aria-pressed'),'true');
        assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' layout at '+scale);
        assert.ok(await p.evaluate(()=>[...document.querySelectorAll('button')].every(n=>n.scrollWidth<=n.clientWidth+2)),'clipped buttons');
      }
    }
    console.log('PASS desktop zoom',scale, 'at 960, 1280, 1440');
  } finally {await ctx.close()}
}
async function run() {
  assert.ok(fs.existsSync(process.argv[2] || 'LXScriptKalmia.html'),'Missing offline studio');
  const browser = await chromium.launch({channel, headless:true});
  try {
    console.log(channel,browser.version());
    const ctx = await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:900}});
    const p = await ctx.newPage();
    p.setDefaultTimeout(6000);
    const errors = [];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('Network request')});
    const shot = async name=>{
      if(process.env.CAPTURE_DIR) await p.screenshot({path:path.join(process.env.CAPTURE_DIR,name+'.png')});
    };
    const click = id=>p.locator('#'+id).click();
    const lang = ()=>p.getAttribute('html','lang');
    await p.goto(url);
    assert.equal(await lang(),'en');
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    const rows=p.locator('#rows button');
    assert.ok(await rows.count()>=4);
    const source=p.locator('#source'), sample=await source.inputValue();
    const axe=process.env.AXE_JS || process.env.AXE_PATH;
    async function audit(){
      if(!axe)return;
      await p.evaluate(fs.readFileSync(axe,'utf8'));
      const failure=await p.evaluate(async()=>(await window.axe.run(document)).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]));
      assert.deepEqual(failure,[]);
    }
    await shot('en');
    await audit();
    await rows.nth(1).focus();
    await p.keyboard.press('Enter');
    await click('ltr');
    await click('zh');
    assert.equal(await lang(),'zh-CN');
    assert.equal(await source.inputValue(),sample);
    assert.equal(await rows.nth(1).getAttribute('aria-pressed'),'true');
    assert.equal(await rows.nth(1).locator('bdi').getAttribute('dir'),'ltr');
    await rows.nth(2).click();
    await click('rtl');
    await shot('zh');
    await audit();
    await click('setup');
    assert.ok(await p.locator('dialog[open]').count());
    await p.keyboard.press('Escape');
    await p.reload();
    assert.equal(await lang(),'zh-CN');
    await click('en');
    const work = 'a <em> & 水\nשלום + 38\n\nx\u202eZ';
    await source.fill(work);
    assert.equal(await rows.count(),4);
    assert.match(await p.innerText('#report'),/U\+202E/);
    await rows.first().click();
    await click('rtl');
    await click('zh');await click('en');
    await click('sample');
    await click('cancel');
    assert.equal(await source.inputValue(),work);
    async function save(button) {
      const download = p.waitForEvent('download');
      await click(button);
      return fs.readFileSync(await (await download).path(),'utf8');
    }
    assert.equal(await save('plain'),work);
    assert.equal(await save('html'),'<p dir="rtl">a &lt;em&gt; &amp; 水</p>\n<p dir="auto">שלום + 38</p>\n<p dir="auto"></p>\n<p dir="auto">x\u202eZ</p>');
    await click('restore');
    assert.equal(await rows.first().locator('bdi').getAttribute('dir'),'auto');
    await click('ltr');
    await rows.nth(1).click();await click('rtl');await click('all');
    assert.equal(await p.locator('bdi[dir=auto]').count(),4);
    await source.fill('');
    assert.ok(await p.isDisabled('#html'));
    await source.fill('a\n'.repeat(510));
    assert.match(await p.innerText('#empty'),/500/);
    assert.ok(await p.isDisabled('#plain'));
    await source.fill('Long'.repeat(200));
    await click('sample');await click('confirm');
    assert.equal(await source.inputValue(),sample);
    await source.fill('My own draft');
    await click('clear');await click('cancel');
    assert.equal(await source.inputValue(),'My own draft');
    await click('clear');await click('confirm');
    assert.equal(await source.inputValue(),'');
    await click('sample');
    assert.ok((await p.locator('main').ariaSnapshot()).includes('Live preview'));
    await p.evaluate(()=>localStorage.setItem('kalmia.language','fr'));await p.reload();
    assert.equal(await lang(),'en');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}}));
    await p.reload();await click('zh');
    assert.equal(await lang(),'zh-CN'); await click('rtl');
    assert.equal(await source.inputValue(),sample);
    await click('en');
    assert.deepEqual(errors,[]);
    console.log('PASS file, controls, exported bytes, resets, dialogs, keyboard, language, storage, desktop layout'+(axe?', axe':''));
  } finally {await browser.close()}
  for(const scale of [1,1.25,2])await desktopZoom(scale);
}
run().catch(e=>{console.error(e);process.exitCode=1});
