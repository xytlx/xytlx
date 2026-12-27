const fs = require('node:fs');
const {join} = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const evidence = process.env.LX_Q;
const channel = process.argv[3] || 'msedge';

async function launch(extension=false) {
  const profile=fs.mkdtempSync(join(evidence || require('node:os').tmpdir(),'tabsamara-'));
  const context=await chromium.launchPersistentContext(profile,{
    channel, headless:true, locale:'zh-CN', viewport:{width:1440,height:900},
    ignoreDefaultArgs:['--disable-extensions'],
    args:['--no-first-run','--disable-background-networking','--no-default-browser-check',
      '--disable-sync','--disable-component-update', ...(extension?['--enable-unsafe-extension-debugging']:[])]
  });
  context.setDefaultTimeout(9000);
  const errors=[];
  context.on('weberror', e=>errors.push(e.error().message));
  console.log(channel,context.browser().version());
  return {context,errors};
}
async function shot(page,name) {
  if (!evidence) return;
  await page.evaluate(async()=>{await document.fonts.ready;await Promise.all(document.getAnimations().map(a=>a.finished));});
  await page.screenshot({path:join(evidence,name+'.png'), animations:'disabled'});
}
async function check(page) {
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow');
  if(!process.env.LX_AXE) return;
  if (!await page.evaluate(()=>!!window.axe)) await page.evaluate(fs.readFileSync(process.env.LX_AXE,'utf8'));
  const issues=await page.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,4).map(n=>[n.target,n.failureSummary])]));
  assert.deepEqual(issues,[]);
}
module.exports={launch,shot,check,channel,assert,fs};
