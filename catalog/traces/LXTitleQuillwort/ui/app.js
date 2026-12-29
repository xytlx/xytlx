'use strict'
const $=id=>document.getElementById(id)
const each=(selector,fn)=>document.querySelectorAll(selector).forEach(fn)
const iconPaths={
  command:'M9 9H6a3 3 0 1 1 3-3v12a3 3 0 1 1-3-3h12a3 3 0 1 1-3 3V6a3 3 0 1 1 3 3H9',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2.3Q12 12 12 14m0 3v.1',
  undo:'M9 5 3 11l6 6M3 11h11q7 0 7 8',
  import:'M12 15V3M7 10l5 5 5-5M4 15v5h16v-5',
  export:'M12 15V3M7 8l5-5 5 5M4 15v5h16v-5',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  batch:'M3 5h12M3 11h8M3 17h5m3 4 4-1 7-8-3-3-7 8-1 4Z',
  prev:'m15 6-6 6 6 6', next:'m9 6 6 6-6 6', arrow:'M3 12h17m-6-6 6 6-6 6',
  close:'M5 5l14 14M5 19 19 5', check:'m5 12 5 5 9-10',
  lock:'M6 10h12v11H6z M8 10V7a4 4 0 0 1 8 0v3',
  shield:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6l-9-4Zm-4 9 3 3 5-5',
  tag:'M3 4h9l9 9-8 8-10-10zM8 8h.1',
  manual:'M4 20l4-1L21 6l-3-3L5 16zM15 6l3 3',
  rule:'M3 6h6m6 0h6M3 17h10m6 0h2M15 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0M19 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  source:'M5 3h10l4 4v14H5zM14 3v5h5M9 12h6m-6 4h6',
  warn:'M12 3 1.8 21h20.4zM12 9v5m0 3v.1'
}
const icon=key=>'<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="'+iconPaths[key]+'"/></svg>'
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
let lang='en'
try {if(localStorage.getItem('lxtq.lang')==='zh-CN')lang='zh-CN'}catch{}
const t=key=>messages[lang][key]||messages[lang].invalid
const err=e=>t(e.message==='empty'?'emptyInput':Object.hasOwn(messages.en,e.message)?e.message:'invalid')
const examples=[
  ['QW-1842','Coastal survey','Atlas','blue','manual','Map the northern coast',['shoreline','field notes']],
  ['QW-1841','Index search tuning','Lattice','violet','rule','Search tuning',['relevance']],
  ['QW-1839','Field audio cleanup','Soundwalk','green','source',null,['noise floor','recordings']],
  ['QW-1835','Trail map export','Atlas','cyan','manual','Export contour paths',['print map']],
  ['QW-1834','Release checklist','Lattice','blue','rule','Checklist',['preflight']],
  ['QW-1829','Station metadata','Soundwalk','green','source',null,['location tags']],
  ['QW-1827','Layer visibility','Atlas','violet','manual','Hide inactive layers',['overlays']],
  ['QW-1825','Release checklist','Orbit','ink','source',null,['handover']],
  ['QW-1822','Contrast review','Orbit','cyan','rule','Review contrast',['readability']],
  ['QW-1817','Elevation profiles','Atlas','blue','source',null,['transects']],
  ['QW-1810','Library filters','Lattice','green','manual','Sort shelf',['search facets']],
  ['QW-1802','Microphone tests','Soundwalk','ink','source',null,['calibration']]
]
let rows=TQ.update([],{sessions:examples.map(([id,name,project,color,mode,title,aliases])=>
  ({id,name,project,color,mode,title:title||name,aliases}))}).sessions
let sample=true,current=rows[0],view='all',filterRows=rows,page=0,selected=new Set()
let undo=null,conflicts=TQ.conflicts(rows),tone=current.color,dirty=false,unsaved=false
let noticeKey,noticeTimeout,preview,proposal,loadGeneration=0
const pageSize=8
function say(key){
  noticeKey=key
  $('status').textContent=t(key)
  $('status').hidden=false
  clearTimeout(noticeTimeout)
  noticeTimeout=setTimeout(()=>{$('status').hidden=true},3900)
}
function clean(){
  if (!dirty)return true
  say('draft')
  $('name').focus()
  return false
}
function localize(keep=true){
  document.documentElement.lang=lang
  document.title=t('index')+' · LXTitleQuillwort'
  each('[data-l]',el=>{el.textContent=t(el.dataset.l)})
  each('[data-label]',el=>{el.setAttribute('aria-label',t(el.dataset.label));el.title=t(el.dataset.label)})
  each('[data-ph]',el=>{el.placeholder=t(el.dataset.ph)})
  each('[data-icon]',el=>{
    el.querySelector(':scope > svg')?.remove()
    el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon))
  })
  for(const key of ['en','zh']) $(key).setAttribute('aria-pressed',String((key==='en')===(lang==='en')))
  const last=$('ruleColor').value
  $('ruleColor').innerHTML=['',...TQ.colors].map(c=>'<option value="'+c+'">'+t(c||'preserve')+'</option>').join('')
  $('ruleColor').value=last
  if(noticeKey)$('status').textContent=t(noticeKey)
  render(keep)
}
function render(keep=false){
  $('dataset').className=sample?'':'real'
  $('dataset').textContent=t(sample?'demo':'real')
  $('hint').textContent=t(sample?'hint':'hintReal')
  $('undo').disabled=!undo
  conflicts=TQ.conflicts(rows)
  const filtered=TQ.search(rows,$('find').value)
  const groups={all:filtered,manual:filtered.filter(r=>r.mode==='manual'),conflict:filtered.filter(r=>conflicts.has(r.id))}
  for(const key of Object.keys(groups)){
    $(key).setAttribute('aria-pressed',String(view===key))
    $(key).querySelector('b').textContent=groups[key].length
  }
  filterRows=groups[view]
  page=Math.max(0,Math.min(page,Math.ceil(filterRows.length/pageSize)-1))
  const start=page*pageSize,shown=filterRows.slice(start,start+pageSize)
  if (!keep && !dirty && !shown.includes(current))current=shown[0]
  $('rows').innerHTML=shown.map((r,i)=>{
    const status=conflicts.has(r.id)?'warn':r.mode
    const sub=[r.id,...r.aliases].join('  ·  ')
    const name=esc(r.name)
    return '<div class="row entry'+(current===r?' current':'')+'"><label><input type="checkbox" data-pick="'+(i+start)+'" aria-label="'+t('select')+' '+name+'" '+(selected.has(r.id)?'checked':'')+'></label>'+
      '<button class="open" data-open="'+(i+start)+'" aria-pressed="'+(current===r)+'" aria-label="'+t('open')+' '+name+' '+esc(r.id)+'">'+
      '<span class="info"><svg class="mark '+r.color+'" viewBox="0 0 16 24" aria-hidden="true"><path fill="currentColor" d="M1 3a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v20l-7-5-7 5Z"/><path d="M5 6h6" stroke="white" stroke-width="1.6" stroke-linecap="round"/></svg>'+
      '<span><span class="ellipsis name" dir="auto" title="'+name+'">'+name+'</span><span class="ellipsis sub" dir="auto" title="'+esc(sub)+'">'+esc(sub)+'</span></span></span>'+
      '<span class="project" dir="auto" title="'+esc(r.project)+'">'+esc(r.project||'—')+'</span>'+
      '<span class="badge '+status+'">'+icon(status)+t(status==='warn'?'conflict':status)+'</span></button></div>'
  }).join('')||'<div id="empty"><p>'+t('empty')+'</p><button id="reset">'+t('reset')+'</button></div>'
  $('prev').disabled=page===0
  $('next').disabled=start+shown.length>=filterRows.length
  $('range').textContent=(shown.length?start+1:0)+'–'+(start+shown.length)+' / '+filterRows.length
  selection()
  edit(keep)
}
function selection(){
  const n=filterRows.filter(r=>selected.has(r.id)).length
  $('selectAll').checked=n>0&&n===filterRows.length
  $('selectAll').indeterminate=n>0&&n<filterRows.length
  $('selectAll').disabled=!filterRows.length
  $('clear').hidden=!selected.size
  $('clear').textContent=selected.size+' '+t('selected')+' ×'
  $('batch').disabled=!filterRows.length&&!selected.size
}
function edit(keep){
  $('editor').hidden=!current
  $('inspect').hidden=!!current
  if(!current)return
  if(!keep){
    $('name').value=current.name
    $('aliases').value=current.aliases.join(', ')
    tone=current.color
    dirty=false
  }
  $('liveID').textContent=current.id
  $('original').textContent=current.source
  $('collision').hidden=!conflicts.has(current.id)
  $('collision').innerHTML=current.pending.length?t('compete')+'<div>'+current.pending.map((n,i)=>
    '<button data-candidate="'+i+'">'+esc(n)+'</button>').join('')+'</div>':t('shared')
  updateDraft()
}
function updateDraft(){
  dirty=tone!==current.color||$('name').value!==current.name||$('aliases').value!==current.aliases.join(', ')
  $('discard').hidden=!dirty
  $('slip').className='slip '+tone
  $('liveName').textContent=$('name').value.trim()||current.source
  $('colors').innerHTML=TQ.colors.map(c=>'<button class="'+c+'" data-color="'+c+'" aria-label="'+t(c)+'" title="'+t(c)+'" aria-pressed="'+(tone===c)+'">'+(tone===c?icon('check'):'')+'</button>').join('')
}
function commit(next,key,imported=false){
  undo={rows,sample,current,view,page,search:$('find').value,selected,unsaved}
  rows=next
  current=rows.find(r=>r.id===current?.id)
  if(imported){
    if(sample)current=rows[0]
    sample=false
    $('find').value=''
    page=0
    view='all'
  }
  selected=new Set()
  dirty=false
  unsaved=true
  render()
  say(key)
}
$('undo').onclick=()=>{
  if(!undo||!clean())return
  ;({rows,sample,current,view,page,selected,unsaved}=undo)
  $('find').value=undo.search
  undo=null
  render()
  say('reverted')
}
$('name').oninput=$('aliases').oninput=updateDraft
$('discard').onclick=()=>{dirty=false;render()}
$('collision').onclick=e=>{
  const b=e.target.closest('[data-candidate]')
  if(b){$('name').value=current.pending[Number(b.dataset.candidate)];updateDraft();$('name').focus()}
}
$('colors').onclick=e=>{
  const b=e.target.closest('[data-color]')
  if(b){tone=b.dataset.color;updateDraft();document.querySelector('[data-color="'+tone+'"]').focus()}
}
function save(useOriginal){
  const aliases=$('aliases').value===current.aliases.join(', ')?current.aliases:$('aliases').value.split(/[,，]/).map(s=>s.trim()).filter(Boolean)
  try{
    const name=useOriginal?'':$('name').value
    const edits=[{id:current.id,name,color:tone,aliases}]
    commit(TQ.update(rows,{edits}).sessions,'done')
  }catch(e){say(Object.hasOwn(messages.en,e.message)?e.message:'invalid')}
}
$('save').onclick=()=>save(false)
$('revert').onclick=()=>save(true)
$('rows').onclick=e=>{
  if(e.target.id==='reset'){
    $('find').value=''
    view='all'
    render()
  }
  const b=e.target.closest('[data-open]')
  if(b&&clean()){
    current=filterRows[+b.dataset.open]
    const k=b.dataset.open
    render()
    if(window.innerWidth<=960)$('name').focus()
    else document.querySelector('[data-open="'+k+'"]').focus({preventScroll:true})
  }
}
$('rows').onchange=e=>{
  const b=e.target
  const id=filterRows[+b.dataset.pick].id
  if(b.checked)selected.add(id)
  else selected.delete(id)
  selection()
}
$('selectAll').onchange=e=>{
  for(const r of filterRows)if(e.target.checked)selected.add(r.id);else selected.delete(r.id)
  render(true)
}
$('clear').onclick=()=>{selected.clear();render(true)}
$('find').oninput=()=>{page=0;render(dirty)}
each('[data-view]',b=>b.onclick=()=>{view=b.dataset.view;page=0;render(dirty)})
$('prev').onclick=()=>{page--;render(dirty)}
$('next').onclick=()=>{page++;render(dirty)}
for(const key of ['en','zh']) $(key).onclick=()=>{
  lang=key==='en'?'en':'zh-CN'
  try {localStorage.setItem('lxtq.lang',lang)}catch{}
  localize()
}
each('[data-close]',b=>b.onclick=()=>b.closest('dialog').close())
$('help').onclick=()=>$('guide').showModal()
$('export').onclick=()=>{
  if(!clean())return
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(TQ.snapshot(rows))],{type:'application/json'}))
  a.download='LXTitleQuillwort'+(sample?'-sample':'')+'-index.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  unsaved=false
  say('download')
}
window.addEventListener('beforeunload',e=>{
  if(dirty||(!sample&&unsaved)){e.preventDefault();e.returnValue=true}
})
function resetLoad(){
  loadGeneration++
  preview=null
  $('summary').textContent=$('problem').textContent=$('sampleRows').textContent=''
  $('merge').hidden=true
  $('read').hidden=$('read').disabled=false
}
$('import').onclick=()=>{
  if(!clean())return
  resetLoad()
  $('loadHint').textContent=t(sample?'demoInfo':'mergeInfo')
  $('loader').showModal()
}
$('clearInput').onclick=()=>{
  $('files').value=$('input').value=''
  resetLoad()
  $('input').focus()
}
$('input').oninput=$('files').onchange=resetLoad
$('loader').onclose=resetLoad
$('read').onclick=async()=>{
  resetLoad()
  const gen=loadGeneration
  $('read').disabled=true
  $('summary').textContent=t('busy')
  try{
    const files=[...$('files').files],text=$('input').value
    TQ.check(files.length<=100&&files.reduce((n,f)=>n+f.size,TQ.bytes(text))<=8388608,'limit')
    await new Promise(resolve=>setTimeout(resolve,40))
    const incoming=text.trim()?TQ.parse(text):[]
    for(const f of files){
      if(gen!==loadGeneration)return
      const content=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer())
      incoming.push(...TQ.parse(content))
    }
    if(gen!==loadGeneration)return
    TQ.check(incoming.length,'empty')
    const base=sample?[]:rows
    preview=TQ.update(base,{sessions:incoming}).sessions
    const changed=base.filter((r,i)=>JSON.stringify(r)!==JSON.stringify(preview[i])).length
    $('summary').textContent=t('added')+' '+(preview.length-base.length)+'   ·   '+t('updated')+' '+changed+'   ·   '+t('total')+' '+preview.length+'   ·   '+t('conflict')+' '+TQ.conflicts(preview).size
    const ids=new Set(incoming.map(row=>row.id))
    const sampleRows=preview.filter(row=>ids.has(row.id)).slice(0,4)
    $('sampleRows').innerHTML=sampleRows.map(r=>'<div><code>'+esc(r.id)+'</code><span>'+esc(r.name)+'</span></div>').join('')
    $('read').hidden=true
    $('merge').hidden=false
    $('merge').focus()
  }catch(e){
    if(gen!==loadGeneration)return
    resetLoad()
    $('problem').textContent=err(e)
  }
}
$('merge').onclick=()=>{
  if(!preview)return
  commit(preview,'merged',true)
  $('files').value=$('input').value=''
  $('loader').close()
}
function showRule(){
  const rule={template:$('pattern').value,contains:$('match').value,
    ids:selected.size?[...selected]:filterRows.map(r=>r.id)}
  if($('ruleColor').value)rule.color=$('ruleColor').value
  $('applyRule').disabled=true
  $('changes').textContent=''
  proposal=null
  try {
    const out=TQ.update(rows,{rule})
    const changes=[]
    out.sessions.forEach((r,i)=>{
      if(r.name!==rows[i].name||r.mode!==rows[i].mode||r.color!==rows[i].color) changes.push([rows[i],r])
    })
    const bad=TQ.conflicts(out.sessions)
    $('counts').textContent=t('updated')+' '+changes.length+'   ·   '+t('skipped')+' '+out.skipped+'   ·   '+t('conflict')+' '+bad.size
    if(!changes.length){$('changes').textContent=t('none');return}
    $('changes').innerHTML='<div class="compare"><span>'+t('before')+'</span><span></span><span>'+t('after')+'</span></div>'+
      changes.slice(0,50).map(([old,r])=>'<div class="change"><span>'+esc(old.name)+'<small class="sub">'+esc(r.id)+'</small></span>'+icon('arrow')+
        '<strong>'+esc(r.name)+(bad.has(r.id)?' · '+t('conflict'):'')+(old.color!==r.color?' · '+t(r.color):'')+'</strong></div>').join('')+
      (changes.length>50?'<p>'+t('samplePreview')+'</p>':'')
    proposal=out.sessions
    $('applyRule').disabled=false
  }catch(e){$('counts').textContent=err(e)}
}
$('batch').onclick=()=>{
  if(!clean())return
  $('status').hidden=true
  showRule()
  $('rules').showModal()
  $('pattern').focus()
}
$('pattern').oninput=$('match').oninput=$('ruleColor').onchange=showRule
each('.tokens button',b=>b.onclick=()=>{
  const input=$('pattern')
  input.setRangeText(b.textContent,input.selectionStart,input.selectionEnd,'end')
  input.focus()
  showRule()
})
$('applyRule').onclick=()=>{
  if(proposal){commit(proposal,'applied');$('rules').close()}
}
let actions=[],pointer=0
function commands(){
  const labels={find:'search',en:'English',zh:'简体中文'}
  const q=$('command').value.trim().toLowerCase()
  actions=['import','export','find','batch','all','manual','conflict','undo','help','en','zh']
    .filter(k=>!$(k).disabled).map(k=>[k,k==='en'||k==='zh'?labels[k]:t(labels[k]||k)])
    .filter(([,name])=>name.toLowerCase().includes(q))
  pointer=Math.max(0,Math.min(pointer,actions.length-1))
  $('results').innerHTML=actions.map(([,name],i)=>'<button class="'+(i===pointer?'active':'')+'" data-action="'+i+'">'+name+'</button>').join('')||'<p>'+t('noAction')+'</p>'
}
function jump(n){
  if(!actions[n])return
  $('palette').close()
  $(actions[n][0]).focus()
}
$('command').oninput=()=>{pointer=0;commands()}
$('command').onkeydown=e=>{
  if(e.key==='Enter'){e.preventDefault();jump(pointer)}
  if(['ArrowUp','ArrowDown'].includes(e.key)){
    e.preventDefault()
    pointer+=e.key==='ArrowDown'?1:-1
    commands()
    $('results').querySelector('.active')?.scrollIntoView({block:'nearest'})
  }
}
$('results').onclick=e=>{if(e.target.dataset.action!==undefined)jump(+e.target.dataset.action)}
$('actions').onclick=()=>{
  $('command').value=''
  pointer=0
  commands()
  $('palette').showModal()
  $('command').focus()
}
document.addEventListener('keydown',e=>{
  if(e.altKey&&(e.code==='Slash'||e.key==='/')&&!document.querySelector('dialog[open]')){
    e.preventDefault()
    $('actions').onclick()
  }
})
localize(false)
