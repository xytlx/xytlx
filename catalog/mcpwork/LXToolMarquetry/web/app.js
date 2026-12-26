'use strict'
const $=id=>document.getElementById(id)
const {convert,restore,restoreCall,parse,message}=Marquetry
const json=x=>{
  const pretty=JSON.stringify(x,null,2)
  return pretty.length>950000?JSON.stringify(x):pretty
}
function callJSON(result) {
  const {path,indices,call}=result
  return '{\n  "path": '+JSON.stringify(path)+',\n  "indices": '+JSON.stringify(indices)+',\n  "call": '+json(call).replaceAll('\n','\n  ')+'\n}'
}
const languageKey='LXToolMarquetry.lang'
let lang='en'
try {if(localStorage.getItem(languageKey)==='zh-CN') lang='zh-CN'} catch {}
const t=k=>messages[lang][k]
const mk=(tag,text,cls)=>{
  const el=document.createElement(tag)
  if(text!==undefined) el.textContent=text
  if(cls) el.className=cls
  return el
}
const paths={
  shield:'M12 2 21 6v6q-1 6-9 10-8-4-9-10V6z M8 12l3 3 5-6',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.3Q12 13 12 14M12 17v.2',
  tree:'M3 3h6v6H3z M15 9h6v5h-6zM15 17h6v5h-6zM6 9v10.5h9M6 11.5h9',
  convert:'M3 7h17l-4-4M21 17H4l4 4',call:'M8 5 2 12l6 7M16 5l6 7-6 7M14 3l-4 18',
  back:'M4 4v6h6M4 10a9 9 0 1 1 1 7M12 7v5l4 2',
  arrow:'M3 12h18m-7-7 7 7-7 7',braces:'M9 3Q5 3 6 8q1 4-4 4 5 0 4 4-1 5 3 5M15 3q4 0 3 5-1 4 4 4-5 0-4 4 1 5-3 5',
  sample:'M9 3h6m-5 0v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M8 15h8',
  open:'M3 20V5h7l2 3h8v4M3 20l3-8h16l-3 8z',
  format:'M3 5h18M8 10h13M8 15h9M3 20h18M3 10v5',
  copy:'M8 8h13v13H8zM4 16H3V3h13v1',down:'M12 3v12l-5-5m5 5 5-5M4 16v5h16v-5',
  note:'M12 3 22 21H2zM12 10v4m0 3v.3',
  link:'M9 15l6-6M7 12l-2 2a4 4 0 0 0 6 6l3-3M10 7l3-3a4 4 0 0 1 6 6l-2 2',
  ok:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M7 12l3.5 3.5 6-7',
  folder:'M2 6q0-2 2-2h5l3 3h8q2 0 2 2v10H2z',
  cut:'M4 4v16M20 4v16M9 8l-4 4 4 4M15 8l4 4-4 4',
  conflict:'M3 5h3q4 0 6 7t6 7h3l-3-3m3 3-3 3M3 19h3q2 0 4-3m4-8q2-3 4-3h3l-3-3m3 3-3 3',
  normalize:'M5 19h14M8 15l5-10h2l3 10M10 12h7',prefix:'M5 3v13q0 2 2 2h12l-4-4m4 4-4 4'
}
function icon(name,el=mk('i')) {
  el.setAttribute('aria-hidden','true')
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('viewBox','0 0 24 24')
  const p=document.createElementNS(svg.namespaceURI,'path')
  p.setAttribute('d',paths[name])
  svg.append(p)
  el.replaceChildren(svg)
  return el
}
document.querySelectorAll('[data-i]').forEach(el=>icon(el.dataset.i,el))
for(const id of ['source','target']) for(const value of ['responses','chat','mcp']) {
  const opt=mk('option')
  opt.value=value
  opt.dataset.t=value
  $(id).append(opt)
}
$('target').value='chat'
const modes=['convert','calls','reverse']
let mode='convert',bundle,selected=0,notice='sampleDone',kind='ok',ticket=0
const drafts={convert:'',calls:'',reverse:''}
const dirty=new Set()
const count=()=>bundle?.map.entries.length||0
function sample(source) {
  const fn=(name,description,key='star')=>({
    type:'function',name,description,parameters:{
      type:'object',properties:{[key]:{type:'string'}},required:[key],additionalProperties:false
    },strict:false
  })
  const atlas=[
    fn('find.star','Look up a star by name.'),
    fn('find star','Search by catalog ID.','catalogId'),
    fn('get_orbit','Read orbit parameters.')
  ]
  const charts=[fn('draw.map','Draw a constellation map.','region'),fn('export_png','Save a chart.','chartId')]
  const clock=fn('get_time','Read local solar time.','station')
  if(source==='responses') return [
    {type:'namespace',name:'atlas',tools:atlas},
    {type:'namespace',name:'charts',tools:[{type:'namespace',name:'night',tools:charts}]},clock
  ]
  const f=[...atlas,...charts,clock]
  if(source==='mcp') return {tools:f.map(x=>({name:x.name,description:x.description,inputSchema:x.parameters}))}
  return f.map(({type,...rest})=>({type,function:rest}))
}
function example() {
  const {map,definitions}=bundle
  const name=map.entries[selected].flat
  const tool=map.target==='mcp'?definitions.tools[selected]:definitions[selected]
  const schema=map.target==='mcp'?tool.inputSchema:(map.target==='chat'?tool.function:tool).parameters
  const key=Object.keys(schema.properties||{})[0]
  const args=key?{[key]:key==='catalogId'?'LUM-042':key==='star'?'Vega':'sample'}:{}
  if(map.target==='mcp') return {name,arguments:args}
  const body={name,arguments:JSON.stringify(args)}
  if(map.target==='chat') return {id:'demo_01',type:'function',function:body}
  return {type:'function_call',call_id:'demo_01',...body}
}
// Render only visible lines, keeping the native editor as the sole input.
function paint(el) {
  const box=el.parentElement, pre=box.querySelector('pre'), gutter=box.querySelector('.lines')
  const lines=el.value.split('\n'), first=Math.floor(el.scrollTop/22)
  const rows=lines.slice(first,first+Math.ceil(el.clientHeight/22)+2)
  const offset=first*22-el.scrollTop
  gutter.textContent=rows.map((_,i)=>first+i+1).join('\n')
  gutter.style.transform='translateY('+offset+'px)'
  gutter.style.minHeight=(el.clientHeight+22)+'px'
  pre.style.transform='translate('+(-el.scrollLeft)+'px,'+offset+'px)'
  pre.style.width='max-content'
  pre.style.height=gutter.style.height='max-content'
  const text=rows.join('\n')
  if(text.length>20000) {pre.textContent=text;return}
  const frag=document.createDocumentFragment()
  let start=0
  for(const m of text.matchAll(/"(?:[^"\\]|\\.)*"|true|false|null|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g)) {
    frag.append(text.slice(start,m.index))
    start=m.index+m[0].length
    frag.append(mk('span',m[0],m[0][0]!=='"'?'value':/^\s*:/.test(text.slice(start))?'key':'string'))
  }
  frag.append(text.slice(start))
  pre.replaceChildren(frag)
}
for(const id of ['input','output']) {
  const el=$(id)
  el.onscroll=()=>paint(el)
  new ResizeObserver(()=>paint(el)).observe(el)
}
function fill(id,text) {
  const el=$(id)
  el.value=text
  el.scrollTop=el.scrollLeft=0
  paint(el)
}
function feedback(key=notice,state=kind) {
  notice=key
  kind=state
  let text
  if(typeof key==='object') text=message(key,lang)
  else if(key==='selected'&&bundle) text=t(key)+' · '+bundle.map.entries[selected].flags.map(x=>message(x,lang)).join(' / ')
  else text=t(key).replace('{n}',count())
  $('status').dataset.kind=state
  $('status').replaceChildren(icon(state==='ok'?'ok':state==='error'?'note':'help'),mk('span',text))
}
function translate() {
  document.documentElement.lang=lang
  document.title='LXToolMarquetry · '+t('title')
  $('en').setAttribute('aria-pressed',lang==='en')
  $('zh').setAttribute('aria-pressed',lang==='zh-CN')
  document.querySelectorAll('[data-t]').forEach(el=>el.textContent=t(el.dataset.t))
  document.querySelectorAll('[data-label]').forEach(el=>{
    el.title=t(el.dataset.label)
    el.setAttribute('aria-label',el.title)
  })
  $('input').placeholder=t('start')
  $('output').placeholder=t('wait')
  $('saveMap').title=t('backup')
  $('run').title=t(mode)+' · Ctrl+Enter / ⌘+Enter'
  $('notes').querySelector('span').textContent=t('notes')
  for(const id of modes) $(id).setAttribute('aria-pressed',id===mode)
  $('run').querySelector('span').textContent=t(mode)
  icon({convert:'convert',calls:'call',reverse:'back'}[mode],$('run').querySelector('i'))
  $('sourceTitle').textContent=t({convert:'input',calls:'callIn',reverse:'defsIn'}[mode])
  $('targetTitle').textContent=t({convert:'output',calls:'callOut',reverse:'defsOut'}[mode])
  for(const id of ['source','target','limit']) $(id).disabled=mode!=='convert'
  refreshLabels()
  feedback()
}
function refreshLabels() {
  if(!bundle) return
  document.querySelectorAll('#pairs tr').forEach((row,i)=>{
    const e=bundle.map.entries[i]
    const main=e.flags.at(-1)
    const label=mk('span',undefined,main)
    label.append(icon(main==='same'?'ok':main),message(main,lang))
    row.lastChild.replaceChildren(label)
    row.title=e.path.join(' › ')+' → '+e.flat+' · '+e.flags.map(k=>message(k,lang)).join(' / ')
  })
}
function enable() {
  $('copy').disabled=$('saveResult').disabled=!$('output').value
  $('saveMap').disabled=!bundle
  $('notes').hidden=!bundle?.warnings.length
}
function mark() {
  document.querySelectorAll('.leaf,.pick').forEach(button=>{
    const on=Number(button.dataset.row)===selected
    button.setAttribute('aria-pressed',on)
    const row=button.closest('tr')
    if(row) row.dataset.on=on
  })
}
function select(idx,fromTree) {
  if(mode==='calls'&&dirty.has(mode)&&!confirm(t('discard'))) return
  selected=idx
  if(!dirty.has('calls')) drafts.calls=''
  mark()
  const dest=document.querySelector((fromTree?'.pick':'.leaf')+'[data-row="'+idx+'"]')
  for(let p=dest.parentElement;p;p=p.parentElement) if(p.tagName==='DETAILS') p.open=true
  dest.scrollIntoView({block:'nearest'})
  if(mode==='calls') {
    dirty.delete(mode)
    fill('input',json(example()))
    perform()
  } else feedback('selected','ok')
}
function renderMap() {
  $('tree').replaceChildren()
  $('pairs').replaceChildren()
  $('treeCount').textContent=$('count').textContent=count()
  $('empty').hidden=!!bundle
  enable()
  if(!bundle) return
  const groups=new Map()
  bundle.map.entries.forEach((e,i)=>{
    let parent=$('tree')
    for(let j=0;j<e.path.length-1;j++) {
      const key=e.indices.slice(0,j+1).join('/')
      if(!groups.has(key)) {
        const block=mk('details'), title=mk('summary'),content=mk('div')
        block.open=true
        title.append(icon('folder'),mk('span',e.path[j]))
        block.append(title,content)
        parent.append(block)
        groups.set(key,content)
      }
      parent=groups.get(key)
    }
    const name=e.path.at(-1),leaf=mk('button',undefined,'leaf')
    leaf.title=e.path.join(' › ')
    const f=mk('i','ƒ')
    f.setAttribute('aria-hidden','true')
    leaf.append(f,mk('span',name))
    parent.append(leaf)
    const row=mk('tr'),path=mk('td'),arrow=mk('td'),pick=mk('button',undefined,'pick')
    for(const part of e.path.slice(0,-1)) pick.append(mk('span',part),mk('b',' / '))
    pick.append(name)
    path.append(pick)
    for(const btn of [leaf,pick]) {
      btn.dataset.row=i
      btn.onclick=()=>select(i,btn===leaf)
    }
    arrow.append(icon('arrow'))
    row.append(mk('td',String(i+1).padStart(2,'0')),path,arrow,mk('td',e.flat),mk('td'))
    $('pairs').append(row)
  })
  refreshLabels()
  mark()
}
function invalidate(content=true) {
  ++ticket
  drafts[mode]=$('input').value
  if(content) dirty.add(mode)
  fill('output','')
  if(mode==='convert') {
    bundle=null
    selected=0
    drafts.calls=drafts.reverse=''
    renderMap()
  }
  enable()
  feedback(mode==='convert'?'changed':'edited','info')
}
function perform(done) {
  ++ticket
  drafts[mode]=$('input').value
  try {
    const value=parse($('input').value)
    if(mode==='convert') {
      bundle=convert({definitions:value,source:$('source').value,target:$('target').value,limit:$('limit').valueAsNumber})
      selected=0
      drafts.calls=drafts.reverse=''
      dirty.delete('calls')
      dirty.delete('reverse')
      fill('output',json(bundle.definitions))
      renderMap()
      feedback(done||'done','ok')
    } else {
      const result=mode==='calls'?restoreCall({map:bundle.map,call:value}):restore({map:bundle.map,definitions:value})
      if(mode==='calls') {
        selected=bundle.map.entries.findIndex(e=>json(e.indices)===json(result.indices))
        mark()
      }
      fill('output',mode==='calls'?callJSON(result):json(result))
      feedback(mode==='calls'?'callDone':'ok','ok')
    }
  } catch(e) {
    fill('output','')
    if(mode==='convert') {bundle=null;renderMap()}
    feedback(e,'error')
  }
  enable()
}
function run() {
  const pending=++ticket
  feedback('busy','info')
  requestAnimationFrame(()=>requestAnimationFrame(()=>{if(ticket===pending) perform()}))
}
function setMode(next) {
  if(next===mode) return
  if(!bundle&&next!=='convert') return feedback('noMap','error')
  drafts[mode]=$('input').value
  mode=next
  translate()
  fill('input',dirty.has(mode)?drafts[mode]:(drafts[mode]||(mode==='calls'?json(example()):json(bundle.definitions))))
  if(mode==='convert'&&bundle) {
    ++ticket
    fill('output',json(bundle.definitions))
    feedback('done','ok')
    enable()
  } else perform()
}
function showSample() {
  if(dirty.has(mode)&&$('input').value.trim()&&!confirm(t('discard'))) return
  dirty.delete(mode)
  fill('input',json(mode==='convert'?sample($('source').value):mode==='calls'?example():bundle.definitions))
  perform(mode==='convert'?'sampleDone':undefined)
}
function dialog(title,lines) {
  $('dialogTitle').textContent=t(title)
  $('contents').replaceChildren(...lines.map(line=>mk('p',line)))
  document.querySelector('dialog').showModal()
}
function save(name,value) {
  const url=URL.createObjectURL(new Blob([value+'\n'],{type:'application/json'}))
  const a=mk('a')
  a.href=url
  a.download='LXToolMarquetry-'+name+'.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(url),4000)
  feedback('saved','ok')
}
async function load(el,asMap) {
  const file=el.files[0]
  if(!file) return
  el.value=''
  if(file.size>4194304) return feedback('invalidFile','error')
  const pending=++ticket
  try {
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
    if(ticket!==pending) return
    if(asMap) {
      const map=parse(text)
      if(!map||map.version!==1) throw {code:'map'}
      const {source,target,limit,original}=map
      const checked=convert({source,target,limit,definitions:original})
      restore({map,definitions:checked.definitions})
      if(dirty.size&&$('input').value.trim()&&!confirm(t('discard'))) return
      $('source').value=source
      $('target').value=target
      $('limit').value=limit
      dirty.clear()
      mode='convert'
      fill('input',json(original))
      translate()
      perform('ready')
    } else {
      if(dirty.has(mode)&&$('input').value.trim()&&drafts[mode]!==json(sample($('source').value))&&!confirm(t('discard'))) return
      fill('input',text)
      invalidate()
    }
  } catch(e) {feedback(e.code?e:'invalidFile','error')}
}
for(const [id,value] of [['en','en'],['zh','zh-CN']]) $(id).onclick=()=>{
  lang=value
  translate()
  try {localStorage.setItem(languageKey,lang)} catch {feedback('storage','info')}
}
for(const id of modes) $(id).onclick=()=>setMode(id)
$('input').oninput=()=>{paint($('input'));invalidate()}
for(const id of ['source','target','limit']) $(id).oninput=()=>invalidate(false)
$('run').onclick=run
$('sample').onclick=showSample
$('pretty').onclick=()=>{
  try {fill('input',json(parse($('input').value)))} catch(e) {feedback(e,'error')}
}
$('open').onclick=()=>$('openFile').click()
$('openFile').onchange=()=>load($('openFile'),false)
$('loadMap').onclick=()=>$('mapFile').click()
$('mapFile').onchange=()=>load($('mapFile'),true)
$('saveMap').onclick=()=>save('map',json(bundle.map))
$('saveResult').onclick=()=>save(mode,$('output').value)
$('copy').onclick=async()=>{
  try {await navigator.clipboard.writeText($('output').value);feedback('copied','ok')}
  catch {$('output').focus();$('output').select();feedback('manual','info')}
}
$('help').onclick=()=>dialog('guide',['help1','help2','backup','help3','help4'].map(t))
$('notes').onclick=()=>dialog('notes',[...bundle.warnings.map(w=>message(w,lang)),t('backup')])
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&!document.querySelector('dialog').open) {e.preventDefault();run()}
})
translate()
showSample()
