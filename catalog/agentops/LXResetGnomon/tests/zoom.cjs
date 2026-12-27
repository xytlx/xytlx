const {chromium}=require('playwright')
const fs=require('fs'), path=require('path'), url=require('url')
const html=process.argv[2]
;(async()=>{
for(const channel of ['chrome','msedge']) for(const factor of [1.25,2]) {
 const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'lx-zoom-'))
 const level=Math.log(factor)/Math.log(1.2)
 fs.mkdirSync(path.join(dir,'Default'))
 fs.writeFileSync(path.join(dir,'Default','Preferences'),JSON.stringify({partition:{default_zoom_level:{'x':level}},profile:{default_zoom_level:level}}))
 const c=await chromium.launchPersistentContext(dir,{headless:true,offline:true,channel,viewport:null,args:['--window-size=1440,900','--force-device-scale-factor=1']})
 try {
  const p=c.pages()[0]
  await p.goto(url.pathToFileURL(html).href)
  console.log(channel,factor,await p.evaluate(()=>({zoom:devicePixelRatio,width:innerWidth,scrollWidth:document.body.scrollWidth})))
  if(Math.abs((await p.evaluate(()=>devicePixelRatio))-factor)>.02)throw Error('zoom preference not applied')
  for(const id of ['en','zh']){
   await p.locator('#'+id).click()
   await p.locator('#export').click()
   if(await p.evaluate(()=>document.body.scrollWidth>innerWidth||document.querySelector('dialog[open]').scrollWidth>document.querySelector('dialog[open]').clientWidth))throw Error('overflow')
   await p.keyboard.press('Escape')
  }
 }finally{await c.close()}
}
})().catch(e=>{console.error(e);process.exitCode=1})
