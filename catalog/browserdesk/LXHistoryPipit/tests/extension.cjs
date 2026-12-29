'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const assert=require('node:assert/strict');
const dir=path.resolve(process.argv[2]||'extension');
const channel=process.argv[3]||'chrome';
async function run(){
  const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json')));
  assert.deepEqual(manifest.optional_permissions,['history']);
  assert.ok(!manifest.permissions && !manifest.host_permissions && !manifest.content_scripts);
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'pipit-'));
  const ctx=await chromium.launchPersistentContext(profile,{channel,headless:true,offline:true,locale:'zh-CN',
    viewport:{width:1440,height:900},ignoreDefaultArgs:['--disable-extensions'],
    args:['--enable-extensions','--enable-unsafe-extension-debugging','--disable-background-networking']});
  try {
    console.log(process.platform,os.release(),channel,ctx.browser().version());
    const cdp=await ctx.browser().newBrowserCDPSession();
    const load=async path=>(await cdp.send('Extensions.loadUnpacked',{path})).id;
    const id=await load(dir);
    const tab=ctx.pages()[0];
    await tab.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<title>'+(r.request().url().includes('dock')?'Harbor departure board':'Island survey map')+'</title><p>Field test</p>'}));
    for(const url of ['charts.test/bay?q=a','private.charts.test/x','mail.charts.test/x','other.test/','charts.test/dock','charts.test/bay?q=a'])
      await tab.goto('https://'+url);
    const target=(await cdp.send('Target.getTargets',{filter:[{type:'tab'}]})).targetInfos[0];
    const page=ctx.waitForEvent('page'); page.catch(()=>{});
    await cdp.send('Extensions.triggerAction',{id,targetId:target.targetId});
    let p=await page;
    await p.waitForLoadState();
    assert.ok(p.url().startsWith('chrome-extension://'+id+'/'));
    const errors=[];
    function watch(){
      p.setDefaultTimeout(35000);
      p.on('pageerror',e=>errors.push(e.message));
      p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network')});
    }
    watch();
    const has=()=>p.evaluate(()=>chrome.permissions.contains({permissions:['history']}));
    assert.equal(await has(),false);
    assert.equal(await p.locator('html').getAttribute('lang'),'en');
    await p.click('#zh');await p.click('#capture');
    await p.fill('#allowSites','charts.test');
    await p.fill('#blockSites','private.charts.test');
    await p.click('#enIn');
    assert.equal(await p.inputValue('#allowSites'),'charts.test');
    await p.fill('#allowSites','*');await p.click('#read');
    await p.locator('#readError:not(:empty)').waitFor();
    assert.equal(await has(),false);
    await p.fill('#allowSites','charts.test');
    // Headless browsers have no user to approve a native grant. Exercise refusal first.
    await p.evaluate(()=>{chrome.permissions.request=async()=>false});
    await p.click('#read');await p.waitForFunction(()=>document.querySelector('#readError').textContent.includes('permission'));
    assert.equal(await has(),false);
    await p.reload();
    const copy=path.join(profile,'fixture');
    fs.cpSync(dir,copy,{recursive:true});
    const fixture=path.join(copy,'manifest.json');
    const required={...manifest,permissions:manifest.optional_permissions};
    delete required.optional_permissions;
    fs.writeFileSync(fixture,JSON.stringify(required));
    const testId=await load(copy);
    const url='chrome-extension://'+testId+'/index.html';
    await p.goto(url);
    assert.equal(await has(),true);
    fs.copyFileSync(path.join(dir,'manifest.json'),fixture);
    assert.equal(await load(copy),testId);
    await new Promise(resolve=>setTimeout(resolve,1600));
    if(p.isClosed()){p=await ctx.newPage();watch()}
    await p.goto(url);
    assert.equal(await has(),true,'Optional grant retained after fixture reload');
    assert.deepEqual(await p.evaluate(()=>chrome.runtime.getManifest().optional_permissions),['history']);
    await p.click('#capture');await p.fill('#allowSites','charts.test');await p.fill('#blockSites','private.charts.test');
    await p.click('#read');
    await p.locator('#captureDialog[open]').waitFor({state:'hidden'});
    assert.equal(await has(),false);
    assert.equal(await p.innerText('#count'),'3');
    await p.mouse.move(0,0);if(process.env.PIPIT_SCREENSHOTS) await p.screenshot({path:path.join(process.env.PIPIT_SCREENSHOTS,'action.png')});
    await p.click('#export');
    const pending=p.waitForEvent('download');
    await p.click('#save');
    const data=JSON.parse(fs.readFileSync(await (await pending).path(),'utf8'));
    assert.deepEqual(data.visits.map(v=>v.url).sort(),['https://charts.test/bay','https://charts.test/bay','https://charts.test/dock']);
    assert.ok(data.visits[0].at>data.visits[2].at);
    await p.click('#zh');await p.reload();
    assert.equal(await p.locator('html').getAttribute('lang'),'zh-CN');
    assert.equal(await has(),false);
    assert.deepEqual(errors,[]);
    console.log('PASS MV3 toolbar, grant boundary, local history, scope, timestamps, export and revocation');
  } finally {await ctx.close();fs.rmSync(profile,{recursive:true,force:true,maxRetries:4})}
}
run().catch(e=>{console.error(e);process.exitCode=1});
