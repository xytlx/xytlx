'use strict';
const {chromium}=require('playwright');
const path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const url=pathToFileURL(path.resolve(process.argv[2]||'LXReopenOriole.html')).href;
const channel=process.argv[3]||'chrome';
const shots=process.env.ORIOLE_SHOTS;
const fixture={sessions:[
  {window:{tabs:[{title:'A very long title '.repeat(32),url:'https://atlas.test/'+ 'x'.repeat(500)},
    {title:'石滩 <img src=x onerror=alert(1)>',url:'https://tide.test/b?x=1&y=2'}]}},
  {tab:{url:'https://notes.test/#页',title:'Map'}},
]};
async function main(){
  const browser=await chromium.launch({channel,headless:true,timeout:150000});
  try {
    console.log(os.platform(),os.release(),channel,browser.version());
    const ctx=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900}});
    const errors=[],network=[];
    ctx.on('request',r=>{if(/^https?:/.test(r.url())) network.push(r.url())});
    const p=await ctx.newPage();
    p.setDefaultTimeout(60000);
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error') errors.push(m.text())});
    const click=s=>p.locator(s).click();
    const lang=()=>p.locator('html').getAttribute('lang');
    const upload=async data=>p.locator('#file').setInputFiles({name:'我的 快照.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
    const download=async s=>{
      const pending=p.waitForEvent('download'); await click(s);
      return fs.readFileSync(await (await pending).path(),'utf8');
    };
    await p.goto(url);
    assert.equal(await lang(),'en');
    assert.ok(await p.locator('.entry').count()>=6);
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    if(shots)await p.screenshot({path:path.join(shots,'en.png')});
    await click('#search');
    await p.keyboard.press('Alt+/'); await p.fill('#command','import'); await p.keyboard.press('Enter');
    assert.equal(await p.evaluate(()=>document.activeElement.id),'import');
    await p.keyboard.press('Alt+/'); await p.keyboard.press('Escape');
    assert.equal(await p.evaluate(()=>document.activeElement.id),'import');
    await p.locator('.pick').first().click();
    await click('#zh'); assert.equal(await lang(),'zh-CN');
    assert.equal(await p.locator('.pick:checked').count(),1);
    if(shots){
      await p.locator('.pick').nth(1).click(); await p.locator('.pick').nth(3).click();
      await click('#review');
      await p.waitForFunction(()=>!document.getAnimations().length);
      await p.screenshot({path:path.join(shots,'zh.png')});
      await p.keyboard.press('Escape');
    }
    await p.reload(); assert.equal(await lang(),'zh-CN');
    await click('#en');
    await click('#snapshot');
    const snapshot=JSON.parse(await download('#confirm'));
    assert.equal(snapshot.sessions.length,9);
    if(process.env.ORIOLE_BRIDGE){
      await p.locator('#file').setInputFiles(process.env.ORIOLE_BRIDGE);
      await p.waitForSelector('#status[data-key="loaded"]');
      await p.fill('#search','inlet');
      assert.equal(await p.locator('.page-row').count(),2);
      await p.reload();
    }
    await upload(fixture);
    await p.waitForSelector('#status[data-key="loaded"]');
    assert.equal(await p.locator('.entry').count(),2);
    assert.equal(await p.locator('#preview img').count(),0);
    await p.locator('.pick').nth(1).click();
    await p.fill('#search','map'); await click('#zh'); assert.equal(await p.inputValue('#search'),'map');
    await p.locator('.pick').first().click();
    await upload({sessions:[{tab:{url:'javascript:void(0)'}}]});
    await p.waitForSelector('#status[data-key="invalid"]');
    assert.equal(await p.inputValue('#search'),'map');
    await click('#review');
    const list=await download('#text');
    assert.deepEqual(list.trim().split('\n'),[fixture.sessions[0].window.tabs[1].url,fixture.sessions[1].tab.url]);
    assert.deepEqual(JSON.parse(await download('#json')).map(t=>t.url),list.trim().split('\n'));
    await p.keyboard.press('Escape');
    await click('#clear'); await p.fill('#search','');
    await click('#windows'); await click('#allPages');
    assert.equal(await p.locator('.pick:checked').count(),2);
    for (const width of [1100,800,680]) {
      await p.setViewportSize({width,height:680});
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    await p.setViewportSize({width:1024,height:720});
    await p.evaluate(()=>document.documentElement.style.zoom='2');
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'200% zoom');
    await p.evaluate(()=>document.documentElement.style.zoom='');
    await p.fill('#search','no-result'); assert.equal(await p.locator('.entry').count(),0);
    await click('#reset'); await click('#clear'); await upload([]); await click('#confirm');
    await p.waitForSelector('#status[data-key="loaded"]');
    assert.equal(await p.locator('.entry').count(),0);
    await click('#source'); await click('#confirm');
    assert.equal(await p.locator('.entry').count(),9);
    await p.evaluate(()=>localStorage.setItem('LXReopenOriole.lang','bad'));
    await p.reload(); assert.equal(await lang(),'en');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}}));
    await p.reload(); await click('#zh'); assert.equal(await lang(),'zh-CN');
    assert.deepEqual(network,[]); assert.deepEqual(errors,[]);
    console.log('PASS desktop, sample, command search, import, failure recovery, selection, downloads, locales, no remote requests');
  }finally{await browser.close()}
}
main().catch(err=>{console.error(err);process.exitCode=1});
