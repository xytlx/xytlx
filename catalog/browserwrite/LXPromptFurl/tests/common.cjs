const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const channel = process.argv[3] || 'chrome';
const input = path.resolve(process.argv[2]);
const shot = process.env.FURL_SHOTS;
async function capture(page, name) {
  if (shot) await page.screenshot({path:path.join(shot,name+'.png'), animations:'disabled'});
}
async function audit(page, label) {
  if (!process.env.AXE_PATH) return;
  await page.evaluate(fs.readFileSync(process.env.AXE_PATH,'utf8'));
  const issues = await page.evaluate(async () => (await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]));
  assert.deepEqual(issues,[],label+' '+JSON.stringify(issues));
}
async function run(extension, fn) {
  assert.ok(['msedge','chrome'].includes(channel));
  const profile = fs.mkdtempSync(path.join(process.env.FURL_PROFILES||os.tmpdir(),'furl-'));
  const context = await chromium.launchPersistentContext(profile, {
    channel, headless:true, viewport:{width:1440,height:900}, locale:'zh-CN',
    ignoreDefaultArgs: ['--disable-extensions'],
    args: ['--disable-background-networking','--enable-unsafe-extension-debugging']
  });
  const errors = [];
  context.on('weberror', e=>errors.push(e.error().message));
  context.setDefaultTimeout(30000);
  try {
    await context.setOffline(true);
    console.log(channel, context.browser().version(), extension?'MV3':'file');
    await fn(context);
    assert.deepEqual(errors,[]);
    console.log('PASS', channel);
  } finally { await context.close(); }
}
module.exports={assert,run,input,capture,audit,fs,path};
