'use strict'
const $ = id => document.getElementById(id)
const C = Chronicle
const preference = 'LXTurnChronicle.lang'
let lang = 'en'
try { if (localStorage.getItem(preference)==='zh-CN') lang='zh-CN' } catch {}
const t = (k,args={}) => words[lang][k].replace(/\{(\w+)\}/g,(_,n)=>String(args[n]))
const el = (name,cls='',text='') => {
  const node=document.createElement(name)
  node.className=cls
  node.textContent=text
  return node
}
const paths={
  shield:'M12 3 4 6v6q0 6 8 10 8-4 8-10V6z M9 12l2 2 4-5',
  folder:'M3 18V5h7l2 3h8v3M3 19l3-8h16l-3 8Z',
  help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 5 2.3q-2 1-2 2.7 M12 17h.01',
  sample:'M5 3h10l4 4v14H5Z M14 3v5h5M9 12h6M9 16h4',
  x:'M6 6l12 12M6 18 18 6',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  globe:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M2.5 12h19M12 2.5c-5.5 5-5.5 14 0 19 5.5-5 5.5-14 0-19',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',
  pulse:'M2 13h5l3-9 4 16 3-10 2 3h3',
  sliders:'M3 7h3m4 0h11M3 17h10m4 0h4M10 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  down:'M6 9l6 6 6-6',right:'M9 6l6 6-6 6',
  user:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M5 20q0-6 7-6t7 6',
  assistant:'M10 4q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9ZM18 2v6m-3-3h6',
  code:'M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16',
  pause:'M9 6v12M15 6v12',first:'M7 4v16L20 12Z',last:'M6 5v14m0-6h12l-2-4 2-4H6',
  day:'M20 14A8.5 8.5 0 0 1 10 3a9 9 0 1 0 10 11Z',
  date:'M4 6h16v15H4ZM8 3v6m8-6v6M4 12h16',
  alert:'M12 3 2 21h20ZM12 10v4m0 3v.4'
}
function icon(k) {
  const i=el('span','icon')
  i.setAttribute('aria-hidden','true')
  i.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="'+paths[k]+'"/></svg>'
  return i
}
const zones = {UTC:'utc','Asia/Shanghai':'zoneShanghai','America/New_York':'zoneNY','America/Los_Angeles':'zoneLA',
  'Europe/London':'zoneLondon','Europe/Berlin':'zoneBerlin','Asia/Tokyo':'zoneTokyo','Asia/Kolkata':'zoneKolkata','Australia/Sydney':'zoneSydney'}
const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone
if (localZone && !zones[localZone]) zones[localZone]='zoneLocal'
let zone='UTC', threshold=5, source, rows=[], current=0, fileName='', sample=true
let folded=true, exceptions=new Set(), pageStart=0, dialogMode, pending, busy=false
const pageSize=60
const day = (date,year=false) => date ? new Intl.DateTimeFormat(lang,{timeZone:'UTC',
  ...(year?{year:'numeric'}:{}),month:'short',day:'numeric'}).format(new Date(date+'T12:00Z')) : ''
const clock = r => r.stamp?.slice(11,-6) ?? t(r.reason)
function duration(ms) {
  const value=Math.abs(ms)
  const s=Math.floor(value/1000)%60, m=Math.floor(value/60000)%60, h=Math.floor(value/3600000)%24
  if (value>=86400000) return t('d',{n:Math.floor(value/86400000),h})
  if (value>=3600000) return m?t('short',{h,m}):t('hour',{n:h})
  if (value>=60000) return s?t('mins',{m,s}):t('min',{n:m})
  return t('sec',{s:value/1000})
}
const pause=r=>r.gap>=threshold*60000
const currentLabel=r=>'#'+r.pos+' · '+clock(r)+' · '+(r.gap==null?t('noGap'):(r.gap<0?'−':'')+duration(r.gap))
const button=(cls,text,fn)=>{const b=el('button',cls,text); b.onclick=fn; return b}
function notify(message='',error=false) {
  $('notice').hidden=!message
  $('notice').className=error?'error':''
  $('notice').replaceChildren(el('span','',message))
  if (message && !busy) {
    const close=button('plain','',()=>notify())
    close.setAttribute('aria-label',t('close'))
    close.append(icon('x'))
    $('notice').append(close)
  }
}

function localize() {
  document.documentElement.lang=lang
  document.title='LXTurnChronicle · '+t('messages')
  for (const id of ['en','zh']) $(id).setAttribute('aria-pressed',String((id==='en')===(lang==='en')))
  for (const item of document.querySelectorAll('[data-t]')) item.textContent=t(item.dataset.t)
  for (const item of document.querySelectorAll('[data-label]')) {
    item.setAttribute('aria-label',t(item.dataset.label))
    item.title=t(item.dataset.label)
  }
  for (const item of document.querySelectorAll('[data-icon]')) {
    item.querySelector('.icon')?.remove()
    item.prepend(icon(item.dataset.icon))
  }
  $('zone').replaceChildren(...Object.entries(zones).map(([value,key])=>
    new Option(key==='zoneLocal'?t(key)+' · '+value:t(key),value,false,value===zone)))
  $('threshold').replaceChildren(...[1,5,10,15,30,60].map(n=>new Option(t('minute',{n}),n,false,n===threshold)))
}
function language(code,save=true) {
  lang=code
  let failed=false
  if (save) try { localStorage.setItem(preference,code) } catch { failed=true }
  localize()
  notify(busy?t('loading'):failed?t('savedOff'):'')
  if (source) render(true)
}
$('en').onclick=()=>language('en')
$('zh').onclick=()=>language('zh-CN')
window.addEventListener('storage',e=>{
  if (e.key===preference && !$('dialog').open) language(e.newValue==='zh-CN'?'zh-CN':'en',false)
})

// One peak per message, or the greatest positive interval of each contiguous bucket.
let points=[]
function plot() {
  const graph=$('graph'), width=Math.max(200,graph.clientWidth), height=graph.clientHeight
  const maxPoints=Math.min(rows.length,Math.floor(width/7))
  points=[]
  let max=threshold*60000
  for (let i=0;i<maxPoints;i++) {
    const start=Math.floor(i*rows.length/maxPoints), end=Math.floor((i+1)*rows.length/maxPoints)
    let best=start, midnight=false
    for (let j=start;j<end;j++) {
      if ((rows[j].gap??-Infinity)>(rows[best].gap??-Infinity)) best=j
      if (rows[j].newDay) midnight=true
    }
    max=Math.max(max,rows[best].gap??0)
    points.push({row:rows[best],start,end,midnight})
  }
  const base=height-27
  const x=i=>9+(width-18)*i/Math.max(1,maxPoints-1)
  const labelCount=Math.max(2,Math.floor(width/135))
  const svg=el('div','drawing')
  let path='', shapes='', selected=0
  for (let i=0;i<points.length;i++) {
    const p=points[i],r=p.row
    p.x=x(i)
    p.y=base-(base-17)*Math.pow(Math.max(0,r.gap||0)/max,0.32)
    if (p.start<=current && p.end>current) selected=i
    if (!i) path='M'+p.x+' '+p.y
    else {
      const last=points[i-1], dx=(p.x-last.x)*.34
      path+=' C'+(last.x+dx)+' '+last.y+' '+(p.x-dx)+' '+p.y+' '+p.x+' '+p.y
    }
    if (p.midnight) shapes+='<path stroke="#76dfda" stroke-dasharray="4 4" d="M'+p.x+' 3V'+base+'"/>'
    shapes+='<path stroke="#8189ab" d="M'+p.x+' '+(base+2)+'v4"/>'
    if (pause(r)) shapes+='<circle cx="'+p.x+'" cy="'+p.y+'" r="4" fill="#9f79ff" stroke="white" stroke-width="1.5"/>'
  }
  const guides=[.3,.65,1].map(y=>'<path d="M0 '+(base*y)+'H'+width+'" stroke="#384465" stroke-dasharray="'+(y===1?'none':'3 5')+'"/>').join('')
  svg.innerHTML='<svg width="100%" height="100%" aria-hidden="true"><defs><linearGradient id="fill" x2="0" y2="1"><stop stop-color="#ad7cff" stop-opacity=".82"/><stop offset="1" stop-color="#7161ff" stop-opacity=".12"/></linearGradient></defs>'+
    guides+'<path fill="url(#fill)" d="'+path+' V'+base+'H9Z"/><path d="'+path+'" stroke="#b29aff" stroke-width="2.2" fill="none"/>'+shapes+'</svg>'
  const labels=new Set()
  for (let i=0;i<labelCount;i++) labels.add(Math.round(i*(maxPoints-1)/(labelCount-1)))
  const place=(text,cls,xPos,yPos)=>{
    const node=el('span',cls,text)
    node.style.left=xPos+'px'
    node.style.top=yPos+'px'
    svg.append(node)
  }
  for (const i of labels) {
    const r=points[i].row
    place(r.stamp ? clock(r).slice(0,5) : '#'+r.pos,'tick'+(!i?' left':i===maxPoints-1?' right':''),points[i].x,base+9)
  }
  const used=[]
  for (const p of points.filter(p=>pause(p.row)).sort((a,b)=>b.row.gap-a.row.gap)) {
    const at=Math.max(52,Math.min(width-52,p.x))
    if (used.some(x=>Math.abs(x-at)<115)) continue
    used.push(at)
    place(duration(p.row.gap),'peak',at,p.y-21)
    if (used.length>=Math.max(1,width/245)) break
  }
  const cursor=el('div','cursor')
  cursor.style.left=points[selected].x+'px'
  svg.append(cursor)
  graph.replaceChildren(svg)
  graph.setAttribute('aria-valuemax',rows.length)
  graph.setAttribute('aria-valuenow',current+1)
  graph.setAttribute('aria-valuetext',currentLabel(rows[current]))
  $('reading').textContent=currentLabel(rows[current])
}
function nearest(event) {
  const box=$('graph').getBoundingClientRect()
  return points[Math.max(0,Math.min(points.length-1,Math.round(((event.clientX-box.left)/box.width*$('graph').clientWidth-9)/($('graph').clientWidth-18)*(points.length-1))))].row
}
$('graph').onmousemove=e=>{$('reading').textContent=currentLabel(nearest(e))}
$('graph').onmouseleave=()=>{if(rows.length) $('reading').textContent=currentLabel(rows[current])}
$('graph').onclick=e=>go(nearest(e).pos-1)
$('graph').onkeydown=e=>{
  const i={ArrowLeft:current-1,ArrowRight:current+1,Home:0,End:rows.length-1}[e.key]
  if (i!=null) {e.preventDefault();go(Math.min(rows.length-1,Math.max(0,i)))}
}
new ResizeObserver(()=>{if(rows.length && $('graph').clientWidth) plot()}).observe($('graph'))

function drawMarkers() {
  const target=$('marks')
  const list=[]
  rows.forEach((r,i)=>{
    if (i===0) list.push([r,'first',t('first')])
    if (r.newDay) list.push([r,'day',t('dateChange')])
    if (pause(r)) list.push([r,'pause',t('pauseAt',{gap:duration(r.gap)})])
    if (r.reason || r.gap<0) list.push([r,'alert',t(r.reason||'reverse')])
    if (i===rows.length-1 && i!==0) list.push([r,'last',t('last')])
  })
  let active=0
  list.forEach(([r],i)=>{if (r.pos<=current+1) active=i})
  target.replaceChildren()
  let page=Math.floor(active/100)
  function show() {
    target.replaceChildren()
    if (page) target.append(button('pager',t('earlier'),()=>{page--;show()}))
    list.slice(page*100,page*100+100).forEach(([r,kind,label],i)=>{
      const b=button('mark '+kind,'',()=>go(r.pos-1))
      b.dataset.pos=r.pos
      if (i+page*100===active) b.setAttribute('aria-current','true')
      const desc=el('span','markbody')
      desc.append(el('strong','',label),el('span','sub',r.date?day(r.date)+' · '+clock(r):'#'+r.pos))
      b.append(icon(kind),desc,icon('right'))
      target.append(b)
    })
    if (list.length>(page+1)*100) target.append(button('pager',t('more'),()=>{page++;show()}))
    const chosen=target.querySelector('[aria-current]')
    if (chosen && chosen.offsetTop+chosen.offsetHeight>target.clientHeight) target.scrollTop=chosen.offsetTop-target.clientHeight/2
  }
  show()
}

function partNode(part,key) {
  if (!part.fold) return el('div','prose',part.text || t('blank'))
  const d=el('details','edit')
  const lines=part.text.split('\n')
  const added=lines.filter(s=>s.startsWith('+') && !s.startsWith('+++')).length
  const removed=lines.filter(s=>s.startsWith('-') && !s.startsWith('---')).length
  const summary=el('summary')
  summary.append(icon('right'),icon('code'),el('strong','',t(added||removed?'edit':'block')),
    el('span','sub',t('lines',{n:lines.length})))
  if (added || removed) summary.append(el('b','plus','+'+added),el('b','minus','−'+removed))
  const pre=el('pre')
  pre.tabIndex=0
  function populate() {
    if (pre.childNodes.length) return
    if (lines.length>2000) pre.textContent=part.text
    else lines.forEach((s,i)=>pre.append(el('span',s.startsWith('+')?'add':s.startsWith('-')?'del':'',s+(i===lines.length-1?'':'\n'))))
  }
  d.append(summary,pre)
  d.open=exceptions.has(key)?folded:!folded
  if (d.open) populate()
  d.ontoggle=()=>{
    if (!d.isConnected) return
    if(d.open) populate()
    if(d.open===folded) exceptions.add(key)
    else exceptions.delete(key)
  }
  return d
}
function messages() {
  const reader=$('reader')
  reader.replaceChildren()
  if(pageStart) reader.append(button('pager',t('earlier'),()=>go(Math.max(0,pageStart-pageSize),true)))
  let lastDate
  rows.slice(pageStart,pageStart+pageSize).forEach(r=>{
    if (r.date && r.date!==lastDate) {
      const header=el('div','date')
      header.append(icon('date'),day(r.date,true))
      if (r.newDay) header.append(el('b','',t('dateChange')))
      reader.append(header)
      lastDate=r.date
    }
    if (pause(r)) {
      const divider=el('div','break')
      divider.append(icon('pause'),t('pauseAt',{gap:duration(r.gap)}))
      reader.append(divider)
    }
    const article=el('article','msg'+(current+1===r.pos?' current':''))
    article.dataset.pos=r.pos
    article.tabIndex=-1
    const stamp=el('div','stamp'+(r.reason || r.gap<0?' warning':''))
    const time=button('plain time',clock(r),()=>go(r.pos-1))
    time.title=(r.stamp || '')+' '+(typeof r.original==='string'||typeof r.original==='number'?r.original:'')
    stamp.append(time)
    if (r.reason && typeof r.original==='string') stamp.append(el('span','badtime',r.original))
    if (r.gap!=null) stamp.append(el('span',pause(r)?'long':'',r.gap<0?t('reverse')+' −'+duration(r.gap):'+'+duration(r.gap)))
    const body=el('div','message')
    const role=['user','assistant','system','tool'].includes(r.role)?r.role:'custom'
    const meta=el('div','by '+role)
    meta.append(icon(['user','assistant'].includes(role)?role:'code'),el('strong','',role==='custom'?r.role:t(role)),el('span','num','#'+String(r.pos).padStart(2,'0')))
    body.append(meta)
    r.parts.forEach((p,i)=>body.append(partNode(p,r.pos+'-'+i)))
    article.append(stamp,body)
    reader.append(article)
  })
  if(pageStart+pageSize<rows.length) reader.append(button('pager',t('later'),()=>go(pageStart+pageSize,true)))
}
function go(index,alignPage=false) {
  const reader=$('reader')
  current=index
  const chartFocus=document.activeElement===$('graph')
  if (current<pageStart || current>=pageStart+pageSize) {
    pageStart=alignPage?index:Math.max(0,Math.min(rows.length-pageSize,current-3))
    messages()
  }
  reader.querySelector('.current')?.classList.remove('current')
  const active=reader.querySelector('[data-pos="'+(current+1)+'"]')
  active.classList.add('current')
  let start=active
  while (start.previousElementSibling?.matches('.date, .break')) start=start.previousElementSibling
  reader.scrollTop=start.offsetTop
  drawMarkers()
  plot()
  if (!chartFocus) active.focus({preventScroll:true})
  if (matchMedia('(max-width:800px)').matches || $('reader').getBoundingClientRect().top>innerHeight-130)
    reader.scrollIntoView({block:'start'})
}
function render(keep=false) {
  const reader=$('reader')
  const top=reader.scrollTop
  const anchor=keep && [...reader.querySelectorAll('.msg')].find(n=>n.offsetTop+n.offsetHeight>top)
  const offset=anchor?anchor.offsetTop-top:0
  $('empty').hidden=!!source
  $('workspace').hidden=!source
  if (!source) {
    rows=[]
    points=[]
    for (const id of ['reader','marks','title','meta','graph','reading']) $(id).replaceChildren()
    return
  }
  rows=C.view(source.rows,zone)
  $('badge').hidden=!sample
  $('title').textContent=sample?t('title'):fileName
  $('title').title=$('title').textContent
  const {timed,count,start,end}=C.range(rows)
  const format=C.formatter(zone)
  const info=[t('count',{n:count}),t('pauses',{n:rows.filter(pause).length})]
  if (timed) {
    const from=format(Date.parse(start)).slice(0,10),to=format(Date.parse(end)).slice(0,10)
    info.unshift(from===to?day(from,true):day(from,from.slice(0,4)!==to.slice(0,4))+' – '+day(to,true))
  }
  if (source.skipped) info.push(t('skipped',{n:source.skipped}))
  if (timed<count) info.push(t('unknown',{n:count-timed}))
  $('meta').textContent=info.join('   ·   ')
  $('jump').disabled=$('export').disabled=!timed
  $('pauseLegend').textContent=t('pause',{n:threshold})
  $('fold').checked=folded
  messages()
  drawMarkers()
  plot()
  const preserved=anchor && reader.querySelector('[data-pos="'+anchor.dataset.pos+'"]')
  reader.scrollTop=preserved ? preserved.offsetTop-offset : 0
}
$('zone').onchange=e=>{zone=e.target.value;render(true)}
$('threshold').onchange=e=>{threshold=Number(e.target.value);render(true)}
$('fold').onchange=e=>{folded=e.target.checked;exceptions.clear();render(true)}

function install(data,name='') {
  source=data
  sample=!name
  fileName=name
  current=pageStart=0
  folded=true
  exceptions.clear()
  notify()
  render()
}
function protect(next,close=false) {
  if (source && !sample) {
    pending=next
    modal(close?'clear':'replace')
  } else next()
}
$('sample').onclick=()=>protect(()=>install(C.parse(JSON.stringify(sampleData))))
$('clear').onclick=()=>protect(()=>install(null),true)
$('open').onclick=$('choose').onclick=()=>$('file').click()
function lock(state) {
  busy=state
  for(const key of ['open','choose','clear','sample']) $(key).disabled=state
  $('workspace').setAttribute('aria-busy',String(state))
}
$('file').onchange=async e=>{
  const file=e.target.files[0]
  if(!file) return
  e.target.value=''
  lock(true)
  notify(t('loading'))
  try {
    if (file.size>C.maxBytes) throw Error('size')
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    const input=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
    const next=C.parse(input)
    lock(false)
    notify()
    protect(()=>install(next,file.name))
  } catch(err) {
    lock(false)
    const [code,n]=err.message.split(':')
    notify(code==='number'?t('millions'):['size','count','depth'].includes(code)?t('limit'):['shape','empty','json'].includes(code)?t(code,{n}):t('fileError'),true)
  }
}
function modal(mode) {
  dialogMode=mode
  const range=mode==='export', jump=mode==='jump'
  const [title,description,action]={
    export:['export','exportText','save'],jump:['jump','jumpText','go'],help:['guide','instructions','close'],
    clear:['guardClose','guard','clear'],replace:['confirm','guard','replace']
  }[mode]
  $('dialogTitle').textContent=t(title)
  $('description').textContent=t(description)
  $('fromLine').hidden=!jump && !range
  $('toLine').hidden=!range
  $('fromLabel').textContent=t(jump?'time':'from')
  $('cancel').hidden=mode==='help'
  $('apply').textContent=t(action)
  $('formError').hidden=true
  if (range || jump) {
    const {start,end}=C.range(rows)
    const fmt=C.formatter(zone)
    $('from').value=jump && rows[current].stamp || fmt(Date.parse(start))
    $('to').value=fmt(Date.parse(end))
  }
  $('shortcuts').hidden=!range || !rows[current]?.stamp
  $('matchCount').hidden=!range
  if(range) {
    $('fromHere').textContent=t('fromHere',{n:current+1})
    $('toHere').textContent=t('toHere',{n:current+1})
    preview()
  }
  $('dialog').showModal()
  if (range || jump) $('from').select()
}
function preview() {
  $('formError').hidden=true
  if (dialogMode!=='export') return
  try {
    const matches=C.slice(rows,C.bound($('from').value),C.bound($('to').value))
    $('matchCount').textContent=t('matched',{n:matches.length})
  } catch { $('matchCount').textContent='' }
}
$('fromHere').onclick=()=>{$('from').value=rows[current].stamp;preview()}
$('toHere').onclick=()=>{$('to').value=rows[current].stamp;preview()}
$('from').oninput=$('to').oninput=preview
$('cancel').onclick=()=>$('dialog').close()
$('dialog').onclose=()=>{pending=null}
$('help').onclick=()=>modal('help')
$('jump').onclick=()=>modal('jump')
$('export').onclick=()=>modal('export')
$('form').onsubmit=e=>{
  e.preventDefault()
  try {
    if(dialogMode==='jump') {
      const index=C.jump(rows,C.bound($('from').value))
      if(index<0) throw Error('nothing')
      $('dialog').close()
      go(index)
      return
    }
    if(dialogMode==='export') {
      const matches=C.slice(rows,C.bound($('from').value),C.bound($('to').value))
      if(!matches.length) throw Error('nothing')
      const blob=new Blob([JSON.stringify(matches.map(r=>r.raw))],{type:'application/json'})
      const url=URL.createObjectURL(blob)
      const link=el('a')
      link.download='LXTurnChronicle-range.json'
      link.href=url
      link.click()
      setTimeout(()=>URL.revokeObjectURL(url),30000)
      notify(t('downloaded',{n:matches.length}))
    }
    if(dialogMode==='clear' || dialogMode==='replace') pending?.()
    $('dialog').close()
  } catch(err) {
    $('formError').textContent=t(['order','nothing'].includes(err.message)?err.message:'timeError')
    $('formError').hidden=false
  }
}
localize()
install(C.parse(JSON.stringify(sampleData)))
