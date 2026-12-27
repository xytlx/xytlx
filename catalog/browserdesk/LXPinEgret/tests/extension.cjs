const {chromium} = require('playwright')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const assert = require('node:assert/strict')
const dir = path.resolve(process.argv[2] || 'extension')
const channel = process.argv[3] || 'chrome'
async function main(){
  assert.ok(fs.existsSync(path.join(dir,'manifest.json')), 'Missing MV3 package')
  const manifest = JSON.parse(fs.readFileSync(path.join(dir,'manifest.json')))
  assert.equal(manifest.manifest_version,3)
  assert.deepEqual(manifest.permissions.sort(),['storage','tabGroups','tabs'])
  for(const name of ['host_permissions','background','content_scripts','content_security_policy','externally_connectable']) assert.equal(manifest[name],undefined)
  assert.equal(manifest.incognito,'not_allowed')
  await install()
}
main().catch(e=>{console.error(e);process.exitCode=1})

class LostFocusBeforeClick extends Error {}

// Use the browser's extension action, including its separate popup target.
async function until(read, note) {
  const end = Date.now()+6500
  while(Date.now()<end) {
    const value = await read()
    if(value) return value
    await new Promise(done=>setTimeout(done,45))
  }
  throw Error('Timed out: '+note)
}
async function toolbar(cdp,id,tab) {
  await tab.bringToFront()
  const tabs = (await cdp.send('Target.getTargets',{filter:[{type:'tab'}]})).targetInfos
  const targetId = tabs.find(t=>t.url===tab.url()).targetId
  const all = async()=> (await cdp.send('Target.getTargets')).targetInfos
  // A new Edge action can be dismissed during initial focus handover. Only
  // recover a confirmed destroyed target before returning any controls.
  async function show() {
    await cdp.send('Extensions.triggerAction',{id,targetId})
    return until(async()=> (await all()).find(t=>t.url==='chrome-extension://'+id+'/popup.html'),'popup')
  }
  const first=await show()
  let crashed=false
  const crash=e=>{if(e.targetId===first.targetId) crashed=true}
  cdp.on('Target.targetCrashed',crash)
  try {
    return await connect(cdp,first,all)
  } catch(error) {
    const ended=/No session with given id|No target with given id|Detached during popup initialization/.test(error.message)
    if(!ended || (await all()).some(t=>t.targetId===first.targetId) || crashed) throw error
    console.log('Action dismissed before ready, opening once before input')
    return await connect(cdp,await show(),all)
  } finally { cdp.off('Target.targetCrashed',crash) }
}
async function connect(cdp,target,all) {
  const attached = await cdp.send('Target.attachToTarget',{targetId:target.targetId})
  let serial = 0
  let ready = false
  function call(method, params={}) {
    return new Promise((resolve,reject)=>{
      const seq=++serial
      const timer=setTimeout(()=>end(Error(method+' timeout')),6000)
      function end(error,value) {
        clearTimeout(timer)
        cdp.off('Target.receivedMessageFromTarget',receive)
        cdp.off('Target.detachedFromTarget',detached)
        if(error) reject(error)
        else resolve(value)
      }
      function receive(e) {
        if(e.sessionId!==attached.sessionId) return
        const data=JSON.parse(e.message)
        if(data.id===seq) end(data.error?Error(data.error.message):null,data.result)
      }
      function detached(e) {
        if(e.sessionId===attached.sessionId) end(Error(ready?'Popup detached during '+method:'Detached during popup initialization'))
      }
      cdp.on('Target.detachedFromTarget',detached)
      cdp.on('Target.receivedMessageFromTarget',receive)
      cdp.send('Target.sendMessageToTarget',{...attached,message:JSON.stringify({method,params,id:seq})}).catch(end)
    })
  }
  async function run(expression) {
    const data=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true})
    if(data.exceptionDetails) throw Error(data.exceptionDetails.exception?.description||'Popup error')
    return data.result.value
  }
  const wait = condition=>until(()=>run(condition),condition)
  const el = selector=>'document.querySelector('+JSON.stringify(selector)+')'
  const click = async selector=>{
    await wait('document.body.getAttribute("aria-busy")!=="true" && !!'+el(selector)+' && !'+el(selector)+'.disabled')
    const clicked=await run('document.hasFocus() && !document.hidden && ('+el(selector)+'.click(),true)')
    if(!clicked) throw new LostFocusBeforeClick('Popup lost focus before '+selector)
  }
  const close = async()=>{
    if((await all()).some(t=>t.targetId===target.targetId)) await cdp.send('Target.closeTarget',{targetId:target.targetId})
    await until(async()=>!(await all()).some(t=>t.targetId===target.targetId),'popup closed')
  }
  const shot = async name=>{
    if (!process.env.SHOTS) return
    const [width,height]=await run('[innerWidth,innerHeight]')
    console.log('popup size',width,height)
    const {data}=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width,height,scale:2}})
    fs.writeFileSync(path.join(process.env.SHOTS,name+'.png'),Buffer.from(data,'base64'))
  }
  await wait('document.body?.dataset.ready==="yes" && !!document.querySelector("#en") && document.hasFocus() && !document.hidden')
  ready=true
  const gone=async()=>!(await all()).some(t=>t.targetId===target.targetId)
  return {run,wait,click,close,shot,gone,targetId:target.targetId}
}
async function install(){
  const profile = fs.mkdtempSync(path.join(os.tmpdir(),'egret-'))
  const ctx = await chromium.launchPersistentContext(profile,{
    channel,headless:true,offline:true,locale:'zh-CN',
    ignoreDefaultArgs:['--disable-extensions'],
    args:['--enable-extensions','--enable-unsafe-extension-debugging','--disable-background-networking']
  })
  try {
    ctx.setDefaultTimeout(6500)
    console.log(channel,ctx.browser().version())
    const cdp=await ctx.browser().newBrowserCDPSession()
    await cdp.send('Target.setDiscoverTargets',{discover:true})
    const crashes=new Set()
    cdp.on('Target.targetCrashed',event=>crashes.add(event.targetId))
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:dir})
    const names = ['Daily planner','Field journal','Reading room','Coast atlas','Wind forecast','Project notes','Reference desk','Harbor chart']
    await ctx.route('https://*.invalid/**',route=>{
      const title = names[Number(new URL(route.request().url()).pathname.slice(1))]
      return route.fulfill({contentType:'text/html',body:'<title>'+title+'</title><main>'+title+'</main>'})
    })
    const url = i=>'https://'+['desk','notes','library','atlas','weather','team','guide','harbor'][i]+'.invalid/'+i
    const pages=[]
    for(let i=0;i<8;i++){
      const p=i===0?ctx.pages()[0]:await ctx.newPage()
      await p.goto(url(i))
      pages.push(p)
    }
    const control=await ctx.newPage()
    await control.goto('chrome-extension://'+id+'/popup.html?fixture')
    const [A,B] = await control.evaluate(async urls=>{
      const ids = Object.fromEntries((await chrome.tabs.query({currentWindow:true})).map(t=>[t.url,t.id]))
      for(const i of [0,2,4]) await chrome.tabs.update(ids[urls[i]],{pinned:true})
      const a = await chrome.tabs.group({tabIds:[1,3,7].map(i=>ids[urls[i]])})
      const b = await chrome.tabs.group({tabIds:[5,6].map(i=>ids[urls[i]])})
      await chrome.tabGroups.update(a,{title:'Fieldwork',color:'green'})
      await chrome.tabGroups.update(b,{title:'Studio',color:'blue'})
      return [a,b]
    },names.map((_,i)=>url(i)))
    const state = ()=>control.evaluate(async()=> (await chrome.tabs.query({currentWindow:true})).map(({url,id,pinned,groupId,active})=>({url,id,pinned,groupId,active})))
    const inspect = async i=>(await state()).find(t=>t.url===url(i))
    const open = p=>toolbar(cdp,id,p)
    const unchanged=await pages[6].content()
    const initial=await inspect(6)
    let ui=await open(pages[1])
    assert.equal(await ui.run('document.documentElement.lang'),'en')
    assert.ok(await ui.run('document.title.includes("LXPinEgret")'))
    await ui.click('#link')
    await ui.click('#save')
    await ui.wait('!!document.querySelector("#current:not(:disabled)")')
    await ui.click('#current')
    await ui.wait('document.querySelectorAll(".rows .entry").length===1')
    await ui.click('#zh')
    await ui.close()
    ui=await open(pages[3])
    assert.equal(await ui.run('document.documentElement.lang'),'zh-CN')
    await ui.click('#en')
    await ui.click('#current')
    await ui.wait('document.querySelectorAll(".rows .entry").length===2')
    await ui.close()

    // A toolbar target can be dismissed independently of the storage transaction.
    // Never send another command to its renderer after submitting a pinned tab.
    const readBook=()=>control.evaluate(async()=> (await chrome.storage.local.get('book')).book)
    const expected=await readBook()
    assert.deepEqual(expected.groups[0].links.map(x=>x.url),[url(1),url(3)])
    assert.deepEqual(expected.shared,[])
    const shelfId=expected.groups[0].id
    async function checkVisible(panel) {
      const rows=await panel.run('[...document.querySelectorAll(".rows .launch")].map(b=>b.title)')
      const shared=await panel.run('[...document.querySelectorAll(".strip .launch")].map(b=>b.title)')
      assert.deepEqual(rows,expected.groups[0].links.map(x=>x.url))
      assert.deepEqual(shared,expected.shared.map(x=>x.url))
    }
    async function preparePin(panel,candidate,i,shared) {
      await checkVisible(panel)
      await panel.click('#pinned')
      await panel.wait('!!document.querySelector("dialog[open] #source")')
      const destination=shared?'shared':shelfId
      const result=await panel.run(`(() => {
        const input=document.querySelector('#source')
        input.value=${JSON.stringify(String(candidate.id))}
        input.dispatchEvent(new Event('change',{bubbles:true}))
        const to=document.querySelector('#destination')
        to.value=${JSON.stringify(destination)}
        to.dispatchEvent(new Event('change',{bubbles:true}))
        return [input.value,to.value,document.querySelector('dialog .wrap').textContent]
      })()`)
      assert.deepEqual(result,[String(candidate.id),destination,url(i)])
    }
    async function fromPinned(i,shared) {
      // Resolve the native candidate before bringing up the action. Do not query
      // the background fixture during selection on a live target.
      const candidate=await inspect(i)
      assert.ok(candidate.pinned)
      const source=await inspect(3)
      assert.ok(source.active)
      let panel=await open(pages[3])
      let submitting=false
      try {
        await preparePin(panel,candidate,i,shared)
        submitting=true
        await panel.click('#save')
      } catch(error) {
        // The focus guard and DOM click are one expression. A false guard means
        // no click. A protocol error during submission is never safe to replay.
        const beforeClick=error instanceof LostFocusBeforeClick
        const duringSelection=!submitting && /No session with given id|Popup detached during/.test(error.message)
        if(!beforeClick && !duringSelection) throw error
        await until(panel.gone,'dismissed action must have been destroyed')
        if(crashes.has(panel.targetId)) throw error
        assert.deepEqual(await readBook(),expected)
        assert.deepEqual(await inspect(3),source)
        assert.deepEqual(await inspect(i),candidate)
        console.log('Selection dismissed before submission, verified unchanged shelf, source and pin',i)
        panel=await open(pages[3])
        await preparePin(panel,candidate,i,shared)
        await panel.click('#save')
      }
      const items=shared?expected.shared:expected.groups[0].links
      items.push({name:names[i],url:url(i)})
      // Observe the real persisted book independently. A missing or wrong save
      // is a hard failure. There is no resubmission if the popup disappears.
      const persisted=await until(async()=>{
        const book=await readBook()
        const saved=shared?book.shared:book.groups[0].links
        return saved.length===items.length && book
      },'persist pinned candidate '+i)
      assert.deepEqual(persisted,expected)
      await panel.close()
      assert.deepEqual(await readBook(),expected)
      console.log('PASS saved candidate',i,'shared',expected.shared.length,'local',expected.groups[0].links.length)
    }
    await fromPinned(0,true)
    await fromPinned(2,true)
    await fromPinned(4,false)
    ui=await open(pages[3])
    await checkVisible(ui)
    console.log('PASS reopened toolbar after three separate pin actions')
    await ui.shot('action')
    if(process.env.AXE_JS) {
      await ui.run(fs.readFileSync(process.env.AXE_JS,'utf8')+'\n;void 0')
      const issues=await ui.run('(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>n.target)]))()')
      assert.deepEqual(issues,[])
    }
    await ui.close()
    ui=await open(pages[3])
    await ui.click('#current')
    await ui.wait('!!document.querySelector("#notice [data-word=duplicate]")')
    assert.equal(await ui.run('document.querySelectorAll(".rows .entry").length'),3)
    await ui.click('.rows .down')
    await ui.wait('document.querySelector(".rows .label").textContent==="Coast atlas"')
    await ui.click('.rows .down')
    await ui.wait('document.querySelector(".rows .label").textContent==="Field journal"')
    await ui.close()
    const count=(await state()).length
    ui=await open(pages[3])
    await checkVisible(ui)
    await ui.click('.rows .launch')
    await until(async()=> (await inspect(1)).active,'focus same group')
    assert.equal((await state()).length,count)
    await ui.close()
    ui=await open(pages[1])
    await ui.click('.rows .entry:nth-child(3) .launch')
    await until(async()=> (await state()).some(t=>t.url===url(4)&&t.groupId===A&&t.active),'new tab grouped')
    assert.equal((await state()).length,count+1)
    assert.ok((await state()).find(t=>t.url===url(4)&&t.pinned&&t.groupId===-1))
    await ui.close()
    ui=await open(pages[5])
    assert.equal(await ui.run('document.querySelectorAll(".rows .entry").length'),0)
    assert.equal(await ui.run('document.querySelectorAll(".strip .tile").length'),2)
    await ui.click('#link')
    await ui.click('#save')
    await ui.wait('!!document.querySelector("#current:not(:disabled)")')
    await ui.click('#current')
    await ui.wait('document.querySelectorAll(".rows .entry").length===1')
    await ui.close()
    await control.evaluate(async()=>{
      await chrome.storage.session.clear()
      const other=await chrome.windows.create({url:'about:blank',focused:false})
      const groupId=await chrome.tabs.group({tabIds:[other.tabs[0].id],createProperties:{windowId:other.id}})
      await chrome.tabGroups.update(groupId,{title:'Fieldwork',color:'orange'})
    })
    ui=await open(pages[1])
    assert.equal(await ui.run('document.querySelectorAll(".rows .entry").length'),0,'same title in another window needs confirmation')
    await ui.close()
    await control.evaluate(async b=>{
      await chrome.tabGroups.update(b,{title:'Fieldwork'})
      await chrome.storage.session.clear()
      await chrome.storage.local.set({lang:'bad'})
    },B)
    ui=await open(pages[5])
    assert.equal(await ui.run('document.documentElement.lang'),'en')
    assert.equal(await ui.run('document.querySelectorAll(".rows .entry").length'),0)
    await ui.click('#link')
    await ui.wait('!!document.querySelector("#association")')
    await ui.run('document.querySelector("#association").selectedIndex=2')
    await ui.click('#save')
    await ui.wait('document.querySelectorAll(".rows .entry").length===1')
    await ui.close()
    ui=await open(pages[5])
    await ui.wait('document.querySelectorAll(".rows .entry").length===1')
    await ui.click('.strip .launch')
    await until(async()=> (await state()).some(t=>t.url===url(0)&&t.groupId===B&&t.active),'shared launch in second group')
    assert.equal((await state()).length,count+2)
    await ui.close()
    const doc = process.env.ROUNDTRIP?JSON.parse(fs.readFileSync(process.env.ROUNDTRIP,'utf8')):
      {version:1,shared:[],groups:[{id:'plain',name:'Offline list',color:'green',links:[{name:'Reading',url:'https://test.invalid/'}]}]}
    const beforeImport=(await state()).length
    ui=await open(pages[5])
    await ui.click('#import')
    await ui.run('document.querySelector("#json").value='+JSON.stringify(JSON.stringify(doc)))
    await ui.click('#save')
    await ui.wait('!!document.querySelector("#heading [data-word=replace]")')
    await ui.click('#save')
    await ui.wait('!!document.querySelector("#notice [data-word=imported]")')
    await ui.close()
    assert.deepEqual(await readBook(),doc)
    assert.equal((await state()).length,beforeImport)
    ui=await open(pages[5])
    await ui.click('#link')
    await ui.run('document.querySelector("#association").selectedIndex=1')
    await ui.click('#save')
    await ui.wait('!!document.querySelector(".rows .entry")')
    await ui.close()
    const downloadPath=fs.mkdtempSync(path.join(os.tmpdir(),'egret-output-'))
    await cdp.send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath,eventsEnabled:true})
    ui=await open(pages[5])
    const exported=new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>reject(Error('Missing extension export')),6000)
      cdp.once('Browser.downloadWillBegin',info=>{clearTimeout(timeout);resolve(info)})
    })
    await ui.click('#export')
    const info=await exported
    assert.equal(info.suggestedFilename,'LXPinEgret.json')
    const saved=path.join(downloadPath,info.suggestedFilename)
    await until(()=>fs.existsSync(saved),'download file')
    const fromPopup=JSON.parse(fs.readFileSync(saved,'utf8'))
    assert.deepEqual(fromPopup,doc)
    await ui.close()
    console.log('PASS native UI reorder, duplicate recovery, shared launch, session binding, JSON exchange')
    const internal=await ctx.newPage()
    await internal.goto(channel==='msedge'?'edge://version/':'chrome://version/')
    ui=await open(internal)
    assert.ok(await ui.run('document.querySelector("#restricted")?.innerText.includes("HTTP")'))
    assert.ok(await ui.run('!document.querySelector(".launch:not(:disabled)")'))
    await ui.close()
    assert.equal(await pages[6].content(),unchanged)
    assert.deepEqual(await inspect(6),initial)
    assert.deepEqual((await state()).filter(t=>t.pinned).map(t=>t.url).sort(),[url(0),url(2),url(4)].sort())
    assert.equal(crashes.size,0,'Unexpected target crash')
    console.log('PASS original MV3, toolbar, groups, collision, focus, create, language, pin preservation, restricted and isolated tabs')
  } finally { await ctx.close() }
}
