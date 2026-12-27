// Optional native zoom test on an isolated browser. No changes to the manifest.
const {session}=require('./session.cjs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
session(async ctx=>{
  const cdp=await ctx.browser().newBrowserCDPSession();
  const {id}=await cdp.send('Extensions.loadUnpacked',{path:path.resolve(process.argv[4]||'extension')});
  const tool=ctx.pages()[0];
  await tool.goto('chrome-extension://'+id+'/popup.html');
  const page=await ctx.newPage();
  await page.goto(pathToFileURL(path.resolve(process.argv[2]||'LXWrapSandpiper.html')).href);
  const zoom=async factor=>tool.evaluate(async f=>{
    const [current]=await chrome.tabs.query({active:true,currentWindow:true});
    await chrome.tabs.setZoom(current.id,f);
    return chrome.tabs.getZoom(current.id);
  },factor);
  for(const width of [960,1280,1440]) {
    await page.setViewportSize({width,height:900});
    for(const factor of [1.25,2,1]) {
      const actual=await zoom(factor);
      assert.ok(Math.abs(actual-factor)<0.01);
      await page.waitForFunction(({width,factor})=>Math.abs(innerWidth-width/factor)<2,{width,factor});
      for(const lang of ['en','zh']) {
        await page.click('#'+lang);
        await page.click('#anywhere');
        assert.equal(await page.textContent('#after'),'0 px');
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      }
      console.log('Zoom',width,actual,await page.evaluate(()=>[innerWidth,devicePixelRatio]));
    }
  }
},true);
