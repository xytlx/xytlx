'use strict'
const popup = document.body.classList.contains('popup')
const $ = selector => document.querySelector(selector)
const {validate,check,list,change,address} = Shelf
const empty = () => ({version:1,shared:[],groups:[]})
const glyph = {
  globe:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3c6 6 6 12 0 18-6-6-6-12 0-18Z',
  folder:'M3 7V5a1 1 0 0 1 1-1h6l2 3h8a1 1 0 0 1 1 1v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM3 10h18',
  add:'M5 12h14m-7-7v14', up:'m6 14 6-6 6 6',down:'m6 10 6 6 6-6',
  edit:'m4 16-1 5 5-1L21 7l-4-4ZM14 6l4 4',left:'m14 6-6 6 6 6',right:'m10 6 6 6-6 6',
  pins:'m9 3 12 0-3 4-1 6 3 3H4l3-3-1-6-3-4ZM12 16v6',
  share:'M10 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-5M10 14 21 3m-8 0h8v8',
  help:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM9 9a3 3 0 1 1 4 3c-1 0-1 1-1 2m0 3h.01',
  import:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',export:'M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5',
  link:'M9 15l6-6m-4-2 2-2a5 5 0 0 1 7 7l-2 2m-5 3-2 2a5 5 0 0 1-7-7l2-2',
  lock:'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
  shelf:'M3 4h18v16H3ZM3 10h18M8 10v10', ok:'m4 12 5 5 11-11',
  more:'M5 12h.1m6.9 0h.1m6.9 0h.1', close:'M5 5l14 14M19 5 5 19',
  book:'M12 6Q6 3 2 5v14q4-2 10 1 6-3 10-1V5q-4-2-10 1v14',
  map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3ZM9 3v15m6-12v15',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l4 2',
  sheet:'M5 3h10l4 4v14H5Zm4 6h3m-3 4h6m-6 4h5',
  star:'m12 2 3 7 7 .8-5 5 1.5 7L12 18l-6.5 3.8L7 15l-5-5L9 9Z',
  mail:'M3 5h18v14H3ZM3 6l9 7 9-7',
  calendar:'M3 6h18v15H3Zm5-3v6m8-6v6M3 11h18',
  layers:'m2 8 10-5 10 5-10 5ZM2 12l10 5 10-5M2 16l10 5 10-5'
}
function icon(key) {
  const ns='http://www.w3.org/2000/svg'
  const svg=document.createElementNS(ns,'svg')
  svg.setAttribute('viewBox','0 0 24 24')
  svg.setAttribute('aria-hidden','true')
  const path=document.createElementNS(ns,'path')
  path.setAttribute('d',glyph[key])
  svg.append(path)
  return svg
}
function el(tag,cls,...children) {
  const node=document.createElement(tag)
  if(cls) node.className=cls
  node.append(...children.filter(v=>v!==null && v!==undefined))
  return node
}
let lang='en', demo=false, data=empty(), selected, memory=false, busy=false, loaded
const t = key => Words[key]?.[Number(lang==='zh-CN')] || key
const fieldText = (key,cls='') => {
  const e=el('span',cls,t(key))
  e.dataset.word=key
  return e
}
const form=$('form'), dialog=$('dialog')
function btn(id,key,svg,handler,cls='',suffix='') {
  const b=el('button',cls,svg?icon(svg):null,cls.includes('only')?null:fieldText(key))
  b.type='button'
  if(id) b.id=id
  if(cls.includes('only')) {
    b.dataset.title=key
    b.dataset.suffix=suffix
    b.setAttribute('aria-label',b.title=t(key)+suffix)
  }
  b.onclick=()=>perform(handler)
  return b
}
function status(key) {
  const note=$('#notice')
  note.replaceChildren(key?fieldText(key):'')
  for(const animation of note.getAnimations()) animation.currentTime=0
}
function error(key) {
  if(!Object.hasOwn(Words,key)) key='failed'
  if(dialog.open && $('#problem')) $('#problem').replaceChildren(fieldText(key))
  else status(key)
}
async function perform(fn) {
  if (busy) return
  busy=true
  document.body.setAttribute('aria-busy','true')
  const timer=setTimeout(()=>status('busy'),250)
  try {await fn()} catch(e) {error(e.message)}
  finally {
    clearTimeout(timer)
    busy=false
    document.body.removeAttribute('aria-busy')
    if($('#notice [data-word="busy"]')) status()
  }
}
function warning() {
  $('#warning').hidden=!memory
  $('#warning').replaceChildren(fieldText('memory'))
}
const fallback = new Map()
async function read(key) {
  if(memory) return fallback.get(key)
  if(popup) return (await chrome.storage.local.get(key))[key]
  const raw=localStorage.getItem('lxpe.'+key)
  if(key==='lang') return raw==='zh-CN'?'zh-CN':'en'
  const value=JSON.parse(raw??'null')
  fallback.set(key,value)
  return value
}
async function write(key,value) {
  fallback.set(key,value)
  if(memory) return
  try {
    if(popup) await chrome.storage.local.set({[key]:value})
    else localStorage.setItem('lxpe.'+key,key==='lang'?value:JSON.stringify(value))
  } catch {memory=true; warning()}
}
const bucket = ()=>demo?'sample':'book'
const active = ()=>data.groups.find(g=>g.id===selected)
function example() {
  function links(...titles) {
    return titles.map(name=>({name,url:'https://'+name.toLowerCase().replaceAll(' ','-')+'.example/'}))
  }
  return {version:1,shared:links('Inbox','Calendar','Team space'),groups:[
    ['Field research','green',links('Coastal atlas','Field notebook','Tide tables','Species index','Reading list')],
    ['Design studio','purple',links('Color library','Studio notes','Image archive','Project brief')],
    ['Travel plans','orange',links('Itinerary','Station map','Packing list')],
    ['Personal','blue',links('Weekly planner','Book club')]
  ].map(([name,color,items],i)=>({name,color,id:'example-'+i,links:items}))}
}
async function load() {
  loaded=await read(bucket())
  data=validate(loaded || (demo?example():empty()))
  selected=popup?await Native.start(data):data.groups[0]?.id
}
const stamp=value=>value==null?null:JSON.stringify(validate(value))
async function commit(next,id=selected,key='done') {
  const clean=validate(next)
  if(!memory) {
    let last
    try {last=await read(bucket())} catch {memory=true;warning()}
    if(!memory) check(stamp(last)===stamp(loaded),'conflict')
  }
  await write(bucket(),clean)
  loaded=data=clean
  selected=id
  if(dialog.open) dialog.close()
  render()
  status(key)
}
async function switchTo(sample) {
  if(demo===sample) return
  const old=demo
  demo=sample
  try {await load()} catch(e){demo=old;throw e}
  await write('demo',demo)
  status()
  render()
}
function translate(value) {
  lang=value==='zh-CN'?value:'en'
  document.documentElement.lang=lang
  document.title='LXPinEgret · '+t(popup?'popup':'editor')
  document.querySelectorAll('[data-word]').forEach(node=>{node.textContent=t(node.dataset.word)})
  document.querySelectorAll('[data-title]').forEach(node=>{
    node.setAttribute('aria-label',node.title=t(node.dataset.title)+node.dataset.suffix)
  })
  document.querySelectorAll('.languages button').forEach(b=>b.setAttribute('aria-pressed',String(b.lang===lang)))
  if(!dialog.open) render()
}
function languages() {
  const bar=el('div','languages')
  for(const [id,name,value] of [['en','English','en'],['zh','简体中文','zh-CN']]) {
    const button=btn(id,name,null,async()=>{
      translate(value)
      await write('lang',value)
      $('#'+id).focus()
    })
    button.lang=value
    button.setAttribute('aria-pressed',String(value===lang))
    bar.append(button)
  }
  return bar
}
function head() {
  const logo=el('img')
  logo.src='128.png'
  logo.alt=''
  $('header').replaceChildren(el('h1','',logo,'LXPinEgret'),fieldText(popup?'popup':'editor','kind'),
    el('div','tools',btn('import','import','import',importList),btn('export','export','export',download),
      btn('help','help','help',help,'only')),languages())
}
function rail() {
  const nav=el('div','groups')
  for(const g of data.groups) {
    const b=btn('',g.name,null,()=>{selected=g.id;status();render();$('.group.chosen').focus()},'group '+g.color+(g.id===selected?' chosen':''))
    b.replaceChildren(icon('folder'),el('span','clip',g.name),el('span','counter',g.links.length))
    b.title=g.name
    b.setAttribute('aria-pressed',String(g.id===selected))
    nav.append(b)
  }
  const modes=el('div','modes')
  for(const key of ['mine','example']) {
    const b=btn(key,key,null,()=>switchTo(key==='example'))
    b.setAttribute('aria-pressed',String(demo===(key==='example')))
    modes.append(b)
  }
  const note=el('div','sample',el('strong','',icon(demo?'layers':'lock'),fieldText(demo?'sample':'local')),
    fieldText(demo?'sampleInfo':'privacy'),btn('mode',demo?'start':'try','right',()=>switchTo(!demo)))
  $('aside').replaceChildren(modes,fieldText('groups','eyebrow'),nav,
    btn('newGroup','newGroup','add',()=>groupDialog(false),'new'),note,landscape())
}
function landscape() {
  const scene=el('div','scene')
  scene.setAttribute('aria-hidden','true')
  // Static original shoreline, separate from all user-supplied text.
  scene.innerHTML='<svg viewBox="0 0 280 200" fill="none" xmlns="http://www.w3.org/2000/svg">'+
    '<circle cx="193" cy="67" r="30" fill="#f6d087"/>'+
    '<path fill="#d1ebe7" d="M0 85Q37 55 83 76T154 90Q192 74 220 87T280 55V200H0Z"/>'+
    '<path fill="#acd9d4" d="M0 66Q47 81 78 98T189 109Q251 101 280 79V200H0Z"/>'+
    '<path fill="#79bfba" d="M0 118L87 109L175 119L280 104V200H0Z"/>'+
    '<path fill="#459b99" d="M0 146Q90 134 170 153T280 136V200H0Z"/>'+
    '<path stroke="#e2f9ef" stroke-width="2" d="M38 124h37m116 5h69m-148 11h43m-132 18h83m4-9h83m6 19h37"/>'+
    '<path stroke="#144d54" stroke-width="2.4" d="M106 112l-4 32m16-32 6 30"/>'+
    '<path fill="#fcfffc" d="M59 116q24-26 63-25c14 0 12-9 3-17-29-25-7-53 15-43l8 8c-27-4-25 12-13 24 28 26 8 67-58 54l-30 10Z"/>'+
    '<path fill="#d6eeea" d="M52 124q49-43 73-24-21 17-73 24"/>'+
    '<path fill="#e38e42" d="M145 35l33 9-34-4Z"/><circle cx="137" cy="34" r="1.9" fill="#164245"/>'+
    '<path stroke="#357e81" stroke-width="2" d="M35 35q8 1 13 8 1-8 13-10m6-15 8 4 7-8m140 18 6 5 7-7"/>'+
    '<path fill="#176f70" d="M0 95l28 65-2-58 13 67 21-32-7 34q53 1 98 29H0Zm280 25-19 51 2-32-17 42 1-24-14 29-50 14h97Z"/></svg>'
  return scene
}
function mark(link) {
  const key=link.name.toLowerCase()
  const index=[/mail|inbox/,/calendar|plan/,/team|space/,/map|atlas/,/note|journal/,/time|tide|wind/,/species|reference/,/read|library/].findIndex(re=>re.test(key))
  const color=Shelf.colors[index<0?link.name.codePointAt(0)%6:[1,3,2,0,1,2,4,3][index]]
  const symbol=['mail','calendar','layers','map','sheet','clock','star','book'][index]
  return el('span','mark '+color,symbol?icon(symbol):Array.from(link.name)[0].toUpperCase())
}
async function launch(link) {
  if(popup) {status(await Native.launch(data,selected,link.url)); return}
  try {await navigator.clipboard.writeText(link.url); status('copied')}
  catch {modal('copyFail',[input('url',link.url,2048)],null);$('#url').select()}
}
function entry(link,id,i) {
  const shared=id==='shared'
  const box=el('div',shared?'tile':'entry')
  const name=el('span','label clip',link.name)
  const url=el('span','address clip',shared?new URL(link.url).hostname:link.url)
  const action=btn('',popup?'open':'copy',null,()=>launch(link),'only launch',' · '+link.name)
  action.replaceChildren(mark(link),el('span','lines',name,url))
  action.title=link.url
  action.disabled=popup&&!Native.usable
  const edit=btn('','edit',shared?'more':'edit',()=>shortcut(id,i),'only edit',' · '+link.name)
  if(shared) box.append(action,edit)
  else {
    const earlier=btn('','up','up',()=>reorder(id,i,-1),'only up',' · '+link.name)
    const later=btn('','down','down',()=>reorder(id,i,1),'only down',' · '+link.name)
    earlier.disabled=i===0
    later.disabled=i===list(data,id).length-1
    box.append(el('span','index',String(i+1).padStart(2,'0')),action,
      el('div','order',earlier,later),
      btn('','promote','globe',()=>commit(change(data,id,i,'shared')),'only share',' · '+link.name),edit)
  }
  return box
}
async function reorder(id,i,delta) {
  await commit(change(data,id,i,id,i+delta))
  if(id==='shared') {
    const tile=document.querySelectorAll('.tile')[i+delta]
    tile.scrollIntoView({block:'nearest',inline:'nearest'})
    tile.querySelector('.edit').focus()
  } else {
    const line=document.querySelectorAll('.entry')[i+delta]
    const focus=line.querySelector(delta>0?'.down':'.up')
    ;(focus.disabled?line.querySelector('.edit'):focus).focus()
  }
}
function common() {
  const row=el('div','strip',...data.shared.map((a,i)=>entry(a,'shared',i)))
  const more=btn('sharedAdd',popup?'sharedCurrent':'addShared','add',
    ()=>popup?pin('shared'):shortcut('shared'),data.shared.length?'only addShared':'subtle')
  if(popup) more.disabled=!Native.usable
  if(!data.shared.length) row.append(fieldText('emptyShared','muted'))
  row.append(more)
  return el('section','common',el('div','line',el('h2','',icon('globe'),fieldText('shared')),
    fieldText('sharedHint','hint')),row)
}
function area() {
  const group=active()
  const section=el('section','local')
  if(popup && !Native.usable) {
    const notice=fieldText('restricted','caution')
    notice.id='restricted'
    section.append(notice)
    return section
  }
  if(popup && !Native.group) {
    section.append(el('h2','',fieldText('noGroup')),fieldText('groupInfo','muted'))
    return section
  }
  if(!group) {
    const title=popup?(Native.group.title||t('untitled')):t('empty')
    section.append(el('div','empty',icon('folder'),el('h2','',title),fieldText(popup?(Native.ambiguous(data)?'ambiguous':'linkFirst'):'emptyInfo','muted'),
      popup?btn('link','link','link',associate,'primary'):btn('first','newGroup','add',()=>groupDialog(false),'primary')))
    return section
  }
  const add=popup?btn('current','current','add',()=>pin(selected),'primary'):btn('add','manual','add',()=>shortcut(selected),'primary')
  const heading=el('h2','groupTitle '+group.color,icon('folder'),el('span','clip',group.name),el('span','counter',group.links.length))
  heading.title=group.name
  const line=el('div','line',heading,btn('editGroup','editGroup','edit',()=>groupDialog(true),'only'),
    popup?btn('link','relink','link',associate,'only'):null,add)
  section.append(line)
  if(group.links.length) section.append(el('div','rows',...group.links.map((a,i)=>entry(a,group.id,i))))
  else section.append(el('div','empty',fieldText('emptyGroup','muted')))
  return section
}
function render() {
  if(dialog.open) return
  head()
  warning()
  if(!popup) rail()
  const main=$('main')
  main.replaceChildren()
  if(popup && Native.usable) {
    const current=el('div','context',icon('shelf'),el('span','clip',Native.tab.title||Native.tab.url),
      el('strong','clip',Native.group?.title||t(Native.group?'untitled':'noGroup')),btn('pinned','pinned','pins',fromPins,'outline'))
    current.title=Native.tab.url
    main.append(current)
  }
  main.append(common(),area(),el('footer','',icon('lock'),fieldText(popup?'noNative':'sync')))
}

function input(id,value,size,key=id) {
  const item=el('input')
  item.id=id
  item.value=value
  item.maxLength=size
  item.autocomplete='off'
  if(id==='url') item.placeholder='https://'
  return el('label','field',fieldText(key),item)
}
function select(id,options,chosen,key=id) {
  const field=el('select')
  field.id=id
  for(const [value,title,word] of options) {
    const option=el('option','',word?t(title):title)
    if(word) option.dataset.word=title
    option.value=value
    if(value===chosen) option.selected=true
    field.append(option)
  }
  return el('label','field',fieldText(key),field)
}
function modal(title,body,submit,action='save',extra=[]) {
  const heading=el('h2','',fieldText(title))
  heading.id='heading'
  const errorBox=el('div','problem')
  errorBox.id='problem'
  errorBox.setAttribute('role','alert')
  const cancel=btn('cancel',submit?'cancel':'close',null,()=>dialog.close(),'outline')
  const save=submit?btn('save',action,null,()=>{},action==='remove'?'danger':'primary'):null
  if(save) {save.type='submit';save.onclick=null}
  form.replaceChildren(el('div','line',heading,$('.languages')), ...body,errorBox,
    el('div','bar',...extra,cancel,save))
  form.onsubmit=e=>{e.preventDefault();if(submit) perform(submit)}
  if(!dialog.open) dialog.showModal()
  ;(form.querySelector('input:not([type="file"]),textarea,select')||cancel).focus()
}
dialog.onclose=()=>{
  if(dialog.open) return
  const focus=document.activeElement.id
  form.replaceChildren()
  render()
  if(focus) document.getElementById(focus)?.focus()
}
function removeConfirm(item,next,id) {
  modal('deleteTitle',[el('strong','wrap',item.name),fieldText('deleteInfo','muted')],
    ()=>commit(next,id),'remove')
}
function groupDialog(edit) {
  const group=edit?active():null
  const controls=[]
  if(edit) controls.push(btn('remove','remove',null,()=>{
    const next=validate(data)
    next.groups=next.groups.filter(g=>g.id!==selected)
    removeConfirm(group,next,next.groups[0]?.id??null)
  },'redText'))
  modal(edit?'editGroup':'newGroup',[
    input('name',group?.name||'',80,'groupName'),
    select('color',Shelf.colors.map(c=>[c,c,true]),group?.color||Shelf.colors[data.groups.length%Shelf.colors.length])
  ],async()=>{
    const next=validate(data)
    const g=edit?next.groups.find(g=>g.id===selected):{id:crypto.randomUUID(),links:[]}
    g.name=$('#name').value
    g.color=$('#color').value
    if(!edit) next.groups.push(g)
    await commit(next,g.id)
  },'save',controls)
}
function shortcut(id,index) {
  const row=list(data,id), link=row[index]
  const tools=[]
  if(link && id==='shared') {
    const left=btn('left','earlier','left',()=>reorder(id,index,-1),'only')
    const right=btn('right','later','right',()=>reorder(id,index,1),'only')
    left.disabled=!index
    right.disabled=index===row.length-1
    tools.push(el('div','line',fieldText('position'),left,el('strong','',index+1,' / ',row.length),right))
  }
  if(link && (id!=='shared'||active())) {
    const target=id==='shared'?selected:'shared'
    tools.push(btn('transfer',id==='shared'?'demote':'promote',id==='shared'?'folder':'globe',
      ()=>saveLink(target),'outline'))
  }
  async function saveLink(destination) {
    const next=validate(data)
    const url=address($('#url').value.trim())
    const item={name:$('#name').value.trim()||new URL(url).hostname,url}
    const items=list(next,id)
    if(link) items.splice(index,1)
    list(next,destination).splice(link && id===destination?index:list(next,destination).length,0,item)
    await commit(next)
  }
  const remove=btn('remove','remove',null,()=>{
    const next=validate(data)
    list(next,id).splice(index,1)
    removeConfirm(link,next,selected)
  },'redText')
  modal(link?'edit':id==='shared'?'addShared':'manual',[
    input('name',link?.name||'',120),input('url',link?.url||'',2048),...tools
  ],()=>saveLink(id),'save',link?[remove]:[])
}
async function associate() {
  const g=Native.group
  const options=[['','newShelf',true],...data.groups.map((x,i)=>[x.id,(i+1)+' · '+x.name+' ('+x.links.length+')'+(x.links.length?' · '+x.links[0].name:'')])]
  const choice=select('association',options,selected,'associate')
  const name=input('name',(g.title||'').slice(0,80),80,'groupName')
  const field=choice.querySelector('select')
  field.onchange=()=>{name.hidden=!!field.value}
  field.onchange()
  modal('link',[el('strong','wrap',g.title||t('untitled')),fieldText('linkInfo','muted'),choice,name],async()=>{
    const next=validate(data)
    let id=field.value
    if(!id) {
      id=crypto.randomUUID()
      next.groups.push({id,name:$('#name').value,color:Shelf.colors.includes(g.color)?g.color:'green',links:[]})
    }
    const clean=validate(next)
    await Native.link(clean,id)
    await commit(clean,id,'linked')
  },'save')
}
async function pin(id,source) {
  const tab=await Native.capture(data,id==='shared'?null:id,source)
  const next=validate(data)
  list(next,id).push(tab)
  await commit(next)
}
async function fromPins() {
  const tabs=await Native.candidates()
  if(!tabs.length) {status('noPins');return}
  const targets=active()?[[selected,active().name]]:[]
  targets.push(['shared','shared',true])
  const source=select('source',tabs.map(t=>[t.id,(t.title||'')+' · '+t.url]),tabs[0].id,'select')
  const url=el('span','wrap muted',tabs[0].url)
  source.onchange=()=>{url.textContent=tabs.find(t=>t.id===Number($('#source').value)).url}
  modal('pinned',[source,url,select('destination',targets,targets[0][0])],
    ()=>pin($('#destination').value,$('#source').value))
}
function download() {
  const a=el('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(validate(data))+'\n'],{type:'application/json'}))
  a.download=demo?'LXPinEgret-example.json':'LXPinEgret.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),15000)
  status('exportInfo')
}
function importList() {
  const file=el('input')
  file.type='file'
  file.id='file'
  file.accept='.json,application/json'
  const json=el('textarea')
  json.id='json'
  json.spellcheck=false
  json.maxLength=1100000
  const field=el('label','file outline',icon('folder'),fieldText('file'),file)
  file.onchange=()=>perform(async()=>{
    const f=file.files[0]
    if(!f) return
    json.value=''
    check(f.size<=1100000,'limit')
    $('#problem').replaceChildren(fieldText('read'))
    json.value=await f.text()
    $('#problem').replaceChildren()
  })
  modal('import',[fieldText('importNote','muted'),field,el('label','field',fieldText('json'),json)],async()=>{
    let raw
    try {raw=JSON.parse(json.value)} catch {throw new Error('invalid')}
    const next=validate(raw)
    const original=demo?await read('book'):loaded
    modal('replace',[el('strong','',fieldText('summary'),' · ',next.groups.length,' / ',next.shared.length),
      fieldText('replaceInfo','muted')],async()=>{
      if(!memory) check(stamp(await read('book'))===stamp(original),'conflict')
      if(popup) await chrome.storage.session.remove('bindings')
      else await write('demo',false)
      demo=false
      loaded=original
      const id=popup?await Native.start(next):next.groups[0]?.id
      await commit(next,id??null,'imported')
    },'confirm')
  },'review')
}
function help() {
  const steps=popup?[['link','connect','connectInfo']]:[
    ['shelf','instructions','use'],['folder','install','installInfo'],['link','connect','connectInfo']]
  modal('help',[...steps.map(([symbol,title,body])=>el('div','step',icon(symbol),
    el('div','',el('strong','',fieldText(title)),fieldText(body,'muted')))),fieldText('note','muted')],null)
}
async function start() {
  let value='en'
  try {value=await read('lang')} catch {memory=true}
  try {
    if(!popup) demo=(await read('demo'))!==false
    await load()
  } catch {
    memory=true
    if(popup) {
      try {await Native.start(data)} catch {status('failed')}
    }
  }
  translate(value)
  if(popup) {
    chrome.storage.onChanged.addListener((changes,area)=>{
      if(area==='local' && changes.lang && changes.lang.newValue!==lang) translate(changes.lang.newValue)
    })
  } else {
    window.addEventListener('storage',e=>{
      if(e.key==='lxpe.lang') {
        translate(e.newValue)
      }
    })
  }
  document.body.dataset.ready='yes'
}
start()
