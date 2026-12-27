'use strict'
const $=id=>document.getElementById(id)
const all=s=>[...document.querySelectorAll(s)]
const key='lxrg.language'
let lang='en'
try { if(localStorage.getItem(key)==='zh-CN') lang='zh-CN' } catch {}
const tr=(k,values={})=>messages[lang][k].replace(/\{(\w+)\}/g,(_,id)=>values[id])
const icons={
  calendar:'M4 5h16v16H4z M4 10h16 M8 3v4m8-4v4m-8 7h2m4 0h2m-8 3h2',
  import:'M4 14v6h16v-6 M12 15V3m-5 5 5-5 5 5',
  save:'M4 14v6h16v-6 M12 3v12m-5-5 5 5 5-5',
  ticket:'M3 5h18v4a3 3 0 0 0 0 6v4H3v-4a3 3 0 0 0 0-6z M15 6v2m0 3v2m0 3v2',
  recover:'M4 10a8 8 0 1 1 1 7 M4 5v5h5 M12 8v5l3 2',
  sort:'M4 6h10M4 11h7M4 16h4 M17 5v14m-4-4 4 4 4-4',
  globe:'M3 12h18M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18M12 3a15 15 0 0 0 0 18 15 15 0 0 0 0-18',
  arrow:'M9 5l7 7-7 7',x:'M5 5l14 14M5 19 19 5',plus:'M5 12h14M12 5v14',
  help:'M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18 M9.5 9a2.6 2.6 0 1 1 4 2.2Q12 12 12 14 M12 17v.1',
  flask:'M9 3h6 M10 3v6l-6 9q-2 3 2 3h12q4 0 2-3l-6-9V3 M7 14h10',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 4v3',
  trash:'M4 6h16 M6 6l1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7'
}
function icon(name){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  for(const [k,v] of Object.entries({class:'ico',viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',
    'stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':true})) svg.setAttribute(k,v)
  const path=document.createElementNS(svg.namespaceURI,'path')
  path.setAttribute('d',icons[name])
  svg.append(path)
  return svg
}
function set(node,text,symbol=node.dataset.icon){
  node.textContent=text
  if(symbol)node.prepend(icon(symbol))
}
function el(tag,cls,text) {
  const e=document.createElement(tag)
  if(cls)e.className=cls
  if(text!=null)e.textContent=text
  return e
}
const press=(node,v)=>node.setAttribute('aria-pressed',String(v))
const pad=n=>String(n).padStart(2,'0')
const now=()=>Math.floor(Date.now()/1000)*1000
const zone=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'
const sampleBase=now()
const from=(minutes)=>Quota.utc(sampleBase+minutes*60000)
const samples=[
  {id:'s1',kind:'reset',service:'Atlas Studio',label:'Monthly boost',startsAt:from(-2250),expiresAt:from(164)},
  {id:'s2',kind:'recovery',service:'Northstar',label:'Model access',recoverAt:from(390)},
  {id:'s3',kind:'reset',service:'Orchid Lab',label:'Weekly credit',startsAt:from(609),expiresAt:from(3680)},
  {id:'s4',kind:'reset',service:'Atlas Studio',label:'Reserve credit',startsAt:from(-445),expiresAt:from(1128)},
  {id:'s5',kind:'recovery',service:'Pine Works',label:'Batch requests',recoverAt:from(1590)},
  {id:'s6',kind:'reset',service:'Orchid Lab',label:'Trial credit',used:true,expiresAt:from(3100)},
  {id:'s7',kind:'reset',service:'Northstar',label:'Extra credit',expiresAt:from(-40)}
]
let mine=[],sample=true,filter='up',view='new',selected=null,kind='reset'
let dirty=false,draft=false,notice=null,problem=null,busy=false
const list=()=>sample?samples:mine
const makePlan=(alarmMinutes=0)=>Quota.schedule({entries:list(),now:Quota.utc(now()),alarmMinutes})
function formatTime(t,full=false){
  if(!t)return tr('noTime')
  if(full)return t.replace(/([+-]\d\d:\d\d)$/,' UTC$1')
  const [y,m,d]=t.slice(0,10).split('-')
  const date=new Intl.DateTimeFormat(lang,{month:'short',day:'numeric',...(Number(y)!==new Date().getFullYear()?{year:'numeric'}:{})})
    .format(new Date(+y,+m-1,+d,12))
  return date+' · '+t.slice(11,16)
}
function duration(seconds,large=false){
  if(seconds==null)return '—'
  const days=Math.floor(seconds/86400)
  const parts=[...(days?[[days,'day']]:[]),[pad(Math.floor(seconds/3600)%24),'hr'],[pad(Math.floor(seconds/60)%60),'min']]
  if(large||!days)parts.push([pad(seconds%60),'sec'])
  if(!large)return parts.map(([n,k])=>n+tr(k)).join(' ')
  const frag=document.createDocumentFragment()
  for(const [n,k] of parts)frag.append(String(n),el('small','',tr(k)))
  return frag
}
const live=r=>r.remainingSeconds!=null
const past=r=>['expired','recovered'].includes(r.status)
const urgent=r=>r.next==='expires'&&r.remainingSeconds<=21600
const status=r=>r.status==='unknown'&&live(r)&&r.kind==='reset'?'incomplete':r.status
const inFilter=(r,f)=>f==='all'||(f==='up'?live(r):f==='past'?r.status==='recovered':r.status===f)
function drawAxis(plan){
  const t=Quota.instant(plan.now), track=el('div','track')
  function mark(cls,pos,text){
    const s=el('span',cls,text)
    s.style.left=(pos*100)+'%'
    track.append(s)
    return s
  }
  const gap=$('axis').clientWidth<580?6:4
  const start=t-(new Date(t).getMinutes()*60+new Date(t).getSeconds())*1000
  for(let i=1;i<=96;i++){
    const at=start+i*900000, d=new Date(at), x=(at-t)/86400000
    if(x<0)continue
    const mid=d.getHours()===0 && d.getMinutes()===0
    const major=i%4===0,cls=mid?' mid':major?' major':''
    mark('tick'+cls,x)
    if(mid){
      const side=x<.078?' first':x>.90?' last':''
      mark('tickLabel mid'+side,x,formatTime(Quota.local(at)).split(' · ')[0])
    }else if(major&&d.getHours()%gap===0&&x>.078&&x<.90){
      mark('tickLabel',x,pad(d.getHours())+':00')
    }
  }
  mark('mark now',0)
  mark('tickLabel today',0,tr('now'))
  mark('tickLabel end',1,'+24'+tr('hr'))
  for(const e of plan.events)if(e.seconds<=86400)mark('mark '+e.type,e.seconds/86400).title=e.service+' · '+tr(e.type)+' · '+e.local
  $('axis').replaceChildren(track)
}
let lastAxis=''
function drawWatch(plan){
  const event=plan.events.find(e=>e.type==='expires')||plan.events[0]
  const title=event?({expires:'nextExpiry',recovers:'nextRecovery',opens:'nextOpen'})[event.type]:'noFuture'
  set($('timing'),tr(title),event?.type==='recovers'?'recover':'ticket')
  $('digits').classList.toggle('long',!!event&&event.seconds>=86400)
  $('digits').replaceChildren(event?duration(event.seconds,true):'—')
  const name=event?[event.service,event.label].filter(Boolean).join('  ·  '):tr('noFuture')
  $('nextName').textContent=event?name:''
  $('nextName').title=name
  set($('localZone'),zone+'  ·  UTC'+plan.localNow.slice(-6))
  $('localTime').textContent=formatTime(plan.localNow)
  const code=lang+plan.now.slice(0,16)+$('axis').clientWidth+plan.events.map(e=>e.at+e.type+e.service).join()
  if(lastAxis!==code){drawAxis(plan);lastAxis=code}
}
function drawRow(r) {
  const b=el('button','row grid'+(urgent(r)?' urgent':''))
  b.dataset.id=r.id
  press(b,selected===r.id)
  const item=el('span','item'), stamp=el('span','stamp '+r.kind), words=el('span')
  stamp.append(icon(r.kind==='reset'?'ticket':'recover'))
  words.append(el('b','',r.service),el('small','',r.label||tr(r.kind)))
  item.append(stamp,words)
  const moment=el('span'), key=r.next||(past(r)?r.kind==='reset'?'expires':'recovers':null)
  const time=r.nextLocal||r.expiresLocal||r.recoverLocal||r.startsLocal
  moment.append(el('span',key?'what '+key:'',tr(key||r.kind)),el('small','',formatTime(time)))
  moment.title=formatTime(time,true)
  const count=el('span','count')
  count.append(el('b','remaining',duration(r.remainingSeconds)),el('small','',tr(urgent(r)&&r.status==='available'?'soon':status(r))))
  const arr=icon('arrow')
  arr.classList.add('arr')
  b.append(item,moment,count,arr)
  b.onclick=()=>openDetail(r.id)
  return b
}
let rowState=''
function draw(force=true){
  const plan=makePlan()
  drawWatch(plan)
  const rows=plan.rows.filter(r=>inFilter(r,filter))
  if($('order').value==='expiry')rows.sort((a,b)=>Number(live(b))-Number(live(a))||(a.expiresUtc||'z').localeCompare(b.expiresUtc||'z'))
  const state=rows.map(r=>[r.id,r.status,r.next,urgent(r)]).join('|')+plan.events.length
  if(force||rowState!==state){
    rowState=state
    for(const b of all('[data-filter]')){
      const f=b.dataset.filter
      press(b,filter===f)
      b.replaceChildren(tr(f),el('span','',plan.rows.filter(r=>inFilter(r,f)).length))
    }
    const active=document.activeElement?.dataset.id
    $('rows').replaceChildren(...(rows.length?rows.map(drawRow):[el('p','empty',tr(list().length?'none':'empty'))]))
    if(active)all('.row').find(b=>b.dataset.id===active)?.focus({preventScroll:true})
  } else all('.remaining').forEach((node,i)=>node.textContent=duration(rows[i].remainingSeconds))
  if(view==='detail')showInfo(plan.rows.find(r=>r.id===selected))
  if($('calendar').open)preview(plan)
}
function showInfo(r){
  const info=$('info'),dl=el('dl')
  const original=list().find(e=>e.id===r.id)
  function line(k,v,raw){
    const dd=el('dd','',v)
    if(raw)dd.append(el('small','',raw))
    dl.append(el('dt','',tr(k)),dd)
  }
  line('status',tr(status(r)))
  if(r.kind==='reset'){
    line('start',formatTime(r.startsLocal,true),original.startsAt)
    line('expiryTime',formatTime(r.expiresLocal,true),original.expiresAt)
    line('window',r.windowSeconds==null?tr('unknown'):duration(r.windowSeconds))
  }else line('recoverTime',formatTime(r.recoverLocal,true),original.recoverAt)
  info.replaceChildren(el('h3','',r.service),el('p','',[tr(r.kind),r.label].filter(Boolean).join(' · ')),dl)
  set($('used'),tr(r.status==='used'?'undo':'use'))
  $('used').hidden=sample||kind==='recovery'
  $('remove').hidden=sample
}
function chooseKind(value){
  kind=value
  press($('reset'),kind==='reset')
  press($('recovery'),kind==='recovery')
  $('resetTimes').hidden=kind!=='reset'
  $('recoverTimes').hidden=kind!=='recovery'
}
function tell(code,bad=false){
  notice=code?{code,bad}:null
  const box=$('notice')
  box.hidden=!notice
  box.classList.toggle('bad',bad)
  box.textContent=code?typeof code==='string'?tr(code):code.display(lang):''
}
function error(code,id){
  problem=code?{code,id}:null
  const box=$('error')
  box.hidden=!problem
  for(const input of all('#editor input'))input.removeAttribute('aria-invalid')
  if(id)$(id).setAttribute('aria-invalid','true')
  box.textContent=code?typeof code==='string'?tr(code):code.display(lang):''
}
function translate(){
  document.documentElement.lang=lang
  document.title='LXResetGnomon · '+tr('title')
  for(const node of all('[data-i]'))set(node,tr(node.dataset.i))
  for(const node of all('[data-a]')) {
    node.setAttribute('aria-label',tr(node.dataset.a))
    node.title=tr(node.dataset.a)
  }
  for(const node of all('[data-p]'))node.placeholder=tr(node.dataset.p)
  for(const node of all('[data-icon]:not([data-i])'))set(node,'')
  press($('en'),lang==='en')
  press($('zh'),lang==='zh-CN')
  press($('demo'),sample)
  press($('mine'),!sample)
  $('save').disabled=sample||busy
  $('import').disabled=busy
  $('editor').hidden=view==='detail'
  $('detail').hidden=view!=='detail'
  $('cancel').hidden=view!=='edit' && !draft
  set($('editorTitle'),tr(view==='detail'?sample?'sampleDetail':'detail':view==='edit'?'edit':'add'))
  set($('submit'),tr(view==='edit'?'update':'submit'),view==='edit'?'save':'plus')
  set($('edit'),tr(sample?'copy':'edit'))
  chooseKind(kind)
  if(notice)tell(notice.code,notice.bad)
  if(problem)error(problem.code,problem.id)
  draw()
}
function focusTicket(){
  if(matchMedia('(max-width:915px)').matches)$('ticket').scrollIntoView({block:'start'})
  $(view==='detail'?'edit':'service').focus({preventScroll:true})
}
function clearEditor(){
  view='new';selected=null;kind='reset';draft=false
  HTMLFormElement.prototype.reset.call($('editor'))
  $('zone').value=zone
  error(null)
}
function discard(){return !draft||confirm(tr('exit'))}
function openDetail(id){
  if(!discard())return
  clearEditor()
  view='detail';selected=id;kind=list().find(r=>r.id===id).kind
  tell(null);translate();focusTicket()
}
function scope(useSample){
  if(sample===useSample||!discard())return
  sample=useSample;filter='up'
  if(!sample && mine.length&&!makePlan().events.length)filter='all'
  clearEditor();tell(null);translate()
}
function editEntry(){
  const original=list().find(r=>r.id===selected)
  if(sample){view='new';selected=null;draft=true}
  else view='edit'
  $('service').value=original.service
  $('label').value=original.label||''
  for(const [id,key] of [['start','startsAt'],['expiry','expiresAt'],['recover','recoverAt']])
    $(id).value=original[key]||''
  translate();focusTicket()
}
function qualify(id){
  const s=$(id).value.trim()
  if(!s)return
  if(/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d(:\d\d)?$/.test(s)){
    const z=$('zone').value.trim()
    return s+(/^[+-]|^Z$/.test(z)?'':' ')+z
  }
  return s
}
function submit(e){
  e.preventDefault()
  if(busy)return
  if(!$('service').value.trim()){error('invalidName','service');$('service').focus();return}
  const editing=view==='edit'
  const row={id:editing?selected:crypto.randomUUID(),kind,service:$('service').value}
  if($('label').value.trim())row.label=$('label').value
  if(kind==='reset'){
    if(qualify('start'))row.startsAt=qualify('start')
    if(qualify('expiry'))row.expiresAt=qualify('expiry')
    if(editing && mine.find(r=>r.id===selected).used)row.used=true
  }else if(qualify('recover'))row.recoverAt=qualify('recover')
  const changed=editing?mine.map(r=>r.id===selected?row:r):[...mine,row]
  try{Quota.validate(changed)}
  catch(ex){
    const id={startsAt:'start',expiresAt:'expiry',recoverAt:'recover'}[ex.field]
    error(ex,id)
    if(id)$(id).focus()
    return
  }
  mine=changed;dirty=true;sample=false;filter='all'
  clearEditor();tell(editing?'done':'added');translate()
  if(matchMedia('(max-width:915px)').matches)$('notice').scrollIntoView({block:'start'})
}
