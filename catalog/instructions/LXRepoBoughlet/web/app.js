'use strict'
const $=id=>document.getElementById(id)
const key='LXRepoBoughlet.lang'
let lang='en'
try { if(localStorage.getItem(key)==='zh-CN') lang='zh-CN' } catch {}
const t=(id,vars={})=>translations[id][lang==='en'?0:1].replace(/\{(\w+)\}/g,(_,k)=>vars[k])
const fmt=n=>n.toLocaleString('en-US')
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const paths={
  plus:'M12 5v14M5 12h14',clear:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  close:'M6 6l12 12M6 18L18 6',pencil:'M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4',
  shield:'M12 2l8 3v6q0 6-8 11-8-5-8-11V5zM8.5 11.5L11 14l5-5',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.2q-2 1.4-2 2.8M12 17v.15',
  flask:'M9 3h6m-5 0v7l-6 9q-.5 2 2 2h12q2.5 0 2-2l-6-9V3M7 15h10',
  list:'M8 6h13M8 12h13M8 18h13M3 6h.1M3 12h.1M3 18h.1',
  folder:'M2 7q0-2 2-2h5l2 2h9q2 0 2 2v9q0 2-2 2H4q-2 0-2-2zM2 10h20',
  repo:'M5 4h13q1 0 1 1v15H6a2 2 0 0 1-2-2V6q0-2 2-2M4 18q0-2 2-2h13M9 8h5M9 11h3',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0M16 16l5 5',
  download:'M12 3v12M7 10l5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
  right:'M9 5l7 7-7 7', file:'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6M9 17h5',
  check:'M4 12l5 5L20 6',warning:'M12 3L2 21h20zM12 10v4M12 17v.1'
}
function icon(name){
  return '<svg aria-hidden="true" class="ico '+name+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>'
}
function typeIcon(path){
  const ext=path.split('.').pop().toLowerCase()
  const badges=new Map([['ts','TS'],['tsx','TSX'],['js','JS'],['json','{}'],['md','M↓'],['css','#'],['py','Py'],['html','<>']])
  return badges.has(ext)?'<span aria-hidden="true" class="type '+ext+'">'+esc(badges.get(ext))+'</span>':icon('file')
}
for(let i=0;i<22;i++){
  const circle=document.createElementNS('http://www.w3.org/2000/svg','ellipse')
  for(const [k,v] of Object.entries({cx:186,cy:125,rx:12+i*8,ry:6+i*4.6,transform:'rotate(-33 186 125)'}))circle.setAttribute(k,v)
  $('contourLines').append(circle)
}
let roots=sampleRoots(), demo=true, view='manifest', filter='included'
let working=false, notice=null, current=null, pending=null, action=null
const collapsed=new Set()
function status(id,vars){
  notice=id?[id,vars]:null
  $('status').hidden=!id
  $('status').textContent=id?t(id,vars):''
}
function locale(next){
  if(next){
    lang=next
    try {localStorage.setItem(key,lang)} catch {}
  }
  document.documentElement.lang=lang
  document.title='LXRepoBoughlet · '+t('title')
  $('en').setAttribute('aria-pressed',lang==='en')
  $('zh').setAttribute('aria-pressed',lang==='zh-CN')
  for(const el of document.querySelectorAll('[data-t],[data-icon]')){
    el.innerHTML=(el.dataset.icon?icon(el.dataset.icon):'')+(el.dataset.t?esc(t(el.dataset.t)):'')
  }
  $('search').placeholder=t('search')
  $('search').setAttribute('aria-label',t('search'))
  $('budget').setAttribute('aria-label',t('limit'))
  $('intro').textContent=t('intro')
  if(notice) status(...notice)
  render(true)
}
function tree(root,i){
  const q=$('search').value.trim().toLowerCase()
  const list={dirs:new Map(),items:[]}
  let eligible=0,selected=0, visible=0
  root.files.forEach((f,j)=>{
    if(f.reason) return
    eligible++
    if(f.selected) selected++
    if(q&&!(root.alias+'/'+f.path).toLowerCase().includes(q))return
    visible++
    const parts=f.path.split('/'),name=parts.pop()
    let group=list
    for(const part of parts){
      if(!group.dirs.has(part)) group.dirs.set(part,{dirs:new Map(),items:[]})
      group=group.dirs.get(part)
    }
    group.items.push({f,j,name})
  })
  function walk(group,prefix){
    let html=''
    for(const [name,child] of [...group.dirs].sort(([a],[b])=>Bough.compare(a,b))){
      const id=prefix+'/'+name,open=!!q||!collapsed.has(id)
      html+=`<button class="dir" data-group="${esc(id)}" aria-expanded="${open}" aria-label="${esc(t('expand',{name}))}">${icon('right')}${icon('folder')}<span>${esc(name)}</span></button>`
      if(open)html+='<div class="branch">'+walk(child,id)+'</div>'
    }
    for(const {f,j,name} of group.items.sort((a,b)=>Bough.compare(a.name,b.name))){
      const full=esc(root.alias+'/'+f.path)
      html+=`<label class="leaf" title="${full}"><input type="checkbox" class="file" data-alias="${esc(root.alias)}" data-index="${j}" aria-label="${full}" ${f.selected?'checked':''}>${typeIcon(f.path)}<span class="filename">${esc(name)}</span><span class="size">${fmt(f.bytes)} B</span></label>`
    }
    return html
  }
  const skipped=root.files.length-eligible
  return `<section class="root tone${i%2}" data-root="${i}" aria-label="${esc(root.alias)}">
    <div class="rootHead line"><span class="repoIcon">${icon('repo')}</span>
      <div class="repoText"><h3>${esc(root.alias)}</h3><span>${t('selected',{n:selected,total:eligible})}</span></div>
      <button class="remove quiet" aria-label="${esc(t('remove',{name:root.alias}))}" title="${esc(t('remove',{name:root.alias}))}">${icon('close')}</button>
    </div>
    <div class="treeBody" role="group" aria-label="${esc(root.alias)}" tabindex="0">${visible?walk(list,root.alias):'<p class="empty">'+t(eligible?'noMatch':'noText')+'</p>'}</div>
    <div class="rootFoot line"><button class="all link" ${eligible&&!q?'':'disabled'}>${t(selected===eligible&&eligible?'uncheck':'all')}</button>
      <button class="filtered quiet" ${skipped?'':'disabled'}>${icon('shield')}${t('filtered',{n:skipped})}</button></div>
  </section>`
}
function renderTrees(){
  const scroll=[...document.querySelectorAll('.treeBody')].map(el=>el.scrollTop)
  $('trees').innerHTML=roots.length?roots.map(tree).join(''):`<div class="blank">${icon('folder')}<h3>${t('empty')}</h3><p>${t('emptyTip')}</p></div>`
  document.querySelectorAll('.treeBody').forEach((el,i)=>el.scrollTop=scroll[i]||0)
  document.querySelectorAll('.remove').forEach(el=>el.disabled=working)
}
function render(keep=false){
  $('demo').hidden=!demo
  $('sample').hidden=!!roots.length
  $('sample').disabled=working
  $('clear').disabled=!roots.length||working
  $('search').disabled=!roots.length
  $('add').disabled=working
  $('rootCount').textContent=roots.length
  renderTrees()
  compute(keep)
}
function compute(keep=false){
  const raw=$('budget').value, limit=Number(raw)
  const valid=/^[1-9]\d*$/.test(raw)&&limit<=Bough.caps.limit
  current=valid?Bough.pack(roots,limit):null
  const over=new Map((current?.index.files||[]).filter(f=>f.status==='budget').map(f=>[f.alias+'/'+f.path,f.cost]))
  for(const box of document.querySelectorAll('.file')){
    const label=box.closest('.leaf'), name=box.getAttribute('aria-label')
    label.classList.toggle('over',over.has(name))
    label.title=over.has(name)?name+' · '+t('budgetSkip')+' · '+t('sizeHint',{n:fmt(over.get(name))}):name
    box.setAttribute('aria-description',over.has(name)?t('budgetSkip'):'')
  }
  const bytes=current?.index.bytes||0
  $('budget').setAttribute('aria-invalid',!valid)
  $('used').textContent=valid?t('used',{n:fmt(bytes)}):'—'
  $('percent').textContent=valid?(over.size?t('capHint',{n:over.size})+'  ·  ':'')+Math.floor(bytes*100/limit)+'%':''
  $('fill').style.width=(valid?bytes*100/limit:0)+'%'
  $('balance').textContent=valid?t('remaining',{n:fmt(limit-bytes)}):t('invalid')
  $('downloadMd').disabled=working||!bytes
  $('downloadJson').disabled=working||!current?.index.files.length
  showResults(keep)
}
function showResults(keep=false){
  const area=$('results'),pos=keep?area.scrollTop:0
  const rows=current?.index.files||[]
  const included=rows.filter(f=>f.status==='included'), skipped=rows.filter(f=>f.status!=='included')
  const priority=f=>f.status==='budget'?0:f.status==='unselected'?2:1
  skipped.sort((a,b)=>priority(a)-priority(b))
  $('switches').hidden=view!=='manifest'
  for(const k of ['manifest','md','json','included','skipped']) $(k).setAttribute('aria-pressed',k===view||k===filter)
  $('included').textContent=t('included')+' ('+included.length+')'
  $('skipped').textContent=t('skipped')+' ('+skipped.length+')'
  area.setAttribute('aria-label',view==='manifest'?t(filter):$(view).textContent)
  area.classList.toggle('code',view!=='manifest')
  if(!current)area.innerHTML='<p class="empty">'+t('invalid')+'</p>'
  else if(view!=='manifest'){
    const pre=document.createElement('pre')
    pre.id='preview'
    pre.textContent=view==='json'?JSON.stringify(current.index,null,2)+'\n':current.markdown||t('nothing')
    area.replaceChildren(pre)
  }else{
    const selected=filter==='included'?included:skipped
    area.innerHTML=selected.map(f=>{
      const reason=f.status==='budget'?'budgetSkip':f.status
      const root=roots.findIndex(r=>r.alias===f.alias)
      const size=f.cost===undefined?'':fmt(f.cost)+' B'
      const path=f.path??t('withheld')
      const full=f.alias+'/'+path
      return `<div class="entry line tone${root%2}" title="${esc(full)}"><span class="pin" aria-hidden="true"></span><span class="entryName"><span class="prefix">${esc(f.alias)}/</span>${esc(path)}</span><span class="reason ${reason}" title="${f.cost?t('sizeHint',{n:fmt(f.cost)}):''}">${reason==='included'?size:t(reason)+(reason==='budgetSkip'?' · '+size:'')}</span></div>`
    }).join('')||'<p class="empty">'+t(filter==='included'?'nothing':'none')+'</p>'
  }
  area.scrollTop=pos
}
function ask(name,fn){
  action=fn
  $('confirmTitle').textContent=name?t('askRemove',{name}):t('clearAll')
  $('confirmDialog').showModal()
}
function reset(next){
  demo=false
  roots=next
  $('search').value=''
  collapsed.clear()
  view='manifest'
  filter='included'
  status()
}
$('confirm').onclick=()=>{$('confirmDialog').close();action();render()}
$('clear').onclick=()=>ask(null,()=>reset([]))
$('sample').onclick=()=>{reset(sampleRoots());demo=true;$('budget').value='2048';render()}
$('en').onclick=()=>locale('en')
$('zh').onclick=()=>locale('zh-CN')
$('budget').oninput=()=>compute()
$('search').oninput=()=>{renderTrees();compute(true)}
$('trees').onchange=e=>{
  const el=e.target
  if(!el.matches('.file'))return
  const i=el.closest('.root').dataset.root,r=roots[i]
  r.files[el.dataset.index].selected=el.checked
  const eligible=r.files.filter(f=>!f.reason)
  const selected=eligible.filter(f=>f.selected).length
  const card=el.closest('.root')
  card.querySelector('.repoText span').textContent=t('selected',{n:selected,total:eligible.length})
  card.querySelector('.all').textContent=t(selected===eligible.length?'uncheck':'all')
  compute()
}
$('trees').onclick=e=>{
  const btn=e.target.closest('button')
  if(!btn)return
  const i=Number(btn.closest('.root').dataset.root),root=roots[i]
  if(btn.matches('.dir')){
    const id=btn.dataset.group
    if($('search').value.trim()) {
      const open=btn.getAttribute('aria-expanded')==='true'
      btn.setAttribute('aria-expanded',!open)
      btn.nextElementSibling.hidden=open
    }else{
      if(collapsed.has(id))collapsed.delete(id);else collapsed.add(id)
      renderTrees()
      compute(true)
      Array.from(document.querySelectorAll('.dir')).find(x=>x.dataset.group===id)?.focus({preventScroll:true})
    }
  }else if(btn.matches('.remove')){
    if(!working)ask(root.alias,()=>{
      roots.splice(i,1)
      if(!roots.length)reset([])
      else status()
    })
  }else if(btn.matches('.all')){
    const next=root.files.some(f=>!f.reason&&!f.selected)
    for(const f of root.files)if(!f.reason)f.selected=next
    render()
    document.querySelectorAll('.all')[i].focus({preventScroll:true})
  }else if(btn.matches('.filtered')){
    view='manifest';filter='skipped';showResults()
    $('results').focus()
  }
}
for(const k of ['manifest','md','json']) $(k).onclick=()=>{view=k;showResults()}
for(const k of ['included','skipped']) $(k).onclick=()=>{filter=k;showResults()}
$('help').onclick=$('exclusions').onclick=()=>$('helpDialog').showModal()
for(const b of document.querySelectorAll('.cancel'))b.onclick=()=>b.closest('dialog').close()
$('add').onclick=()=>{
  if(!('webkitdirectory' in $('folder')))return status('unsupported')
  if(roots.length>=Bough.caps.roots)return status('tooManyRoots')
  $('alias').value=''
  $('replace').hidden=!demo
  $('aliasError').hidden=true
  $('folderDialog').showModal()
}
$('choose').onclick=()=>{
  const name=$('alias').value.trim()
  const err=!Bough.validAlias(name)?'invalidAlias':!demo&&roots.some(r=>r.alias.toLowerCase()===name.toLowerCase())?'duplicate':null
  if(err){
    $('aliasError').textContent=t(err)
    $('aliasError').hidden=false
    $('alias').focus()
    return
  }
  pending=name
  $('aliasError').hidden=true
  $('folder').value=''
  $('folder').click()
}
$('alias').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('choose').click()}}
$('folder').onchange=async()=>{
  const input=$('folder'),alias=pending
  if(!input.files.length)return status('emptyDir')
  $('folderDialog').close()
  working=true
  render(true)
  try {
    const files=[]
    status('loading',{n:0,total:input.files.length})
    await new Promise(resolve=>setTimeout(resolve,0))
    const sources=Bough.browserEntries(input.files)
    let left=Bough.caps.total
    if(!demo)for(const r of roots)left-=r.read||0
    const before=left
    for(const [i,entry] of sources.entries()){
      if(i%50===0){
        status('loading',{n:i,total:sources.length})
        await new Promise(resolve=>setTimeout(resolve,0))
      }
      const {path,source}=entry
      let reason=entry.reason
      if(!reason&&source.size>Bough.caps.file)reason='large'
      if(!reason&&source.size>left)reason='capacity'
      if(reason){files.push({path,reason});continue}
      left-=source.size
      try {
        const data=await source.arrayBuffer()
        files.push({path,selected:false,...Bough.decode(data)})
      }catch{files.push({path,reason:'read'})}
    }
    if(demo)reset([])
    roots.push({alias,files,read:before-left})
    $('search').value=''
    view='manifest'
    filter=files.some(f=>!f.reason)?'included':'skipped'
    status('added',{name:alias})
  }catch(err){status(['blockedRoot','tooMany'].includes(err.message)?err.message:'failed')}
  finally{working=false;input.value='';render()}
}
function save(json){
  if(!current||working)return
  const data=json?JSON.stringify(current.index,null,2)+'\n':current.markdown
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([data],{type:json?'application/json':'text/markdown;charset=utf-8'}))
  a.download=json?'context-index.json':'context.md'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  status('saved',{name:a.download})
}
$('downloadMd').onclick=()=>save(false)
$('downloadJson').onclick=()=>save(true)
locale()
