const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { crc32 } = require('node:zlib')
const [, , html, channel] = process.argv
const url = pathToFileURL(path.resolve(html)).href
const axe = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8')
const screenDir = process.env.LXPIXELRATION_SHOTS
async function wait(page,state='ready') {
  try {
    await page.waitForFunction(want=>document.body.dataset.state===want, state, {timeout:60000})
  } catch (e) {
    console.error('Last state',await page.evaluate(()=>[document.body.dataset.state,
      document.querySelector('#status').textContent,document.querySelector('#rows').childElementCount]))
    throw e
  }
}
const click = (p,id) => p.locator('#'+id).click()
const resize = (p,w,h) => p.setViewportSize({width:w,height:h})
async function shot(p,name) {
  if (screenDir) await p.screenshot({path:path.join(screenDir,name+'.png')})
}
async function audit(p,phase) {
  if (!await p.evaluate(()=>!!window.axe)) await p.evaluate(axe)
  const issues=await p.evaluate(async()=>(await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>[n.target,n.failureSummary])]))
  assert.deepEqual(issues,[],phase+' '+JSON.stringify(issues))
}
async function layout(p) {
  const overflow=await p.evaluate(()=>[...document.querySelectorAll('body,main,section,button,label,figcaption,dialog,.filename,.sub,.input,.workspace,.reading,.cost,.title,.tools')].filter(e=>
    e.clientWidth && (e.scrollWidth>e.clientWidth+1 || e.scrollHeight>e.clientHeight+1 && e.tagName!=='DIALOG')
  ).map(e=>[e.id,e.className,e.clientWidth,e.scrollWidth,e.clientHeight,e.scrollHeight]))
  assert.deepEqual(overflow,[])
}
function unzip(data) {
  const end=data.length-22
  assert.equal(data.readUInt32LE(end),0x06054b50)
  const count=data.readUInt16LE(end+10)
  let dir=data.readUInt32LE(end+16)
  const entries=[]
  for (let i=0;i<count;i++) {
    assert.equal(data.readUInt32LE(dir),0x02014b50)
    const n=data.readUInt16LE(dir+28), offset=data.readUInt32LE(dir+42)
    const name=data.toString('utf8',dir+46,dir+46+n)
    assert.equal(data.readUInt32LE(offset),0x04034b50)
    assert.equal(data.readUInt16LE(offset+8),0)
    const start=offset+30+n, size=data.readUInt32LE(dir+24)
    const bytes=data.subarray(start,start+size)
    assert.equal(crc32(bytes),data.readUInt32LE(dir+16))
    assert.equal(bytes.length,size)
    assert.match(name,/^photo-\d{3}\.(jpg|png)$/)
    assert.ok(!bytes.includes(Buffer.from('Exif')) && !bytes.includes(Buffer.from('PrivateGPS')))
    entries.push({name,bytes})
    dir+=46+n
  }
  assert.equal(dir,end)
  return entries
}
async function download(p, keyboard=false) {
  const expected=await p.evaluate(()=>({cap:plan.cap,size:plan.total,items:plan.picks}))
  if (keyboard) {
    await p.focus('#review')
    await p.keyboard.press('Enter')
  } else await click(p,'review')
  await p.waitForSelector('dialog[open]')
  await layout(p)
  const content=await p.textContent('#content')
  assert.match(content,/PNG/)
  assert.match(content,/JPEG/)
  assert.match(content,/GPS/)
  assert.ok(content.includes(expected.size.toLocaleString('en-US')))
  const pending=p.waitForEvent('download')
  if (keyboard) {
    assert.ok(await p.evaluate(()=>document.activeElement.id==='close'))
    await p.keyboard.press('Tab')
    assert.equal(await p.evaluate(()=>document.activeElement.id),'download')
    await p.keyboard.press('Enter')
  } else await click(p,'download')
  const file=await pending
  assert.equal(file.suggestedFilename(),'LXPixelRation.zip')
  const data=fs.readFileSync(await file.path())
  const entries=unzip(data)
  assert.equal(data.length,expected.size)
  assert.ok(data.length<=expected.cap)
  assert.equal(entries.length,expected.items.length)
  assert.deepEqual(entries.map(x=>x.bytes.length),expected.items.map(x=>x.bytes))
  return {size:data.length,entries}
}
async function experiment(p) {
  // The same three rasters, 640 px and Q62 floors, four common scales.
  // Q82 and a second Q62 baseline stay fixed. Alpha always uses PNG. Each row is a separate batch attempt.
  const baseline=await p.evaluate(async()=>{
    const result=[]
    for (const quality of [82,62]) for (const edge of [1280,1067,853,640]) {
      const entries=[]
      for (const [i,photo] of photos.entries()) {
        const source=await createImageBitmap(photo.file)
        const canvas=canvasFor(source,edge)
        source.close()
        const blob=await encode(canvas,i===2?null:quality)
        entries.push({blob,name:Core.copyName(i,i===2)})
        release(canvas)
      }
      result.push({quality,edge,bytes:(await Core.zip(entries)).size})
    }
    return result
  })
  const runs=[]
  for (const limit of [50,100,150,200,250,350,500,1000]) {
    await p.fill('#limit',String(limit))
    await p.waitForFunction(()=>['ready','blocked'].includes(document.body.dataset.state))
    const trial=await p.evaluate(()=>({fits:!!plan.entries.length,min:photos.reduce((a,b)=>a+b.min,plan.extra),
      count:photos.reduce((a,b)=>a+b.options.length,0),bytes:plan.total,
      edges:plan.picks.map(x=>x.edge),quality:plan.picks.map(x=>x.q)}))
    assert.equal(trial.fits,trial.min<=limit*1000)
    assert.ok(trial.edges.every(x=>x>=640))
    assert.ok(trial.quality.every(x=>x===null || x>=62))
    if (trial.fits) assert.equal((await download(p)).size,trial.bytes)
    else assert.equal(await p.isDisabled('#review'),true)
    const fixed=baseline.slice(0,4).findIndex(row=>row.bytes<=limit*1000)
    const floor=baseline.slice(4).findIndex(row=>row.bytes<=limit*1000)
    runs.push({limit,floorRetries:floor<0?null:floor,manualRetries:fixed<0?null:fixed,adaptiveRetries:trial.fits?0:null,...trial})
  }
  assert.ok(runs.some(x=>x.manualRetries>0 && x.floorRetries>0 && x.adaptiveRetries===0))
  console.log('Experiment',JSON.stringify({baseline,runs}))
}
async function run() {
  const browser = await chromium.launch({channel})
  try {
    const context = await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:1000}})
    const errors=[]
    context.on('request',r=>{if(/^https?:/.test(r.url())) errors.push('network request')})
    function monitor(p) {p.on('pageerror',e=>errors.push(e.message));return p}
    const p=monitor(await context.newPage())
    const language=async id=>{
      await click(p,id)
      assert.equal(await p.getAttribute('html','lang'),id==='en'?'en':'zh-CN')
    }
    await p.goto(url)
    await wait(p)
    assert.match(await p.title(),/LXPixelRation/)
    assert.equal(await p.getAttribute('html','lang'),'en')
    assert.equal(await p.locator('#rows .pick').count(),3)
    assert.equal(await p.locator('#arc path').count(),3)
    assert.equal(await p.evaluate(()=>selected),await p.evaluate(()=>hardest))
    await shot(p,'en')
    console.log(process.platform,channel,browser.version(),'axe',await p.evaluate(axe).then(()=>p.evaluate(()=>axe.version)))
    for(const [w,h] of [[1440,1000],[1280,900],[960,768],[720,500]]) {
      await resize(p,w,h)
      for (const id of ['zh','en']) {
        await language(id)
        await layout(p)
        if (w===1440||w===720) await audit(p,id+' '+w)
      }
    }
    await click(p,'help')
    await audit(p,'help')
    await p.keyboard.press('Escape')
    await p.locator('[data-scale="2"]').click()
    await p.focus('#orig')
    const before=await p.evaluate(()=>[orig.toDataURL(),copy.toDataURL()])
    await p.keyboard.press('ArrowRight')
    const after=await p.evaluate(()=>[orig.toDataURL(),copy.toDataURL()])
    assert.notEqual(before[0],after[0])
    assert.notEqual(before[1],after[1])
    await p.locator('#copy').click({position:{x:42,y:64}})
    assert.notEqual(after[0],await p.evaluate(()=>orig.toDataURL()))
    await language('zh')
    assert.equal(await p.getAttribute('[data-scale="2"]','aria-pressed'),'true')
    await download(p,true)
    await language('en')
    await p.fill('#limit','50')
    await wait(p,'blocked')
    assert.match(await p.textContent('#status'),/Split/)
    assert.equal(await p.isDisabled('#review'),true)
    await layout(p)
    await language('zh')
    assert.match(await p.textContent('#status'),/拆包/)
    await audit(p,'infeasible')
    await click(p,'reset')
    await wait(p)
    await p.locator('[data-scale="0"]').click()
    await resize(p,1440,1000)
    await click(p,'file2')
    await p.waitForFunction(()=>!!preview)
    await p.evaluate(()=>window.scrollTo(0,0))
    await shot(p,'zh')
    await language('en')
    await click(p,'file0')
    await p.fill('#limit','200')
    await wait(p)
    await p.locator('[data-scale="1"]').click()
    await click(p,'review')
    await audit(p,'review')
    await shot(p,'action')
    await p.keyboard.press('Escape')
    await experiment(p)
    await click(p,'clear')
    await wait(p,'empty')
    await audit(p,'empty')
    console.log('Reloading samples after the comparison')
    await click(p,'demo')
    await p.fill('#limit','250')
    await wait(p)
    assert.equal(await p.locator('.pick').count(),3)
    const exact=await p.evaluate(()=>photos.reduce((sum,x)=>sum+x.min,plan.extra))
    await p.fill('#limit',String((exact-1)/1000))
    await wait(p,'blocked')
    assert.match(await p.textContent('#status'),/1 B/)
    await p.fill('#limit',String(exact/1000))
    await wait(p)
    assert.equal((await download(p)).size,exact)
    await p.fill('#limit','0')
    await wait(p,'blocked')
    await p.fill('#edge','1400')
    await p.fill('#limit','500')
    await wait(p,'blocked')
    await p.waitForFunction(()=>document.querySelector('#rows').textContent.includes('1280'))
    await click(p,'reset')
    await wait(p)
    // File picker inputs are generated entirely in memory.
    const fixtures=await p.evaluate(async()=>{
      const c=document.createElement('canvas')
      c.width=760
      c.height=600
      const ctx=c.getContext('2d')
      ctx.fillStyle='#a43752'
      ctx.fillRect(80,20,600,570)
      return [c.toDataURL('image/jpeg',.9),c.toDataURL('image/png')].map(x=>x.split(',')[1])
    })
    const jpg=Buffer.from(fixtures[0],'base64')
    const exif=Buffer.from('Exif\0\0II*\0\x08\0\0\0\0\0\0\0\0\0PrivateGPS','binary')
    const withExif=Buffer.concat([jpg.subarray(0,2),Buffer.from([255,225,0,exif.length+2]),exif,jpg.subarray(2)])
    const original=Buffer.from(withExif)
    const png=Buffer.from(fixtures[1],'base64')
    const name='晨光'+ 'A'.repeat(130)+'.jpg'
    const sample={name,mimeType:'image/jpeg',buffer:withExif}
    const transparent={name:'花.png',mimeType:'image/png',buffer:png}
    await resize(p,960,768)
    console.log('Checking imports, names and metadata')
    await p.setInputFiles('#files',[sample,transparent,sample])
    await wait(p)
    assert.equal(await p.locator('.pick').count(),3)
    await layout(p)
    await p.fill('#limit','310')
    await p.focus('#quality')
    await p.keyboard.press('ArrowRight')
    await language('zh')
    await wait(p)
    assert.equal(await p.inputValue('#quality'),'63')
    assert.equal(await p.inputValue('#limit'),'310')
    assert.equal(await p.textContent('#file0 .filename'),name)
    await layout(p)
    await resize(p,720,500)
    await layout(p)
    const output=await download(p,true)
    assert.deepEqual(output.entries.map(x=>x.name),['photo-001.jpg','photo-002.png','photo-003.jpg'])
    assert.deepEqual(withExif,original)
    const dimensions=await p.evaluate(async data=>{
      const result=[]
      for (const b of data) {
        const image=await createImageBitmap(new Blob([Uint8Array.from(atob(b),x=>x.charCodeAt(0))]))
        const c=document.createElement('canvas')
        const ctx=c.getContext('2d')
        ctx.drawImage(image,0,0)
        result.push([image.width,image.height,ctx.getImageData(0,0,1,1).data[3]])
        image.close()
      }
      return result
    },output.entries.map(x=>x.bytes.toString('base64')))
    assert.deepEqual(dimensions,[[760,600,255],[760,600,0],[760,600,255]])
    await p.setInputFiles('#files',Array(25).fill(transparent))
    assert.equal(await p.isVisible('#notice'),true)
    assert.equal(await p.locator('.pick').count(),3)
    const animation=Buffer.concat([png.subarray(0,33),Buffer.from([0,0,0,0,97,99,84,76,0,0,0,0]),png.subarray(33)])
    await p.setInputFiles('#files',[{...sample,buffer:Buffer.from('broken')},{...transparent,buffer:animation}])
    await wait(p,'blocked')
    assert.equal(await p.locator('.bad').count(),2)
    await audit(p,'bad')
    await layout(p)
    await click(p,'remove4')
    await click(p,'remove3')
    await wait(p)
    await language('en')
    await p.selectOption('#unit','MB')
    await p.fill('#limit','0.2')
    await wait(p)
    assert.equal(await p.evaluate(()=>plan.cap),200000)
    await p.fill('#limit','0.001')
    await wait(p,'blocked')
    await click(p,'remove2')
    await click(p,'remove1')
    await wait(p,'blocked')
    await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('Raise'))
    await click(p,'clear')
    await p.evaluate(()=>{
      const dt=new DataTransfer()
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=640
      return new Promise(done=>canvas.toBlob(blob=>{
        dt.items.add(new File([blob],'drop.png',{type:'image/png'}))
        document.dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true}))
        done()
      }))
    })
    await click(p,'reset')
    await wait(p)
    assert.equal(await p.textContent('#file0 .filename'),'drop.png')
    await language('zh')
    assert.deepEqual(await p.evaluate(()=>Object.keys(localStorage)),['LXPixelRation.language'])
    await p.close()
    const reopen=monitor(await context.newPage())
    await reopen.goto(url)
    assert.equal(await reopen.getAttribute('html','lang'),'zh-CN')
    await reopen.evaluate(()=>localStorage.setItem('LXPixelRation.language','fr'))
    await reopen.reload()
    assert.equal(await reopen.getAttribute('html','lang'),'en')
    await reopen.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('disabled')}}))
    await reopen.reload()
    await click(reopen,'zh')
    await wait(reopen)
    assert.equal(await reopen.getAttribute('html','lang'),'zh-CN')
    await click(reopen,'en')
    assert.equal(await reopen.getAttribute('html','lang'),'en')
    assert.deepEqual(errors,[])
    console.log('PASS offline, keyboard, language, storage, dimensions, privacy, ZIP, limits, zoom, axe and desktop layouts')
  } finally {await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
