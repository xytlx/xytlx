import {launch,until,delay} from './driver.mjs'
import {pathToFileURL} from 'node:url'
import {resolve,join} from 'node:path'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
const [exe,dir,guide,ext]=process.argv.slice(2)
const c=await launch(exe,dir)
const out=resolve(dir)
const results=[]
const check=value=>{results.push(value);console.log(value)}
try{
  const {product}=await c.send('Browser.getVersion')
  const {id}=await c.send('Extensions.loadUnpacked',{path:resolve(ext)})
  const base='chrome-extension://'+id+'/'
  check(product)
  const target=await c.send('Target.createTarget',{url:'about:blank'})
  const p=await c.attach(target.targetId)
  const navigate=async url=>{
    await p.call('Page.navigate',{url})
    await until(()=>p.js('location.href==='+JSON.stringify(url)+'&& document.readyState==="complete" && !!document.body && !document.body.hidden'),40000)
  }
  const lang=()=>p.js('document.documentElement.lang')
  const change=value=>p.js(`(()=>{let s=document.getElementById("language");s.value="${value}";s.dispatchEvent(new Event("change"))})()`)
  await p.call('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0})
  await p.call('Emulation.setLocaleOverride',{locale:'zh-CN'})
  const guideURL=pathToFileURL(resolve(guide)).href
  await navigate(guideURL)
  assert.equal(await lang(),'en')
  await p.js('document.getElementById("edge").click()')
  await change('zh-CN')
  assert.equal(await lang(),'zh-CN')
  assert.equal(await p.js('document.querySelector("code").textContent'),'edge://extensions/')
  await p.call('Page.reload')
  await delay(350)
  await until(async()=>await lang()==='zh-CN')
  await c.send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:out})
  await p.js('document.querySelector("a").click()')
  const zip='LXScrollPlover-Extension.zip'
  await until(()=>existsSync(join(out,zip)))
  assert.ok(readFileSync(join(out,zip)).equals(readFileSync(resolve(guide,'..',zip))))
  check('offline guide, preference, exact ZIP download')
  await navigate(base+'popup.html')
  assert.equal(await lang(),'en')
  await p.js('localStorage.setItem("LXScrollPlover.language","xx")')
  await navigate(base+'popup.html?invalid')
  assert.equal(await lang(),'en')
  await change('zh-CN')
  await navigate(base+'popup.html?stored')
  assert.equal(await lang(),'zh-CN')
  await p.js('document.querySelector("#page").click()')
  await until(()=>p.js('document.getElementById("info").innerText.includes("普通网页")'))
  check('English fallback, valid preference and restricted page')
  await p.call('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'dark'}]})
  await p.call('Page.enable')
  await p.call('Page.addScriptToEvaluateOnNewDocument',{source:`Object.defineProperty(window,'localStorage',{get(){throw new DOMException('denied','SecurityError')}})`})
  await navigate(base+'popup.html?nostore')
  assert.equal(await p.js('(()=>{try{return !!window.localStorage}catch{return false}})()'),false)
  assert.equal(await lang(),'en')
  await change('zh-CN')
  assert.equal(await lang(),'zh-CN')
  await change('en')
  assert.equal(await lang(),'en')
  await p.call('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9})
  assert.ok(await p.js('document.activeElement!==document.body'))
  writeFileSync(join(out,'keyboard.png'),Buffer.from((await p.call('Page.captureScreenshot')).data,'base64'))
  check('blocked storage, dark theme, keyboard focus')
  await navigate(base+'review.html')
  await until(()=>p.js('document.body.dataset.state==="error"'))
  assert.equal(await p.js('document.getElementById("save").getClientRects().length'),0)
  check('expired preview has no output')
  writeFileSync(join(out,'guide.json'),JSON.stringify(results,null,2))
}finally{await c.close()}
