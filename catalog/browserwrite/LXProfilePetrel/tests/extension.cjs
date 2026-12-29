const {chromium}=require('playwright')
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const assert=require('node:assert/strict')
const {run,url}=require('./journey.cjs')
const dir=path.resolve(process.argv[2]||'extension')
const channel=process.argv[3]||'chrome'
async function main(){
  const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'))
  assert.deepEqual(manifest.permissions,['activeTab'])
  assert.equal(manifest.manifest_version,3)
  for(const key of ['host_permissions','content_scripts','optional_permissions'])assert.equal(key in manifest,false)
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'profile-petrel-'))
  const ctx=await chromium.launchPersistentContext(profile,{channel,headless:true,timeout:120000,locale:'zh-CN',offline:true,
    ignoreDefaultArgs:['--disable-extensions'],args:['--enable-extensions','--enable-unsafe-extension-debugging','--disable-background-networking']})
  try {
    const browser=ctx.browser()
    console.log(os.platform(),os.release(),channel,browser.version())
    const errors=[]
    ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)))
    const cdp=await browser.newBrowserCDPSession()
    await cdp.send('Target.setDiscoverTargets',{discover:true})
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:dir})
    const ours=w=>w.url()===('chrome-extension://'+id+'/worker.js')
    const worker=ctx.serviceWorkers().find(ours)||await ctx.waitForEvent('serviceworker',{predicate:ours,timeout:45000})
    assert.ok(await worker.evaluate(()=>chrome.action.onClicked.hasListeners()))
    const page=ctx.pages()[0]
    await ctx.route('**/*',route=>{
      // Local extension files must be loaded from the actual unpacked folder.
      if(route.request().url().startsWith('chrome-extension://'+id+'/'))return route.continue()
      if(route.request().resourceType()==='document' && route.request().url().startsWith('https://people.example.org/'))return route.fulfill({contentType:'text/html',body:'<title>Hidden title</title><h1>Never collect</h1>'})
      errors.push('unexpected request')
      return route.abort()
    })
    async function visit(link){
      await page.bringToFront()
      await page.goto(link)
      const result=await cdp.send('Target.getTargets',{filter:[{type:'tab'}]})
      const tab=result.targetInfos.find(x=>x.url===page.url())
      assert.ok(tab)
      const ready=ctx.waitForEvent('page',{timeout:45000,predicate:p=>p.url().startsWith('chrome-extension://'+id+'/index.html')})
      await cdp.send('Extensions.triggerAction',{id,targetId:tab.targetId})
      const next=await ready
      await next.waitForSelector('body[data-ready]',{timeout:45000})
      assert.ok(next.url().startsWith('chrome-extension://'+id+'/index.html'))
      assert.ok(!next.url().includes('people'))
      return next
    }
    const start=await visit(url+'&utm_source=source#bio')
    await run(start,async old=>{await old.close();return visit(url.replace('Jun?','Jun/?')+'&gclid=123#more')},true)
    const different=await visit(url+'0')
    assert.equal(await different.inputValue('#note'),'')
    assert.equal(await different.inputValue('#url'),url+'0')
    const unsafe=await visit(url+'&token=invalid')
    assert.equal(await unsafe.inputValue('#url'),'')
    assert.equal(await unsafe.getAttribute('#notice','data-kind'),'error')
    assert.deepEqual(errors,[])
    console.log('PASS real toolbar action, normalized revisit, different ID, bilingual CRUD and JSON conflict handling')
  } finally {
    await ctx.close()
    fs.rmSync(profile,{recursive:true,force:true,maxRetries:5,retryDelay:300})
  }
}
main().catch(e=>{console.error(e);process.exitCode=1})
