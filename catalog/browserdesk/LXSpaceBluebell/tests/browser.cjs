'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {pathToFileURL}=require('node:url');
const url=pathToFileURL(path.resolve(process.argv[2] || 'LXSpaceBluebell.html')).href;
const channel=process.argv[3] || 'chrome';
const shot=async(page,name)=>{
  if (process.env.SHOTS) await page.screenshot({path:path.join(process.env.SHOTS,name+'.png')});
};
async function main() {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'bluebell-web-'));
  const ctx=await chromium.launchPersistentContext(root,{channel,headless:true,locale:'zh-CN',
    offline:true,viewport:{width:1440,height:900}});
  const p=ctx.pages()[0];
  const errors=[], network=[];
  ctx.on('request',r=>{if (/^https?:/.test(r.url())) network.push(r.url())});
  p.on('pageerror',err=>errors.push(err.message));
  p.setDefaultTimeout(6500);
  const $=s=>p.locator(s);
  const click=s=>$(s).click();
  const lang=async l=>assert.equal(await $('html').getAttribute('lang'),l);
  const axe=process.env.AXE_PATH || process.env.AXE_JS;
  async function audit() {
    if (!axe) return;
    if (!(await p.evaluate(()=>!!window.axe))) await p.addScriptTag({path:axe});
    const failures=await p.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]));
    assert.deepEqual(failures,[]);
  }
  async function bounds() {
    const wide=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    assert.ok(wide<=1,'horizontal overflow '+wide);
  }
  try {
    console.log(channel,ctx.browser().version(),os.type(),os.release());
    await p.goto(url);
    await lang('en');
    assert.match(await p.title(),/LXSpaceBluebell/);
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    assert.ok(await $('.fold').count()>=2);
    await shot(p,'en');
    await audit();
    await $('.fold').first().focus();
    await p.keyboard.press('Enter');
    assert.ok(await $('.space').count()>0);
    assert.equal(await $('.change mark').count()>=2,true);
    await click('#zh');
    await lang('zh-CN');
    assert.ok(await $('.space').count()>0);
    await click('#edges');
    await click('#expand');
    await p.setViewportSize({width:1440,height:980});
    await p.mouse.move(1,1);
    await shot(p,'zh');
    await audit();
    await click('#marks');
    assert.equal(await $('code .mark').count(),0);
    await click('#en');
    await click('#install');
    assert.ok(await $('#guide').isVisible());
    await p.keyboard.press('Escape');
    await click('#edit');
    await $('#diff').fill('a stray line');
    await click('#run');
    assert.ok(await $('#error').isVisible());
    assert.equal(await $('#diff').inputValue(),'a stray line');
    await click('#pairMode');
    await $('#old').fill('alpha  \nbeta\n<svg onload=alert(1)>\n');
    await $('#next').fill('alpha\nbeta2\n<svg onload=alert(1)>\nmore\n');
    await click('#zh');
    assert.match(await $('#old').inputValue(),/^alpha  /);
    await click('#run');
    await $('#editor').waitFor({state:'hidden'});
    assert.equal(await $('#nSpace').textContent(),'1');
    assert.equal(await $('#nChange').textContent(),'1');
    assert.equal(await $('#nSingle').textContent(),'1');
    assert.equal(await $('code svg').count(),0);
    await audit();
    for(const width of [960,1280,1440]){
      await p.setViewportSize({width,height:900});
      for(const scale of [1,1.25,2]){
        await p.setViewportSize({width:Math.floor(width/scale),height:Math.floor(900/scale)});
        await bounds();
        await p.setViewportSize({width,height:900});
        await p.evaluate(z=>document.body.style.zoom=z,scale);
        await bounds();
        await click('#edit');
        await bounds();
        assert.equal(await $('#editor').evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);
        await p.keyboard.press('Escape');
      }
    }
    await p.evaluate(()=>document.body.style.zoom='');
    await click('#sample');
    await click('#cancelReplace');
    assert.equal(await $('#nSingle').textContent(),'1');
    const saved=p.waitForEvent('download');
    await click('#save');
    const report=JSON.parse(fs.readFileSync(await (await saved).path(),'utf8'));
    assert.equal(report.groups[0].rows[0].before.text,'alpha  ');
    assert.equal(report.groups[0].rows.at(-1).kind,'add');
    assert.equal(report.source,'pair');
    await click('#edit');
    await click('#diffMode');
    const file=async buffer=>$('#load').setInputFiles({name:'sample.diff',mimeType:'text/plain',buffer});
    await file(Buffer.from([255,255]));
    await $('#error').waitFor();
    p.once('dialog',d=>d.accept());
    await file(Buffer.from('@@ -1 +1 @@\n-a\t\n+a\n'));
    await p.waitForFunction(()=>document.querySelector('#diff').value.startsWith('@@'));
    await click('#run');
    await $('.fold').first().waitFor();
    await click('#expand');
    assert.equal(await $('.space code').first().textContent(),'a\t');
    assert.deepEqual(await p.evaluate(()=>Object.values(localStorage)),['zh-CN']);
    await click('#edit');
    await click('#pairMode');
    await $('#old').fill('same');
    await $('#next').fill('same');
    await click('#run');
    await click('#confirm');
    assert.match(await $('#detail').innerText(),/没有差异/);
    await p.reload();
    await lang('zh-CN');
    await p.evaluate(()=>localStorage.setItem('LXSpaceBluebell.lang','xx'));
    await p.reload();
    await lang('en');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('disabled')}}));
    await p.reload();
    await click('#zh');
    await lang('zh-CN');
    await click('#en');
    await lang('en');
    await click('#edit');
    await $('#diff').fill('');
    await click('#run');
    await $('#error').waitFor();
    assert.deepEqual(network,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS sample, recovery, keyboard, language, storage, file import, export, 9 layouts, offline, axe='+!!axe);
  } finally {await ctx.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
