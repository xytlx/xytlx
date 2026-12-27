const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const {chromium} = require('playwright')
const folder=path.resolve(process.argv[2]||'extension')
const channel=process.argv[3]||'chrome'
const markup=require('./fixture.cjs')
const delay=ms=>new Promise(done=>setTimeout(done,ms))
async function poll(fn,label){
  const end=Date.now()+12000
  while(Date.now()<end){
    const result=await fn()
    if(result) return result
    await delay(65)
  }
  throw Error('Timed out waiting for '+label)
}

// The browser action opens a popup target, separate from the content tab.
async function toolbar(protocol,id,page){
  await page.bringToFront()
  const tabs=async()=> (await protocol.send('Target.getTargets',{filter:[{type:'tab'}]})).targetInfos
  const tab=await poll(async()=> (await tabs()).find(t=>t.url===page.url()),'tab')
  await protocol.send('Extensions.triggerAction',{id,targetId:tab.targetId})
  const targets=async()=> (await protocol.send('Target.getTargets')).targetInfos
  const popup=await poll(async()=> (await targets()).find(t=>t.url==='chrome-extension://'+id+'/popup.html'),'popup')
  const {sessionId}=await protocol.send('Target.attachToTarget',{targetId:popup.targetId})
  let seq=0
  const inspect=async expression=>{
    const call={id:++seq,method:'Runtime.evaluate',params:{expression,returnByValue:true,awaitPromise:true}}
    return new Promise((resolve,reject)=>{
      function finish(err,value){
        clearTimeout(timeout)
        protocol.off('Target.receivedMessageFromTarget',event)
        if(err) reject(err)
        else resolve(value)
      }
      const timeout=setTimeout(()=>finish(Error('No popup response')),6000)
      function event(e){
        if(e.sessionId!==sessionId) return
        const r=JSON.parse(e.message)
        if(r.id!==call.id) return
        const problem=r.error || r.result.exceptionDetails
        finish(problem?Error(JSON.stringify(problem)):null,r.result?.result?.value)
      }
      protocol.on('Target.receivedMessageFromTarget',event)
      protocol.send('Target.sendMessageToTarget',{sessionId,message:JSON.stringify(call)}).catch(finish)
    })
  }
  await poll(()=>inspect('!!document.querySelector("#start") && document.readyState==="complete"'),'popup ready')
  return {
    inspect, click:sel=>inspect('document.querySelector('+JSON.stringify(sel)+').click()'),
    lang:()=>inspect('document.documentElement.lang'),
    async close(){
      if((await targets()).some(t=>t.targetId===popup.targetId)) await protocol.send('Target.closeTarget',{targetId:popup.targetId})
      await poll(async()=>!(await targets()).some(t=>t.targetId===popup.targetId),'closed')
    }
  }
}
async function main(){
  assert.ok(fs.existsSync(path.join(folder,'manifest.json')),'missing MV3 package')
  const m=JSON.parse(fs.readFileSync(path.join(folder,'manifest.json'),'utf8'))
  assert.equal(m.manifest_version,3)
  assert.deepEqual(m.permissions.sort(),['activeTab','scripting'])
  for(const key of ['background','content_scripts','host_permissions','externally_connectable','content_security_policy']) assert.ok(!m[key])
  for(const [size,file] of Object.entries(m.icons)){
    const png=fs.readFileSync(path.join(folder,file))
    assert.equal(png.readUInt32BE(16),+size)
    assert.equal(png.readUInt32BE(20),+size)
  }
  const ctx=await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(),'fold-')),{
    channel,headless:true,locale:'zh-CN',offline:true,viewport:{width:1440,height:920},
    ignoreDefaultArgs:['--disable-extensions'],args:['--enable-extensions','--enable-unsafe-extension-debugging']
  })
  try{
    ctx.setDefaultTimeout(6000)
    const browser=ctx.browser()
    const protocol=await browser.newBrowserCDPSession()
    const {id}=await protocol.send('Extensions.loadUnpacked',{path:folder})
    console.log('Installed',channel,browser.version())
    await ctx.route('https://local.invalid/**',r=>r.fulfill({contentType:'text/html',body:r.request().url().endsWith('/empty')?'<p>No branches</p>':markup}))
    const other=ctx.pages()[0]
    await other.goto('https://local.invalid/other')
    const page=await ctx.newPage()
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto('https://local.invalid/thread')
    const html=p=>p.locator('body').innerHTML()
    const original=await html(page)
    await page.evaluate(()=>{
      window.original=document.querySelector('#long')
      document.querySelector('#check').addEventListener('click',()=>window.clicked=true)
      document.querySelector('#focus a').focus({preventScroll:true})
    })
    const open=()=>toolbar(protocol,id,page)
    let ui=await open()
    assert.equal(await ui.lang(),'en')
    assert.ok(await ui.inspect('document.body.scrollWidth<=400 && document.body.scrollHeight<600'))
    assert.equal(await html(page),original)
    await ui.click('#start')
    const dock=page.locator('[data-lxfh-panel]')
    await dock.locator('#apply').waitFor()
    await ui.close()
    const visible=sel=>page.locator(sel).isVisible()
    for(const key of ['long','branch','deep','inner','hidden','shut']) assert.equal(await visible('#'+key),false,key)
    for(const key of ['reply','cost','short','nest','role','edit','form','focus','native']) assert.equal(await visible('#'+key),true,key)
    assert.equal(await html(other),original)
    assert.equal(await page.locator('#form [data-lxfh-mark], [contenteditable] [data-lxfh-mark]').count(),0)
    const long=page.locator('#lead > [data-lxfh-mark]').first().locator('button')
    assert.match(await long.innerText(),/11 lines/)
    await long.press('Enter')
    assert.ok(await visible('#long'))
    await long.press('Space')
    assert.ok(!await visible('#long'))
    await page.locator('h1').click()
    await page.evaluate(()=>scrollTo(0,0))
    assert.match(await page.locator('#reply > [data-lxfh-mark]').first().locator('button').innerText(),/Nora Liu/)
    assert.equal(await page.locator('#important').isVisible(),true)
    await page.mouse.move(0,0)
    if(process.env.LX_SHOTS) await page.screenshot({caret:'initial',path:path.join(process.env.LX_SHOTS,'action.png')})
    await dock.locator('#depth').fill('-1')
    await dock.locator('#apply').click()
    assert.match(await dock.locator('#status').innerText(),/whole/)
    await dock.locator('#depth').fill('1')
    await dock.locator('#lines').fill('2')
    await dock.locator('#apply').click()
    for(const key of ['reply','cost','nest','short','role','native']) assert.ok(!await visible('#'+key),key)
    assert.ok(await visible('#form'))
    await dock.locator('#path').selectOption({index:3})
    await dock.locator('#reveal').click()
    assert.ok(await visible('#reply'))
    assert.ok(await visible('#branch'))
    assert.ok(!await visible('#deep'))
    assert.ok(!await visible('#peer'))
    assert.ok(!await visible('#cost'))
    const switches=await page.locator('[data-lxfh-mark]').count()
    ui=await open()
    await ui.click('#start')
    await poll(()=>ui.inspect('document.querySelector("#status").textContent.includes("Ready")'),'second start')
    await ui.close()
    assert.equal(await page.locator('[data-lxfh-mark]').count(),switches)
    assert.ok(!await visible('#cost'))
    await dock.locator('#left').click()
    assert.ok((await dock.boundingBox()).x<40)
    await dock.locator('#left').click()
    await dock.locator('#mini').click()
    assert.ok(await dock.locator('#restore').isVisible())
    assert.ok(!await dock.locator('#apply').isVisible())
    await dock.locator('#mini').click()
    ui=await open()
    await ui.click('#zh')
    assert.equal(await ui.lang(),'zh-CN')
    await poll(async()=> (await dock.locator('#apply').innerText()).includes('折叠'),'Chinese panel')
    assert.ok(!await visible('#deep'))
    await ui.close()
    ui=await open()
    assert.equal(await ui.lang(),'zh-CN')
    await ui.click('#en')
    await poll(async()=> (await dock.locator('#apply').innerText()).includes('Apply'),'English panel')
    await ui.close()
    await page.evaluate(()=>{
      const pre=document.createElement('pre')
      pre.textContent='more\ncode'
      document.querySelector('#dynamic').append(pre)
    })
    await dock.locator('#scan').click()
    await page.locator('#dynamic [data-lxfh-mark]').waitFor()
    assert.ok(!await visible('#dynamic pre'))
    await dock.locator('#restore').click()
    assert.ok(await visible('#dynamic pre'))
    await page.locator('#dynamic pre').evaluate(el=>el.remove())
    assert.equal(await html(page),original)
    assert.equal(await html(other),original)
    assert.ok(await page.evaluate(()=>window.original===document.querySelector('#long')))
    await page.click('#check')
    assert.ok(await page.evaluate(()=>window.clicked))
    assert.equal(await page.locator('textarea').inputValue(),'draft')
    await page.goto('chrome://version/')
    ui=await open()
    await ui.click('#start')
    await poll(()=>ui.inspect('document.querySelector("#status").textContent.includes("ordinary")'),'restricted warning')
    await ui.inspect('localStorage.setItem("lx-fold-lang","invalid")')
    await ui.close()
    await page.goto('https://local.invalid/empty')
    ui=await open()
    assert.equal(await ui.lang(),'en')
    await ui.inspect('void Object.defineProperty(window,"localStorage",{get(){throw Error("off")}})')
    await ui.click('#zh')
    assert.equal(await ui.lang(),'zh-CN')
    await ui.click('#start')
    await dock.locator('#restore').waitFor()
    assert.match(await dock.locator('#status').innerText(),/没有|未找到/)
    await ui.close()
    await dock.locator('#restore').click()
    assert.equal(await html(other),original)
    assert.deepEqual(errors,[])
    console.log('PASS toolbar + isolation + code + nesting + rescan + keyboard + language + restore + restricted + empty')
  }finally{await ctx.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
