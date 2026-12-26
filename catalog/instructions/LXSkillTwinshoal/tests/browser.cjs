'use strict';
// Playwright is a test-only dependency. Use a fresh, offline browser context.
const {chromium}=require('playwright'), assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {pathToFileURL}=require('node:url');
const [html=path.resolve('LXSkillTwinshoal.html'),channel='msedge']=process.argv.slice(2);
const out=process.env.SCREEN_DIR, axe=process.env.AXE_PATH;
const url=pathToFileURL(html).href;
const wait=async(page,sel)=>page.locator(sel).first().waitFor({state:'visible',timeout:5000});
async function main(){
  assert.ok(fs.existsSync(html),'Build the offline HTML first');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'twin-synthetic-'));
  function write(name,data){
    const p=path.join(dir,name);
    fs.mkdirSync(path.dirname(p),{recursive:true});
    fs.writeFileSync(p,data);
  }
  const manifest='---\nname: harbor-notes\ndescription: Compare charts\nversion: 1\n---\nMaps';
  for(const [side,folder,word] of [['alpha','chart','aaa'],['beta','group/notes','bbb'],['prior','original','ccc']]){
    write(side+'/'+folder+'/SKILL.md',manifest);
    write(side+'/'+folder+'/docs/example.md',word);
    write(side+'/'+folder+'/scripts/reader.js','throw Error("MUST NEVER RUN")');
  }
  write('blank/memo.txt','plain');
  write('denied/unit/SKILL.md',manifest);
  write('denied/unit/credentials.json','{}');
  write('long/item/SKILL.md',manifest.replace('harbor-notes','very-long-name-'.repeat(6)+'example'));
  const browser=await chromium.launch({channel,headless:true});
  try {
    const context=await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:900},acceptDownloads:true});
    const p=await context.newPage(),errors=[];
    p.setDefaultTimeout(5000);
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url());});
    const click=sel=>p.locator(sel).first().click();
    async function shot(name){
      if(out){fs.mkdirSync(out,{recursive:true});await p.mouse.move(1,1);await p.screenshot({path:path.join(out,name+'.png')});}
    }
    // A fast audit may miss a short fade. Check the actual transition rules
    // in each state as well, including the button losing selection.
    async function checkButtonColors(label){
      const fades=await p.locator('button:visible').evaluateAll(buttons=>buttons.flatMap(button=>{
        const style=getComputedStyle(button);
        const durations=style.transitionDuration.split(',').map(parseFloat);
        const delays=style.transitionDelay.split(',').map(parseFloat);
        return style.transitionProperty.split(',').map(s=>s.trim()).filter((prop,i)=>
          /^(all|color|background|background-color|opacity)$/.test(prop) &&
          (durations[i%durations.length]>0 || delays[i%delays.length]>0)
        ).map(prop=>[button.id,prop,style.transitionDuration]);
      }));
      assert.deepEqual(fades,[],label+' requires instant button text and background changes');
    }
    async function audit(label){
      if(axe){
        if(!await p.evaluate(()=>!!window.axe)) await p.evaluate(fs.readFileSync(axe,'utf8'));
        const violations=await p.evaluate(async()=> (await window.axe.run(document)).violations.map(v=>[v.id,v.nodes.map(n=>[n.target,n.failureSummary]).slice(0,3)]));
        assert.deepEqual(violations,[],label+JSON.stringify(violations));
        console.log('axe',label,0);
      }
      await checkButtonColors(label);
    }
    async function upload(side,folder,expectFailure=false){
      await click('#pick-'+side);
      await p.locator('#consent').check();
      const [chooser]=await Promise.all([p.waitForEvent('filechooser'),click('#browse')]);
      await chooser.setFiles(path.join(dir,folder));
      await wait(p,expectFailure?'#alert:not(:empty)':'#bank-'+side+'[data-label="'+folder+'"]');
    }
    async function save(){
      const [dl]=await Promise.all([p.waitForEvent('download'),click('#save')]);
      assert.match(dl.suggestedFilename(),/\.zip$/);
      const zip=fs.readFileSync(await dl.path());
      assert.equal(zip.readUInt32LE(),0x04034b50);
      return zip;
    }
    console.log(channel,browser.version(),process.platform,process.version);
    await p.goto(url);
    await wait(p,'#choose-left');
    assert.match(await p.locator('.file-labels').innerText(),/Left.*Right/is);
    assert.equal(await p.locator('html').getAttribute('lang'),'en');
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    await audit('sample');await shot('en');
    const tree=await p.locator('body').ariaSnapshot();
    assert.ok(tree.includes('Choose left folder') && tree.includes('Review & export'));
    await p.keyboard.press('Tab');assert.ok(await p.evaluate(()=>document.activeElement!==document.body));
    await click('#help');await wait(p,'dialog[open]');await p.keyboard.press('Escape');
    await click('.file-row');await wait(p,'#preview');await audit('preview');await p.keyboard.press('Escape');
    await p.locator('#choose-left').focus();await p.keyboard.press('Enter');
    assert.equal(await p.locator('#choose-left').getAttribute('aria-pressed'),'true');
    await audit('decision');
    await click('#undo');
    assert.equal(await p.locator('#review').isDisabled(),true);
    await click('#choose-skip');await click('#filter-picked');await audit('filter');await wait(p,'#no-match');await click('#recover');
    await click('#choose-both');await click('[data-status="leftOnly"]');await click('#choose-left');
    await click('[data-status="rightOnly"]');await click('#choose-right');
    await click('#review');await wait(p,'#save');await audit('routes');await shot('action');
    await p.locator('#save').hover();await audit('confirm-hover');
    const [notes]=await Promise.all([p.waitForEvent('download'),click('#notes')]);
    assert.ok(fs.readFileSync(await notes.path(),'utf8').includes('to-right/001/'));
    const sample=await save();
    assert.ok(sample.includes('to-left/') && sample.includes('to-right/'));
    await wait(p,'#done');
    await click('#zh');await audit('switch-zh');await click('[data-status="casing"]');
    assert.equal(await p.locator('html').getAttribute('lang'),'zh-CN');
    assert.equal(await p.locator('#review').isDisabled(),false);
    await audit('zh');await shot('zh');
    await p.reload();assert.equal(await p.locator('html').getAttribute('lang'),'zh-CN');
    await click('#en');await audit('switch-en');await p.reload();
    assert.equal(await p.locator('html').getAttribute('lang'),'en');
    await p.evaluate(()=>localStorage.setItem(localStorage.key(0),'invalid'));
    await p.reload();assert.equal(await p.locator('html').getAttribute('lang'),'en');
    await click('#pick-left');await audit('picker');await click('#cancel');
    await upload('left','blank',true);await audit('error');
    assert.match(await p.locator('#alert').innerText(),/SKILL.md/);
    await upload('left','denied',true);
    assert.match(await p.locator('#alert').innerText(),/private/);
    await upload('left','alpha');
    await wait(p,'#waiting');
    await click('#recover');await click('#choose-left');
    await click('#pick-right');await click('#cancel');
    assert.equal(await p.locator('#review').isDisabled(),false);
    await upload('right','beta');
    await wait(p,'[data-status="changed"]');
    assert.equal(await p.locator('#parallel').count(),0);
    await upload('base','prior');
    await wait(p,'#parallel');
    await p.locator('#search').fill('unmatched');
    await wait(p,'#no-match');await p.locator('#search').fill('harbor');
    await click('#choose-right');await upload('right','denied',true);
    assert.equal(await p.locator('#review').isDisabled(),false);
    await click('#zh');
    assert.equal(await p.locator('#search').inputValue(),'harbor');
    await click('#review');
    const zip=await save();
    assert.ok(zip.includes('to-left/001/notes/docs/example.md') && zip.includes('bbb') && zip.includes('迁移'));
    assert.ok(!zip.includes('aaa') && !zip.includes('ccc') && !zip.includes('tidal-report'));
    assert.equal(fs.readFileSync(path.join(dir,'alpha/chart/docs/example.md'),'utf8'),'aaa');
    if(out)fs.writeFileSync(path.join(out,'roundtrip-'+channel+'.zip'),zip);
    // Unpack the tool's store-only archive into another folder and re-import.
    let at=0;
    while(zip.readUInt32LE(at)===0x04034b50){
      const start=at+30+zip.readUInt16LE(at+26);
      const name=zip.subarray(at+30,start).toString();
      const end=start+zip.readUInt32LE(at+18);
      if(name!=='ROUTES.txt'){
        assert.match(name,/^to-left\/001\/notes\/(SKILL\.md|docs\/example\.md|scripts\/reader\.js)$/);
        write('return/'+name,zip.subarray(start,end));
      }
      at=end;
    }
    await upload('left','return');
    await wait(p,'[data-status="same"]');
    assert.equal(await p.locator('#review').isDisabled(),true);
    await upload('left','alpha');
    await upload('right','long');
    for(const lang of ['en','zh']){
      await click('#'+lang);
      for(const width of [960,1280,1440]) for(const zoom of [1,1.25,2]){
        await p.setViewportSize({width,height:900});
        await p.evaluate(z=>document.documentElement.style.zoom=String(z),zoom);
        const layout=await p.evaluate(()=>({width:innerWidth,total:document.scrollingElement.scrollWidth}));
        assert.ok(layout.total<=layout.width+1,JSON.stringify({lang,width,zoom,layout}));
        await p.locator('[data-status="rightOnly"]').first().click();
        await click('#choose-right');
        await click('#review');await wait(p,'#save');await p.keyboard.press('Escape');
      }
    }
    await p.evaluate(()=>document.documentElement.style.zoom='1');await click('#sample');await click('#reset-confirm');await wait(p,'[data-status="casing"]');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked');}}));
    await p.reload();await wait(p,'#choose-both');
    assert.equal(await p.locator('html').getAttribute('lang'),'en');
    await click('#zh');await click('#choose-both');await click('#review');await save();
    assert.deepEqual(errors,[]);
    console.log('PASS sample, keyboard, storage, recovery, real directory selection, base, export, en/zh, desktop 960/1280/1440 × 100/125/200% CSS zoom');
  } finally {
    await browser.close();
    fs.rmSync(dir,{recursive:true,force:true});
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
