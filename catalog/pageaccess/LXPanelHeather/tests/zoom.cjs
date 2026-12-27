const {chromium}=require('playwright');
const path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
  const [html,dir,channel]=process.argv.slice(2);
  const profile=require('node:fs').mkdtempSync(path.join(require('node:os').tmpdir(),'lxph-'));
  const ctx=await chromium.launchPersistentContext(profile,{channel,headless:true,locale:'zh-CN',offline:true,ignoreDefaultArgs:['--disable-extensions'],args:['--enable-extensions','--enable-unsafe-extension-debugging'],viewport:{width:1440,height:900}});
  try{
    const browser=ctx.browser(),session=await browser.newBrowserCDPSession();
    const {id}=await session.send('Extensions.loadUnpacked',{path:path.resolve(dir)});
    const page=ctx.pages()[0];
    await page.goto(pathToFileURL(html).href);
    const controls=await ctx.newPage();
    await controls.goto('chrome-extension://'+id+'/popup.html');
    await page.bringToFront();
    for(const width of [960,1280,1440]){
      await page.setViewportSize({width,height:900});
      for(const ratio of [1,1.25,2]){
        const result=await controls.evaluate(async value=>{
          const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
          await chrome.tabs.setZoomSettings(tab.id,{mode:'automatic',scope:'per-tab'});
          await chrome.tabs.setZoom(tab.id,value);
          return await chrome.tabs.getZoom(tab.id);
        },ratio);
        await page.waitForFunction(expected=>Math.abs(innerWidth-expected)<=2,width/ratio,{timeout:3500});
        console.log(channel,browser.version(),width,result,await page.evaluate(()=>[innerWidth,devicePixelRatio]));
        for(const sel of ['#zh','#en']){
          await page.click(sel);await page.click('#pick3');await page.locator('#pane3').evaluate(el=>el.scrollLeft=0);await page.keyboard.press('ArrowRight');
          assert.ok(await page.evaluate(()=>document.querySelector('#pane3').scrollLeft>0&&document.documentElement.scrollWidth<=innerWidth+1));
          await page.keyboard.press('Escape');
        }
      }
    }
    console.log('PASS browser tab zoom in isolated profile');
  }finally{await ctx.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
