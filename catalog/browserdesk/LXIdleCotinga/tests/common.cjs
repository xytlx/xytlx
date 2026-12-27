const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const channel = process.argv[3] || 'chrome';
async function launch(live) {
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'cotinga-'));
  const ctx = await chromium.launchPersistentContext(dir, {
    channel, headless:true, locale:'zh-CN', offline:true, viewport:{width:1440,height:900},
    ignoreDefaultArgs:live ? ['--disable-extensions'] : [],
    args:live ? ['--enable-unsafe-extension-debugging','--enable-extensions'] : []
  });
  console.log(process.platform,require('node:os').release(),channel,ctx.browser().version());
  ctx.setDefaultTimeout(10000);
  return ctx;
}
async function shot(p,name) {
  if (process.env.LX_SHOTS && channel==='chrome')
    await p.screenshot({path:path.join(process.env.LX_SHOTS,name+'.png'), animations:'disabled'});
}
async function audit(p) {
  const tree = await p.locator('body').ariaSnapshot();
  assert.match(tree,/button/);
  if (!process.env.AXE_PATH) return;
  await p.evaluate(fs.readFileSync(process.env.AXE_PATH,'utf8'));
  const issues = await p.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes[0].target,v.nodes[0].failureSummary]));
  assert.deepEqual(issues,[]);
}
async function zoomTest(p) {
  const cdp=await p.context().newCDPSession(p);
  for (const scale of [1.25,2,1]) {
    await cdp.send('Emulation.setPageScaleFactor',{pageScaleFactor:scale});
    await p.waitForFunction(value=>Math.abs(visualViewport.scale-value)<0.05,scale);
    assert.ok(await p.locator('#zh').isEnabled());
  }
  await cdp.detach();
}
module.exports = {launch,shot,audit,assert,fs,path,zoomTest};
