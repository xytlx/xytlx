'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {article} = require('./fixture.cjs');
const base='https://harbor.test/notes/day';
const channel=process.argv[3]||'msedge';
const output=process.env.LX_SCREENSHOTS;

async function open(extension=false) {
  assert.ok(['msedge','chrome'].includes(channel));
  const profile=fs.mkdtempSync(path.join(process.env.LX_Q||os.tmpdir(),'reedlet-'));
  const ctx=await chromium.launchPersistentContext(profile,{
    headless:true,channel,acceptDownloads:true,locale:'zh-CN',
    viewport:{width:1440,height:900},
    ignoreDefaultArgs:['--disable-extensions'],
    args:['--disable-background-networking','--no-first-run','--disable-sync',
      ...(extension?['--enable-unsafe-extension-debugging']:[])]
  });
  ctx.setDefaultTimeout(20000);
  console.log(channel,ctx.browser()?.version(),os.platform(),os.release());
  const errors=[],network=[];
  const track=p=>p.on('pageerror',err=>errors.push(err.message));
  ctx.pages().forEach(track);ctx.on('page',track);
  await ctx.route(/^https?:/,async r=>{
    const url=r.request().url();
    if(extension && r.request().isNavigationRequest() && [base+'?session=fake',base+'/other',base+'/none'].includes(url)){
      return r.fulfill({contentType:'text/html; charset=utf-8',body:url.endsWith('/other')?'<main>OTHERTAB</main>':url.endsWith('/none')?'<p>No article</p>':article.replace('</article>','<style>.concealed{display:none}</style><div class="concealed">SECRET</div></article>')});
    }
    network.push(url);return r.abort();
  });
  return {ctx,finish:()=>{assert.deepEqual(network,[]);assert.deepEqual(errors,[]);console.log('PASS: no unexpected page requests or exceptions');}};
}
async function shot(page,name){
  if(output)await page.screenshot({path:path.join(output,name+'.png'),animations:'disabled'});
}
async function audit(page){
  if(!process.env.LX_AXE)return;
  const session=await page.context().newCDPSession(page);
  const result=await session.send('Runtime.evaluate',{expression:fs.readFileSync(process.env.LX_AXE,'utf8')+'\n;axe.run().then(r=>r.violations.map(v=>[v.id,v.nodes.map(n=>[n.target,n.failureSummary])]))',awaitPromise:true,returnByValue:true});
  assert.deepEqual(result.result.value,[]);
  await session.detach();
}
async function save(p) {
  const download=p.waitForEvent('download');
  await p.click('#save');
  const f=await download;
  assert.ok(f.suggestedFilename().endsWith('.md'));
  assert.equal(fs.readFileSync(await f.path(),'utf8'),await p.inputValue('#md'));
}
module.exports={open,shot,audit,save,base,assert,fs,path};
