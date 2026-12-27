const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const channel = process.argv[3] || 'chrome';
async function run(name, check) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'fennel-'+name+'-'));
  const ctx = await chromium.launchPersistentContext(dir,{
    channel, headless:true, locale:'zh-CN', offline:true,
    viewport:{width:1440,height:900},ignoreDefaultArgs:['--disable-extensions'],
    args:['--enable-extensions','--enable-unsafe-extension-debugging']
  });
  try {
    ctx.setDefaultTimeout(8500);
    console.log(os.platform(),os.release(),channel,ctx.browser().version());
    const errors=[];
    ctx.on('weberror',event=>errors.push(event.error().message));
    await check(ctx);
    assert.deepEqual(errors,[]);
    console.log('PASS',name,channel);
  } finally {await ctx.close()}
}
async function shot(page,key) {
  if(process.env.SCREEN_DIR)await page.screenshot({path:path.join(process.env.SCREEN_DIR,key+'.png')});
}
async function axe(page) {
  const script=process.env.AXE_PATH || process.env.AXE_JS;
  if(!script)return;
  await page.evaluate(fs.readFileSync(script,'utf8'));
  const issues=await page.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]));
  assert.deepEqual(issues,[]);
  console.log('axe clean');
}
// An extension page in this disposable context drives Chromium's real zoom API.
// No manifest changes or extra permissions. Scope is the synthetic active test tab.
async function zoomDriver(ctx,p,id) {
  if(!id){
    const cdp=await ctx.browser().newBrowserCDPSession();
    ({id}=await cdp.send('Extensions.loadUnpacked',{path:path.resolve(__dirname,'../extension')}));
  }
  const control=await ctx.newPage();
  await control.goto('chrome-extension://'+id+'/popup.html');
  await control.waitForSelector('body[data-ready]');
  await p.bringToFront();
  const zoom=async factor=>{
    await control.evaluate(async f=>{
      const [t]=await chrome.tabs.query({active:true,currentWindow:true});
      await chrome.tabs.setZoom(t.id,f);
    },factor);
    await p.waitForFunction(f=>Math.abs(devicePixelRatio-f)<.01,factor);
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  };
  zoom.close=()=>control.close();
  return zoom;
}
module.exports={run,shot,axe,assert,path,fs,zoomDriver};
