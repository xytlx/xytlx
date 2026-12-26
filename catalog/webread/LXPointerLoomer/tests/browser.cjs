const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const [file,channel='msedge']=process.argv.slice(2);
const url=pathToFileURL(path.resolve(file)).href;
async function draw(p, points, cancel=false) {
  const rect=await p.locator('#board').boundingBox();
  const move=([x,y])=>p.mouse.move(rect.x+x,rect.y+y,{steps:8});
  await move(points[0]); await p.keyboard.down('Alt'); await p.mouse.down();
  for(const xy of points.slice(1)) await move(xy);
  if(cancel) await p.keyboard.press('Escape');
  await p.mouse.up(); await p.keyboard.up('Alt');
}
const shot=process.env.LOOM_SHOTS;
async function audit(page){
  if(!process.env.AXE_PATH) return;
  await page.addScriptTag({path:process.env.AXE_PATH});
  const issues=await page.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]));
  assert.deepEqual(issues,[]);
}
async function run() {
  assert.ok(fs.existsSync(file),'build the offline studio first');
  const br=await chromium.launch({channel,headless:true});
  try {
    const ctx=await br.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:900}});
    const p=await ctx.newPage(), errors=[];
    p.setDefaultTimeout(4500);
    p.on('pageerror',e=>errors.push(String(e)));
    p.on('request',r=>{if(/^https?:/.test(r.url())) errors.push(r.url())});
    await p.goto(url);
    assert.equal(await p.locator('html').getAttribute('lang'),'en');
    if(shot) await p.screenshot({path:path.join(shot,'en.png')});
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    await audit(p);
    await p.click('#install');assert.equal(await p.locator('#steps li').count(),4);
    await p.keyboard.press('Escape');
    await p.click('#guide'); assert.equal(await p.locator('#demo').innerHTML(),'');
    await p.click('#replay');assert.ok(await p.locator('#demo svg').count());
    const y=()=>p.locator('#reader').evaluate(e=>e.scrollTop);
    await draw(p,[[100,90],[280,90],[280,230]],true);
    assert.equal(await y(),0);
    await draw(p,[[100,90],[280,90],[280,230]]);
    assert.ok(await y()>600);
    await draw(p,[[350,110],[160,110]]);
    assert.equal(await y(),0);
    await p.click('#edit-down'); await p.click('#clear'); await p.click('#dir-U'); await p.click('#save');
    assert.ok(await p.locator('#conflict').innerText());
    await p.click('#clear'); await p.click('#dir-R'); await p.click('#save');
    await draw(p,[[120,100],[240,100]]);
    assert.ok(await y()>0);
    const exercise=async key=>{await p.focus('#run-'+key);await p.keyboard.press('Enter');await p.focus('#run');await p.keyboard.press('Space')};
    await exercise('top');assert.equal(await y(),0);
    await exercise('down');assert.ok(await y()>0);
    await exercise('back');assert.equal(await y(),0);
    await exercise('end');assert.ok(await y()>600);
    await exercise('up');assert.ok(await y()>0);
    await p.click('#shift');
    await p.focus('#threshold');await p.keyboard.press('End');
    assert.equal(await p.inputValue('#threshold'),'96');
    await p.click('#paste');await p.click('#apply');
    assert.ok(await p.innerText('#problem'));
    const literal='<a href="https://example.invalid">Plain text</a>\n'+('合成示例 · Stars and hills\n').repeat(36);
    await p.fill('#payload',literal);await p.click('#apply');
    assert.equal(await p.locator('#reader').textContent(),literal);
    assert.equal(await p.locator('#reader a').count(),0);
    await exercise('down');
    const before=await y();
    await p.click('#zh');
    assert.equal(await p.getAttribute('html','lang'),'zh-CN');
    assert.equal(await y(),before);
    assert.equal(await p.locator('#reader').textContent(),literal);
    assert.equal(await p.innerText('#mod'),'Shift');
    await p.click('#en');
    const download=p.waitForEvent('download');
    await p.click('#export');
    const data=fs.readFileSync(await (await download).path(),'utf8');
    const cfg=JSON.parse(data);
    assert.deepEqual(cfg,{version:1,modifier:'Shift',threshold:96,map:{up:'U',down:'R',top:'RU',end:'RD',back:'L'}});
    await p.click('#reset');await p.click('#confirm');
    await p.click('#import');await p.fill('#payload','{"bad":true}');await p.click('#apply');
    assert.ok(await p.innerText('#problem'));
    assert.equal(await p.inputValue('#threshold'),'32');
    await p.setInputFiles('#file',{name:'config.json',mimeType:'application/json',buffer:Buffer.from(data)});
    await p.waitForFunction(()=>document.querySelector('#payload').value.includes('Shift'));
    await p.click('#apply');assert.equal(await p.inputValue('#threshold'),'96');
    await p.click('#sample');assert.equal(await y(),0);
    await p.click('#zh');await p.reload();
    assert.equal(await p.getAttribute('html','lang'),'zh-CN');
    assert.equal(await p.innerText('#mod'),'Shift');
    await p.click('#reset');await p.click('#confirm');
    await p.click('#run-top');await p.click('#run-end');await p.click('#run');
    await p.click('#run-top');
    await p.waitForFunction(()=>document.querySelector('#percent').textContent==='100%');
    await p.click('#shift');
    await p.focus('#threshold');await p.keyboard.press('ArrowRight');
    await p.evaluate(()=>document.activeElement.blur());
    await p.waitForFunction(()=>!document.querySelector('#notice').textContent);
    assert.ok(await p.locator('#reader').evaluate(el=>
      el.querySelector('article:last-child h3').getBoundingClientRect().top>=el.getBoundingClientRect().top),'Last heading fully visible');
    if(shot) await p.screenshot({path:path.join(shot,'zh.png')});
    await audit(p);
    for(const lang of ['zh','en']){
      await p.click('#'+lang);
      for(const w of [960,1280,1440]){
        await p.setViewportSize({width:w,height:900});
        for(const zoom of [1,1.25,2]){
          await p.evaluate(z=>document.documentElement.style.zoom=z,zoom);
          const sizes=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
          assert.ok(sizes[0]<=sizes[1]+1,[w,zoom,sizes].join(' '));
          await p.click('#edit-end');
          const ok=await p.locator('#editor').evaluate(n=>n.scrollWidth<=n.clientWidth+1);
          assert.ok(ok);
          await p.keyboard.press('Escape');
        }
      }
    }
    await p.evaluate(()=>localStorage.setItem('LXPointerLoomer.language','invalid'));
    await p.reload();assert.equal(await p.getAttribute('html','lang'),'en');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('Unavailable')}}));
    await p.reload();assert.equal(await p.getAttribute('html','lang'),'en');
    await p.click('#zh');assert.equal(await p.getAttribute('html','lang'),'zh-CN');
    assert.ok(await p.innerText('#storage'));await exercise('end');assert.ok(await y()>600);
    await p.click('#en');
    assert.deepEqual(errors,[]);
    console.log('Settings round trip, keyboard, paste, recovery, languages, 18 desktop layout checks OK. axe:',!!process.env.AXE_PATH);
    console.log(channel,br.version(),'practice OK');
  } finally {await br.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
