'use strict'
const el = id => document.getElementById(id)
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const storageKey = 'LXRoomRibbon.language'
let lang = 'en'
try { if (localStorage.getItem(storageKey)==='zh-CN') lang='zh-CN' } catch {}
function t(key,args={}) {
  return messages[lang][key].replace(/\{(\w+)\}/g,(_,k)=>args[k])
}
const paths = {
  add:'M12 4v16M4 12h16', save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.3Q12 12.5 12 14M12 17h.01',
  lens:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6M7 10h6M10 7v6',
  back:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',
  reset:'M4 4v6h6M4 10a8 8 0 1 1 1 7',
  room:'M3 21h18M5 21V4h14v17M14 12v2',
  calendar:'M3 6h18v15H3zM3 11h18M8 3v5M16 3v5',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2'
}
const icon = key => '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg>'
document.querySelectorAll('[data-icon]').forEach(n=>n.innerHTML=icon(n.dataset.icon))
const zones = [...new Set(['UTC',Intl.DateTimeFormat().resolvedOptions().timeZone,
  'Asia/Shanghai','America/New_York','America/Los_Angeles','Europe/London','Asia/Tokyo',
  ...(Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone'):[])])]
for (const id of ['zone','source']) for (const z of zones) el(id).add(new Option(z,z))
const isoDay = ms => new Date(ms).toISOString().slice(0,10)
const zone = () => el('zone').value
function localTime(ms,date=false,tick=false) {
  ms=Math.floor(ms/1000)*1000
  const local=asLocal(ms,zone())
  const iso = new Date(local).toISOString()
  let label=(date ? iso.slice(0,10)+' ' : '')+iso.slice(11,iso.slice(17,19)==='00'?16:19)
  // Two distinct instants can share the same wall clock during a fall-back.
  if (!tick && zone()!=='UTC') {
    const offset = local-ms
    for (const other of [ms-DAY,ms+DAY]) {
      const second=local-(asLocal(other,zone())-other)
      if (second!==ms && asLocal(second,zone())===local) {
        label+=' UTC'+(offset<0?'-':'+')+new Date(Math.abs(offset)).toISOString().slice(11,16)
        break
      }
    }
  }
  return label
}
const stamp = ms => ms == null ? t('noStamp') : localTime(ms,true)
const minutes = x => Math.round((x.b-x.a)/600)/100
function timeRange(x,d) {
  const end = x.b===d.hi && el('hours').value==='0' ? '24:00' : localTime(x.b)
  return localTime(x.a)+' – '+end
}
const bookingCount = n => n===1?t('oneBooking'):t('bookedCount',{n})
const title = item => item.title || t('noTitle')
const describe = items => items.map(title).join(' / ')
const issueText = room => room.issues.map(i=>t(i==='zone'?'zoneError':i)).join(' · ') || t('ok')
const tabs = ['conflicts','gaps','bookings','sources']
let files, sample, imported, days, rooms, active, selected, tab, rows, message, error
let pageNumber = 0
const pageSize = 50

function sampleFiles() {
  const schedules = [
    ['Juniper',['0830','1000','Planning'],['1100','1300','Studio'],['1230','1400','Research'],['1530','1730','Design']],
    ['Willow',['0900','1100','Briefing'],['1130','1230','Hiring'],['1400','1630','Workshop']],
    ['Cedar',['0800','0930','Review'],['1030','1200','Sprint'],['1330','1530','Strategy'],['1630','1800','Review']],
    ['Alder',['0930','1130','Training'],['1300','1500','Panel'],['1430','1630','Ops'],['1700','1800','Call']],
    ['Birch',['0830','1030','Focus'],['1200','1400','Research'],['1500','1730','Kickoff']]
  ]
  return schedules.map(([name,...slots],i)=>{
    const records = slots.map(([a,b,subject],k)=>[
      'BEGIN:VEVENT','UID:'+i+'-'+k, 'DTSTAMP:20261014T070000Z',
      'DTSTART:20261014T'+a+'00Z','DTEND:20261014T'+b+'00Z','SUMMARY:'+subject,
      ...(k===0 || k===slots.length-1 ? ['RRULE:FREQ=DAILY;COUNT=3']:[]),'END:VEVENT'
    ].join('\n'))
    return {name:name+'.ics',modified:imported,
      text:['BEGIN:VCALENDAR','VERSION:2.0',...records,'END:VCALENDAR'].join('\n')}
  })
}
function startSample() {
  sample = true
  imported = Date.UTC(2026,9,14,7,45)
  files = sampleFiles()
  el('from').value = '2026-10-14'
  el('to').value = '2026-10-16'
  el('hours').value = '8'
  el('zone').value = el('source').value = 'UTC'
  tab = 'conflicts'
  recalculate()
}
function suggestedDay() {
  let first = Infinity
  for (const file of files) {
    const data = read(file.text,()=>{})
    for (const event of data.entries) {
      if (event.STATUS?.v==='CANCELLED' || !event.DTSTART) continue
      try {
        const date = parseDate(event.DTSTART,data.zone||'UTC')
        first = Math.min(first,date.ms)
      } catch {}
    }
  }
  return isoDay(isFinite(first)?first:Date.now())
}
async function openFiles() {
  const list = Array.from(el('files').files)
  el('files').value = ''
  if (!list.length) return
  if (list.length>24 || list.some(f=>f.size>2097152 || !/\.ics$/i.test(f.name)) ||
      list.reduce((n,f)=>n+f.size,0)>8388608) {
    message='sizeError'
    render()
    return
  }
  el('load').disabled = el('sample').disabled = true
  document.querySelector('main').setAttribute('aria-busy','true')
  message = 'loading'
  render()
  try {
    const decoder = new TextDecoder('utf-8',{fatal:true})
    files = await Promise.all(list.map(async f=>{
      const info = {name:f.name,modified:f.lastModified}
      try { return {...info,text:decoder.decode(await f.arrayBuffer())} }
      catch { return {...info,text:'',failed:true} }
    }))
    sample = false
    imported = Date.now()
    el('zone').value = el('source').value = 'UTC'
    el('hours').value = '0'
    el('from').value = el('to').value = suggestedDay()
    tab = 'conflicts'
    recalculate()
    if (rooms.some(r=>r.issues.length)) { tab='sources'; render() }
  } finally {
    el('load').disabled = el('sample').disabled = false
    document.querySelector('main').setAttribute('aria-busy','false')
    render()
  }
}
function recalculate() {
  message = error = ''
  el('coverage').checked = false
  pageNumber = 0
  active = 0
  selected = null
  const a = el('from').valueAsNumber
  const b = el('to').valueAsNumber
  if (!(b>=a && b-a<14*DAY) || !el('from').validity.valid || !el('to').validity.valid) {
    error='rangeError'
    render()
    return
  }
  const h = +el('hours').value
  days = []
  try {
    for (let day=a;day<=b;day+=DAY) {
      const lo = wall(day+h*HOUR,zone())
      const hi = wall(day+(h===8?18:h===7?21:24)*HOUR,zone())
      days.push({day,date:isoDay(day),lo,hi})
    }
  } catch { error='zoneRange'; render(); return }
  rooms = files.map((file,i)=>{
    const r = analyze(file.text,days[0].lo,days.at(-1).hi,el('source').value)
    if (file.failed) r.issues = ['readError']
    return {...r,file,i,name:r.name || file.name.replace(/\.ics$/i,'') || file.name}
  })
  const repeated = rooms.map(r=>r.name.trim().toLowerCase())
  for (const room of rooms) {
    const k = repeated[room.i]
    if (repeated.indexOf(k)!==repeated.lastIndexOf(k)) {
      room.issues.push('sameName')
      room.name += ' ('+(room.i+1)+')'
    }
  }
  rows = {conflicts:[],bookings:[],gaps:[],sources:rooms}
  for (const [index,d] of days.entries()) {
    d.index = index
    d.views = rooms.map(room=>{
      const view = slice(room,d.lo,d.hi,sample||el('coverage').checked)
      for (const key of ['conflicts','gaps','bookings']) {
        for (const x of key==='bookings'?view.items:view[key]) {
          rows[key].push({room,d,x,key})
        }
      }
      return view
    })
  }
  for (const k of tabs.slice(0,3)) rows[k].sort((x,y)=>x.d.day-y.d.day || x.x.a-y.x.a)
  selected = rows.conflicts[0] || null
  if (selected) active = selected.d.index
  else if (rows.bookings.length) active = rows.bookings[0].d.index
  render()
}

function bounds(x,a,b) {
  return 'left:'+((x.a-a)/(b-a)*100)+'%;width:'+((x.b-x.a)/(b-a)*100)+'%'
}
function segment(x,d) {
  const clash = x.count>1
  const caption = (clash?t('conflict')+' · ':'')+timeRange(x,d)+' · '+describe(x.items)
  const label = esc(caption)
  const style = 'style="'+bounds(x,d.lo,d.hi)+'" title="'+label+'"'
  if (clash) {
    const id = rows.conflicts.findIndex(r=>r.x===x)
    return '<button class="bar clash" data-focus="'+id+'" aria-pressed="'+(selected?.x===x)+
      '" aria-label="'+label+'" '+style+'><span>!</span></button>'
  }
  return '<span class="bar booked" '+style+'><span>'+esc(title(x.items[0]))+'</span></span>'
}
function board() {
  const d = days[active]
  el('prevDay').disabled = active===0
  el('nextDay').disabled = active===days.length-1
  el('viewDate').textContent = new Intl.DateTimeFormat(lang,{timeZone:'UTC',weekday:'short',month:'short',
    day:'numeric',year:'numeric'}).format(d.day)
  const steps = d.hi-d.lo > HOUR*16 ? 3 : 2
  let ticks = '',lines = ''
  for (let ms=d.lo;ms<d.hi;ms+=HOUR) {
    const x = (ms-d.lo)/(d.hi-d.lo)*100
    const major = ((ms-d.lo)/HOUR)%steps===0
    if (major && x<94) ticks+='<span style="left:'+x+'%">'+localTime(ms,false,true)+'</span>'
    lines+='<i class="'+(major?'major':'')+'" style="left:'+x+'%"></i>'
  }
  ticks += '<span class="last">'+(el('hours').value==='0'?'24:00':localTime(d.hi))+'</span>'
  el('gapLegend').textContent = sample || (el('coverage').checked && rooms.every(r=>!r.issues.length)) ? t('gap'):t('uncertain')
  let html = '<div class="axis"><span>'+t('room')+'</span><div class="ticks">'+ticks+'</div></div>'
  let count = 0
  for (const [i,v] of d.views.entries()) {
    const room = rooms[i]
    count += v.items.length
    const focus = selected?.room===room && selected.d===d
    html+='<div class="lane'+(focus?' current':'')+'"><div class="name">'+icon('room')+
      '<div><strong>'+esc(room.name)+'</strong><small>'+(room.issues.length?t('notAvailable'):bookingCount(v.items.length))+
      '</small></div></div><div class="track">'+lines+v.blocks.map(x=>segment(x,d)).join('')+'</div></div>'
  }
  el('grid').innerHTML = html
  el('boardFoot').innerHTML = '<span>'+icon('calendar')+t('rooms',{n:rooms.length})+' · '+bookingCount(count)+'</span><span>'+
    icon('clock')+esc(zone())+'</span>'
  fitLabels()
}
function fitLabels() {
  document.querySelectorAll('.bar span').forEach(node=>{
    node.style.visibility = node.offsetWidth+7>node.parentElement.clientWidth?'hidden':'visible'
  })
}
function inspector() {
  const index = rows.conflicts.indexOf(selected)
  const n = rows.conflicts.length
  el('counter').textContent = (index<0?'–':index+1)+' / '+n
  el('prevConflict').disabled = el('nextConflict').disabled = n===0 || (n===1 && index===0)
  if (!selected) {
    el('lens').innerHTML='<h3>'+t('noConflict')+'</h3><p>'+t(rooms.some(r=>r.issues.length)?'missing':'noConflictHint')+'</p>'
    return
  }
  const {x,d,room} = selected
  const items = x.items.slice(0,4)
  const lo = Math.min(...items.map(v=>v.a))
  const hi = Math.max(...items.map(v=>v.b))
  const tracks = items.map((v,i)=>'<div class="mini"><span style="'+bounds(v,lo,hi)+'"></span><i style="'+bounds(x,lo,hi)+'"></i></div>').join('')
  const info = items.map(v=>'<div class="meeting"><strong>'+esc(title(v))+'</strong><span>'+
    (v.a<d.lo || v.b>d.hi ? localTime(v.a,true)+' – '+localTime(v.b,true) : timeRange(v,d))+'</span></div>').join('')
  el('lens').innerHTML = '<h3>'+icon('room')+esc(room.name)+'</h3><div class="bigTime">'+timeRange(x,d)+'</div>'+
    '<div class="overlap">'+t('overlap',{n:minutes(x)})+'</div><div class="zoom" aria-hidden="true">'+tracks+'</div>'+
    info+(x.count>items.length?'<p>'+t('others',{n:x.count-items.length})+'</p>':'')+
    '<div class="sourceLine">'+esc(room.file.name)+'<br>'+t('fileTime')+' · '+stamp(room.file.modified)+'</div>'
}

function detailCells(r,i) {
  if (tab==='sources') return [esc(r.name),esc(r.file.name),stamp(r.file.modified),stamp(r.stamp),
    esc(issueText(r))+'<br>'+esc(r.zone)+(r.embedded?' · '+t('zoneNote'):'')]
  const {room,d,x} = r
  const cells = [esc(room.name),d.date]
  if (tab==='bookings') {
    cells.push(localTime(x.a,true)+' – '+localTime(x.b,true),esc(title(x)))
  } else {
    cells.push(timeRange(x,d),t('length',{n:minutes(x)}))
    if (tab==='conflicts') cells.push(esc(describe(x.items))+(x.count>x.items.length?' …':''))
  }
  const inspect = tab==='conflicts'
  cells.push('<button class="link" data-go="'+i+'">'+
    t(inspect?(r===selected?'selected':'inspect'):'show')+icon('next')+'</button>')
  return cells
}
function table() {
  el('tabs').innerHTML=tabs.map(k=>'<button id="'+k+'" aria-pressed="'+(k===tab)+'">'+t(k)+' <span>'+
    rows[k].length+'</span></button>').join('')
  const fields = {
    sources:['room','file','fileTime','stamp','status'],
    gaps:['room','date','time','durationTitle','inspect'],
    conflicts:['room','date','time','durationTitle','meetings','inspect'],
    bookings:['room','date','full','meeting','inspect']
  }
  const list = rows[tab]
  const numPages = Math.ceil(list.length/pageSize)
  const offset = pageNumber*pageSize
  let html = '<table><thead><tr>'+fields[tab].map(k=>'<th scope="col">'+t(k)+'</th>').join('')+'</tr></thead><tbody>'
  for (const [j,r] of list.slice(offset,offset+pageSize).entries()) {
    html+='<tr'+(r===selected?' class="focused"':'')+'>'+detailCells(r,offset+j).map(v=>'<td>'+v+'</td>').join('')+'</tr>'
  }
  html+='</tbody></table>'
  if (!list.length) {
    html+='<p class="empty">'+t(tab==='gaps' && !sample && !el('coverage').checked?'blocked':'emptyList')+'</p>'
  }
  if (numPages>1) {
    html+='<div class="pages"><button data-page="-1" aria-label="'+t('prevPage')+'" '+(pageNumber===0?'disabled':'')+'>'+
      icon('back')+'</button>'+(pageNumber+1)+' / '+numPages+'<button data-page="1" aria-label="'+t('nextPage')+'" '+
      (pageNumber===numPages-1?'disabled':'')+'>'+icon('next')+'</button></div>'
  }
  el('rows').innerHTML=html
}
function render() {
  document.documentElement.lang=lang
  document.title='LXRoomRibbon · '+t('headline')
  document.querySelectorAll('[data-i]').forEach(n=>n.textContent=t(n.dataset.i))
  document.querySelectorAll('[data-label]').forEach(n=>{
    n.title=t(n.dataset.label)
    n.setAttribute('aria-label',n.title)
  })
  el('en').setAttribute('aria-pressed',String(lang==='en'))
  el('zh').setAttribute('aria-pressed',String(lang==='zh-CN'))
  el('load').lastElementChild.textContent=t(sample?'load':'replace')
  el('sample').hidden=el('verify').hidden=el('sourceWrap').hidden=sample
  el('verify').lastElementChild.textContent=t(el('coverage').checked?'checked':'condition')
  el('summary').innerHTML='<strong>'+t(sample?'demo':'imported')+'</strong> '+stamp(imported)+' · '+esc(zone())+
    ' <span>'+t('notice')+'</span>'
  el('export').disabled=!!error || message==='loading'
  el('work').hidden=!!error
  el('message').textContent=error || message?t(error || message):''
  const n=rooms?.filter(r=>r.issues.length).length
  el('problems').hidden=!!error || !n
  el('problems').textContent=n?t('problem',{n}):''
  if (error) return
  board()
  inspector()
  table()
}
function report() {
  const header=['kind','room','file','date','start','end','zone','meeting','fileTime','stamp','report','status','note']
  const lines=[header.map(t)]
  function add(room,kind,date,a,b,subject) {
    const notes = [t(sample?'demo':el('coverage').checked?'checked':'pending'),t('notice')]
    if (room.embedded) notes.push(t('zoneNote'))
    lines.push([kind,room.name,room.file.name,date,
      a==null?'':new Date(a).toISOString(),b==null?'':new Date(b).toISOString(),zone(),
      subject,stamp(room.file.modified),stamp(room.stamp),stamp(imported),issueText(room),notes.join(' · ')])
  }
  for (const room of rooms) add(room,t('file'),el('from').value+' – '+el('to').value+' / '+el('hours').selectedOptions[0].text,null,null,'')
  for (const k of ['conflicts','bookings','gaps']) {
    for (const {room,x,d} of rows[k]) {
      const subject = k==='gaps'?'':k==='bookings'?title(x):describe(x.items)+(x.count>x.items.length?' …':'')
      add(room,t(k==='gaps'?'gap':k==='bookings'?'busy':'conflict'),d.date,x.a,x.b,subject)
    }
  }
  const csv = '\uFEFF'+lines.map(line=>line.map(csvCell).join(',')).join('\r\n')+'\r\n'
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}))
  link.download='LXRoomRibbon-'+el('from').value+'.csv'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  message='saved'
  el('message').textContent=t(message)
}
function pick(row) {
  active=row.d.index
  selected=row.key==='conflicts'?row:rows.conflicts.find(r=>r.d===row.d)||null
  if (tab==='conflicts' && selected) pageNumber=Math.floor(rows.conflicts.indexOf(selected)/pageSize)
  render()
}
for (const code of ['en','zh']) el(code).onclick=()=>{
  lang=code==='zh'?'zh-CN':'en'
  try { localStorage.setItem(storageKey,lang) } catch {}
  render()
}
el('help').onclick=()=>document.querySelector('dialog').showModal()
el('sample').onclick=startSample
el('load').onclick=()=>el('files').click()
el('files').onchange=openFiles
el('export').onclick=report
for (const id of ['from','to','zone','hours','source']) el(id).onchange=()=>recalculate()
el('coverage').onchange=()=>{
  if (error) return
  rows.gaps=[]
  if (tab==='gaps') pageNumber=0
  if (el('coverage').checked) {
    for (const d of days) for (const room of rooms) {
      if (room.issues.length) continue
      const gaps=slice(room,d.lo,d.hi,true).gaps
      for (const x of gaps) rows.gaps.push({room,d,x,key:'gaps'})
    }
    rows.gaps.sort((a,b)=>a.x.a-b.x.a)
  }
  render()
}
for (const [key,dir] of [['prev',-1],['next',1]]) {
  el(key+'Day').onclick=()=>pick({d:days[active+dir]})
  el(key+'Conflict').onclick=()=>{
    const list=rows.conflicts
    const i=list.indexOf(selected)
    pick(list[i<0?(dir===1?0:list.length-1):(i+dir+list.length)%list.length])
  }
}
el('tabs').onclick=e=>{
  const button=e.target.closest('button')
  if (!button) return
  tab=button.id
  pageNumber=0
  table()
  el(tab).focus({preventScroll:true})
}
el('grid').onclick=e=>{
  const button=e.target.closest('[data-focus]')
  if (!button) return
  const i=+button.dataset.focus
  pick(rows.conflicts[i])
  document.querySelector('[data-focus="'+i+'"]').focus({preventScroll:true})
  if (innerWidth<930) el('lens').parentElement.scrollIntoView({block:'nearest'})
}
el('rows').onclick=e=>{
  const button=e.target.closest('button')
  if (!button) return
  if (button.dataset.page) {
    pageNumber+=Number(button.dataset.page)
    table()
    el(tab).focus()
  } else {
    pick(rows[tab][+button.dataset.go])
    const node=tab==='conflicts'?el('lens').parentElement:el('grid').parentElement
    node.tabIndex=-1
    node.focus({preventScroll:true})
    node.scrollIntoView({block:'start'})
  }
}
window.addEventListener('resize',fitLabels)
startSample()
