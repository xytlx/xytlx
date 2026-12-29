'use strict'
const {chromium}=require('playwright')
const a=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs')
const {pathToFileURL}=require('node:url'),{png,uri}=require('./png.cjs')
const [file,channel]=process.argv.slice(2)
const shots=process.env.WAXBILL_SHOTS
async function run(){
  const browser=await chromium.launch({channel,headless:true,timeout:90000})
  try{
    console.log(channel,browser.version(),process.platform)
    const page=await browser.newPage({locale:'zh-CN',viewport:{width:1440,height:900},offline:true})
    const errors=[]
    page.setDefaultTimeout(30000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',req=>{if(/^https?:/.test(req.url())) errors.push('network')})
    page.on('console',m=>{if(m.type()==='error') errors.push(m.text())})
    const $=s=>page.locator(s), click=s=>$(s).click(), lang=()=> $('html').getAttribute('lang')
    const count=async n=>page.waitForFunction(n=>document.querySelectorAll('.asset').length===n && !document.body.hasAttribute('aria-busy'),n)
    const shot=async name=>{
      await page.evaluate(async()=>Promise.all([...document.images].map(i=>i.decode())))
      if(shots) await page.screenshot({path:path.join(shots,name+'.png')})
      const axePath=process.env.WAXBILL_AXE
      if(axePath){
        if(!await page.evaluate(()=>!!window.axe))await page.addScriptTag({content:fs.readFileSync(axePath,'utf8')})
        const violations=await page.evaluate(async()=>(await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,4).map(n=>n.target)]))
        a.deepEqual(violations,[])
        console.log('axe',name,'pass')
      }
    }
    const download=async s=>{
      const [d]=await Promise.all([page.waitForEvent('download'),click(s)])
      return JSON.parse(fs.readFileSync(await d.path(),'utf8'))
    }
    await page.goto(pathToFileURL(file).href)
    await count(6);a.equal(await lang(),'en');await shot('en')
    a.equal(await page.evaluate(()=>localStorage.length),0)
    for(const mode of ['#zh','#en']){
      await click(mode)
      for(const zoom of [1.25,1.5,2,1]){
        a.ok(await page.evaluate(z=>{
          document.body.style.zoom=z
          return document.documentElement.scrollWidth<=innerWidth
        },zoom),'desktop CSS zoom '+zoom+' '+mode)
      }
    }
    await $('#jsonOpen').focus()
    await page.keyboard.press('Alt+/');await $('#query').fill('export');await page.keyboard.press('Escape')
    a.ok(await $('#jsonOpen').evaluate(el=>document.activeElement===el))
    await page.keyboard.press('Alt+/');await $('#query').fill('export');await page.keyboard.press('Enter')
    a.ok(await $('#export').evaluate(el=>document.activeElement===el))
    await click('#actual');await page.locator('#sizes button').first().click()
    a.equal(await $('#light img').evaluate(img=>img.width),16)
    await click('#grid');await click('#fit')
    await click('#zh');a.equal(await lang(),'zh-CN');await page.reload();await count(6);a.equal(await lang(),'zh-CN')
    await click('#derive');await $('#pixels').fill('48');await click('#make');await count(7)
    await page.locator('#sizes button').last().click();await click('#fit')
    await shot('zh')
    a.ok(await $('#assets').evaluate(node=>node.scrollHeight<=node.clientHeight),'seven sample icons fit at 1440')
    await click('#undo');await count(6)
    await click('#en');await click('#jsonOpen')
    await $('#draft').fill('{broken');await click('#load')
    a.ok(await $('#issue').innerText());await page.keyboard.press('Escape')
    const own=Buffer.from(png(40,40))
    const [picker]=await Promise.all([page.waitForEvent('filechooser'),click('#drop')])
    await picker.setFiles({name:'试用 图标.PNG',mimeType:'image/png',buffer:own})
    await count(1);a.match(await $('#assets').innerText(),/试用 图标/)
    await $('#assets select').selectOption('dark')
    await click('#zh');await count(1);a.equal(await $('#assets select').inputValue(),'dark')
    const result=await download('#export')
    a.deepEqual(result,{icons:[{src:uri(own),mimeType:'image/png',sizes:['40x40'],theme:'dark'}]})
    await click('#en')
    await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:undefined,configurable:true}))
    await click('#copy');a.deepEqual(JSON.parse(await $('#text').inputValue()),result)
    await page.keyboard.press('Escape')
    await $('#files').setInputFiles({name:'broken.png',mimeType:'image/png',buffer:Buffer.from('bad')})
    await count(2);a.ok(await $('#export').isDisabled())
    await click('#undo');await count(1)
    const variants=await page.evaluate(()=>{
      const out=[]
      for(const n of [32,64,128]) for(const dark of [false,true]){
        const c=document.createElement('canvas');c.width=c.height=n
        const g=c.getContext('2d');g.scale(n/128,n/128)
        g.beginPath();g.roundRect(5,5,118,118,31)
        const bg=g.createLinearGradient(6,0,109,118)
        bg.addColorStop(0,dark?'#91fff2':'#285dff');bg.addColorStop(1,dark?'#6daeff':'#5029c1')
        g.fillStyle=bg;g.fill()
        g.translate(64,64)
        for(let i=0;i<8;i++){
          g.rotate(Math.PI/4);g.beginPath();g.moveTo(4,-10);g.bezierCurveTo(46,-22,46,-45,16,-41)
          g.quadraticCurveTo(1,-36,4,-10);g.fillStyle=dark?'#11234e':'#ffffff';g.fill()
        }
        out.push({Src:c.toDataURL(),MimeType:'Image/PNG',sizes:['24X24'],theme:dark?'DARK':'light'})
      }
      return out
    })
    async function paste(data){
      await click('#jsonOpen');await $('#draft').fill(JSON.stringify(data));await click('#load')
    }
    await paste({result:{tools:[{name:'Unused',icons:[{src:'https://invalid.example/icon'}]},{name:'Orbit',icons:variants}]}})
    await $('#group').selectOption('1');await click('#load');await count(6)
    await click('#reportTab');await shot('action')
    const report=await download('#downloadReport')
    a.equal(report.report.length,6);a.ok(report.report[0].codes.includes('sizes'))
    a.equal((await download('#export')).icons[1].theme,'dark')
    await paste({serverInfo:{icons:[{src:uri(own),theme:'night'}]}})
    await count(1);a.ok(await $('#export').isDisabled())
    await $('#assets select').selectOption('light')
    a.equal((await download('#export')).icons[0].theme,'light')
    await click('#undo');await click('#undo');await count(6)
    await paste({serverInfo:{icons:[{src:'https://example.invalid/x'}]}})
    await count(1);a.ok(await $('#export').isDisabled())
    await $('#replacement').setInputFiles({name:'replacement.png',mimeType:'image/png',buffer:own})
    await page.waitForFunction(()=>!document.querySelector('#export').disabled)
    a.equal((await download('#export')).icons[0].src,uri(own))
    await click('#undo');await click('#undo');await count(6)
    await click('#up');await click('#down')
    await click('#remove');await count(5);await click('#undo');await count(6)
    await click('#config')
    await click('.code button')
    const expanded=JSON.parse(await $('#text').inputValue())
    a.equal(expanded.icons.length,6)
    await page.keyboard.press('Escape')
    await click('#clear');await count(0);await click('#sample');await count(6)
    const longName='长文件名 '+'Example'.repeat(18)+'.png'
    await $('#files').setInputFiles({name:longName,mimeType:'image/png',buffer:own});await count(1)
    a.equal(await $('.entry').getAttribute('title'),longName)
    for(const width of [1100,900,720]){
      await page.setViewportSize({width,height:800})
      for(const btn of ['#zh','#en']){
        await click(btn)
        a.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width)
      }
    }
    await click('#help');await page.keyboard.press('Escape')
    a.deepEqual(await page.evaluate(()=>Object.keys(localStorage)),['lxiw.language'])
    await page.evaluate(()=>localStorage.setItem('lxiw.language','other'))
    await page.reload();await count(6);a.equal(await lang(),'en')
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}}))
    await page.reload();await count(6);await click('#zh');a.equal(await lang(),'zh-CN');await click('#en')
    a.deepEqual(errors,[])
    console.log('PASS desktop offline, screenshots, PNG, JSON, themes, downloads, undo, resize, keyboard and locale recovery')
  } finally {await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
