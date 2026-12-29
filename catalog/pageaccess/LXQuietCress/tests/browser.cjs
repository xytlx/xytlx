'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const os=require('node:os');
const {pathToFileURL}=require('node:url');
const file=path.resolve(process.argv[2]||'LXQuietCress.html');
const channel=process.argv[3]||'chrome';
async function main(){
  assert.ok(fs.existsSync(file),'Standalone reader missing');
  const browser=await chromium.launch({channel,headless:true,args:['--disable-background-networking']});
  try{
    console.log(os.platform(),os.release(),channel,browser.version());
    const ctx=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:960}});
    const page=await ctx.newPage();
    page.setDefaultTimeout(30000);
    const errors=[],network=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url());});
    const el=s=>page.locator(s);
    const click=s=>el(s).click();
    const lang=()=>el('html').getAttribute('lang');
    const src=el('#source');
    const hidden=()=>el('#feed .metric[data-hidden="true"]').count();
    const input=async text=>{
      await src.fill(text);
      await page.waitForFunction(()=>document.querySelector('main').getAttribute('aria-busy')==='false');
    };
    async function capture(name){
      if(process.env.CAPTURE)await page.screenshot({path:path.join(process.env.CAPTURE,name+'.png')});
    }
    async function audit(){
      if(!process.env.AXE_PATH)return;
      await page.evaluate(fs.readFileSync(process.env.AXE_PATH,'utf8')+'\n;void 0');
      const hits=await page.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes[0].target,v.nodes[0].failureSummary]));
      assert.deepEqual(hits,[]);
    }
    await page.goto(pathToFileURL(file).href);
    await el('#mask').waitFor();
    assert.equal(await lang(),'en');
    assert.equal(await page.evaluate(()=>localStorage.length),0);
    assert.equal(await hidden(),0);
    const sample=await src.inputValue();
    assert.ok(sample.includes('likes'));
    await capture('en');
    await audit();
    await click('#mask');
    assert.ok(await hidden()>=3);
    assert.ok(!await src.isVisible(),'unblurred source would expose the counts');
    await el('#feed .metric').first().click();
    assert.equal(await hidden(),await el('#feed .metric').count()-1);
    await capture('action');
    await click('#zh');
    assert.equal(await lang(),'zh-CN');
    assert.equal(await src.inputValue(),sample);
    assert.equal(await hidden(),await el('#feed .metric').count()-1);

    await audit();
    await click('#mask');
    assert.equal(await hidden(),0);
    await click('#compare');
    await input('# 潮汐表上的清晨\n早上 6 点 15 分，第一班渡轮靠了岸。码头上多了 3 辆单车和一只睡眼惺忪的小狗。\n1,284 个赞 | 36 反应\n\n# 沙滩上的地图\n退潮后，岩石间留下了 12 个小水洼。到中午，它们已经连成一片。\n点赞 856\n\n# 岬角灯塔\n灯塔每 15 秒闪两次。数到第 8 组，海雾又漫了上来。\n获赞 2.4万 | 爱心 92');
    await capture('zh');
    await audit();
    await click('#en');
    await click('#empty');
    if(await el('#confirm').isVisible())await click('#confirm');
    assert.equal(await src.inputValue(),'');
    assert.ok(await el('#mask').isDisabled());
    await input('On day 12 the boat left at 06:30.\n42 likes | 8 replies\n\n发现 7 只鸟。\n赞 25');
    await click('#mask');
    assert.equal(await hidden(),2);
    const feed=await el('#feed').innerText();
    assert.ok(feed.includes('06:30')&&feed.includes('8 replies')&&!feed.includes('42'));
    await el('#feed .metric').first().click();
    await click('#share');
    const result='On day 12 the boat left at 06:30.\n8 replies\n\n发现 7 只鸟。';
    assert.equal(await el('#excerpt').inputValue(),result);
    await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:undefined,configurable:true}));
    await click('#copy');
    assert.equal(await page.evaluate(()=>window.getSelection().toString()),result);
    const dl=page.waitForEvent('download');
    await click('#save');
    const download=await dl;
    assert.equal(fs.readFileSync(await download.path(),'utf8'),result);
    await page.keyboard.press('Escape');
    await click('#compare');
    await click('#sample');
    await click('#cancel');
    assert.ok((await src.inputValue()).includes('42 likes'));
    await click('#guide');
    assert.ok(await el('#manual').isVisible());
    await page.keyboard.press('Escape');
    await input('{invalid');
    assert.ok(await el('#mask').isDisabled() && await el('#share').isDisabled());
    assert.match(await el('#message').innerText(),/JSON/);
    await input('[{"text":"<img src=x> 21 samples","likes":444,"反应":5}]');
    assert.equal(await el('#feed img').count(),0);
    await click('#mask');
    assert.equal(await hidden(),2);
    await click('#mask');
    await click('#compare');
    await input('9 ordinary lines and no reaction');
    assert.ok(await el('#mask').isDisabled());
    await src.focus();
    await page.keyboard.press('Alt+/');
    await el('#query').fill('share');
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'share');
    await page.keyboard.press('Alt+/');
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'share');
    await click('#zh');
    await page.reload();
    assert.equal(await lang(),'zh-CN');
    await page.evaluate(()=>localStorage.setItem('lxqc.lang','xx'));
    await page.reload();
    assert.equal(await lang(),'en');
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('denied');}}));
    await page.reload();
    await click('#zh');
    assert.equal(await lang(),'zh-CN');
    await click('#en');
    await input('a'.repeat(600)+'\n赞 2');
    for(const width of [1080,800,690]){
      await page.setViewportSize({width,height:700});
      for(const id of ['#zh','#en']){
        await click(id);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'desktop overflow '+width);
      }
    }
    assert.deepEqual(network,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS desktop, offline, languages, search, mask, restore, JSON, literal text, share & TXT bytes');
  }finally{await browser.close();}
}
main().catch(err=>{console.error(err);process.exitCode=1;});
