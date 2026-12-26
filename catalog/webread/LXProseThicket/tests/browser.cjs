const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path'),fs=require('node:fs');
const assert=require('node:assert/strict');
const url=pathToFileURL(path.resolve(process.argv[2]||'LXProseThicket.html')).href;
const channel=process.argv[3]||'msedge';
async function test(){
  const browser=await chromium.launch({channel,headless:true});
  try {
    console.log(channel,browser.version());
    const ctx=await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:900}});
    let page=await ctx.newPage();
    const errors=[];
    ctx.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    ctx.on('weberror',e=>errors.push(e.error().message));
    ctx.setDefaultTimeout(4500);
    const $=s=>page.locator(s), click=s=>$(s).click(), lang=()=>$('html').getAttribute('lang');
    const shot=async name=>{if(process.env.LX_SHOTS)await page.screenshot({path:path.join(process.env.LX_SHOTS,name+'.png')})};
    async function audit(){
      if(!process.env.LX_AXE)return;
      await page.addScriptTag({path:process.env.LX_AXE});
      const issues=await page.evaluate(async()=>(await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]));
      assert.deepEqual(issues,[]);
    }
    await page.goto(url);
    assert.equal(await lang(),'en');
    assert.equal(await page.evaluate(()=>localStorage.length),0);
    await $('.entry').first().waitFor();
    await shot('en');await audit();
    await click('#down');await click('#zh');
    assert.equal(await $('#pageNo').textContent(),'2 / 5');
    await click('#up');await click('#en');
    await click('#filter-transition');assert.equal(await $('.entry').count(),1);
    await click('#filter-all');
    for(const w of [960,1280,1440]){
      for(const zoom of [1,1.25,2]){
        await page.setViewportSize({width:w,height:900});
        await page.evaluate(z=>document.documentElement.style.zoom=z,zoom);
        for(const id of ['#zh','#en']){
          await click(id);
          const problems=await page.evaluate(()=>['html','#review','#sheet','header'].filter(s=>{
            const el=document.querySelector(s);return el.scrollWidth>el.clientWidth+2;
          }));
          assert.deepEqual(problems,[],w+'@'+zoom+' '+problems);
        }
      }
    }
    await page.evaluate(()=>document.documentElement.style.zoom=1);
    await page.setViewportSize({width:1440,height:900});
    await click('#install'); assert.ok(await $('dialog[open]').isVisible());await page.keyboard.press('Escape');
    await click('#paste');await $('#analyze').press('Enter');
    await $('dialog[open] [role=alert]').waitFor();
    assert.ok((await $('dialog[open] [role=alert]').textContent()).length>0);
    await $('#input').fill('a'.repeat(30001));await click('#analyze');
    assert.ok(await $('#input').isVisible());
    const prose='We saw sea glass. We saw trees.\nI keep SEA glass. I like sea glass.\nHowever, morning came. However, rain followed.\n<svg onload=bad()>中文连续字。中文连续字。';
    await $('#input').fill(prose);
    await click('#draft [lang="zh-CN"]');assert.equal(await lang(),'zh-CN');
    assert.equal(await $('#input').inputValue(),prose);
    await click('#draft [lang="en"]');
    await click('#analyze');await page.locator("#draft").waitFor({state:'hidden'});
    await page.getByText('sea glass',{exact:true}).first().waitFor();
    await $('#next').focus();await page.keyboard.press('Enter');
    assert.match(await $('#position').textContent(),/2\s*\/\s*3/);
    await click('#zh');assert.equal(await lang(),'zh-CN');
    assert.match(await $('#position').textContent(),/2\s*\/\s*3/);
    await click('#clear');assert.equal(await page.evaluate(()=>CSS.highlights.size),0);
    await click('#clear');await click('#settings');
    await $('#minimum').selectOption('3');assert.equal(await $('.entry').count(),1);
    await $('#minimum').selectOption('2');
    await $('#custom').fill('SEA GLASS');await $('#custom').press('Enter');
    assert.doesNotMatch(await $('#list').textContent(),/sea glass/i);
    await click('.restore');await click('#settings');
    const download=page.waitForEvent('download');await click('#export');
    const file=await download;
    assert.match(fs.readFileSync(await file.path(),'utf8'),/校对报告[\s\S]+sea glass/i);
    await click('#edit');assert.equal(await $('#input').inputValue(),prose);
    await page.keyboard.press('Escape');
    const choosing=page.waitForEvent('filechooser',{timeout:5000});
    await click('#import');
    await (await choosing).setFiles({name:'bad.txt',mimeType:'text/plain',buffer:Buffer.from([0xff,0xff])});
    await page.waitForFunction(()=>document.querySelector('#error').textContent.includes('UTF'));
    const draft='每到清晨，我们来到旧码头。渔民把一盏铜灯挂在窗边。\n每到清晨，海雾都遮住旧码头。远处的灯塔只剩一点微光。\n然而，潮水比昨天退得更远。孩子们提着一盏铜灯走进礁石滩。\n每到清晨，我都在木栈桥上记下潮线。一本湿漉漉的航海日志摊在旧码头的长椅上。\n然而，风向忽然变了。船头又亮起一盏铜灯。';
    await $('#file').setInputFiles({name:'潮汐笔记.txt',mimeType:'text/plain',buffer:Buffer.from(draft)});
    await page.waitForFunction(()=>document.querySelector('#input').value.startsWith('每到'));
    await click('#analyze');await page.locator("#draft").waitFor({state:'hidden'});await click('#next');await shot('zh');await audit();
    await click('#ignore');await click('.restore');await click('#settings');
    await click('#sample');await click('#edit');assert.equal(await $('#input').inputValue(),draft);
    await $('#input').fill('Only unique text.');
    await click('#analyze');await $('.nothing').waitFor();
    assert.ok(await $('#export').isDisabled());
    await page.close();page=await ctx.newPage();await page.goto(url);
    assert.equal(await lang(),'zh-CN');
    await page.evaluate(()=>localStorage.setItem('LXProseThicket.lang','bad'));
    await page.reload();assert.equal(await lang(),'en');
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}}));
    await page.reload();await click('#zh');assert.equal(await lang(),'zh-CN');
    await click('#en');await click('#next');assert.equal(await lang(),'en');
    assert.deepEqual(errors,[]);
    console.log('PASS example, paste, file, invalid data, report, ignore, threshold, keyboard, language, storage, widths and CSS zoom'+(process.env.LX_AXE?', axe':''));
  }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1});
