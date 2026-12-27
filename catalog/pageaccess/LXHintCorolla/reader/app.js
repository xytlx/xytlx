'use strict'
const {reader,parse,command,language}=LXHintCorollaCore
const $=id=>document.getElementById(id)
const key='LXHintCorolla.lang'
const times=['06:10','08:25','10:40','12:05','14:50','16:12','18:35','20:20']
const actions={next:'J',prev:'K',first:'Home',end:'End',mark:'M',start:'S',cancel:'Esc'}
const paths={
  puzzle:'M4 4h5a3 3 0 1 1 6 0h5v5a3 3 0 1 1 0 6v5h-6a3 3 0 1 0-6 0H4v-6a3 3 0 0 0 0-6Z',
  book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1Zm0 0v14',
  paste:'M8 5H5v16h14V5h-3M8 3h8v4H8zm1 9h6m-6 4h4',
  bookmark:'M5 3h14v18l-7-5-7 5Z',
  back:'M8 5 2 11l6 6M3 11h12a6 6 0 0 1 6 6v2',
  keys:'M2 5h20v14H2zm4 4h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M6 12h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M8 15.5h8',
  cross:'M5 5l14 14M19 5 5 19',
  file:'M5 2h9l5 5v15H5zm9 0v6h5M9 13h6m-6 4h5',
  browser:'M2 3h20v18H2zm0 6h20M5 6h.2m3 0h.2',
  folder:'M2 5h7l2 2h11v13H2zm0 6h20'
}
for(const el of document.querySelectorAll('[data-icon]')){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('viewBox','0 0 24 24')
  svg.setAttribute('aria-hidden','true')
  const p=document.createElementNS(svg.namespaceURI,'path')
  p.setAttribute('d',paths[el.dataset.icon]);svg.append(p);el.append(svg)
}
function make(parent,tag,cls,text){
  const el=document.createElement(tag)
  if(cls)el.className=cls
  if(text!==undefined)el.textContent=text
  parent.append(el)
  return el
}
function two(n){return String(n).padStart(2,'0')}
let lang='en'
try{lang=language(localStorage.getItem(key))}catch{}
let motion=!matchMedia('(prefers-reduced-motion: reduce)').matches
let paused=false, mode='sample', nav, nodes=[], message='ready', problem='', busy=false
let backup=null, reading=0
const t=()=>copy[lang]
const format=(i,n)=>lang==='en'?'Post '+two(i+1)+' of '+two(n):'第 '+two(i+1)+' 条，共 '+two(n)+' 条'
const data={sample:times.map((time,i)=>({time,i})),text:[]}
const states={sample:reader(data.sample)}
for(const [name,k] of Object.entries(actions)){
  const b=make($('actions'),'button')
  b.dataset.action=name
  make(b,'span').dataset.t=name
  make(b,'kbd',null,k)
  b.setAttribute('aria-keyshortcuts',k==='Esc'?'Escape':k)
}
function draw(){
  nodes=[]
  $('feed').replaceChildren()
  data[mode].forEach((record,i)=>{
    const a=make($('feed'),'article',mode)
    a.tabIndex=-1
    a.dataset.post=i+1
    const index=make(a,'div','index',two(i+1))
    index.setAttribute('aria-hidden','true')
    const words=make(a,'div','words')
    if(mode==='sample'){
      make(words,'time',null,record.time)
      make(words,'h2').dataset.t='h'+(i+1)
      make(words,'p').dataset.t='p'+(i+1)
      if(i<4)make(a,'div','plate plate'+i).setAttribute('aria-hidden','true')
    }else{
      make(words,'p',null,record).dir='auto'
    }
    const hit=make(a,'button','hit')
    hit.tabIndex=-1
    hit.addEventListener('click',()=>move(i))
    if(mode==='text')hit.remove()
    nodes.push(a)
  })
}
function paint(){
  const d=t()
  document.documentElement.lang=lang
  document.title='LXHintCorolla · '+d.title
  for(const el of document.querySelectorAll('[data-t]'))el.textContent=d[el.dataset.t]
  for(const el of document.querySelectorAll('.dialogHead button'))el.setAttribute('aria-label',d.close)
  $('en').setAttribute('aria-pressed',String(lang==='en'))
  $('zh').setAttribute('aria-pressed',String(lang==='zh-CN'))
  $('sample').setAttribute('aria-pressed',String(mode==='sample'))
  $('motion').setAttribute('aria-pressed',String(motion))
  $('source').textContent=mode==='sample'?d.series:d.text
  $('size').textContent=busy?d.busy:$('draft').value.length+' '+d.chars
  $('error').hidden=!problem
  $('error').textContent=d[problem]||''
  nodes.forEach((a,i)=>{
    a.setAttribute('aria-label',format(i,nav.size))
    const hit=a.querySelector('.hit')
    if(hit)hit.setAttribute('aria-label',format(i,nav.size))
  })
  display()
}
function display(){
  const label=format(nav.index,nav.size)
  $('position').textContent=label
  $('progress').style.width=((nav.index+1)*100/nav.size)+'%'
  $('place').textContent=two(nav.mark+1)
  $('resume').hidden=!paused
  $('notice').textContent=(paused?'':label+' · ')+t()[paused?'paused':message]
  nodes.forEach((a,i)=>{
    a.setAttribute('aria-current',String(i===nav.index))
    a.classList.toggle('marked',i===nav.mark)
  })
}
function show(){
  const a=nodes[nav.index]
  a.focus({preventScroll:true})
  const r=a.getBoundingClientRect()
  if(r.top<14 || r.bottom>innerHeight-16){
    a.scrollIntoView({behavior:'instant',block:r.height>innerHeight-40?'start':'center'})
  }
}
function switchMode(name,focus){
  mode=name;nav=states[name];paused=false;message='ready'
  draw();paint()
  if(focus)show()
}
function move(action){
  if(action==='cancel'||action==='close'){
    paused=!paused;message='ready';display()
    if(paused)$('resume').focus()
    else show()
    return
  }
  paused=false
  message=nav.move(action)
  if(message==='lost'||message==='noStart'||message==='empty')message='ready'
  display();show()
  if(motion&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const k=document.querySelector('button[data-action="'+action+'"] kbd')
    k?.animate([{background:'#ff8a42',color:'#181917',transform:'translateY(2px)'},{}],{duration:380,easing:'ease-out'})
  }
}
for(const b of document.querySelectorAll('[data-action]'))b.onclick=()=>move(b.dataset.action)
for(const id of ['en','zh'])$(id).onclick=()=>{
  lang=$(id).lang
  try{localStorage.setItem(key,lang)}catch{message='session'}
  paint()
}
window.addEventListener('storage',e=>{
  if(e.key===key){lang=language(e.newValue);paint()}
})
$('motion').onclick=()=>{motion=!motion;paint()}
$('resume').onclick=()=>move('cancel')
$('install').onclick=()=>$('guide').showModal()
$('sample').onclick=()=>switchMode('sample',true)
$('paste').onclick=()=>{
  problem='';paint();$('editor').showModal();$('draft').focus()
}
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close()
function loading(value){
  busy=value
  $('draft').readOnly=value
  for(const id of ['apply','undo','load'])$(id).disabled=value
  paint()
}
$('editor').onclose=()=>{reading++;loading(false)}
$('draft').oninput=()=>{
  problem='';$('error').hidden=true
  $('size').textContent=$('draft').value.length+' '+t().chars
}
$('load').onclick=()=>$('file').click()
$('file').onchange=async()=>{
  const file=$('file').files[0]
  if(!file)return
  $('file').value=''
  problem=''
  if(file.size>1048576){problem='large';paint();return}
  const serial=++reading
  loading(true)
  try{
    const raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
    if(serial!==reading)return
    if(raw.includes('\0'))throw Error('invalid')
    if(!raw.trim())throw Error('empty')
    if($('draft').value){
      backup=$('draft').value
      $('undo').hidden=false
    }
    $('draft').value=raw
  }catch(e){if(serial===reading)problem=e.message==='empty'?'empty':'invalid'}
  finally{if(serial===reading)loading(false)}
}
$('undo').onclick=()=>{
  const last=$('draft').value
  $('draft').value=backup
  backup=last;problem='';paint()
}
$('apply').onclick=()=>{
  try{
    const next=parse($('draft').value,$('lines').checked)
    if(next.length!==data.text.length||next.some((x,i)=>x!==data.text[i])){
      data.text=next;states.text=reader(next)
    }
    $('editor').close()
    switchMode('text',true)
  }catch(e){problem=e.message;paint();$('draft').focus()}
}
let composing=false
document.addEventListener('compositionstart',()=>{composing=true})
document.addEventListener('compositionend',()=>{composing=false})
document.addEventListener('keydown',e=>{
  if(paused || composing || document.querySelector('dialog[open]'))return
  const action=command(e,e.target.isContentEditable || e.target.matches('textarea,input,select'))
  if(action){e.preventDefault();move(action)}
})
switchMode('sample',false)
