'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), os=require('node:os');
const {pathToFileURL}=require('node:url');
const zip=require('./fixture.cjs');
const [file,channel]=process.argv.slice(2);
const url=pathToFileURL(file).href;
const artifacts=process.env.LX_SHOTS;
const root=process.env.LX_TEST_ROOT || os.tmpdir();
const profile=fs.mkdtempSync(path.join(root,'archive-test-'));
const errors=[], network=[];
const opts={channel,headless:true,locale:'zh-CN',offline:true,
  viewport:{width:1440,height:900},args:['--disable-background-networking','--no-first-run']};
async function run() {
  assert.ok(fs.existsSync(file),'Built offline HTML required');
  const ctx=await chromium.launchPersistentContext(profile,opts);
  try {
    const page=ctx.pages()[0];
    page.setDefaultTimeout(6000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(/^https?:/i.test(r.url())) network.push(r.url());});
    const el=s=>page.locator(s);
    const click=s=>el(s).click();
    const text=s=>el(s).innerText();
    const lang=()=>el('html').getAttribute('lang');
    async function shot(name) {
      if (artifacts) await page.screenshot({path:path.join(artifacts,name+'.png'),animations:'disabled'});
    }
    async function audit() {
      if(!process.env.LX_AXE) return;
      const result=await page.evaluate(fs.readFileSync(process.env.LX_AXE,'utf8')+
        '\n;axe.run(document).then(r=>r.violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]))');
      assert.deepEqual(result,[]);
    }
    const select=async (buffer,name='Fieldwork.zip')=>{
      await el('#file').setInputFiles({name,mimeType:'application/zip',buffer});
      await page.waitForFunction(()=>document.body.getAttribute('aria-busy')==='false');
    };
    async function ready(){
      await page.goto(url);
      await el('#lines .selected').first().waitFor();
    }
    await ready();
    console.log(channel,await page.evaluate(()=>navigator.userAgent));
    assert.equal(await lang(),'en');
    assert.equal(await page.evaluate(()=>localStorage.length),0);
    assert.match(await page.title(),/LXArchiveCorbel/);
    assert.equal(await text('#filename'),'station.json');
    const structure=await page.locator('body').ariaSnapshot();
    assert.match(structure,/searchbox "Find a file or extension"/);
    assert.match(structure,/button "Copy excerpt"/);
    await shot('en');
    await audit();
    await el('#reader').focus();
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(()=>document.activeElement.textContent),'5');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    assert.equal(await el('#start').inputValue(),'6');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'start');
    await click('#sample');
    await el('#lines .selected').first().waitFor();
    await click('#zh');
    assert.equal(await lang(),'zh-CN');
    assert.match(await text('#open'),/打开/);
    await click('#help');
    await el('#guide[open]').waitFor();
    await page.keyboard.press('Escape');
    await el('#crumbs button').first().focus();
    await page.keyboard.press('Enter');
    await el('#query').fill('.md');
    await el('#tree button').filter({hasText:'README.md'}).click();
    await page.waitForFunction(()=>document.querySelector('#filename').textContent==='README.md');
    await el('#query').fill('采样');
    await el('#tree button').filter({hasText:'采样说明.txt'}).click();
    await page.waitForFunction(()=>document.querySelector('#filename').textContent==='采样说明.txt');
    await el('#query').fill('');
    await el('#lines button').nth(2).click();
    await el('#lines button').nth(6).click({modifiers:['Shift']});
    assert.equal(await el('#lines .selected').count(),5);
    await page.mouse.move(4,4);
    await shot('zh');
    await audit();
    await ready();
    assert.equal(await lang(),'zh-CN');
    await click('#en');
    const code=[
      '// Transect 07 · relative height in metres',
      'export function localRelief(samples) {',
      '  const valid = samples.filter(Number.isFinite);',
      '  if (!valid.length) return null;',
      '',
      '  const low = Math.min(...valid);',
      '  const high = Math.max(...valid);',
      '  const span = high - low;',
      '',
      '  return { low, high, span };',
      '}',
      '',
      'const ridge = [218, 223, 231, 228, 219];',
      'const report = localRelief(ridge);',
      'console.log(report);'
    ].join('\n');
    const buffer=zip([{name:'analysis/relief.js',data:code,flags:2056},
      {name:'analysis/海拔.csv',data:'id,高程\n01,218\n02,223\n03,231',method:0},
      {name:'analysis/documentation.md',data:'<script>throw new Error()</script>'},
      {name:'data/transect.csv',data:'x,y\n1,2'},{name:'data/raw.bin',data:'\x00'},
      {name:'data/bad.txt',crc:123,data:'wrong'},{name:'data/empty.txt'},
      {name:'data/long.txt',data:'😀'.repeat(8193)},
      {name:'data/huge.txt',data:'x'.repeat(5000000),size:1},
      {name:'notes/track.md',data:'a\nb'},{name:'README.md',data:'Field notes'}]);
    await select(buffer);
    const pick=async label=>{await el('#query').fill(label);await el('#tree button').filter({hasText:label}).first().click()};
    await pick('relief.js');
    await el('#query').fill('');
    await el('#start').fill('6');
    await el('#end').fill('10');
    await el('#end').press('Enter');
    assert.equal(await el('#lines .selected').count(),5);
    await click('#zh');
    assert.equal(await el('#start').inputValue(),'6');
    await click('#en');
    assert.equal(await el('#lines .selected').count(),5);
    await page.mouse.move(2,2);
    await shot('action');
    await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:undefined,configurable:true}));
    await click('#copy');
    await el('#manual[open]').waitFor();
    const output=await el('#output').inputValue();
    assert.ok(output.includes('analysis/relief.js') && output.includes(code.split('\n').slice(5,10).join('\n')));
    assert.ok(!output.includes('console.log'));
    await page.keyboard.press('Escape');
    await el('#start').fill('8');
    await el('#end').fill('8');
    await click('#copy');
    assert.equal((await el('#output').inputValue()).split('\n').slice(1).join('\n'),code.split('\n')[7]);
    await page.keyboard.press('Escape');
    await el('#start').fill('20');
    await el('#start').press('Enter');
    assert.ok(await el('#warning').isVisible());
    await pick('海拔.csv');
    assert.match(await text('#lines'),/高程/);
    await click('#zh');
    assert.equal(await el('#query').inputValue(),'海拔.csv');
    await click('#en');
    await pick('documentation.md');
    assert.ok((await text('#lines')).includes('<script>'));
    for(const bad of ['raw.bin','bad.txt','huge.txt']){
      await pick(bad);
      await el('#problem').waitFor();
      assert.ok(await el('#copy').isDisabled());
    }
    await pick('empty.txt');
    assert.ok(await el('#copy').isDisabled());
    await pick('long.txt');
    assert.match(await text('#summary'),/clip|limit/i);
    await select(zip([{name:'index.log',data:'a\n'.repeat(400)}]));
    await click('#next');
    assert.equal(await el('#start').inputValue(),'21');
    await click('#prev');
    assert.equal(await el('#start').inputValue(),'1');
    await el('#end').fill('300');
    await click('#apply');
    assert.equal(await el('.line.selected').count(),200);
    await pick('index.log');
    await select(buffer);
    await pick('long.txt');
    await el('#query').fill('nonexistent');
    assert.match(await text('#tree'),/no match/i);
    await select(Buffer.from('broken'));
    assert.ok(await el('#warning').isVisible());
    assert.equal(await text('#filename'),'long.txt');
    await select(zip([{name:'../unsafe'}]));
    assert.match(await text('#warning'),/path/i);
    await select(zip([]));
    assert.match(await text('#tree'),/empty/i);
    await select(zip([{name:'aa.csv.bak',data:'backup'},{name:'b.CSV',data:'keep'}]));
    await el('#query').fill('.csv');
    assert.equal(await el('#tree button').count(),1);
    await select(zip([{name:('long-folder-name/'.repeat(27))+'x.txt',data:'extra'}]));
    assert.ok(await page.evaluate(()=>document.querySelector('article').offsetHeight>400));
    await select(buffer);
    await pick('relief.js');
    page.once('dialog',dialog=>dialog.dismiss());
    await click('#sample');
    assert.equal(await text('#filename'),'relief.js');
    page.once('dialog',dialog=>dialog.accept());
    await click('#sample');
    await page.waitForFunction(()=>document.querySelector('#filename').textContent==='station.json');
    for(const width of [960,1280,1440]) for(const zoom of [1,1.25,2]) {
      await page.setViewportSize({width:Math.floor(width/zoom),height:Math.floor(900/zoom)});
      for(const language of ['zh','en']) {
        await click('#'+language);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),
          'horizontal overflow '+[width,zoom,language]);
        for(const id of ['#copy','#open','#start','#query']) {
          await el(id).scrollIntoViewIfNeeded();
          const box=await el(id).boundingBox();
          assert.ok(box.x>=-1 && box.x+box.width<=Math.floor(width/zoom)+1,id+' '+[width,zoom,language]);
        }
      }
    }
    await page.evaluate(()=>localStorage.setItem('LXArchiveCorbel.lang','es'));
    await ready();
    assert.equal(await lang(),'en');
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('unavailable')}}));
    await ready();
    await click('#zh');
    assert.equal(await lang(),'zh-CN');
    await select(zip([{name:'a.txt',data:'ok'}]));
    assert.match(await text('#lines'),/ok/);
    assert.deepEqual(errors,[]);
    assert.deepEqual(network,[]);
    console.log('PASS offline, content, language, keyboard, recovery, viewport and zoom equivalents',
      process.env.LX_AXE?'with axe':'');
  } finally {await ctx.close();}
}
async function realZoom() {
  for(const scale of [1.25,2]) {
    const temp=fs.mkdtempSync(path.join(root,'archive-zoom-'));
    fs.mkdirSync(path.join(temp,'Default'));
    fs.writeFileSync(path.join(temp,'Default','Preferences'),JSON.stringify({
      partition:{default_zoom_level:{x:Math.log(scale)/Math.log(1.2)}}
    }));
    const ctx=await chromium.launchPersistentContext(temp,{...opts,viewport:null,
      args:[...opts.args,'--window-size=1440,900','--force-device-scale-factor=1']});
    try {
      const page=ctx.pages()[0];
      await page.goto(url);
      await page.locator('#lines .selected').first().waitFor();
      const measured=await page.evaluate(()=>window.devicePixelRatio);
      assert.ok(Math.abs(measured-scale)<0.01);
      for(const id of ['zh','en']) {
        await page.click('#'+id);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
        await page.click('#wrap');
        await page.fill('#start','3');
        await page.click('#apply');
        assert.equal(await page.locator('.line.selected').count(),7);
      }
      console.log('PASS native zoom',measured);
    } finally {await ctx.close();}
  }
}
run().then(realZoom).catch(e=>{console.error(e);process.exitCode=1;});
