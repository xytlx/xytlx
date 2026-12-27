'use strict'
const $=id=>document.getElementById(id)
const bind=(id,fn)=>$(id).addEventListener('click',fn)
const node=(tag,cls='',text='')=>{
  const el=document.createElement(tag)
  el.className=cls
  el.textContent=text
  return el
}
function icon(key) {
  const ns='http://www.w3.org/2000/svg'
  const svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path')
  svg.setAttribute('viewBox','0 0 24 24')
  svg.setAttribute('aria-hidden','true')
  svg.setAttribute('class','ic')
  p.setAttribute('d',icons[key])
  svg.append(p)
  return svg
}
const pretty=x=>JSON.stringify(x,null,2)
const example={
  type:'object',
  properties:{
    name:{type:'string',minLength:2,maxLength:40},
    family:{type:'string'},
    care:{type:'object',properties:{
      light:{type:'string',enum:['low','medium','bright']},
      days:{type:'integer',minimum:1,maximum:21}
    },required:['light','days'],additionalProperties:false},
    pet_safe:{type:'boolean'},
    zone:{type:['integer','null'],minimum:1,maximum:13}
  },
  required:['name','family','care','pet_safe'],
  additionalProperties:false
}
const plant=(name,family,light,days,safe,zone)=>pretty({name,family,care:{light,days},pet_safe:safe,zone})
const examples=[
  plant('Monstera','Araceae','bright',8,false,11),
  plant('Calathea','Marantaceae','shade','7',true,10),
  plant('Pilea','Urticaceae','medium',6,true,null),
  plant('Peperomia','Piperaceae','medium',28,true,11),
  plant('Maranta','Marantaceae','low',5,true,12),
  plant('Alocasia','Araceae','bright',9,undefined,10)
]
const pref='LXSyntaxMyrtle.language'
let lang='en'
try { if(localStorage.getItem(pref)==='zh-CN') lang='zh-CN' } catch {}
const w=k=>words[lang][k]
const num=n=>String(n).padStart(2,'0')
const label=n=>w('reply')+' '+num(n)
const ask=k=>window.confirm(w(k))
const show=(id,state)=>$(id).hidden=!state
let schemaText=pretty(example), schema=example, rows=[], originals=[], result, selected=0
let focusPath='',filter='all',origin='demo',editing=false,dirty=false,modal='',initialDraft='',busy=false
function reportFor(s,texts) {
  if(!texts.length) {Myrtle.compile(s,lang);return {total:0,passed:0,failed:0,results:[]}}
  return Myrtle.audit(s,texts,lang)
}
const current=()=>result.results[selected]
const source=()=>rows[selected]
const dirtyEdit=()=>editing&&$('editor').value!==source()
function exitEdit(){
  if(dirtyEdit()&&!ask('discardDraft')) return false
  if(editing){editing=false;draw()}
  return true
}
function reset(){
  rows=examples.slice()
  originals=examples.slice()
  schemaText=pretty(example)
  schema=example
  origin='demo'
  dirty=false
  selected=1
  filter='all'
  result=reportFor(schema,rows)
  focusPath=current().issues[0].path
  draw()
}
function selection(i){
  selected=i
  focusPath=current()?.issues[0]?.path||''
}
function notify(key){
  notify.key=key
  $('notice').textContent=w(key)
  clearTimeout(notify.timer)
  notify.timer=setTimeout(()=>{$('notice').textContent=''},2700)
}
function translate(){
  document.documentElement.lang=lang
  document.title='LXSyntaxMyrtle · '+w('title')
  document.querySelectorAll('[data-word]').forEach(el=>el.textContent=w(el.dataset.word))
  for(const id of ['en','zh']) $(id).setAttribute('aria-pressed',String(lang===(id==='en'?'en':'zh-CN')))
  $('rail').setAttribute('aria-label',w('all'))
  $('editor').setAttribute('aria-label',w('edit'))
  $('source').setAttribute('aria-label',w('reply'))
}
function switchTo(value,save=true){
  const positions=['rail','tree','source','editor'].map(k=>[$(k),$(k).scrollTop,$(k).scrollLeft])
  lang=value
  translate()
  if($('notice').textContent)$('notice').textContent=w(notify.key)
  if($('warning').textContent&&editing) {
    const projected=rows.slice()
    projected[selected]=$('editor').value
    try {reportFor(schema,projected);$('warning').textContent=''}
    catch(e){$('warning').textContent=e.message}
  }
  result=reportFor(schema,rows)
  draw()
  if($('panel').open) setModalText()
  for(const [el,y,x] of positions) el.scrollTo(x,y)
  if(save) try {localStorage.setItem(pref,lang)} catch {notify('store')}
}
bind('en',()=>switchTo('en'))
bind('zh',()=>switchTo('zh-CN'))
window.addEventListener('storage',e=>{if(e.key===pref)switchTo(e.newValue==='zh-CN'?'zh-CN':'en',false)})
function visible(){
  return result.results.filter(r=>filter==='all'||r.valid===(filter==='passed'))
}
for(const id of ['all','passed','failed']) bind(id,()=>{
  if(!exitEdit())return
  filter=id
  if(!visible().some(r=>r.index===selected+1))selection((visible()[0]?.index||0)-1)
  draw()
})
function drawRail(){
  $('origin').textContent=w(origin)
  for(const id of ['all','passed','failed']){
    $(id).querySelector('span').textContent=w(id)+'  '+(id==='all'?result.total:result[id])
    $(id).setAttribute('aria-pressed',String(id===filter))
  }
  const rail=$('rail')
  const scroll=rail.scrollLeft
  rail.replaceChildren()
  const entries=visible()
  if(!entries.length) rail.append(node('p','emptytext',w(rows.length?'emptyFilter':'empty')))
  for(const r of entries) {
    const i=r.index-1
    let name=label(r.index)
    if(!r.issues.some(x=>x.rule==='json')){
      const obj=JSON.parse(rows[i])
      if(Myrtle.object(obj)){
        const candidate=[obj.name,obj.title,obj.route,obj.id].find(v=>typeof v==='string'&&v.trim())
        if(candidate) name=candidate.slice(0,100)
      }
    }
    const button=node('button','sample '+(r.valid?'pass':'fail'))
    const status=w(r.valid?'passed':'failed')
    button.setAttribute('aria-pressed',String(i===selected))
    button.title=label(r.index)+' · '+name+' · '+status
    button.setAttribute('aria-label',button.title)
    button.dataset.index=i
    button.append(node('span','num',num(r.index)),node('span','name',name),icon(r.valid?'good':'bad'))
    button.onclick=()=>{
      if(!exitEdit())return
      selection(i)
      draw()
      rail.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true})
    }
    rail.append(button)
  }
  rail.scrollLeft=scroll
  const active=rail.querySelector('[aria-pressed="true"]')
  if(active) {
    const a=active.getBoundingClientRect(),b=rail.getBoundingClientRect()
    if(a.left<b.left)rail.scrollLeft-=b.left-a.left+5
    if(a.right>b.right)rail.scrollLeft+=a.right-b.right+5
  }
  $('clear').disabled=!rows.length
}

function detail(s){
  if(s.enum)return s.enum.map(x=>typeof x==='string'?x:JSON.stringify(x)).join(' · ')
  for(const [lo,hi,suffix] of [['minLength','maxLength',' '+w('chars')],['minItems','maxItems',' '+w('items')],
    ['minimum','maximum',''],['minProperties','maxProperties','']]){
    if(lo in s||hi in s) return ((lo in s&&hi in s)?s[lo]+' – '+s[hi]:lo in s?'≥ '+s[lo]:'≤ '+s[hi])+suffix
  }
  const exclusive=[]
  if('exclusiveMinimum' in s) exclusive.push('> '+s.exclusiveMinimum)
  if('exclusiveMaximum' in s) exclusive.push('< '+s.exclusiveMaximum)
  return exclusive.join(' · ')
}
function drawTree(){
  const tree=$('tree')
  tree.replaceChildren()
  const problems=current()?.issues||[]
  let count=0
  function branch(s,key,p,level,required){
    if(++count>300)return
    const types=[s.type||w('any')].flat()
    const btn=node('button','field')
    btn.style.setProperty('--level',Math.min(level,7))
    btn.dataset.path=p
    const match=problems.some(i=>i.path===p)
    if(match)btn.classList.add('mismatch')
    if(p===focusPath&&current()&&!editing)btn.classList.add('focused')
    const glyph={string:'Aa',object:'{ }',array:'[ ]',boolean:'◐',number:'#',integer:'#',null:'∅'}
    const mark=node('span','glyph',Object.hasOwn(glyph,types[0])?glyph[types[0]]:'·')
    mark.setAttribute('aria-hidden','true')
    const name=node('span','key',key===''?'""':key)
    if(required) name.append(node('span','star',' *'))
    const hints=detail(s)
    const meta=node('span','constraint',hints)
    btn.title=[p||w('root'),types.join(' | '),hints,required?w('required'):''].filter(Boolean).join(' · ')
    btn.setAttribute('aria-label',btn.title)
    btn.append(mark,name,node('span','type',types.join(' | ')),meta)
    if(match)btn.append(icon('bad'))
    btn.disabled=editing||!current()
    btn.onclick=()=>focusField(p)
    tree.append(btn)
    const properties=s.properties||{}
    for(const [field,sub] of Object.entries(properties)) {
      branch(sub,field,Myrtle.pointer(p,field),level+1,s.required?.includes(field))
    }
    for(const field of s.required||[])if(!Object.hasOwn(properties,field))
      branch({},field,Myrtle.pointer(p,field),level+1,true)
    if(s.items) {
      const active=focusPath.startsWith(p+'/')?focusPath:problems.find(i=>i.path.startsWith(p+'/'))?.path
      const first=active?.split('/')[p.split('/').length]||'0'
      branch(s.items,'['+first+']',Myrtle.pointer(p,first),level+1,false)
    }
  }
  branch(schema,w('root'),'',0,false)
  if(count>300)tree.append(node('p','',w('preview')))
  $('extras').textContent=schema.additionalProperties===false?w('noExtra'):w('extra')
  const el=tree.querySelector('.focused')
  if(el)tree.scrollTop=Math.max(0,el.offsetTop-tree.clientHeight/2)
}
function colorCode(text,el) {
  const re=/"(?:\\.|[^"\\])*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null/g
  let from=0
  for(const m of text.matchAll(re)) {
    el.append(text.slice(from,m.index))
    from=m.index+m[0].length
    const c=m[0][0]==='"'?(/^\s*:/.test(text.slice(from))?'prop':'str'):/[tf n]/.test(m[0][0])?'bool':'number'
    el.append(node('span',c,m[0]))
  }
  el.append(text.slice(from))
}
function drawCode(){
  const r=current(),box=$('source')
  box.replaceChildren()
  $('reply').textContent=r?label(r.index)+(source()!==originals[selected]?' · '+w('edited'):''):w('reply')
  $('pointer').textContent=''
  $('line').textContent=''
  show('source',!editing)
  show('editor',editing)
  show('editTools',editing)
  show('viewTools',!editing)
  show('restore',!!r&&source()!==originals[selected])
  $('edit').disabled=!r
  if(!r){box.append(node('p','emptytext',w(rows.length?'emptyFilter':'empty')));return}
  if(editing){$('pointer').textContent=w('editTip');return}
  const raw=source(),lines=raw.split(/\r\n?|\n/)
  let position=r.issues.find(x=>x.path===focusPath)
  if(!position&&!r.issues.some(x=>x.rule==='json'))position=Myrtle.parse(raw,lang).spans.get(focusPath)
  $('pointer').textContent=focusPath||w('root')
  $('pointer').title=$('pointer').textContent
  $('line').textContent=position?w('line')+' '+position.line+' · '+w('column')+' '+position.column:'—'
  const target=(position?.line||1)-1
  const start=Math.max(0,target-250),end=Math.min(lines.length,start+500)
  if(start)box.append(node('div','long',w('long')))
  for(let j=start;j<end;j++){
    const problem=position?.rule&&j===target?position:r.issues.find(x=>x.line===j+1)
    const line=node('div','codeLine'+(problem?' warm':'')+(target===j&&position?' pointed':''))
    const code=node('code')
    const render=s=>s.length<3000?colorCode(s,code):code.append(s)
    if(j===target && position?.rule && position.rule!=='required' && position.start<position.end) {
      const a=position.column-1,b=Math.min(lines[j].length,a+position.end-position.start)
      render(lines[j].slice(0,a))
      code.append(node('mark','',lines[j].slice(a,b)))
      render(lines[j].slice(b))
    } else render(lines[j])
    const no=node('span','lineno',String(j+1))
    no.setAttribute('aria-hidden','true')
    line.append(no,code)
    if(problem)line.append(node('span','tag',problem.rule))
    box.append(line)
  }
  if(end<lines.length)box.append(node('div','long',w('long')))
  const hit=box.querySelector('.pointed')
  box.scrollTop=hit?Math.max(0,hit.offsetTop-box.clientHeight/2):0
  box.scrollLeft=position&&position.column>55?Math.max(0,position.column*8-box.clientWidth/2):0
}

function drawFindings(){
  const r=current(), issues=$('issues')
  $('verdict').replaceChildren()
  $('tip').textContent=''
  issues.replaceChildren()
  show('review',!!r&&!editing)
  if(!r||editing)return
  const n=r.issues.length
  $('verdict').append(icon(n?'bad':'good'),node('span','',n?
    label(r.index)+' · '+n+' '+w(n===1?'issue':'issues'):w('success')))
  $('verdict').className=n?'fail':'pass'
  $('tip').textContent=w(n?'tip':'successNote')
  for(const [idx,item] of r.issues.entries()){
    const row=node('button','finding')
    row.dataset.path=item.path
    row.setAttribute('aria-pressed',String(item.path===focusPath))
    row.append(node('span','index',num(idx+1)),node('code','path',item.path||w('root')),
      node('strong','',item.message),node('span','compare',w('expect')+'  '+item.expected),
      node('span','compare received',w('actual')+'  '+item.actual),icon('right'))
    row.onclick=()=>focusField(item.path)
    issues.append(row)
  }
}
function focusField(p){
  focusPath=p
  drawCode()
  const refocus=$('tree').contains(document.activeElement)
  drawTree()
  if(refocus)$('tree').querySelector('.focused')?.focus({preventScroll:true})
  for(const el of $('issues').children)el.setAttribute('aria-pressed',String(el.dataset.path===p))
  const field=$('tree').querySelector('.focused')
  if(field)$('tree').scrollTop=Math.max(0,field.offsetTop-$('tree').clientHeight/2)
}
function draw(){
  $('warning').textContent=''
  drawRail()
  drawTree()
  drawCode()
  drawFindings()
}
function protect(){return !dirty||ask('discard')}
bind('sample',()=>{if(exitEdit()&&protect())reset()})
bind('clear',()=>{
  if(!exitEdit()||!ask('clearConfirm'))return
  rows=[]
  originals=[]
  origin='blank'
  filter='all'
  result=reportFor(schema,rows)
  selection(-1)
  draw()
})
bind('edit',()=>{
  const pos=current().issues.find(x=>x.path===focusPath)
  editing=true
  const editor=$('editor')
  editor.value=source()
  draw()
  editor.focus()
  if(pos) {
    const index=n=>source().slice(0,n).replace(/\r\n/g,'\n').length
    editor.setSelectionRange(index(pos.start),index(pos.end))
    editor.scrollTop=Math.max(0,(pos.line-4)*26)
  }
})
bind('cancelEdit',()=>{if(exitEdit())$('edit').focus()})
function updateRow(text) {
  const next=rows.slice()
  next[selected]=text
  const checked=reportFor(schema,next)
  rows=next
  result=checked
  filter='all'
  dirty=true
  editing=false
  selection(selected)
  draw()
  $('edit').focus({preventScroll:true})
  notify('saved')
}
function delayCheck(button,area,action){
  if(busy)return
  busy=true
  button.setAttribute('aria-busy','true')
  const parent=button.closest('dialog')||document.querySelector('main')
  const active=document.activeElement
  parent.inert=true
  area.textContent=w('waiting')
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    area.textContent=''
    try{action()}catch(e){area.textContent=e.message}
    finally {
      busy=false
      parent.inert=false
      if(parent.contains(active)&&active.getClientRects().length)active.focus({preventScroll:true})
      else if(button.id==='recheck')$('edit').focus({preventScroll:true})
      button.removeAttribute('aria-busy')
    }
  }))
}
bind('recheck',()=>delayCheck($('recheck'),$('warning'),()=>updateRow($('editor').value)))
bind('restore',()=>{
  if(!ask('restoreConfirm'))return
  try{updateRow(originals[selected])}catch(e){$('warning').textContent=e.message}
})

function setModalText(){
  $('modalTitle').textContent=w(modal)
  $('guide').textContent=w(modal==='load'?'guideLoad':'guideSchema')
  $('draft').setAttribute('aria-label',w(modal))
  $('file').setAttribute('aria-label',w('choose'))
  $('instructions').replaceChildren()
  for(let i=1;i<=4;i++){
    $('instructions').append(node('h3','',w('guide'+i)),node('p','',w('body'+i)))
    if(i===3)$('instructions').append(node('code','',
      'type, properties, required, additionalProperties (boolean), items, enum, minLength, maxLength, minItems, maxItems, minProperties, maxProperties, minimum, maximum, exclusiveMinimum, exclusiveMaximum, title, description, $schema (2020-12)'))
  }
}
function openModal(kind){
  if(busy)return
  if(kind!=='help'&&!exitEdit())return
  modal=kind
  const form=kind==='load'||kind==='schema'
  setModalText()
  show('form',form)
  show('options',kind==='load')
  show('downloads',kind==='export')
  show('instructions',kind==='help')
  $('feedback').textContent=''
  $('error').textContent=''
  $('filename').textContent=''
  $('file').value=''
  $('format').value='array'
  $('operation').value='replace'
  $('good').disabled=!result.passed
  $('bad').disabled=!result.failed
  $('report').disabled=!result.total
  initialDraft=kind==='schema'?schemaText:''
  $('draft').value=initialDraft
  $('panel').showModal()
  if(form)$('draft').focus()
}
for(const k of ['schema','help','load','export'])bind(k,()=>openModal(k))
function closeModal(){
  if(busy)return
  if($('draft').value!==initialDraft&&!ask('discardDraft'))return
  $('panel').close()
}
bind('cancel',closeModal)
bind('close',closeModal)
$('panel').addEventListener('cancel',e=>{e.preventDefault();closeModal()})
bind('choose',()=>$('file').click())
$('file').addEventListener('change',async()=>{
  const file=$('file').files[0]
  if(!file||busy)return
  $('file').value=''
  if($('draft').value!==initialDraft&&!ask('discardDraft'))return
  busy=true
  $('error').textContent=w('busy')
  try{
    if(file.size>2097152)throw Error()
    const raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
    if(raw.length>(modal==='schema'?32768:524288))throw Error()
    $('filename').textContent=file.name
    $('draft').value=raw
    if(modal==='load'&&/\.(jsonl|ndjson)$/i.test(file.name))$('format').value='jsonl'
    $('error').textContent=''
  }catch{$('error').textContent=w('readError')}
  finally{busy=false}
})
bind('apply',()=>delayCheck($('apply'),$('error'),()=>{
  const text=$('draft').value
  if(modal==='schema'){
    const candidate=Myrtle.parse(text,lang,32768).value
    result=reportFor(candidate,rows)
    schema=candidate
    schemaText=text
    dirty=true
    filter='all'
    selection(selected<0?0:selected)
  }else{
    const items=Myrtle.batch(text,$('format').value,lang)
    const append=$('operation').value==='append'&&rows.length>0
    const next=append?rows.concat(items):items
    const checked=reportFor(schema,next)
    if(!append&&rows.length&&origin!=='demo'&&!protect())return
    if(!append&&origin==='demo'&&rows.some((s,i)=>s!==originals[i])&&!protect())return
    const first=append?rows.length:0
    originals=append?originals.concat(items):items.slice()
    rows=next
    result=checked
    origin=append&&origin!=='your'?'mixed':'your'
    dirty=true
    filter='all'
    selection(first)
  }
  $('panel').close()
  draw()
  notify('saved')
}))
function download(name,text) {
  const a=node('a')
  a.href=URL.createObjectURL(new Blob([text],{type:'application/json;charset=utf-8'}))
  a.download='Myrtle-'+name+'.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  $('feedback').textContent=w('download')+' · '+a.download
}
bind('rules',()=>download('schema',schemaText))
bind('report',()=>download('report',pretty({language:lang,source:w(origin),...result})))
bind('good',()=>download('passed','[\n'+rows.filter((_,i)=>result.results[i].valid).join(',\n')+'\n]'))
bind('bad',()=>download('review',pretty(result.results.filter(r=>!r.valid)
  .map(({index})=>({index,text:rows[index-1],original:originals[index-1]})))))
window.addEventListener('beforeunload',e=>{
  if(dirty||dirtyEdit()||($('panel').open&&$('draft').value!==initialDraft)){
    e.preventDefault()
    e.returnValue=true
  }
})
translate()
reset()
