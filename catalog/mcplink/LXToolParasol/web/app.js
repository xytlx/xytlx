'use strict'
const $=id=>document.getElementById(id)
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
let lang='en'
const pref='LXToolParasol.lang'
try { if(localStorage.getItem(pref)==='zh-CN') lang='zh-CN' } catch {}
const t=k=>labels[lang][k]
const paths={
  help:'M21 12a9 9 0 1 0-18 0 9 9 0 1 0 18 0 M9 9a3 3 0 1 1 4 3q-1 .5-1 2 M12 17h.01',
  offline:'M5 10V8a7 7 0 0 1 14 0v2 M4 10h16v11H4Z M12 14v3',
  sample:'M4 5v5h5 M4 10a8 8 0 1 1 1 7',
  open:'M3 19V5h7l2 3h9v3 M3 19l3-8h16l-3 8Z',
  save:'M12 3v12m-5-5 5 5 5-5 M4 15v5h16v-5',
  plus:'M12 4v16M4 12h16', minus:'M4 12h16', close:'M6 6l12 12M6 18 18 6',
  server:'M3 4h18v6H3ZM3 14h18v6H3ZM7 7h1M7 17h1',
  search:'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0 M15.5 15.5 21 21',
  filter:'M3 6h18M6 12h12M9 18h6', check:'M5 12l5 5 9-10',
  eye:'M2 12Q12-3 22 12 12 27 2 12Z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  hide:'M4 4l16 16 M9 6q7-2 13 6l-3 4M5 8l-3 4q5 8 13 6',
  power:'M12 2v10M7 5a9 9 0 1 0 10 0',
  doc:'M5 3h10l4 4v14H5ZM14 3v5h5M9 12h6m-6 4h4',
  grid:'M4 4h6v6H4ZM14 4h6v6h-6ZM4 14h6v6H4ZM14 14h6v6h-6Z',
  chat:'M4 4h16v13H9l-5 4ZM8 9h8m-8 4h5',
  addchat:'M4 4h16v13H9l-5 4ZM9 10h6m-3-3v6',
  pen:'M4 16 16 4l4 4L8 20l-5 1ZM13 7l4 4',
  adddoc:'M5 3h10l4 4v14H5ZM9 13h6m-3-3v6',
  box:'M3 4h18v5H3Zm2 5v11h14V9m-9 4h4',
  code:'M7 7l-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  remove:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  diff:'M6 3a3 3 0 1 0 0 6 3 3 0 1 0 0-6ZM18 15a3 3 0 1 0 0 6 3 3 0 1 0 0-6ZM6 9v11m12-5V7h-6m3-3-3 3 3 3',
  copy:'M9 9h12v12H9ZM5 15H3V3h12v2',
  warn:'M12 3 2 21h20ZM12 10v4m0 3v.1'
}
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>'
function btn(id,key,image,attr='') {
  return '<button id="'+id+'" '+attr+'>'+icon(image)+esc(t(key))+'</button>'
}
const roster=['search_docs','read_page','list_spaces','list_comments','add_comment','edit_page','create_page','archive_page','export_pdf']

function sample() {
  return {version:1,sample:true,server:'atlas_docs',tools:roster,current:{disabled_tools:['archive_page','export_pdf']},active:0,
    modes:[
      {name:'Research',label:'research',edits:{hide:['add_comment','edit_page','create_page'],show:['export_pdf']}},
      {name:'Writing',label:'writing',edits:{hide:['list_spaces'],show:['export_pdf']}},
      {name:'Review',label:'reviewing',edits:{hide:['edit_page','create_page','list_spaces']}}
    ]}
}
let book=sample(), from=-1, dirty=false, only=false, approved=false, timer
const active=()=>book.modes[book.active]
const base=()=>({server:book.server,tools:book.tools,current:book.current})
const calc=(mode=active())=>Parasol.evaluate(base(),mode.edits)
const name=mode=>mode.label && mode.name===labels.en[mode.label]?t(mode.label):mode.name
const source=()=>book.modes[from]
const choice=()=>source()?Parasol.between(base(),source().edits,active().edits):calc()
const keep=()=>!dirty || confirm(t('replace'))
function status(message=''){
  clearTimeout(timer)
  $('status').textContent=message
  if(message) timer=setTimeout(()=>$('status').textContent='',5500)
}
function replace(next,isDirty=false){
  if(!keep()) return false
  book=next
  from=-1
  dirty=isDirty
  only=false
  $('search').value=''
  $('grid').scrollTo(0,0)
  redraw()
  return true
}
function commit(next) {
  try {Parasol.checkBook(next)} catch(e) {status(Parasol.explain(e,lang));return}
  book=next
  dirty=true
  redraw()
}
function setText() {
  document.documentElement.lang=lang
  document.title='LXToolParasol · '+t('title')
  $('skip').textContent=t('jump')
  for(const k of ['title','desc','brand']) $(k).textContent=t(k)
  for(const k of ['sample','open','save','new','help','offline','changes']) {
    $(k).innerHTML=icon(k==='new'?'plus':k==='changes'?'filter':k)+t(k)
  }
  for(const id of ['en','zh']) $(id).setAttribute('aria-pressed',String((id==='en')===(lang==='en')))
  $('lens').innerHTML=icon('search')
  $('search').placeholder=t('search')
  $('search').setAttribute('aria-label',t('search'))
}
function toggle(id,on,label,disabled=false){
  return '<button role="switch" id="'+id+'" aria-label="'+esc(label)+'" aria-checked="'+on+'" '+
    (disabled?'disabled':'')+'><span>'+icon(on?'check':'minus')+'</span></button>'
}
function renderGrid(){
  const results=book.modes.map(m=>calc(m))
  const r=choice(), before=results[book.active].before
  const q=$('search').value.toLowerCase().trim()
  const start=$('grid').scrollLeft, top=$('grid').scrollTop
  const cells=(fn,tag='td')=>results.map((v,i)=>'<'+tag+(tag==='th'?' scope="col"':'')+
    (book.active===i?' class="chosen"':'')+'>'+fn(v,i)+'</'+tag+'>').join('')
  const state=on=>'<span class="state '+(on?'yes':'')+'">'+icon(on?'eye':'hide')+t(on?'visible':'hidden')+'</span>'
  const head=cells((v,i)=>'<button id="mode-'+i+'" aria-pressed="'+(i===book.active)+'">'+
    esc(name(book.modes[i]))+'</button>','th')
  const gates=cells((v,i)=>toggle('gate-'+i,v.policy.enabled!==false,name(book.modes[i])+' · '+t('gate')))
  const glyphs=['search','doc','grid','chat','addchat','pen','adddoc','box','save']
  let rows=''
  book.tools.forEach((x,j)=>{
    const is=before.visible.includes(x)
    if(!x.toLowerCase().includes(q) || (only && r.before.visible.includes(x)===r.visible.includes(x))) return
    const glyph=glyphs[roster.indexOf(x)] || 'code'
    const conflict=before.issues.overlap.includes(x)
    rows+='<tr><th scope="row"><div>'+icon(glyph)+'<code>'+esc(x)+'</code>'+
      (conflict?'<span class="attention" role="img" aria-label="'+t('issue')+'" title="'+t('issue')+'">'+icon('warn')+'</span>':'')+
      '</div></th><td>'+state(is)+'</td>'+cells((v,i)=>
        toggle('toggle-'+i+'-'+j,v.visible.includes(x),name(book.modes[i])+' · '+x,v.policy.enabled===false))+'</tr>'
  })
  $('grid').innerHTML='<table aria-label="'+t('title')+'"><thead><tr><th scope="col">'+t('tool')+'</th><th scope="col">'+
    t('current')+'</th>'+head+'</tr></thead><tbody><tr class="gate"><th scope="row"><div>'+icon('power')+t('gate')+
    '</div></th><td>'+state(book.current.enabled!==false)+'</td>'+gates+'</tr>'+rows+'</tbody></table>'+
    (!rows?'<p id="empty">'+t('none')+'</p>':'')
  $('grid').scrollLeft=start
  $('grid').scrollTop=top
  $('changes').setAttribute('aria-pressed',String(only))
}
function warnings(issues){
  return ['overlap','unknown'].map(k=>issues[k].length?'<p>'+icon('warn')+t(k==='overlap'?'issue':'unknown')+
    ' · <code>'+esc(issues[k].join(', '))+'</code></p>':'').join('')
}
function renderReview(){
  const r=choice()
  const n=book.tools.length,shown=r.changes.shown,hidden=r.changes.hidden
  const changes=[...shown,...hidden].map(x=>{
    const add=shown.includes(x)
    return '<li class="'+(add?'gain':'loss')+'">'+icon(add?'plus':'minus')+'<code>'+esc(x)+'</code><span>'+
      t(add?'shown':'removed')+'</span></li>'
  }).join('')
  const bars=book.tools.map(x=>'<i class="'+(r.visible.includes(x)?'lit':'')+'"></i>').join('')
  $('review').innerHTML='<div class="summary"><div class="line">'+icon('diff')+'<h2 id="reviewTitle">'+t('review')+
    '</h2><span class="spacer"></span><span class="modeTag">'+esc(name(active()))+'</span></div>'+
    '<label class="baseline">'+t('from')+'<select id="from"><option value="-1">'+t('current')+'</option>'+
    book.modes.map((m,i)=>i===book.active?'':'<option value="'+i+'" '+(i===from?'selected':'')+'>'+esc(name(m))+'</option>').join('')+'</select></label>'+
    '<div class="meter"><strong>'+r.visible.length+'</strong> / '+n+' '+t('count')+
    '<span class="spacer"></span><b class="gain">+'+shown.length+'</b><b class="loss">−'+hidden.length+'</b></div>'+
    '<div class="bars'+(n>60?' dense':'')+'" aria-hidden="true">'+bars+'</div></div>'+
    '<div class="body">'+(r.policy.enabled===false?'<p class="pause">'+t('off')+'</p>':'')+
    '<div id="issues">'+warnings(r.issues)+'</div>'+
    (changes?'<ul>'+changes+'</ul>':'<p class="neutral">'+t(r.snippet?'same':'nochange')+'</p>')+
    '<div class="line sub"><h3>'+t('snippet')+'</h3><span class="spacer"></span>'+btn('detail','detail','code')+'</div>'+
    '<pre id="snippet" tabindex="0" dir="ltr">'+esc(r.snippet||t('clean'))+'</pre>'+
    '<div class="guidance">'+t('inside')+' <code>[mcp_servers.'+esc(book.server)+']</code>'+ (lang==='en'?'. ':'。')+t('warning')+'</div>'+
    '<label class="approve"><input type="checkbox" id="approved" '+(r.snippet?'':'disabled ')+(approved?'checked':'')+'>'+
    t('approve')+'</label>'+btn('copy','copy','copy','class="primary" '+(approved?'':'disabled'))+
    '<p class="foot">'+t('reviewHint')+'</p></div>'
}
function redraw(invalidate=true){
  if(from===book.active) from=-1
  const focus=document.activeElement?.id
  if(invalidate) {approved=false;status()}
  setText()
  $('serverLabel').innerHTML='<span class="rack">'+icon('server')+'</span><strong>'+esc(book.server)+'</strong>'+
    (book.sample?'<span class="demo">'+t('demo')+'</span>':'')+(dirty?'<span class="dirty">'+t('dirty')+'</span>':'')
  renderGrid()
  $('modeActions').innerHTML=btn('add','add','plus',book.modes.length>=4?'disabled':'')+
    '<div class="spacer"></div>'+btn('rename','rename','pen')+btn('reset','reset','sample')+
    btn('remove','remove','remove',book.modes.length===1?'disabled':'')
  renderReview()
  if(focus && $(focus) && document.activeElement!==$(focus)) $(focus).focus({preventScroll:true})
}
function edit(id){
  const [kind,idx,j]=id.split('-')
  const next=structuredClone(book)
  next.active=Number(idx)
  if(kind==='mode'){book.active=next.active;redraw();return}
  const mode=next.modes[idx], r=calc(mode), edits=mode.edits
  if(kind==='gate') edits.enabled=r.policy.enabled===false
  else {
    const x=book.tools[j], want=!r.eligible.includes(x)
    for(const k of ['show','hide']) edits[k]=(edits[k]||[]).filter(a=>a!==x)
    if(want!==r.before.eligible.includes(x)) edits[want?'show':'hide'].push(x)
  }
  commit(next)
}

function settings(p) {
  return '<pre>'+esc(Object.entries(p).map(([k,v])=>k+' = '+Parasol.format(v)).join('\n') || t('defaultRules'))+'</pre>'
}
const dialog=$('dialog')
function modal(type){
  const isNew=type==='new', adding=type==='add'
  const r=choice()
  let body='',action=''
  if(isNew){
    body='<p>'+t('limit')+'</p><label>'+t('server')+'<input id="server" placeholder="atlas_docs" autocomplete="off"></label>'+
      '<label>'+t('roster')+'<textarea spellcheck="false" id="roster" rows="5" placeholder="read_page&#10;edit_page"></textarea></label>'+
      '<label>'+t('fields')+'<textarea id="fields" spellcheck="false" rows="4" placeholder=\'enabled = true&#10;disabled_tools = ["edit_page"]\'></textarea></label>'+
      '<p>'+t('syntax')+'</p>'
    action=btn('load','load','check','class="primary"')
  } else if(type==='detail') {
    body='<code>[mcp_servers.'+esc(book.server)+']</code><h3>'+(source()?esc(name(source())):t('current'))+'</h3>'+settings(source()?calc(source()).policy:book.current)+warnings(r.before.issues)+
      '<h3>'+esc(name(active()))+'</h3>'+settings(r.policy)+warnings(r.issues)+'<p>'+t('help2')+'</p>'
  } else if(type==='help') body=[1,2,3,4,5].map(i=>'<p>'+t('help'+i)+'</p>').join('')
  else {
    body='<label>'+t('name')+'<input id="modeName" maxlength="32" autocomplete="off" value="'+
      (adding?'':esc(name(active())))+'"></label>'
    if(adding) body+='<label>'+t('clone')+'<select id="clone"><option value="-1">'+t('current')+'</option>'+
      book.modes.map((m,i)=>'<option value="'+i+'">'+esc(name(m))+'</option>').join('')+'</select></label>'
    action=btn('applyName','apply','check','class="primary"')
  }
  dialog.innerHTML='<div class="line"><h2 id="dialogTitle">'+t(type)+'</h2><div class="spacer"></div>'+
    '<button id="close" aria-label="'+t('close')+'">'+icon('close')+'</button></div>'+body+
    '<p id="problem" role="alert"></p>'+(action?'<div class="actions">'+btn('cancel','cancel','close')+action+'</div>':'')
  dialog.showModal()
  if(isNew) $('server').focus()
  else if($('modeName')) $('modeName').select()
}
function apply(id) {
  try {
    if(id==='load') {
      const server=$('server').value.trim()
      const current=Parasol.parseFields($('fields').value,server)
      const text=$('roster').value.trim()
      const tools=text.split(/\r?\n/).flatMap(x=>x.split(',')).map(x=>x.trim())
      const data={version:1,server,current,tools,modes:[{name:labels.en.default,label:'default',edits:{}}],active:0}
      if(!replace(Parasol.checkBook(data),true)) return
    } else {
      const next=structuredClone(book)
      const value=$('modeName').value.trim()
      if($('clone')){
        const source=next.modes[$('clone').value]
        next.active=next.modes.push({name:value,edits:structuredClone(source?.edits||{})})-1
      } else {
        next.modes[next.active].name=value
        delete next.modes[next.active].label
      }
      commit(Parasol.checkBook(next))
    }
    dialog.close()
  } catch(e) {$('problem').textContent=Parasol.explain(e,lang)}
}
async function openFile() {
  const file=$('file').files[0]
  if(!file) return
  $('file').value=''
  status(t('busy'))
  try {
    if(file.size>262144) throw new Error()
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
    const next=Parasol.checkBook(Parasol.parseJSON(text))
    if(replace(next)) status(t('opened'))
    else status()
  } catch(e){status(e.reason?Parasol.explain(e,lang):t('loadError'))}
}
function save() {
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([JSON.stringify(book)],{type:'application/json'}))
  link.download='LXToolParasol-'+book.server+'.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  dirty=false
  redraw(false)
  status(t('saved'))
}
async function copy() {
  const text=choice().snippet
  if(!approved || !text) return
  try {
    await navigator.clipboard.writeText(text)
    status(t('copied'))
  } catch {
    const selection=getSelection()
    const range=document.createRange()
    range.selectNodeContents($('snippet'))
    selection.removeAllRanges()
    selection.addRange(range)
    status(t('manual'))
  }
}
$('search').oninput=()=>{$('grid').scrollTop=0;renderGrid()}
$('file').onchange=openFile
$('review').onchange=e=>{
  if(e.target.id==='from') {from=Number(e.target.value);redraw()}
  if(e.target.id==='approved') {
    approved=e.target.checked
    $('copy').disabled=!approved
  }
}
document.addEventListener('click',e=>{
  const id=e.target.closest('button')?.id
  if(!id) return
  if(id==='zh'||id==='en'){
    lang=id==='zh'?'zh-CN':'en'
    status()
    redraw(false)
    try{localStorage.setItem(pref,lang)}catch{status(t('storage'))}
  } else if(id==='sample') replace(sample())
  else if(id==='changes') {only=!only;renderGrid()}
  else if(id==='open') $('file').click()
  else if(id==='save') save()
  else if(id==='copy') copy()
  else if(['new','help','detail','add','rename'].includes(id)) modal(id)
  else if(id==='load'||id==='applyName') apply(id)
  else if(id==='cancel'||id==='close') dialog.close()
  else if(id==='reset' && confirm(t('restore'))){
    const next=structuredClone(book)
    next.modes[next.active].edits={}
    commit(next)
  } else if(id==='remove' && confirm(t('drop'))){
    const next=structuredClone(book)
    if(from>next.active) from--
    next.modes.splice(next.active,1)
    next.active=Math.min(next.active,next.modes.length-1)
    commit(next)
  } else if(/^(gate|toggle|mode)-/.test(id)) edit(id)
})
window.addEventListener('beforeunload',e=>{
  if(dirty){e.preventDefault();e.returnValue=true}
})
window.addEventListener('storage',e=>{
  if(e.key===pref) {lang=e.newValue==='zh-CN'?'zh-CN':'en';redraw(false)}
})
redraw()
