import {launch,delay,until} from './driver.mjs'
import {resolve,join} from 'node:path'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {createServer} from 'node:http'
import assert from 'node:assert/strict'
import {once} from 'node:events'

const [exe,work,extension='extension',mode='all']=process.argv.slice(2)
if(!exe||!work)throw Error('Expected browser executable and scratch directory')
const out=resolve(work)
mkdirSync(out,{recursive:true})
const fixture=readFileSync(new URL('fixture.html',import.meta.url))
const server=createServer((req,res)=>{
  res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'})
  res.end(fixture)
})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const site='http://127.0.0.1:'+server.address().port
const c=await launch(exe,out)
const report=[]
function record(data){console.log(JSON.stringify(data)); report.push(data);writeFileSync(join(out,'result.json'),JSON.stringify(report,null,2))}
try{
  const {product}=await c.send('Browser.getVersion')
  const {id}=await c.send('Extensions.loadUnpacked',{path:resolve(extension)})
  const base='chrome-extension://'+id+'/'
  record({product,id})
  const {targetId}=await c.send('Target.createTarget',{url:site+'/?long'})
  const src=await c.attach(targetId)
  const view=async(file)=>await c.attach((await until(async()=>(await c.targets()).find(t=>t.url.startsWith(base+file)),50000)).targetId)
  const ready=()=>until(()=>src.js('document.readyState==="complete" && !!window.testReady'))
  async function popup(){
    await src.call('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0})
    assert.equal(await src.js('navigator.onLine'),false)
    const tabs=await c.send('Target.getTargets',{filter:[{type:'tab'}]})
    const tab=tabs.targetInfos.find(t=>t.url.startsWith(site))
    console.log('Trigger',tab.url,Date.now())
    await c.send('Extensions.triggerAction',{targetId:tab.targetId,id})
    const p=await view('popup.html')
    await until(()=>p.js('!!document.getElementById("page") && !document.body.hidden'),60000)
    console.log('Popup ready',Date.now())
    return p
  }
  const click=(p,sel)=>p.js('document.querySelector('+JSON.stringify(sel)+').click()').catch(e=>{
    if(!/closed|navigated|session|context|target/i.test(String(e)))throw e
  })
  async function go(kind){
    await src.call('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1})
    await src.call('Page.navigate',{url:site+'/?'+kind})
    await until(()=>src.js('location.search==="?'+kind+'" && document.readyState==="complete" && !!window.testReady'))
    await delay(180)
  }
  const shot=async(p,name)=>{
    await delay(180)
    writeFileSync(join(out,name+'.png'),Buffer.from((await p.call('Page.captureScreenshot',{format:'png'})).data,'base64'))
  }
  await ready()
  let editor
  const p=['zoom','safety'].includes(mode)?null:await popup()
  if(p){
  assert.equal(await p.js('document.documentElement.lang'),'en')
  record({popup:'en'})
  await click(p,'#page')
  editor=await view('review.html')
  await until(()=>editor.js('["done","error"].includes(document.body?.dataset.state)'),30000)
  record({state:await editor.js('document.body?.dataset.state'),text:await editor.js('document.body.innerText.slice(0,500)')})
  assert.equal(await editor.js('document.body?.dataset.state'),'done')
  await shot(editor,'en')
  const width=await editor.js('[document.querySelector("#desk").clientWidth,document.querySelector("#desk").scrollWidth]')
  record({width})
  assert.equal(width[0],width[1])
  }
  const change=async(p,lang)=>p.js(`(()=>{let s=document.querySelector('#language');s.value="${lang}";s.dispatchEvent(new Event('change'));return document.documentElement.lang})()`)
  async function verify(p,kind,options={}){
    const {offset=0,height,expectedWidth,part,name=kind}=options
    const marks=await p.js('performance.getEntriesByName("capture").map(m=>m.startTime)')
    const gaps=marks.slice(1).map((m,i)=>Math.round(m-marks[i]))
    record({capture:kind,frames:marks.length,gaps})
    assert.ok(gaps.length>0 && gaps.every(gap=>gap>=500))
    const folder=join(out,name)
    mkdirSync(folder,{recursive:true})
    await c.send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:folder,eventsEnabled:true})
    if(part)await p.js(`document.querySelector('#part').selectedIndex=${part-1}`)
    await click(p,'#save')
    const file=join(folder,'LXScrollPlover'+(part?'-00'+part:'')+'.png')
    await until(()=>existsSync(file),30000)
    const bytes=readFileSync(file)
    assert.equal(bytes.toString('ascii',1,4),'PNG')
    const w=bytes.readUInt32BE(16),h=bytes.readUInt32BE(20)
    const data=await p.js(`(async()=>{
      const image=await createImageBitmap(new Blob([Uint8Array.fromBase64('${bytes.toString('base64')}')],{type:'image/png'}))
      const canvas=document.createElement('canvas')
      canvas.width=image.width;canvas.height=image.height
      const ctx=canvas.getContext('2d',{willReadFrequently:true})
      ctx.drawImage(image,0,0)
      let errors=0,first,greenRows=0,navRows=0,footerRows=0
      const pixels=ctx.getImageData(2,0,1,image.height).data
      for(let i=0;i<image.height;i++){
        const j=i+${offset}
        const rgb=[20+j%171,50+Math.floor(j/171),160+j%79]
        if(rgb.some((v,k)=>pixels[i*4+k]!==v)){
          errors++
          first??=[i,Array.from(pixels.slice(i*4,i*4+3)),rgb]
        }
      }
      const all=ctx.getImageData(0,0,image.width,Math.min(6500,image.height)).data
      for(let y=0;y<all.length/image.width/4;y++){
        const i=(y*image.width+Math.floor(image.width*.7))*4
        if(all[i]===255&&all[i+1]===255&&all[i+2]===255&&y<610)navRows++
        for(let x=image.width-85;x<image.width;x++){
          const j=(y*image.width+x)*4
          if(all[j]===50&&all[j+1]===76&&all[j+2]===145){footerRows++;break}
          if(all[j]===17&&all[j+1]===105&&all[j+2]===84){greenRows++;break}
        }
      }
      return {errors,first,greenRows,navRows,footerRows}
    })()`)
    record({name,w,h,...data})
    if(height)assert.equal(h,height)
    if(expectedWidth)assert.equal(w,expectedWidth)
    assert.equal(data.errors,0)
    if(kind==='long'){assert.equal(data.footerRows,19);assert.equal(data.greenRows,24);assert.equal(data.navRows,74)}
    if(kind==='panel')assert.equal(data.greenRows,0)
  }
  async function restored(what){
    const result=await src.js(`({pos:scroller.scrollTop,sticky:getComputedStyle(nav).position,fixed:fixed.getAttribute('style'),steps,style:scroller.getAttribute('style')})`)
    record({restored:what,...result})
    assert.equal(result.sticky,'sticky')
    assert.equal(result.fixed,null)
    assert.ok(Math.abs(result.pos-123)<=1)
  }
  if(p){
  await restored('long')
  await verify(editor,'long',{height:3637})
  if(mode!=='quick'){
    await click(editor,'#next')
    assert.match(await editor.js('document.querySelector("#count").textContent'),/1 \/ /)
    await editor.js('document.querySelector("#desk").scrollTop=0')
    await click(editor,'#draw')
    const [x,y]=await editor.js('(()=>{const r=document.querySelector("#paper").getBoundingClientRect();return [r.left,r.top]})()')
    for(const [type,dx,dy] of [['mousePressed',35,48],['mouseMoved',675,390],['mouseReleased',675,390]])
      await editor.call('Input.dispatchMouseEvent',{type,x:x+dx,y:y+dy,button:'left',clickCount:1,buttons:type==='mouseReleased'?0:1})
    await shot(editor,'action')
    assert.ok(await editor.js('document.querySelector("#x").valueAsNumber>0'))
    await click(editor,'#undo')
    const input=(k,v)=>editor.js(`(()=>{let f=document.querySelector('#${k}');f.value=${v};f.dispatchEvent(new Event('input'))})()`)
    await input('width',590)
    await input('height',1199)
    await input('y',199)
    assert.equal(await change(editor,'zh-CN'),'zh-CN')
    assert.equal(await editor.js('document.querySelector("#y").valueAsNumber'),199)
    await verify(editor,'crop',{height:1199,expectedWidth:590,offset:199})
    await click(editor,'#reset')
    await editor.close()
    await go('panel')
    const pick=await popup()
    assert.equal(await pick.js('document.documentElement.lang'),'zh-CN')
    await click(pick,'#panel')
    const panel=await view('review.html')
    await until(()=>src.js('!![...document.documentElement.children].find(el=>el.style.cursor==="crosshair")'))
    if(product.startsWith('Edg')){
      for(const type of ['mousePressed','mouseReleased'])
        await src.call('Input.dispatchMouseEvent',{type,x:655,y:310,button:'left',clickCount:1})
    }else{
      for(const type of ['keyDown','keyUp'])await src.call('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13})
    }
    await result(panel)
    await restored('panel')
    await verify(panel,'panel',{height:1713})
    await shot(panel,'zh')
    assert.equal(await change(panel,'en'),'en')
    await panel.close()
    const split=await begin('split')
    await result(split)
    await restored('split')
    const locked=await split.js(`(()=>{
      const w=document.getElementById("width")
      w.value=-5;w.dispatchEvent(new Event("input"))
      document.getElementById('part').dispatchEvent(new Event('change'))
      return document.getElementById('save').disabled
    })()`)
    record({invalidCropLocked:locked})
    assert.ok(locked)
    await click(split,'#reset')
    await verify(split,'split',{part:1,height:8192,name:'split1'})
    await verify(split,'split',{part:2,height:1039,offset:8192,name:'split2'})
    await split.close()
    }
  }
    async function result(page,expected='done'){
      await until(()=>page.js('["done","error"].includes(document.body?.dataset.state)'),45000)
      const value=await page.js('document.body?.dataset.state')
      if(value!==expected)record({page:await page.js('document.body.innerText')})
      assert.equal(value,expected)
    }
    async function begin(kind){
      await go(kind)
      const pop=await popup()
      await click(pop,'#page')
      return view('review.html')
    }
  if(mode!=='quick'&&mode!=='editor'){
    for(const kind of mode==='zoom'?[]:['growth','escape','switch']){
      const v=await begin(kind)
      await until(()=>src.js('scroller.scrollTop>500'),45000)
      if(kind==='growth'){
        await src.js('sheet.style.height="4511px"')
        await result(v,'error')
        assert.match(await v.js('document.body.innerText'),/changed size/)
        await v.close()
      }
      if(kind==='escape'){
        await src.call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27})
        await until(async()=>!(await c.targets()).some(t=>t.targetId===v.targetId))
      }
      if(kind==='switch'){
        const other=await c.send('Target.createTarget',{url:'about:blank'})
        await result(v,'error')
        assert.equal(await v.js('document.querySelectorAll("canvas:not(#map)").length'),0)
        assert.match(await v.js('document.body.innerText'),/active tab or window changed/)
        await v.close()
        await c.send('Target.closeTarget',other)
        await c.send('Target.activateTarget',{targetId})
      }
      await restored(kind)
    }
    await go('zoom')
    const z=await popup()
    await z.js('chrome.tabs.setZoom(1.25)')
    await delay(500)
    await src.js('paintRows();scroller.scrollTop=123')
    record({dpr:await src.js('devicePixelRatio'),view:await src.js('[innerWidth,innerHeight,scroller.clientWidth,scroller.clientHeight]')})
    await click(z,'#page')
    const enlarged=await view('review.html')
    await result(enlarged)
    await restored('zoom')
    await verify(enlarged,'zoom',{height:2700})
    await enlarged.close()
  }
  record({ok:true})
} catch(error){
  record({error:String(error),targets:(await c.targets()).map(t=>[t.type,t.url.slice(0,120)]),events:c.events.slice(-4)})
  throw error
} finally{
  await c.close()
  server.close()
  server.closeAllConnections()
}
