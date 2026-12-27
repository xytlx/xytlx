const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const file=path.resolve(process.argv[2]||'LXPanelHeather.html');
const channel=process.argv[3]||'chrome';
const shots=process.env.LX_SHOTS;
async function main(){
  assert.ok(fs.existsSync(file),'missing offline practice page');
  const browser=await chromium.launch({channel});
  try{
    console.log(channel,browser.version(),process.platform);
    const ctx=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900}});
    const page=await ctx.newPage(),errors=[];
    page.setDefaultTimeout(5500);
    page.on('pageerror',e=>errors.push(e.message));
    await ctx.route(/^https?:/,route=>{errors.push('external request'); return route.abort();});
    const open=()=>page.goto(pathToFileURL(file).href);
    const lang=()=>page.evaluate(()=>document.documentElement.lang);
    const key=k=>page.keyboard.press(k);
    const click=id=>page.locator('#'+id).click();
    const pos=n=>page.locator('#pane'+n).evaluate(p=>[p.scrollLeft,p.scrollTop]);
    async function capture(file){
      if(shots) await page.screenshot({path:path.join(shots,file)});
    }
    async function audit(){
      if(!process.env.AXE_PATH)return;
      await page.addScriptTag({path:process.env.AXE_PATH});
      const failures=await page.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]));
      assert.deepEqual(failures,[]);
    }
    await open();
    assert.equal(await lang(),'en');
    assert.equal(await page.evaluate(()=>localStorage.length),0);
    await capture('en.png');
    const tree=await page.locator('body').ariaSnapshot();
    assert.match(tree,/heading "Keyboard scroll practice"/);
    assert.match(tree,/button "Use your text"/);
    if(shots)fs.writeFileSync(path.join(shots,'accessibility.txt'),tree);
    await audit();
    await click('pick2');
    await key('PageDown');
    const y=(await pos(2))[1];
    assert.ok(y>100);
    assert.deepEqual(await pos(1),[0,0]);
    await key('3');
    await key('ArrowRight');
    assert.ok((await pos(3))[0]>0);
    await key('ArrowDown');
    assert.equal((await pos(3))[1],48);
    await click('zh');
    assert.equal(await lang(),'zh-CN');
    assert.equal((await pos(2))[1],y);
    assert.equal((await pos(3))[0],48);
    await audit();
    await key('ArrowUp');
    for(let i=0;i<14;i++)await key('ArrowRight');
    await key('2');await key('Home');await key('3');await page.mouse.move(10,10);
    await capture('zh.png');
    await key('Shift+Tab');
    await key('Home');
    assert.equal((await pos(2))[1],0);
    await key('Escape');
    for(let i=0;i<10&&await page.evaluate(()=>document.activeElement.id!=='save');i++)await key('Tab');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'save','Esc must let keyboard users reach the download');
    await page.reload();
    assert.equal(await lang(),'zh-CN');
    await click('en');
    await click('setup');
    assert.equal(await page.locator('dialog[open]').count(),1);
    await key('Escape');
    await click('paste');
    await click('apply');
    assert.ok(await page.locator('#error').innerText());
    const value='<svg onload=alert(1)>字 & data'+'Z'.repeat(200)+'\n'+'log line\n'.repeat(150);
    await page.fill('#input',value);
    await key('End');
    await click('apply');
    assert.equal(await page.locator('#custom').textContent(),value);
    assert.equal(await page.locator('#custom svg').count(),0);
    await key('End');
    assert.ok((await pos(2))[1]>200);
    await click('zh');
    assert.equal(await page.locator('#custom').textContent(),value);
    assert.ok((await pos(2))[1]>200);
    const event=page.waitForEvent('download');
    await click('save');
    const download=await event;
    const card=fs.readFileSync(await download.path(),'utf8');
    assert.match(card,/Esc/);assert.match(card,/切换/);assert.ok(!card.includes('log line'));
    await click('sample');
    assert.ok(await page.locator('dialog[open]').count());
    await key('Escape');
    assert.equal(await page.locator('#custom').textContent(),value);
    await click('sample');await click('restore');
    assert.ok(await page.locator('#article').isVisible());
    await click('paste');
    await page.setInputFiles('#file',{name:'large.txt',mimeType:'text/plain',buffer:Buffer.alloc(262145)});
    assert.match(await page.innerText('#error'),/256/);
    await page.setInputFiles('#file',{name:'bad.txt',mimeType:'text/plain',buffer:Buffer.from([255,255])});
    await page.waitForFunction(()=>document.querySelector('#error').textContent.includes('UTF-8'));
    await page.setInputFiles('#file',{name:'input.txt',mimeType:'text/plain',buffer:Buffer.from('read locally')});
    await page.waitForFunction(()=>document.querySelector('#input').value==='read locally');
    await click('apply');
    assert.equal(await page.locator('#custom').textContent(),'read locally');
    await page.evaluate(()=>localStorage.setItem('lxph.language','bad'));
    await page.reload();assert.equal(await lang(),'en');
    for(const width of [960,1280,1440])for(const zoom of [1,1.25,2]){
      await page.setViewportSize({width:Math.floor(width/zoom),height:Math.floor(900/zoom)});
      for(const id of ['zh','en']){
        await click(id);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' / '+zoom);
        await click('pick1');await key('End');assert.ok((await pos(1))[1]>0);
        await key('Home');await key('Escape');
        await click('pick3');
        await page.locator('#pane3').evaluate(el=>el.scrollLeft=0);
        await key('ArrowRight');
        assert.ok((await pos(3))[0]>0,'The table should allow horizontal practice even in stacked layouts');
        await key('Escape');
      }
    }
    await page.setViewportSize({width:1280,height:900});
    for(const zoom of [1.25,2]){
      await page.evaluate(z=>document.documentElement.style.zoom=z,zoom);
      await click('pick2');await key('ArrowDown');
      assert.ok((await pos(2))[1]>0);
      await key('Escape');await click('setup');
      assert.ok(await page.evaluate(()=>document.querySelector('#help').scrollWidth<=document.querySelector('#help').clientWidth+1));
      await key('Escape');
    }
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('Unavailable')}}));
    await page.reload();assert.equal(await lang(),'en');await click('zh');assert.equal(await lang(),'zh-CN');
    await click('pick2');await key('ArrowDown');assert.equal((await pos(2))[1],48);
    assert.deepEqual(errors,[]);
    console.log('PASS file, keyboard, export, safely imported text, language, recovery, 18 desktop layouts, offline. Axe:',!!process.env.AXE_PATH);
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
