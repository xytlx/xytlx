const {chromium} = require('playwright');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const channel = process.argv[3] || 'chrome';
const output = process.env.WRAP_PROOF;
const errors = [];

async function session(test, extension = false) {
  assert.ok(['msedge','chrome'].includes(channel));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wrap-'));
  const ctx = await chromium.launchPersistentContext(dir, {
    channel, headless:true, locale:'zh-CN', offline:true,
    viewport:{width:1440,height:900},
    ...(extension ? {ignoreDefaultArgs:['--disable-extensions'],
      args:['--enable-extensions','--enable-unsafe-extension-debugging']} : {})
  });
  try {
    console.log(channel,ctx.browser().version(),os.platform(),os.release());
    ctx.setDefaultTimeout(8000);
    ctx.on('weberror', e=>errors.push(e.error().message));
    await test(ctx);
    assert.deepEqual(errors,[]);
    console.log('PASS',path.basename(process.argv[1]),channel);
  } finally { await ctx.close(); }
}
async function shot(page,name) {
  if(output) await page.screenshot({path:path.join(output,name+'.png'),animations:'disabled'});
}
async function until(fn, label) {
  const end = Date.now()+9000;
  do {
    const result = await fn();
    if(result) return result;
    await new Promise(resolve=>setTimeout(resolve,45));
  } while(Date.now()<end);
  throw Error('Timed out waiting for '+label);
}
module.exports={session,shot,until};
