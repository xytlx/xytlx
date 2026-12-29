'use strict'
const $ = id => document.getElementById(id)
const all = selector => [...document.querySelectorAll(selector)]
const key = 'LXPixelRation.language'
let lang = 'en'
try { if (localStorage.getItem(key) === 'zh-CN') lang = 'zh-CN' } catch {}
function t(name, fields={}) {
  return messages[lang][name].replace(/\{(\w+)\}/g, (_,field)=>fields[field])
}
const digits = n => n.toLocaleString('en-US')
function units(n) {
  if (n === 0 || n < 1000) return n + ' B'
  const step = n >= 1e6 ? 1e6 : 1000
  return Number((Math.floor(n*100/step)/100).toFixed(2)) + (step === 1000 ? ' KB' : ' MB')
}
const iconPaths = {
  shield:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5z M8 12l3 3 5-6',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M9 9a3 3 0 1 1 5 2l-2 2v1 M12 17h.1',
  add:'M12 5v14M5 12h14', reset:'M4 4v6h6 M4 10a8.5 8.5 0 1 1 .5 6',
  package:'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3',
  link:'M10 14l4-4M8 11l-3 3a4 4 0 0 0 6 6l4-4 M16 13l3-3a4 4 0 0 0-6-6L9 8',
  trash:'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3M10 10v7M14 10v7',
  close:'M6 6l12 12M18 6L6 18', download:'M12 3v12M7 10l5 5 5-5M4 15v5h16v-5',
  check:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M7 12l3 3 7-7'
}
function icon(name) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+iconPaths[name]+'"/></svg>'
}
all('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon))
function make(tag, parent, text='', className='') {
  const el=document.createElement(tag)
  el.textContent=text
  el.className=className
  parent.append(el)
  return el
}
const palette=['#7047de','#aa77e5','#208878','#865ab9','#2866b1']
let photos=[], demo=true, selected=0, hardest=0, state='busy', reason='loading'
let generation=0, delay, active, plan=null, progress=0, notice='', modal=''
let scale=0, point=[.5,.5], preview=null, drag
function language(value) {
  lang=value
  document.documentElement.lang=lang
  document.title='LXPixelRation · '+t('title')
  all('[data-i]').forEach(e=>e.textContent=t(e.dataset.i))
  all('[data-label]').forEach(e=>e.setAttribute('aria-label',t(e.dataset.label)))
  $('en').setAttribute('aria-pressed',lang==='en')
  $('zh').setAttribute('aria-pressed',lang==='zh-CN')
  render()
  if ($('dialog').open) showDialog(modal)
}
for (const [id,value] of [['en','en'],['zh','zh-CN']]) {
  $(id).onclick=()=>{
    try { localStorage.setItem(key,value) } catch {}
    language(value)
  }
}
const settings = () => Core.settings($('limit').value,$('unit').value,$('edge').value,$('quality').value)
const bitmap = file => createImageBitmap(file, {imageOrientation:'from-image'})
function canvasFor(image, edge) {
  const c=document.createElement('canvas')
  const ratio=edge/Math.max(image.width,image.height)
  c.width=Math.max(1,Math.round(image.width*ratio))
  c.height=Math.max(1,Math.round(image.height*ratio))
  const ctx=c.getContext('2d',{willReadFrequently:true})
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(image,0,0,c.width,c.height)
  return c
}
function hasAlpha(c) {
  const ctx=c.getContext('2d')
  for (let y=0;y<c.height;y+=128) {
    const data=ctx.getImageData(0,y,c.width,Math.min(128,c.height-y)).data
    for (let i=3;i<data.length;i+=4) if (data[i] !== 255) return true
  }
  return false
}
function encode(canvas,q) {
  const type=q===null?'image/png':'image/jpeg'
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>{
    if (blob && blob.type===type) resolve(blob)
    else reject(Error('failed'))
  },type,q===null?undefined:q/100))
}
function release(c) { if (c) c.width=c.height=1 }
async function measure(photo, limits, id) {
  const cacheKey=limits.edge+'-'+limits.quality
  if (photo.cacheKey===cacheKey) return
  if (photo.file.size > 32e6) throw Error('large')
  const header=Core.inspect(new Uint8Array(await photo.file.arrayBuffer()))
  const image=await bitmap(photo.file).catch(()=>{throw Error('unsupported')})
  let canvas
  try {
    const long=Math.max(image.width,image.height)
    if (image.width*image.height !== header.w*header.h) throw Error('unsupported')
    photo.w=image.width
    photo.h=image.height
    photo.type=header.png?'PNG':'JPEG'
    if (!photo.thumb) {
      const thumb=canvasFor(image,112)
      photo.thumb=thumb.toDataURL()
      release(thumb)
    }
    if (long<limits.edge) throw Error('tiny')
    if (photo.alpha===undefined) {
      if (header.png) {
        const source=canvasFor(image,long)
        photo.alpha=hasAlpha(source)
        release(source)
      } else photo.alpha=false
    }
    const options=[]
    let edge=0
    for (const trial of Core.grid(long,limits.edge,limits.quality,photo.alpha)) {
      if (id!==generation) return
      if (trial.edge!==edge) {
        release(canvas)
        edge=trial.edge
        canvas=canvasFor(image,edge)
      }
      const blob=await encode(canvas,trial.q)
      const score= Math.log(edge/long) + (trial.q===null ? 0 : 0.012*(trial.q-95))
      options.push({...trial,score,w:canvas.width,h:canvas.height,bytes:blob.size})
    }
    if (id===generation) {
      photo.options=options
      photo.min=Math.min(...options.map(x=>x.bytes))
      photo.cacheKey=cacheKey
    }
  } finally { release(canvas); image.close() }
}
async function copyOf(photo,pick) {
  const source=await bitmap(photo.file)
  const canvas=canvasFor(source,pick.edge)
  source.close()
  try {
    const blob=await encode(canvas,pick.q)
    if (blob.size!==pick.bytes) throw Error('failed')
    return blob
  } finally { release(canvas) }
}
function changeState(to,why='') {
  state=to
  reason=why
  document.body.dataset.state=state
  render()
}
async function calculate(id, limits, chooseHardest) {
  for (let i=0;i<photos.length;i++) {
    if (id!==generation) return
    progress=i+1
    reason='busy'
    statusText()
    const photo=photos[i]
    try { await measure(photo,limits,id) }
    catch(e) {
      if (id!==generation) return
      photo.error=['tiny','unsupported','large'].includes(e.message)?e.message:'failed'
    }
  }
  if (id!==generation) return
  if (photos.some(p=>p.error)) return changeState('blocked','repair')
  const names=photos.map((p,i)=>Core.copyName(i,p.alpha))
  const extra=Core.overhead(names)
  const sets=photos.map(p=>p.options)
  const chosen=Core.allocate(sets,limits.cap-extra)
  const picks=chosen || Core.allocate(sets,photos.reduce((n,p)=>n+p.min,0))
  hardest=photos.findIndex(p=>p.min===Math.max(...photos.map(x=>x.min)))
  if (chooseHardest) { selected=hardest; point=[.5,.5] }
  const total=extra+picks.reduce((s,p)=>s+p.bytes,0)
  const entries=[]
  // Keep only the chosen blobs. On failure, render the selected minimum on demand.
  if (chosen) {
    for (let i=0;i<photos.length;i++) {
      if (id!==generation) return
      entries.push({name:names[i],blob:await copyOf(photos[i],picks[i])})
    }
  }
  if (id!==generation) return
  plan={picks,entries,total,extra,cap:limits.cap}
  await loadPreview(id)
  if (id===generation) changeState(chosen?'ready':'blocked',chosen?'fits':photos.length>1?'split':'single')
}
function invalidate() {
  generation++
  clearTimeout(delay)
  plan=null
  if ($('dialog').open && modal==='review') $('dialog').close()
  closePreview()
  draw()
  notice=''
  for (const p of photos) p.error=''
}
function schedule(chooseHardest=false,wait=0) {
  if (demo && !photos.length && state==='busy') {
    render()
    return
  }
  invalidate()
  const id=generation
  const limits=settings()
  if (!limits) return changeState('blocked','invalid')
  if (!photos.length) return changeState('empty','emptyStatus')
  changeState('busy','loading')
  delay=setTimeout(()=>{
    // Serialize trial loops when settings change during a large encode.
    active=Promise.resolve(active).then(async()=>{
      if (id!==generation) return
      try { await calculate(id,limits,chooseHardest) }
      catch { if (id===generation) { plan=null; changeState('blocked','failed') } }
    })
  },wait)
}
function addFiles(files) {
  if (!files.length) return
  const items=(demo?[]:photos).concat([...files].map(file=>({file})))
  if (items.length>24 || items.reduce((n,p)=>n+p.file.size,0)>160e6) {
    notice='many'
    render()
    return
  }
  photos=items
  demo=false
  selected=0
  schedule(true)
}
async function loadSamples() {
  if (!demo && photos.length && !confirm(t('confirm'))) return
  invalidate()
  const id=generation
  demo=true
  photos=[]
  selected=0
  changeState('busy','loading')
  try {
    const files=await samples()
    if (id!==generation) return
    photos=files.map(file=>({file}))
    schedule(true)
  } catch { if (id===generation) {demo=false;changeState('blocked','loadError')} }
}
$('add').onclick=()=>$('files').click()
$('files').onchange=()=>{ addFiles($('files').files); $('files').value='' }
document.ondragover=e=>{ e.preventDefault(); document.body.classList.add('drag') }
document.ondragleave=e=>{ if (!e.relatedTarget) document.body.classList.remove('drag') }
document.ondrop=e=>{
  e.preventDefault()
  document.body.classList.remove('drag')
  if (!$('dialog').open) addFiles(e.dataTransfer.files)
}
$('clear').onclick=()=>{ photos=[]; selected=0; demo=false; schedule(); $('add').focus() }
$('demo').onclick=loadSamples
for (const id of ['limit','unit','edge','quality']) $(id).oninput=()=>schedule(false,220)
$('reset').onclick=()=>{
  $('limit').value='250'
  $('unit').value='KB'
  $('edge').value='640'
  $('quality').value='62'
  schedule(true)
}
let previewId=0
function closePreview() {
  previewId++
  if (preview) { preview.original.close(); preview.copy.close() }
  preview=null
}
async function loadPreview(id) {
  closePreview()
  const request=previewId
  const photo=photos[selected], pick=plan.picks[selected]
  const blob=plan.entries[selected]?.blob || await copyOf(photo,pick)
  const original=await bitmap(photo.file)
  let copy
  try { copy=await bitmap(blob) } catch(e) { original.close(); throw e }
  if (request!==previewId || id!==generation) { original.close(); copy.close(); return }
  preview={original,copy}
  draw()
}
function draw() {
  for (const [id,key] of [['orig','original'],['copy','copy']]) {
    const c=$(id), w=c.clientWidth,h=c.clientHeight
    const dpr=window.devicePixelRatio||1
    c.width=Math.round(w*dpr)
    c.height=Math.round(h*dpr)
    c.parentElement.classList.toggle('alpha',!!preview && photos[selected].alpha)
    if (scale && preview) c.tabIndex=0
    else c.removeAttribute('tabindex')
    if (!preview) continue
    const ctx=c.getContext('2d')
    const image=preview[key]
    const s=scale || Math.min(w/preview.copy.width,h/preview.copy.height)
    const dw=preview.copy.width*s, dh=preview.copy.height*s
    const start=(size,frame,center)=>size<=frame ? (frame-size)/2 : Math.min(0,Math.max(frame-size,frame/2-size*center))
    const x=start(dw,w,point[0]), y=start(dh,h,point[1])
    ctx.scale(dpr,dpr)
    ctx.imageSmoothingEnabled=scale<2
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(image,Math.round(x),Math.round(y),Math.round(dw),Math.round(dh))
  }
  $('pan').hidden=!scale || !preview
}
new ResizeObserver(draw).observe($('views'))
for (const button of all('[data-scale]')) button.onclick=()=>{
  scale=Number(button.dataset.scale)
  point=[.5,.5]
  for (const b of all('[data-scale]')) b.setAttribute('aria-pressed',b===button)
  draw()
}
function pan(dx,dy) {
  if (!preview || !scale) return
  const move=(value,delta,extent,size)=>{
    const low=Math.min(.5,extent/size/2)
    return Math.max(low,Math.min(1-low,value+delta/size))
  }
  point=[move(point[0],dx,$('copy').clientWidth,scale*preview.copy.width),
    move(point[1],dy,$('copy').clientHeight,scale*preview.copy.height)]
  draw()
}
for (const c of [$('orig'),$('copy')]) {
  c.onpointerdown=e=>{
    if (!scale || !preview) return
    c.setPointerCapture(e.pointerId)
    drag=[e.clientX,e.clientY,false]
  }
  c.onpointermove=e=>{
    if (!drag || !c.hasPointerCapture(e.pointerId)) return
    pan(drag[0]-e.clientX,drag[1]-e.clientY)
    drag=[e.clientX,e.clientY,true]
  }
  c.onpointerup=e=>{
    if (drag && !drag[2]) pan(e.offsetX-c.clientWidth/2,e.offsetY-c.clientHeight/2)
    drag=null
  }
  c.onlostpointercapture=()=>drag=null
  c.onkeydown=e=>{
    const dir={ArrowDown:[0,40],ArrowUp:[0,-40],ArrowLeft:[-40,0],ArrowRight:[40,0]}[e.key]
    if (dir) { e.preventDefault();pan(...dir) }
  }
}
function gauge() {
  const pos=(i,r)=>{
    const angle=(150+240*i)*Math.PI/180
    return [140+r*Math.cos(angle),114.5+r*Math.sin(angle)].join(' ')
  }
  $('ticks').innerHTML=Array.from({length:41},(_,i)=>'<path d="M'+pos(i/40,96)+'L'+pos(i/40,i%5?92:87)+'"/>').join('')
  $('arc').innerHTML=''
  if (!plan) return
  const fraction=Math.min(1,plan.total/plan.cap)
  let from=0
  const blocked=plan.total>plan.cap
  if (blocked) {
    $('arc').innerHTML='<path style="stroke:#8f50d7" d="M44 170 A111 111 0 1 1 236 170"/>'
    return
  }
  const parts=plan.picks.map((pick,i)=>{
    const to=from+fraction*pick.bytes/(plan.total-plan.extra)
    const gap=Math.min(.003,(to-from)/7)
    const path='<path style="stroke:'+palette[i%palette.length]+';stroke-linecap:butt" d="M'+pos(from+gap,111)+' A111 111 0 '+(to-from-gap*2>.75?1:0)+' 1 '+pos(to-gap,111)+'"/>'
    from=to
    return path
  })
  $('arc').innerHTML=parts.join('')
}
function statusText() {
  const diff=plan ? plan.cap-plan.total : 0
  $('status').textContent=t(reason,{i:progress,n:photos.length,left:units(diff),more:digits(-diff)+' B'})
  if (state==='ready') {
    const i=document.createElement('i')
    i.innerHTML=icon('check')
    $('status').prepend(i)
  }
}
const dims = p => p.w+' × '+p.h
const format = p => p.q===null?'PNG':'JPEG · Q'+p.q
function captions() {
  $('origInfo').replaceChildren()
  $('copyInfo').replaceChildren()
  $('orig').setAttribute('aria-label',t('original'))
  $('copy').setAttribute('aria-label',t('copy'))
  if (!plan) return
  const p=photos[selected], copy=plan.picks[selected]
  for (const [id,info,size] of [['origInfo',p.type+' · '+dims(p),p.file.size],
    ['copyInfo',format(copy)+' · '+dims(copy),copy.bytes]]) {
    make('span',$(id),info)
    make('b',$(id),units(size)).title=digits(size)+' '+t('bytes')
  }
  $('orig').setAttribute('aria-label',t('original')+' · '+p.file.name)
  $('copy').setAttribute('aria-label',t('copy')+' · '+p.file.name)
}
function rows() {
  const root=$('rows')
  const focused=root.contains(document.activeElement)?document.activeElement.id:''
  root.replaceChildren()
  if (!photos.length) make('p',root,state==='busy'?t('loading'):t('empty'))
  photos.forEach((p,i)=>{
    const chosen=plan?.picks[i]
    const row=make('div',root,'','item'+(i===selected?' current':''))
    const pick=make('button',row,'','pick')
    pick.id='file'+i
    pick.disabled=!chosen
    pick.setAttribute('aria-pressed',i===selected)
    if (p.thumb) {
      const img=make('img',pick,'','thumb')
      img.src=p.thumb
      img.alt=''
    } else make('span',pick,'','thumb')
    const left=make('span',pick)
    make('span',left,p.file.name,'filename')
    const note=p.error?t(p.error,{n:Math.max(p.w,p.h)}):chosen?
      [i===hardest?t('hard'):'',p.alpha?t('alpha'):'',format(chosen)].filter(Boolean).join(' · '):t('pending')
    make('span',left,note,p.error?'sub bad':'sub')
    const track=make('span',pick,'','track')
    const fill=make('span',track)
    fill.style.background=palette[i%palette.length]
    fill.style.width=(chosen?Math.min(100,100*chosen.bytes/plan.cap):0)+'%'
    make('span',pick,chosen?units(chosen.bytes):'—','cost')
    pick.title=p.file.name+(chosen?' · '+dims(chosen)+' · '+digits(chosen.bytes)+' '+t('bytes'):'')
    pick.onclick=async()=>{
      if (!plan || selected===i) return
      selected=i
      point=[.5,.5]
      const id=generation
      rows()
      captions()
      const loading=loadPreview(id)
      draw()
      try { await loading } catch { if (id===generation) {plan=null;changeState('blocked','failed')} }
    }
    const remove=make('button',row,'','quiet')
    remove.innerHTML=icon('close')
    remove.id='remove'+i
    remove.title=t('remove',{name:p.file.name})
    remove.setAttribute('aria-label',remove.title)
    remove.onclick=()=>{
      photos=photos.filter(x=>x!==p)
      if (!photos.length) demo=false
      selected=0
      schedule(true)
      ;($('remove'+Math.min(i,photos.length-1))||$('add')).focus({preventScroll:true})
    }
  })
  if (focused) $(focused)?.focus({preventScroll:true})
}
function render() {
  $('q').textContent=$('quality').value
  $('review').disabled=state!=='ready'
  $('clear').disabled=!photos.length
  $('demo').hidden=demo
  $('example').hidden=!demo
  $('hint').textContent=t(demo?'intro':'normal')
  $('count').textContent=photos.length
  $('notice').hidden=!notice
  $('notice').textContent=notice?t(notice):''
  $('size').textContent=plan?units(plan.total):'—'
  $('size').title=plan?digits(plan.total)+' '+t('bytes'):''
  $('used').textContent=t(plan && plan.total>plan.cap?'sizeMin':'used')
  $('of').textContent=settings()?t('of',{limit:$('limit').value+' '+$('unit').value}):'—'
  document.querySelector('#copy + .tag').textContent=t(plan && plan.total>plan.cap?'sizeMin':'copy')
  for (const b of all('[data-scale]')) b.disabled=!plan
  statusText()
  gauge()
  captions()
  rows()
}
function showDialog(type) {
  modal=type
  const root=$('content')
  root.replaceChildren()
  $('modalTitle').textContent=t(type==='help'?'helpTitle':'reviewTitle')
  $('download').hidden=type!=='review'
  if (type==='help') {
    for (const k of ['how1','how2','how3','how4','formats','privacy']) make('p',root,t(k))
  } else {
    make('strong',make('p',root),t('full',{n:photos.length,bytes:digits(plan.total)})+' / '+digits(plan.cap)+' '+t('bytes'))
    make('p',root,t('included',{n:plan.extra}))
    for (const k of ['formats','privacy']) make('p',root,t(k))
    plan.entries.forEach((entry,i)=>{
      const row=make('div',root,'','entry')
      const p=photos[i], pick=plan.picks[i]
      make('b',row,p.file.name+' → '+entry.name)
      make('div',row,p.type+' · '+dims(p)+' → '+format(pick)+' · '+dims(pick)+' · '+digits(entry.blob.size)+' '+t('bytes'))
    })
  }
  if (!$('dialog').open) $('dialog').showModal()
}
$('help').onclick=()=>showDialog('help')
$('review').onclick=()=>showDialog('review')
$('close').onclick=()=>$('dialog').close()
$('download').onclick=async()=>{
  if (state!=='ready' || !plan || modal!=='review') return
  const current=plan
  $('download').disabled=true
  try {
    const archive=await Core.zip(current.entries)
    if (plan!==current || !$('dialog').open || modal!=='review') return
    if (archive.size!==current.total || archive.size>settings().cap) throw Error('errorZip')
    const a=document.createElement('a')
    a.href=URL.createObjectURL(archive)
    a.download='LXPixelRation.zip'
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(()=>URL.revokeObjectURL(a.href),60000)
    $('dialog').close()
    reason='saveOK'
    statusText()
  } catch {
    $('dialog').close()
    notice='errorZip'
    render()
  } finally { $('download').disabled=false }
}
language(lang)
loadSamples()
