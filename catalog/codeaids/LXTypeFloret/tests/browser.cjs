'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const [file,channel='msedge']=process.argv.slice(2);
const key='LXTypeFloret.lang';
const data={
  workspace:'Iris',
  tools:[
    {name:'lookup',access:'read',timeout:15},
    {name:'draft',access:'write',confirm:true},
    {name:'publish',access:'review',confirm:true},
    {name:'inspect',access:'read',timeout:30}
  ],
  'dry-run':true,
  retries:[1,3,5],
  fallback:null
};
async function main(){
  assert.ok(file && fs.existsSync(file),'Build the offline page first');
  const browser=await chromium.launch({channel,headless:true});
  try{
    const ctx=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900}});
    const page=await ctx.newPage(), errors=[], remote=[];
    page.setDefaultTimeout(5500);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(/^https?:/.test(r.url()))remote.push(r.url())});
    const at=s=>page.locator(s);
    const click=s=>at(s).click();
    const wait=()=>page.waitForFunction(()=>document.querySelector('#save')?.disabled===false && document.body.dataset.state==='ready');
    const lang=()=>at('html').getAttribute('lang');
    const shot=async name=>{
      if(process.env.CAPTURES)await page.screenshot({path:path.join(process.env.CAPTURES,name+'.png'),animations:'disabled'});
    };
    async function audit(stage) {
      if(!process.env.AXE_JS)return;
      await page.evaluate(fs.readFileSync(process.env.AXE_JS,'utf8'));
      const violations=await page.evaluate(async()=> (await axe.run(document)).violations.map(v=>[v.id,v.nodes.slice(0,4).map(n=>[n.target,n.failureSummary])]));
      assert.deepEqual(violations,[],stage+JSON.stringify(violations));
      console.log('axe',stage,'0 violations');
    }
    async function layout(){
      const metrics=await page.evaluate(()=>({
        overflow:document.documentElement.scrollWidth-innerWidth,
        clipped:[...document.querySelectorAll('button:not(.branch),h1,h2')].filter(e=>e.offsetWidth && e.scrollWidth>e.clientWidth+2).map(e=>e.id||e.innerText)
      }));
      assert.ok(metrics.overflow<=1 && !metrics.clipped.length,JSON.stringify(metrics));
    }
    await page.goto(pathToFileURL(file).href);await wait();
    console.log(channel,browser.version(),await page.title());
    assert.equal(await lang(),'en');
    assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);
    assert.match(await page.title(),/LXTypeFloret/);
    assert.ok((await at('#source').inputValue()).includes('agents'));
    assert.match(await at('#literal').innerText(),/"read"/);
    assert.ok(await at('#code mark').count()>=2);
    await layout();await shot('en');await audit('en');
    console.log((await at('body').ariaSnapshot()).slice(0,600));
    await click('#help');assert.ok(await at('#guide').isVisible());await page.keyboard.press('Escape');
    await click('#clear');
    assert.equal(await at('#source').inputValue(),'');
    assert.ok(await at('#save').isDisabled());
    await click('#sample');await wait();
    await at('#source').fill('{"a":1,"a":2}');
    await page.waitForFunction(()=>document.body.dataset.state==='error');
    assert.match(await at('#feedback').innerText(),/Duplicate/);
    assert.ok(await at('#save').isDisabled());
    await click('#sample');await click('#cancel');
    assert.equal(await at('#source').inputValue(),'{"a":1,"a":2}');
    await click('#clear');await click('#replace');
    const chooser=page.waitForEvent('filechooser');
    await click('#open');
    await (await chooser).setFiles({name:'iris.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data,null,2))});
    await wait();
    await click('#array');
    const branch=at('[data-path="$.tools[*].access"]');
    await branch.focus();await page.keyboard.press('Enter');await wait();
    assert.equal(await at('#literal').innerText(),'"read" | "write" | "review"');
    assert.match(await at('#code').textContent(),/confirm\?: true/);
    await click('#wide');assert.match(await at('#code').textContent(),/access: string/);
    await click('#exact');
    await at('#name').fill('IrisConfig');await wait();
    await shot('action');
    const download=page.waitForEvent('download');await click('#save');
    const dl=await download;
    assert.equal(dl.suggestedFilename(),'IrisConfig.d.ts');
    const output=fs.readFileSync(await dl.path(),'utf8');
    assert.match(output,/export type IrisConfig = /);
    assert.ok(output.includes('export type SelectedValue = "read" | "write" | "review";'));
    await click('#zh');await wait();assert.equal(await lang(),'zh-CN');
    assert.equal(await at('#source').inputValue(),JSON.stringify(data,null,2));
    assert.equal(await at('#selector').inputValue(),'$.tools[*].access');
    assert.equal(await at('#array').getAttribute('aria-pressed'),'true');
    await click('[data-path="$.retries[*]"]');await wait();
    assert.equal(await at('#literal').innerText(),'1 | 3 | 5');
    await shot('zh');await audit('zh');
    for(const language of ['zh','en']){
      await click('#'+language);
      for(const width of [960,1280,1440]){
        await page.setViewportSize({width,height:820});
        for(const zoom of [1,1.25,2]){
          await page.evaluate(n=>{document.documentElement.style.zoom=n},zoom);
          await layout();
          await at('#selector').fill('$.tools[0].name');await at('#selector').press('Enter');
          assert.equal(await at('#literal').innerText(),'"lookup"');
          await click('[data-path="$.tools[*].access"]');
          assert.match(await at('#literal').innerText(),/write/);
          console.log(language,width,'CSS zoom',zoom,'OK');
        }
      }
    }
    await page.evaluate(()=>document.documentElement.style.zoom=1);
    await at('#selector').fill('../bad');await at('#selector').press('Enter');
    assert.ok(await at('#save').isDisabled());
    await click('[data-path="$.tools[*].access"]');await wait();
    await at('#source').fill('{"x":"</script><img src=x>","__proto__":true}');await wait();
    assert.match(await at('#code').textContent(),/<img src=x>/);
    assert.equal(await at('#code img').count(),0);
    await at('#source').fill('{"x":2,"n":[1,2,3]}');await wait();
    await click('#format');
    assert.equal(await at('#source').inputValue(),JSON.stringify({x:2,n:[1,2,3]},null,2));
    await at('#name').fill('invalid;');
    assert.ok(await at('#save').isDisabled());
    await at('#name').fill('Config');await wait();
    await at('#source').fill('{"x":9007199254740993}');
    await page.waitForFunction(()=>document.body.dataset.state==='error');
    assert.match(await at('#feedback').innerText(),/rounded/);
    await click('#locate');
    assert.equal(await at('#source').evaluate(e=>e.selectionStart),5);
    await click('#sample');await click('#replace');await wait();
    await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:undefined}));
    await click('#copyUnion');
    assert.equal(await at('#copyText').inputValue(),'export type SelectedValue = "read" | "write" | "review";');
    await click('#done');
    await click('#copy');
    assert.match(await at('#copyText').inputValue(),/export type Config/);
    await click('#done');
    await at('#file').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from([255,255])});
    await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('UTF-8'));
    assert.ok((await at('#source').inputValue()).includes('Orchid'));
    await click('#zh');await page.reload();await wait();assert.equal(await lang(),'zh-CN');
    await page.evaluate(k=>localStorage.setItem(k,'xx'),key);await page.reload();await wait();
    assert.equal(await lang(),'en');
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('unavailable')}}));
    await page.reload();await wait();assert.equal(await lang(),'en');
    await click('#zh');await wait();assert.equal(await lang(),'zh-CN');
    await click('#en');assert.equal(await lang(),'en');
    assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
    console.log('PASS storage, recovery, selection, file, download, languages, keyboard, offline');
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
