'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const target=pathToFileURL(path.resolve(process.argv[2]||'LXScopeNacre.html')).href;
const channel=process.argv[3]||'msedge';
const shots=process.env.SHOTS, axe=process.env.AXE_JS;
const key='LXScopeNacre.lang';
(async()=>{
  const browser=await chromium.launch({channel,headless:true});
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nacre-'));
  const errors=[],requests=[];
  console.log(channel,browser.version());
  async function open(zoom=1,block=false) {
    // CSS viewport + pixel ratio model the layout at 1440x900 with desktop zoom.
    const context=await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440/zoom,height:900/zoom},deviceScaleFactor:zoom});
    if(block) await context.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}}));
    const page=await context.newPage();
    page.setDefaultTimeout(6000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
    await page.goto(target);
    return page;
  }
  async function layout(p) {
    const overflow=await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('main,aside,.paper,.timeline,.pair,header,dialog[open]')].filter(x=>x.scrollWidth>x.clientWidth+2).map(n=>n.className||n.nodeName));
    assert.deepEqual(overflow,[]);
  }
  async function audit(p,name) {
    await layout(p);
    if(axe) {
      await p.evaluate(fs.readFileSync(axe,'utf8'));
      const result=await p.evaluate(async()=> (await window.axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>[n.target,n.failureSummary]).slice(0,4)]));
      assert.deepEqual(result,[],name+' '+JSON.stringify(result));
    }
    if(shots&&['en','action','zh'].includes(name))await p.screenshot({path:path.join(shots,name+'.png')});
  }
  try {
    const p=await open();
    const lang=()=>p.getAttribute('html','lang');
    assert.equal(await lang(),'en');
    assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),null);
    assert.match(await p.innerText('main'),/AGENTS.override.md/);
    await audit(p,'en');
    await p.click('#compare');
    await p.selectOption('#dirB','services/api');
    assert.match(await p.innerText('.pair'),/services\/api/);
    await p.setViewportSize({width:1440,height:980});
    await audit(p,'action');
    await p.setViewportSize({width:1440,height:900});
    await p.click('#onlyDiff');
    assert.doesNotMatch(await p.innerText('.pair'),/Personal defaults/);
    await p.click('#swap');
    assert.equal(await p.inputValue('#dirA'),'services/api');
    await p.click('#swap');
    await p.click('#zh');
    assert.equal(await lang(),'zh-CN');
    assert.equal(await p.inputValue('#dirB'),'services/api');
    await p.click('#trace');
    await p.click('#settings');
    await audit(p,'settings');
    await p.fill('#cap','-1');
    await p.click('#apply');
    assert.ok(await p.isVisible('dialog [role=alert]'));
    await p.fill('#cap','260');
    await p.click('#dialog-en');
    assert.equal(await p.inputValue('#cap'),'260');
    assert.equal(await lang(),'en');
    await p.click('#dialog-zh');
    await p.click('#apply');
    assert.match(await p.innerText('main'),/截断/);
    await p.waitForSelector('#notice:empty',{state:'attached'});
    await audit(p,'zh');
    await p.click('#merged');
    await p.focus('#en');
    await p.keyboard.press('Enter');
    assert.equal(await lang(),'en');
    assert.match(await p.innerText('main'),/260/);
    await p.click('#zh');
    const reopened=await p.context().newPage();
    await reopened.goto(target);
    assert.equal(await reopened.getAttribute('html','lang'),'zh-CN');
    await reopened.close();
    await p.reload();
    assert.equal(await lang(),'zh-CN');
    await p.evaluate(k=>localStorage.setItem(k,'fr'),key);
    await p.reload();
    assert.equal(await lang(),'en');
    await p.click('#paths');
    await p.fill('#rows','[{"path":"../file","text":"bad"}]');
    await p.click('#loadRows');
    assert.match(await p.innerText('dialog [role=alert]'),/path/i);
    const attack='<img src=x onerror="window.ran=1"> & <script>window.ran=1</script>';
    await p.fill('#rows',JSON.stringify([{path:'.git',text:''},{path:'AGENTS.md',text:attack},{path:'x/AGENTS.md',text:'甲乙'}]));
    await p.click('#loadRows');
    await p.selectOption('#dirA','x');
    await p.click('#settings');
    await p.fill('#cap',String(Buffer.byteLength(attack)+4));
    await p.click('#apply');
    await p.click('#merged');
    assert.ok((await p.innerText('main')).includes(attack));
    assert.equal(await p.evaluate(()=>window.ran),undefined);
    const downloading=p.waitForEvent('download');
    await p.click('#export');
    const data=fs.readFileSync(await (await downloading).path(),'utf8');
    assert.ok(data.includes('x/AGENTS.md')&&data.endsWith(attack+'\n\n甲�')&&data.includes('split UTF-8'));
    await p.click('#paths');
    await p.click('#new');
    await p.click('#addRow');
    const long='目录'.repeat(32)+'/AGENTS.md';
    await audit(p,'edit');
    await p.fill('#filePath',long);
    await p.fill('#fileText','保持原文\nPreserve newlines.');
    await p.click('#dialog-zh');
    assert.equal(await p.inputValue('#filePath'),long);
    await p.click('#putRow');
    await p.click('#loadRows');
    await p.selectOption('#dirA',long.split('/')[0]);
    await p.click('#en');
    assert.match(await p.innerText('main'),/保持原文/);
    await p.setViewportSize({width:960,height:750});await layout(p);
    await p.click('#compare');await layout(p);
    await p.setViewportSize({width:1440,height:900});
    await p.click('#paths');
    await p.fill('#rows','[]');
    await p.click('#loadRows');
    assert.match(await p.innerText('main'),/No instructions/);
    const fixture=path.join(dir,'studio');
    fs.mkdirSync(path.join(fixture,'src'),{recursive:true});
    fs.writeFileSync(path.join(fixture,'AGENTS.md'),'ROOT RULE');
    fs.writeFileSync(path.join(fixture,'src','TEAM.md'),'TEAM RULE');
    fs.writeFileSync(path.join(fixture,'src','ignore.bin'),Buffer.from([255]));
    await p.click('#open');
    await p.fill('#importNames','ignore.bin');
    const bad=p.waitForEvent('filechooser');
    await p.click('#pick');
    await (await bad).setFiles(fixture);
    await p.waitForSelector('dialog [role=alert]:not(:empty)');
    assert.match(await p.innerText('dialog [role=alert]'),/UTF-8/);
    await p.fill('#importNames','TEAM.md');
    const chooser=p.waitForEvent('filechooser');
    await p.click('#pick');
    await (await chooser).setFiles(fixture);
    await p.waitForSelector('dialog',{state:'hidden'});
    await p.selectOption('#dirA','src');
    await p.click('#settings');
    await p.selectOption('#root','fixed:.');
    await p.click('#useGlobal');
    await p.fill('#baseGlobal','\nPERSONAL RULE');
    await p.click('#apply');
    const t=await p.innerText('main');
    for(const line of ['PERSONAL RULE','ROOT RULE','TEAM RULE'])assert.ok(t.includes(line),line);
    await p.click('#settings');
    assert.equal(await p.inputValue('#baseGlobal'),'\nPERSONAL RULE');
    await p.click('#cancel');
    await p.click('#help');
    await p.keyboard.press('Escape');
    assert.equal(await p.evaluate(()=>document.activeElement.id),'help');
    for (const w of [960,1280,1440]) {
      await p.setViewportSize({width:w,height:800});
      for(const id of ['zh','en','compare','trace','merged']){await p.click('#'+id);await layout(p)}
    }
    for(const z of [1.25,2]) {
      const q=await open(z,true);
      assert.equal(await q.getAttribute('html','lang'),'en');
      for(const id of ['zh','compare','en','merged','trace','settings']){await q.click('#'+id);await layout(q)}
      await q.keyboard.press('Escape');
      await q.click('#zh');
      assert.equal(await q.getAttribute('html','lang'),'zh-CN');
      await q.reload();
      assert.equal(await q.getAttribute('html','lang'),'en');
      await q.context().close();
    }
    // Use fresh synthetic profiles for native Chromium page zoom, independent of the layout model.
    for(const zoom of [1.25,2]) {
      const profile=fs.mkdtempSync(path.join(dir,'zoom-'));
      const level=Math.log(zoom)/Math.log(1.2);
      fs.mkdirSync(path.join(profile,'Default'));
      fs.writeFileSync(path.join(profile,'Default','Preferences'),JSON.stringify({
        partition:{default_zoom_level:{x:level}},browser:{default_zoom_level:level}
      }));
      const c=await chromium.launchPersistentContext(profile,{channel,headless:true,offline:true,viewport:null,
        args:['--window-size=1440,1000','--force-device-scale-factor=1']});
      try {
        const q=c.pages()[0];
        q.setDefaultTimeout(8000);
        await q.goto(target);
        const [ratio,width]=await q.evaluate(()=>[devicePixelRatio,innerWidth]);
        console.log('zoom',zoom,'ratio',ratio,'CSS width',width);
        assert.ok(Math.abs(ratio-zoom)<0.02);
        await layout(q);
        for(const id of ['compare','zh','settings']){await q.click('#'+id);await layout(q)}
        assert.ok(await q.evaluate(()=>{
          const box=document.querySelector('dialog').getBoundingClientRect();
          return box.left>=0&&box.right<=innerWidth&&box.top>=0&&box.bottom<=innerHeight;
        }));
        await q.fill('#cap','260');await q.click('#apply');await q.click('#trace');
        assert.match(await q.innerText('main'),/截断/);
        await layout(q);
      } finally { await c.close(); }
    }
    assert.deepEqual(errors,[]);
    assert.deepEqual(requests,[]);
    console.log('PASS offline, language, storage, sample, paths, folder, keyboard, comparison, export, widths, zoom model and browser zoom'+(axe?', axe':''));
  } finally {
    await browser.close();
    fs.rmSync(dir,{recursive:true,force:true,maxRetries:5});
  }
})().catch(e=>{console.error(e);process.exitCode=1});
