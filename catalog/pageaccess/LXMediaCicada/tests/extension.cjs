const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {srt,film,shot}=require('./fixtures.cjs')
const home=fs.mkdtempSync(path.join(process.env.LX_PROFILES||os.tmpdir(),'cicada-'))
const root=path.resolve(process.argv[2]||'extension'),channel=process.argv[3]||'chrome'
const html='<!doctype html><html lang="en"><title>Field films</title><style>body{margin:0;background:#f1f1e9;color:#173331;font:18px Segoe UI}header{padding:20px 4%;border-bottom:1px solid #bfcac6;font-size:23px;font-weight:650}header span{font-size:15px;margin-left:32px;font-weight:400}main{margin:36px 4%;width:62%}video{display:block;border-radius:12px;width:100%;background:#173331}h1{font:40px Georgia;margin:10px 0 24px}small{font:600 13px Segoe UI;color:#456260;letter-spacing:2px}section{display:flex;gap:18px;border-top:1px solid #bfcac6;margin-top:26px;padding:20px 0}section video{width:175px}p{margin:10px 0}</style><header>Field films <span>Local test page</span></header><main><small>COASTAL SERIES &nbsp; / &nbsp; 01</small><h1>Last light at the inlet</h1><video muted controls src="/bay.webm"></video><section><video muted src="/bay.webm"></video><div><small>ALTERNATE TAKE</small><p>Across the water</p></div></section></main></html>'
const until=async(fn,label)=>{
  const end=Date.now()+20000
  while(Date.now()<end){if(await fn())return;await new Promise(r=>setTimeout(r,65))}
  throw Error('Timeout: '+label)
}
;(async()=>{
 const ctx=await chromium.launchPersistentContext(path.join(home,'profile'),{channel,headless:true,viewport:{width:1440,height:900},locale:'zh-CN',ignoreDefaultArgs:['--disable-extensions'],args:['--enable-unsafe-extension-debugging']})
 try{
  const p=ctx.pages()[0],other=await ctx.newPage(),bad=await ctx.newPage()
  console.log(channel,ctx.browser().version())
  let outside=[]
  await ctx.route('**/*',r=>{
    const u=new URL(r.request().url())
    if(u.origin!=='https://movie.test'){outside.push(u.origin);return r.abort()}
    if(u.pathname!=='/bay.webm')return r.fulfill({contentType:'text/html',body:html})
    const range=/bytes=(\d+)-(\d*)/.exec(r.request().headers().range||'')
    const start=Number(range?.[1]||0),end=Number(range?.[2]||film.length-1)
    const headers={'Accept-Ranges':'bytes'}
    if(range)headers['Content-Range']='bytes '+start+'-'+end+'/'+film.length
    return r.fulfill({status:range?206:200,headers,body:film.subarray(start,end+1),contentType:'video/webm'})
  })
  const session=await ctx.newCDPSession(p)
  const worlds=[]
  session.on('Runtime.executionContextCreated',({context})=>worlds.push(context))
  await session.send('Runtime.enable')
  const browser=await ctx.browser().newBrowserCDPSession()
  const {id}=await browser.send('Extensions.loadUnpacked',{path:root})
  const sw=ctx.serviceWorkers().find(w=>w.url().startsWith('chrome-extension://'+id))||await ctx.waitForEvent('serviceworker',{predicate:w=>w.url().startsWith('chrome-extension://'+id)})
  const action=async page=>{
    await page.bringToFront()
    const {targetInfos}=await browser.send('Target.getTargets',{filter:[{type:'tab'}]})
    const {targetId}=targetInfos.find(info=>info.url===page.url())
    await browser.send('Extensions.triggerAction',{id,targetId})
  }
  const host='lx-media-cicada'
  await other.goto('https://movie.test/other')
  await p.goto('https://movie.test/watch')
  await p.waitForFunction(()=>document.querySelector('video').readyState>=2)
  await p.evaluate(()=>{
    const v=document.querySelector('video')
    const track=v.addTextTrack('subtitles','Original','en')
    track.mode='hidden';track.addCue(new VTTCue(1,20,'original'))
    v.currentTime=10
  })
  await p.waitForFunction(()=>document.querySelector('video').currentTime===10 && !document.querySelector('video').seeking,null,{timeout:20000})
  assert.equal(await p.locator(host).count(),0)
  // A worker target may be announced before its top-level listeners are registered.
  await until(()=>sw.evaluate(()=>chrome.action.onClicked.hasListeners()),'toolbar listener registration')
  await action(p)
  await p.waitForSelector(host,{state:'attached',timeout:20000})
  // CDP can inspect a closed shadow tree without exposing it to the hosting page.
  async function dom(selector,fn,arg) {
    const {root:doc}=await session.send('DOM.getDocument',{depth:-1,pierce:true})
    const find=n=>n.localName===host?n:(n.children||[]).map(find).find(Boolean)
    const shadow=find(doc)?.shadowRoots?.[0]
    if(!shadow)throw Error('no controls')
    const {object}=await session.send('DOM.resolveNode',{nodeId:shadow.nodeId})
    const r=await session.send('Runtime.callFunctionOn',{objectId:object.objectId,functionDeclaration:'function(s,a){const e=this.querySelector(s);return ('+fn+')(e,a)}',arguments:[{value:selector},{value:arg}],returnByValue:true})
    if(r.exceptionDetails)throw Error(selector+': '+r.exceptionDetails.exception.description)
    return r.result.value
  }
  const text=s=>dom(s,e=>e?.textContent)
  async function click(s){
   const [x,y]=await dom(s,e=>{e.scrollIntoView({block:'nearest'});const b=e.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})
   await p.mouse.click(x,y)
  }
  async function feed(name,content){
    const f=path.join(home,name);fs.writeFileSync(f,content)
    const chooser=p.waitForEvent('filechooser',{timeout:20000})
    await click('#load');await (await chooser).setFiles(f)
  }
  const select=async index=>{
    await click('#videos')
    await p.keyboard.press('Home')
    for(let i=0;i<index;i++)await p.keyboard.press('ArrowDown')
    await p.keyboard.press('Enter')
  }
  assert.equal(await p.locator(host).evaluate(e=>e.shadowRoot),null)
  assert.match(await text('#load'),/Open subtitles/)
  assert.equal(await dom('#videos',e=>e.options.length),3)
  await select(1)
  await feed('Harbor.srt',srt)
  await p.waitForFunction(()=>document.querySelector('video').readyState>=2)
  await until(async()=>/One light/.test(await text('#caption')),'timed overlay')
  await click('#later');await click('#later');await click('#later')
  assert.match(await text('#value'),/0\.30/)
  await p.mouse.move(1,1)
  await shot(p,'action')
  await click('#move')
  assert(await dom('header',e=>e.getBoundingClientRect().x<100))
  await click('#move')
  await click('#min')
  assert.equal(await dom('main',e=>e.getBoundingClientRect().height),0)
  assert.match(await text('#caption'),/One light/)
  await click('#restore')
  await action(p)
  assert.equal(await p.locator(host).count(),1)
  assert.match(await text('#file'),/Harbor.srt/)
  assert.equal(await other.locator(host).count(),0)
  await click('#play')
  await p.waitForFunction(()=>document.querySelector('video').currentTime>10.1)
  await click('#play')
  assert(await p.locator('video').first().evaluate(v=>v.paused))
  await click('#next')
  await until(async()=>/copper/.test(await text('#caption')),'next')
  await click('#prev')
  await until(async()=>/One light/.test(await text('#caption')),'previous')
  await click('#zh')
  assert.match(await text('#load'),/字幕/)
  await feed('bad.vtt','bad')
  await until(async()=>/时间|格式/.test(await text('#notice')),'error localized')
  assert.match(await text('#caption'),/One light/)
  await select(2)
  await p.locator('video').nth(1).evaluate(v=>v.currentTime=6)
  await until(async()=>/last boat/.test(await text('#caption')),'switched')
  assert(await dom('#caption',e=>e.getBoundingClientRect().width<200))
  await p.locator('video').nth(1).evaluate(v=>v.remove())
  await until(async()=>/失效|移除|重新选择/.test(await text('#notice')),'disconnected')
  await select(1)
  await until(async()=>/One light/.test(await text('#caption')),'recovered')
  await click('#remove')
  assert.equal(await text('#caption'),'')
  await feed('Plain.vtt','WEBVTT\n\n00:00.000 --> 00:31.999\n<img src=x> \nhttps://invalid.test')
  await until(async()=>/img/.test(await text('#caption')),'plain text')
  assert.equal(await dom('#caption',e=>e.querySelectorAll('img,a').length),0)
  await click('#close')
  await p.waitForSelector(host,{state:'detached'})
  assert.deepEqual(await p.locator('video').evaluate(v=>[v.textTracks.length,v.textTracks[0].mode,v.textTracks[0].cues[0].text,v.getAttribute('src')]),[1,'hidden','original','/bay.webm'])
  await action(p);await p.waitForSelector(host,{state:'attached'})
  assert.match(await text('#load'),/字幕/)
  await click('#en')
  await p.locator('video').evaluate(v=>v.remove())
  await click('#refresh')
  assert.match(await text('#notice'),/No video/)
  await p.evaluate(()=>{
    const canvas=document.createElement('canvas')
    const c=canvas.getContext('2d')
    const v=document.createElement('video')
    v.muted=true;v.srcObject=canvas.captureStream(12)
    document.querySelector('main').prepend(v)
    window.paint=setInterval(()=>c.fillRect(0,0,40,40),70)
    return v.play()
  })
  await click('#refresh');await select(1)
  await feed('live.vtt','WEBVTT\n\n00:00.000 --> 00:59.000\nLive caption')
  await until(async()=>/Live caption/.test(await text('#caption')),'local stream')
  assert(await dom('#seek',e=>e.disabled))
  await p.evaluate(()=>{clearInterval(window.paint);document.querySelector('video').srcObject.getTracks().forEach(t=>t.stop())})
  await click('#close')
  await sw.evaluate(()=>chrome.storage.local.set({lang:'invalid'}))
  await action(p);await p.waitForSelector(host,{state:'attached'})
  assert.match(await text('#load'),/Open subtitles/)
  await click('#close')
  // Only the synthetic document sees this deliberately unavailable storage API.
  const world=worlds.filter(c=>c.origin==='chrome-extension://'+id).at(-1)
  assert(world,'isolated extension execution context')
  const simulate=await session.send('Runtime.evaluate',{contextId:world.id,
    expression:"Object.defineProperty(chrome,'storage',{configurable:true,get(){throw Error('storage unavailable')}}); true"})
  assert.equal(simulate.result.value,true)
  await action(p);await p.waitForSelector(host,{state:'attached'})
  assert.match(await text('#load'),/Open subtitles/)
  await click('#zh');assert.match(await text('#load'),/字幕/)
  await click('#close')
  await bad.goto(channel==='chrome'?'chrome://version/':'edge://version/')
  await action(bad)
  await until(()=>sw.evaluate(async()=>{const [tab]=await chrome.tabs.query({active:true,lastFocusedWindow:true});return (await chrome.action.getBadgeText({tabId:tab.id}))==='!' && (await chrome.action.getTitle({tabId:tab.id})).includes('video page')}),'restricted action')
  assert.equal(await bad.locator(host).count(),0)
  assert.deepEqual(outside,[])
  console.log('PASS MV3 current-tab action, real media, language, errors, recovery, restriction and cleanup')
 }finally{await ctx.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
