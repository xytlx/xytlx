const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const dir=path.resolve(process.argv[2]||'extension'),channel=process.argv[3]||'chrome';
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'mark-ext-'));
async function run(folder,fixture){
  const ctx=await chromium.launchPersistentContext(path.join(tmp,fixture?'fixture':'release'),{
    channel,headless:true,offline:true,locale:'zh-CN',ignoreDefaultArgs:['--disable-extensions'],
    args:['--enable-extensions','--enable-unsafe-extension-debugging','--disable-background-networking']
  });
  const faults=[];
  try {
    console.log(os.platform(),os.release(),channel,ctx.browser().version(),fixture?'permission fixture':'release');
    ctx.on('request',r=>{if(/^https?:/.test(r.url()))faults.push(r.url())});
    const cdp=await ctx.browser().newBrowserCDPSession();
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:folder});
    const workerURL='chrome-extension://'+id+'/worker.js';
    const worker=ctx.serviceWorkers().find(w=>w.url()===workerURL) ||
      await ctx.waitForEvent('serviceworker',{predicate:w=>w.url()===workerURL,timeout:90000});
    assert.equal(await worker.evaluate(()=>chrome.action.onClicked.hasListeners()),true);
    console.log('Toolbar listener ready');
    const tab=ctx.pages()[0];await tab.goto('data:text/html,<title>Toolbar</title>');
    const targets=(await cdp.send('Target.getTargets',{filter:[{type:'tab'}]})).targetInfos;
    const t=targets.find(i=>i.url===tab.url());
    const launch=ctx.waitForEvent('page',{timeout:90000});
    await cdp.send('Extensions.triggerAction',{id,targetId:t.targetId});
    const p=await launch;console.log('Action opened a tab');p.setDefaultTimeout(60000);
    p.on('pageerror',e=>faults.push(e.message));
    await p.waitForURL('chrome-extension://'+id+'/index.html');
    await p.waitForSelector('.tile');
    assert.equal(await p.locator('html').getAttribute('lang'),'en');
    await p.click('#zh');await p.reload();assert.equal(await p.locator('html').getAttribute('lang'),'zh-CN');
    await p.click('#en');await p.click('#choose');
    assert.equal(await p.evaluate(()=>chrome.permissions.contains({permissions:['bookmarks']})),fixture);
    await p.fill('#folderId','https://bad.invalid/?id=1');await p.click('#read');
    await p.waitForSelector('#folderError:not(:empty)');
    if(!fixture){
      // A headless process has no native confirmation surface. Test cancel without granting anything.
      await p.evaluate(()=>{chrome.permissions.request=async opts=>{window.asked=opts;return false}});
      await p.fill('#folderId','1');await p.click('#read');
      await p.waitForFunction(()=>document.querySelector('#folderError').textContent.includes('declined'));
      assert.deepEqual(await p.evaluate(()=>window.asked),{permissions:['bookmarks']});
      await p.keyboard.press('Escape');assert.ok(await p.locator('.tile').count()>=24);
      await p.setInputFiles('#file',{name:'个人.html',mimeType:'text/html',buffer:Buffer.from('<DL><A HREF="https://one.invalid">Only</A></DL>')});
      await p.waitForFunction(()=>document.querySelectorAll('.tile').length===1);
      assert.equal(await p.evaluate(()=>chrome.permissions.contains({permissions:['bookmarks']})),false);
    }else{
      const folderId=await p.evaluate(async()=>{
        const create=o=>chrome.bookmarks.create(o);
        const a=await create({title:'Field',parentId:'1'});
        await create({title:'Other',parentId:'1',url:'https://outside.invalid'});
        for(const url of ['https://one.invalid','https://two.invalid'])await create({title:'Twin',parentId:a.id,url});
        const b=await create({title:'Sub',parentId:a.id});
        await create({title:'Nested',parentId:b.id,url:'https://nested.invalid'});
        window.original=JSON.stringify(await chrome.bookmarks.getTree());
        return a.id;
      });
      await p.fill('#folderId','chrome://bookmarks/?id='+folderId);await p.click('#read');
      await p.waitForFunction(()=>document.querySelectorAll('.tile').length===2);
      await p.click('.tile:nth-child(2)');assert.match(await p.textContent('#address'),/two.invalid/);
      await p.click('#earlier');await p.click('#zh');
      assert.equal(await p.evaluate(async()=>window.original===JSON.stringify(await chrome.bookmarks.getTree())),true);
    }
    const event=p.waitForEvent('download');await p.click('#export');
    const file=fs.readFileSync(await (await event).path(),'utf8');
    assert.ok(file.includes('one.invalid')&&!/outside.invalid|nested.invalid/.test(file));
    assert.deepEqual(faults,[]);console.log('PASS toolbar, language, folder boundary, export');
  } finally {await ctx.close()}
}
(async()=>{
  const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
  assert.deepEqual(manifest.optional_permissions,['bookmarks']);assert.ok(!manifest.permissions);
  await run(dir,false);
  // Second, isolated load with only the declaration changed, for the real bookmarks API.
  const fixture=path.join(tmp,'test add-on');fs.cpSync(dir,fixture,{recursive:true});
  manifest.permissions=manifest.optional_permissions;delete manifest.optional_permissions;
  fs.writeFileSync(path.join(fixture,'manifest.json'),JSON.stringify(manifest));
  await run(fixture,true);
})().catch(e=>{console.error(e);process.exitCode=1});
