'use strict'
const $ = id => document.getElementById(id)
const pref = 'LXPactLinden.lang'
let language = 'en'
try { if (localStorage.getItem(pref)==='zh-CN') language='zh-CN' } catch {}
const t=(key,vars={})=>messages[language][key].replace(/\{(\w+)\}/g,(_,k)=>vars[k])
const err=code=>errors[language][code] || errors[language].unexpected
const el=(tag,cls,value)=>{
  const e=document.createElement(tag)
  if (cls) e.className=cls
  if (value !== undefined) e.textContent=value
  return e
}
const icons={
  lock:'M6 10V7a6 6 0 0 1 12 0v3 M4 10h16v11H4z M12 14v3',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 3l-1 1v1 M12 17h.01',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 11v6 M12 7h.01',
  sample:'M5 3h14v18H5z M9 8h6 M9 12h6 M9 16h3',
  open:'M3 18V5h7l2 3h9v3 M3 19l3-8h16l-3 8z',
  code:'M7 6l-5 6 5 6 M17 6l5 6-5 6 M14 4l-4 16',
  clear:'M4 6h16 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',
  eye:'M2 12Q12-4 22 12 12 28 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  arrow:'M3 12h18 M15 6l6 6-6 6',plus:'M12 4v16 M4 12h16',
  doc:'M5 2h9l5 5v15H5z M14 2v6h5 M9 12h6 M9 16h4',
  back:'M21 12H3 M9 6l-6 6 6 6',
  copy:'M9 8h12v13H9z M5 16H3V3h12v2',
  save:'M12 3v12 M7 10l5 5 5-5 M3 15v6h18v-6',
  yes:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M7 12l3 3 7-7',
  no:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M8 12h8'
}
function icon(key) {
  const s=document.createElementNS('http://www.w3.org/2000/svg','svg')
  const p=document.createElementNS(s.namespaceURI,'path')
  for(const [name,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',
    'stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'})) s.setAttribute(name,value)
  p.setAttribute('d',icons[key])
  s.append(p)
  return s
}
const sample = [
  '{','  "content": [','    { "type": "text",',
  '      "text": "The west trail is closed for repairs." },',
  '    { "type": "resource_link",','      "name": "Trail map",',
  '      "uri": "map://park/west" },',
  '    { "type": "text",','      "text": "Use the footbridge near Gate 4." }','  ],',
  '  "structuredContent": {','    "route": "Linden Loop",','    "distanceKm": 4.8,','    "status": "detour"','  }','}'
].join('\n')
const source=$('source')
let origin='example',view='text',report=null,copy=null,warning='',notice='',busy=false,revision=0
const bytes=n=>n+' B'
function colorize(node,raw) {
  node.replaceChildren()
  if(raw.length>32000) { node.textContent=raw; return }
  const fragment=document.createDocumentFragment()
  let last=0
  for (const match of raw.matchAll(/"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null/g)) {
    const tok=match[0],end=match.index+tok.length
    fragment.append(raw.slice(last,match.index))
    const cls=tok[0]==='"' ? (/^\s*:/.test(raw.slice(end))?'key':'str'):'num'
    fragment.append(el('span',cls,tok))
    last=end
  }
  fragment.append(raw.slice(last))
  node.append(fragment)
}
function syncScroll() {
  $('numbers').scrollTop=source.scrollTop
  $('syntax').scrollTop=source.scrollTop
  $('syntax').scrollLeft=source.scrollLeft
}
function editor() {
  const raw=source.value
  const n=raw.length<=Linden.LIMIT ? raw.split('\n').length : 0
  $('numbers').textContent=n<4000 ? Array.from({length:n},(_,i)=>i+1).join('\n') : ''
  $('size').textContent=n ? bytes(Linden.size(raw))+'  ·  '+t('lines',{n}) : '> 256 KiB'
  $('origin').textContent=t(origin)
  $('origin').className=origin==='example'?'sample':''
  $('clear').disabled=!raw
  $('syntax').parentElement.classList.toggle('lit',!!report && raw.length<=32000)
  if (report && raw.length<=32000) colorize($('syntax'),raw)
  else $('syntax').replaceChildren()
  syncScroll()
}
function tracks() {
  // All coordinates are constants. Labels are local UI strings.
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('viewBox','0 0 245 64')
  for(const [i,key] of ['blocksLabel','jsonLabel'].entries()) {
    const actual=i ? !!report.structuredContent : report.blocks.some(b=>b.kind==='text')
    const visible=actual && view!==(i?'text':'structured')
    const row=i?48:16, end=i?16:48
    const draw=(tag,attrs)=>{
      const part=document.createElementNS(svg.namespaceURI,tag)
      for(const [k,v] of Object.entries(attrs)) part.setAttribute(k,v)
      svg.append(part)
      return part
    }
    const color=visible ? '#f5d980' : '#b59abb'
    draw('text',{x:58,y:row+5,'text-anchor':'end',fill:visible?'#fff2bc':'#eaddec','font-size':14}).textContent=t(key)
    draw('path',{d:'M 75 '+row+' H 115 C 155 '+row+' 149 '+end+' 189 '+end+' H 229',
      stroke:color,'stroke-width':2.5,fill:'none','stroke-dasharray':visible?'none':'5 5'})
    for(const [x,y] of [[75,row],[229,end]]) draw('circle',{cx:x,cy:y,r:5.5,fill:visible?color:'#402042',stroke:color,'stroke-width':2})
    if(!visible) draw('path',{d:'M226 '+end+'h6',stroke:color,'stroke-width':1.6})
  }
  $('tracks').replaceChildren(svg)
}
function highlightNotes(parent,arr) {
  if(!arr.length) return
  const box=el('div')
  for(const item of arr) box.append(el('span','note',item))
  parent.append(box)
}
function showReport() {
  const r=report,m=r.views[view]
  $('count').textContent=t('count',{n:m.kept.length,total:m.kept.length+m.lost.length})
  $('totals').textContent=t('totals',{bytes:bytes(m.bytes),lost:m.lost.length})
  tracks()
  const root=$('segments')
  root.replaceChildren()
  const flags=[]
  if (r.isError) flags.push(t('toolError'))
  if (r.missingContent) flags.push(t('noList'))
  if (r.missingText) flags.push(t('noText'))
  if (r.fallback==='absent') flags.push(t('noObj'))
  if (r.hasMetadata) flags.push(t('meta'))
  if (r.matches.length>1) flags.push(t('duplicates',{n:r.matches.length}))
  highlightNotes(root,flags)
  function segment(idx,label,detail) {
    const keep=m.kept.includes(idx)
    const outer=el('div','segment'+(keep?' kept':''))
    const head=el('div','partHead')
    const title=el('div','partLabel')
    title.append(el('span','point'),el('code','',label),el('small','',detail))
    const flag=el('span','flag',t(keep?'visible':'lost'))
    flag.prepend(icon(keep?'yes':'no'))
    head.append(title,flag)
    const body=el('div','part')
    outer.append(head,body)
    root.append(outer)
    return {body,keep}
  }
  for (const b of r.blocks) {
    const isText=b.kind==='text'
    const {body,keep}=segment(b.index,'content['+b.index+']',t(isText?'blocksLabel':b.kind)+' · '+bytes(b.bytes))
    if (isText && keep) body.append(el('p','',b.text))
    else body.append(el('p','aside',t(isText?'omitted':'media')))
    const notes=[]
    if (b.empty) notes.push(t('blank'))
    if (b.duplicateOf!==undefined) notes.push(t('repeat',{n:b.duplicateOf+1}))
    if (r.matches.includes(b.index)) notes.push(t('mirror'))
    highlightNotes(body,notes)
  }
  if(r.fallback!=='absent') {
    const data=r.structuredContent
    const detail=data?t('fields',{n:Object.keys(data).length})+' · '+bytes(r.structuredBytes):t('opaque')
    const {body,keep}=segment('structuredContent','structuredContent',detail)
    if (keep) {
      const node=el('pre')
      colorize(node,JSON.stringify(data,null,2))
      body.append(node)
    } else body.append(el('p','aside',data ? t('omitted') : err('private')))
  }
  const empty=r.fallback==='absent'&&r.missingText
  $('advice').textContent=t(empty?'none':r.fallback)
  $('why').textContent=empty?err('empty'):r.fallback==='withheld'?err('private'):
    view==='structured'&&!r.missingText?t('textGap'):t(r.fallback+'Why')
  $('make').disabled=empty || r.fallback==='withheld'
}
function setNotice(key) {
  notice=key
  $('status').textContent=key ? (messages[language][key] || err(key)) : ''
}
function render() {
  document.documentElement.lang=language
  document.title='LXPactLinden · '+t('title')
  for (const node of document.querySelectorAll('[data-t]')) node.textContent=t(node.dataset.t)
  for (const node of document.querySelectorAll('[data-icon]')) {
    if(!node.querySelector('svg')) node.prepend(icon(node.dataset.icon))
  }
  source.placeholder=t('placeholder')
  $('en').setAttribute('aria-pressed',language==='en')
  $('zh').setAttribute('aria-pressed',language==='zh-CN')
  for(const k of ['text','structured','both']) $(k).setAttribute('aria-pressed',k===view)
  editor()
  $('client').hidden=!!copy
  $('draft').hidden=!copy
  $('right').setAttribute('aria-label',t(copy?'draft':'client'))
  $('right').removeAttribute('aria-labelledby')
  $('result').hidden=!report || !!copy || busy
  $('empty').hidden=!!report && !busy
  $('check').disabled=busy
  $('right').setAttribute('aria-busy',String(busy))
  if(copy) {
    $('added').textContent=t(report.fallback==='missing'?'added':'unchanged')
    colorize($('copyText'),copy)
  } else {
    $('copyText').replaceChildren()
    if(report && !busy) showReport()
    else {
      $('segments').replaceChildren()
      $('start').textContent=t(busy?'busy':warning?'invalid':source.value?'edit':'empty')
      $('guide').textContent=busy || warning ? '' : t(source.value?'editWhy':'emptyWhy')
      $('failure').hidden=!warning
      $('failure').textContent=warning?err(warning):''
    }
  }
  setNotice(notice)
}
function localize(lang) {
  const offsets=['segments','copyText'].map(id=>$(id).scrollTop)
  language=lang
  try { localStorage.setItem(pref,lang) } catch {notice='session'}
  render()
  ;['segments','copyText'].forEach((id,i)=>$(id).scrollTop=offsets[i])
}
function invalidate() {
  revision++
  report=null
  copy=null
  warning=''
  notice=''
  busy=false
}
function check(announce=true) {
  invalidate()
  const version=revision
  function finish() {
    if(version!==revision) return
    busy=false
    try { report=Linden.inspect(source.value); notice=announce?'checked':'' }
    catch (e) { warning=e.message }
    render()
    $('segments').scrollTop=0
  }
  if (!announce) return finish()
  busy=true
  render()
  requestAnimationFrame(()=>requestAnimationFrame(finish))
}
function confirmChange() {
  return !source.value || origin==='example' || confirm(t('confirm'))
}
function replace(value,kind,announce=true) {
  invalidate()
  source.value=value
  origin=kind
  source.scrollTop=source.scrollLeft=0
  if(value) check(announce)
  else { render(); source.focus() }
}
$('en').onclick=()=>localize('en')
$('zh').onclick=()=>localize('zh-CN')
$('open').onclick=()=>$('file').click()
$('file').onchange=async e=>{
  const file=e.target.files[0]
  e.target.value=''
  if(!file) return
  if(file.size>Linden.LIMIT) return setNotice('size')
  const rev=revision
  let value
  try { value=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()) }
  catch { return setNotice('fileError') }
  if(rev!==revision) return setNotice('changed')
  if(!value.trim()) return setNotice('json')
  if(confirmChange()) replace(value,'local')
}
$('help').onclick=()=>document.querySelector('dialog').showModal()
$('close').onclick=()=>document.querySelector('dialog').close()
$('sample').onclick=()=>{if(confirmChange()) replace(sample,'example')}
$('clear').onclick=()=>{if(confirmChange()) replace('','own')}
$('check').onclick=()=>check()
source.addEventListener('input',()=>{invalidate(); origin='own'; render()})
source.addEventListener('scroll',syncScroll)
source.addEventListener('keydown',e=>{
  if ((e.ctrlKey||e.metaKey)&&e.key==='Enter') {e.preventDefault();check()}
})
for (const k of ['text','structured','both']) $(k).onclick=()=>{
  view=k
  render()
  $('segments').scrollTop=0
}
$('make').onclick=()=>{
  if (!report) return
  try {
    const value=Linden.draft(source.value)
    copy=JSON.stringify(value,null,2).replace(
      /\{\n +("type": "text",)\n +("text": "(?:[^"\\]|\\.)*")\n +\}/g,
      (full,head,body)=>body.length>56 ? full : '{ '+head+' '+body+' }')
    if(Linden.size(copy)>Linden.LIMIT) copy=JSON.stringify(value)
    notice=''
    render()
    $('copyText').scrollTop=0
    $('back').focus({preventScroll:true})
  } catch(e) { $('why').textContent=err(e.message); setNotice(e.message) }
}
$('back').onclick=()=>{
  copy=null
  notice=''
  render()
  $('make').focus({preventScroll:true})
}
$('save').onclick=()=>{
  if (!copy) return
  const url=URL.createObjectURL(new Blob([copy],{type:'application/json'}))
  const link=el('a')
  link.href=url
  link.download=t('savedName')
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
  setNotice('saved')
}
$('copy').onclick=async()=>{
  if(!copy) return
  const current=copy
  try {
    await navigator.clipboard.writeText(current)
    if(current===copy) setNotice('copied')
  } catch {
    if(current!==copy) return
    const range=document.createRange()
    range.selectNodeContents($('copyText'))
    const sel=getSelection()
    sel.removeAllRanges()
    sel.addRange(range)
    setNotice('manual')
  }
}
replace(sample,'example',false)
