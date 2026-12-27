const $ = id=>document.getElementById(id)
const paths = {
  shield:'M12 3 4 6v6c0 4 4 8 8 9 4-1 8-5 8-9V6z M8.5 12l2.5 2.5 4.5-5',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  folder:'M2 18V6q0-2 2-2h5l2 3h7q2 0 2 2v1M2 19l3-9h17l-3 10H3z',
  paste:'M9 5H6q-2 0-2 2v12q0 2 2 2h12q2 0 2-2V7q0-2-2-2h-3 M9 3h6v4H9z M8 12h8M8 16h5',
  lock:'M7 10V8a5 5 0 0 1 10 0v2M5 10h14v11H5z M12 14v3',
  note:'M20 12v7q0 2-2 2H5q-2 0-2-2V6q0-2 2-2h7 M9 15l1-4 9-9 3 3-9 9z M17 4l3 3',
  left:'M15 6l-6 6 6 6',right:'M9 6l6 6-6 6',check:'M4 12l5 5L20 6',minus:'M5 12h14',
  dot:'M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0',
  undo:'M9 5 3 11l6 6 M4 11h10q7 0 7 8',
  export:'M12 3v12M7 10l5 5 5-5 M4 15v5h16v-5',
  repeat:'M7 8h13v13H7z M3 16V3h13',echo:'M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16',
  dense:'M3 5h18M3 10h13M3 15h18M3 20h10',mark:'M12 3l9 9-9 9-9-9z'
}
function icon(name) {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('viewBox','0 0 24 24')
  svg.setAttribute('aria-hidden','true')
  const path=document.createElementNS(svg.namespaceURI,'path')
  path.setAttribute('d',paths[name])
  svg.append(path)
  return svg
}
document.querySelectorAll('[data-i]').forEach(x=>x.replaceWith(icon(x.dataset.i)))
function node(tag,cls='',text='') {
  const el=document.createElement(tag)
  el.className=cls
  el.textContent=text
  return el
}
const sample = {
  name:'checkout.js',language:'javascript',sample:true,
  source:[
    'export function buildReceipt(items, taxRate) {',
    '  // Normalize items',
    '  const lines = normalizeItems(items);',
    '',
    '  // Calculate subtotal',
    '  const subtotal = calculateSubtotal(lines);',
    '  // Apply discount',
    '  const net = applyDiscount(subtotal);',
    '  // Calculate tax',
    '  const tax = calculateTax(net, taxRate);',
    '',
    '  // Round once to avoid losing cents.',
    '  const total = roundCurrency(net + tax, 2);',
    '  return { subtotal, tax, total };',
    '}',
    '',
    'export function buildPreview(items) {',
    '  // Normalize items',
    '  const lines = normalizeItems(items);',
    '  // TODO: include shipping estimates',
    '  return lines.map(line => line.label);',
    '}'
  ].join('\n')
}
const key='LXRemarkWinnow.lang'
let lang='en'
try { if(localStorage.getItem(key)==='zh-CN') lang='zh-CN' } catch {}
const t=(name,args={})=>messages[lang][name].replace(/\{(\w+)\}/g,(_,k)=>String(args[k]))
const label=(id,name)=>$(id).setAttribute('aria-label',t(name))
const write=(id,text)=>{ $(id).textContent=text }
function notice(name) {
  $('notice').hidden=!name
  $('notice').dataset.message=name || ''
  write('notice',name ? t(name) : '')
}
let doc, report, rows, current, view, decisions, historyStack, staged, busy=false
const selected=()=>report.suggestions.filter(x=>decisions.get(x.line)==='cut')
function load(candidate,data) {
  doc=candidate
  report=data
  rows=Winnow.split(doc.source).rows
  current=0
  view='source'
  decisions=new Map()
  historyStack=[]
  $('code').scrollTo(0,0)
  notice()
  draw()
}
function localize() {
  document.documentElement.lang=lang
  document.title='LXRemarkWinnow · '+t('title')
  for (const el of document.querySelectorAll('[data-t]')) el.textContent=t(el.dataset.t)
  for(const id of ['prev','next']) { label(id,id); $(id).title=t(id) }
  $('en').setAttribute('aria-pressed',lang==='en')
  $('zh').setAttribute('aria-pressed',lang==='zh-CN')
  notice($('notice').dataset.message)
  if(doc) draw(false)
}
for (const [id,value] of [['en','en'],['zh','zh-CN']]) $(id).onclick=()=>{
  lang=value
  try { localStorage.setItem(key,lang) } catch {}
  localize()
}
function syntax(el,text) {
  if(text.length>600 || report.readOnly) { el.textContent=text; return }
  const token=/\b(?:const|return|export|function|let|var|import|from|async|await|if|else|class|new|true|false)\b|\b\d+(?:\.\d+)?\b|[\w$]+(?=\()|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g
  let start=0
  for (const hit of text.matchAll(token)) {
    const [word]=hit
    el.append(text.slice(start,hit.index))
    const style=/^['"]/.test(word)?'str':/^\d/.test(word)?'num':text[hit.index+word.length]==='('?'fn':'kw'
    el.append(node('span',style,word))
    start=hit.index+word.length
  }
  el.append(text.slice(start))
}
let rendered
function drawCode(follow) {
  const area=$('code'), y=area.scrollTop, left=area.scrollLeft
  // In source view every physical line has one stable DOM position. A
  // decision changes the previous line, an undo changes the arriving line.
  const patch=view==='source' && rendered?.view===view && rendered.doc===doc && rendered.lang===lang
  const changed=new Set([report.suggestions[current]?.line,rendered?.line])
  rendered={doc,lang,view,line:report.suggestions[current]?.line}
  if (patch && !report.suggestions.length) return
  const byLine=new Map(report.suggestions.map((x,i)=>[x.line,i]))
  const comments=new Set(report.commentLines)
  const guards=new Map(report.protectedLines.map(x=>[x.line,x.reason]))
  const diff=view==='changes', fragment=document.createDocumentFragment()
  const cuts=selected()
  const nearby=new Set()
  for(const x of cuts) for(let i=x.line-2;i<=x.line+2;i++) nearby.add(i)
  label('code',diff?'diff':'code')
  let gap=false, target
  if(diff && !cuts.length) {
    const hint=node('div','hint')
    hint.append(node('strong','',t('noCuts')),node('p','',t('cutHint')))
    fragment.append(hint)
  }
  rows.forEach((r,i)=>{
    const n=i+1, index=byLine.get(n), item=report.suggestions[index]
    if(patch && !changed.has(n)) return
    if(diff && !nearby.has(n)) {gap=true; return}
    if(gap) { fragment.append(node('div','gap','···')); gap=false }
    const choice=decisions.get(n)
    const active=!diff && current===index
    const row=node(item?'button':'div','row'+(item?' candidate':'')+(choice?' '+choice:'')+(active?' active':''))
    const marker=node('span','marker')
    const text=node('code',comments.has(n)?'comment':'')
    const number=node('span','number',n)
    if (item) {
      row.dataset.line=n
      row.setAttribute('aria-current',active?'true':'false')
      const state=t(choice==='kept'?'keptLabel':choice==='cut'?'cutLabel':'pendingLabel')
      row.setAttribute('aria-label',t('line',{n})+' · '+state+' · '+r.text)
      row.onclick=()=>{ current=index; view='source'; draw(); $('keep').focus({preventScroll:true}) }
      marker.append(icon(choice==='cut'?'minus':choice==='kept'?'check':active?'right':'mark'))
      if(active) target=row
    } else if(guards.has(n)) {
      const reason=guards.get(n)
      marker.append(icon('lock'))
      marker.title=t('protectedLabel')+' · '+t(reason==='context'?'guarded':reason)
      marker.setAttribute('aria-label',marker.title)
      marker.setAttribute('role','img')
    }
    if(comments.has(n)) text.textContent=r.text
    else syntax(text,r.text)
    row.append(marker,number,text)
    if (item) {
      const tag=node('span','signals')
      if(choice) tag.append(node('span','state',t(choice==='cut'?'cutLabel':'keptLabel')))
      else for (const why of item.signals) {
        const symbol=icon(why)
        tag.append(symbol)
      }
      tag.title=choice?tag.textContent:item.signals.map(k=>t(k)).join(' · ')
      row.append(tag)
    }
    if(patch) area.children[i].replaceWith(row)
    else fragment.append(row)
  })
  if(!patch) area.replaceChildren(fragment)
  area.scrollTop=diff && follow ? 0:y
  area.scrollLeft=left
  if(target && follow){
    const top=target.offsetTop
    if(top<area.scrollTop || top+target.offsetHeight>area.scrollTop+area.clientHeight)
      area.scrollTop=Math.max(0,top-area.clientHeight/3)
  }
}
function drawNote(){
  const item=report.suggestions[current], count=report.suggestions.length
  const pos=n=>String(n).padStart(2,'0')
  write('position',pos(item?current+1:0)+' / '+pos(count))
  $('prev').disabled=$('next').disabled=count<2
  $('detail').hidden=!item
  $('empty').hidden=!!item
  if(!item) {
    const title=report.readOnly?'readonly':rows.length?'none':'empty'
    const hint=report.readOnly || (rows.length?'noneHint':'emptyHint')
    $('empty').replaceChildren(node('h3','',t(title)),node('p','',t(hint)))
    return
  }
  const choice=decisions.get(item.line)
  write('line',t('line',{n:item.line}))
  write('comment',item.original.trimStart())
  write('decision',choice?t(choice==='cut'?'cutLabel':'keptLabel'):'')
  $('decision').className=choice==='cut'?'red':'green'
  $('keep').setAttribute('aria-pressed',choice==='kept')
  $('remove').setAttribute('aria-pressed',choice==='cut')
  const data={
    repeat:{n:item.repeatCount,peer:item.peer},
    echo:{id:item.identifier,n:item.line+1},
    dense:{n:item.density?.count,...item.density}
  }
  $('reasons').replaceChildren()
  for(const signal of item.signals){
    const block=node('div','reason')
    const body=node('div')
    body.append(node('strong','',t(signal)),node('p','',t(signal+'Hint',data[signal])))
    block.append(icon(signal),body)
    $('reasons').append(block)
  }
  const total=rows.length, n=report.commentLines.length
  write('percent',Math.round(n*100/total)+'%')
  write('caption',t(n===1?'oneCaption':'caption',{n,total}))
  const slots=Math.min(total,48), bucket=line=>Math.floor((line-1)*slots/total)
  const marks=new Set(report.commentLines.map(bucket))
  $('ruler').replaceChildren()
  for(let i=0;i<slots;i++) $('ruler').append(node('span',i===bucket(item.line)?'here':marks.has(i)?'ink':''))
  $('done').hidden=decisions.size!==count
}
function draw(follow=true) {
  const counts={cut:0,kept:0}
  for(const value of decisions.values()) counts[value]++
  write('qty',counts.cut)
  write('filename',doc.name)
  $('filename').title=doc.name
  $('sampleTag').hidden=!doc.sample
  $('sample').hidden=!!doc.sample
  write('type',doc.language==='javascript'?'JS':'TXT')
  for(const k of ['source','changes']) $(k).setAttribute('aria-pressed',k===view)
  write('syntax',doc.language==='javascript'?'JavaScript':t('text'))
  write('lines',rows.length===1?t('single'):t('lines',{n:rows.length}))
  const names={'\r\n':'CRLF','\n':'LF','\r':'CR','\u2028':'LS','\u2029':'PS'}
  const eols=new Set(rows.map(r=>r.eol).filter(Boolean))
  write('eol',eols.size>1?t('mixed'):names[[...eols][0]] || '')
  write('protected',t('protected',{n:report.protectedLines.length}))
  write('kept',t('kept',{n:counts.kept}))
  write('removed',t('removed',{n:counts.cut}))
  write('pending',t('pending',{n:report.suggestions.length-decisions.size}))
  $('export').disabled=!counts.cut
  $('undo').disabled=!historyStack.length
  drawNote()
  drawCode(follow)
}
function jump(offset) {
  const count=report.suggestions.length
  if(!count) return
  current=(current+offset+count)%count
  view='source'
  draw()
}
function choose(value) {
  if(!report.suggestions.length) return
  const line=report.suggestions[current].line
  if (decisions.get(line)!==value) {
    historyStack.push({index:current,previous:decisions.get(line)})
    decisions.set(line,value)
  }
  let next=0
  for(let i=1;i<report.suggestions.length;i++){
    if(!decisions.has(report.suggestions[(current+i)%report.suggestions.length].line)) {next=i; break}
  }
  notice()
  jump(next)
}
$('prev').onclick=()=>jump(-1)
$('next').onclick=()=>jump(1)
$('keep').onclick=()=>choose('kept')
$('remove').onclick=()=>choose('cut')
$('undo').onclick=()=>{
  const {index,previous}=historyStack.pop()
  current=index
  const line=report.suggestions[index].line
  if(previous) decisions.set(line,previous)
  else decisions.delete(line)
  notice()
  jump(0)
}
for(const v of ['source','changes']) $(v).onclick=()=>{view=v; draw()}
document.addEventListener('keydown',e=>{
  if(!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || document.querySelector('dialog[open]') || busy) return
  const id=({arrowleft:'prev',arrowright:'next',k:'keep',r:'remove',z:'undo'})[e.key.toLowerCase()]
  if(typeof id==='string') {e.preventDefault(); if(!e.repeat) $(id).click()}
})
$('guide').onclick=()=>$('guideBox').showModal()
$('close').onclick=()=>$('guideBox').close()
$('paste').onclick=()=>{
  $('pasteError').hidden=true
  $('pasteBox').showModal()
}
$('cancelPaste').onclick=()=>$('pasteBox').close()
$('cancelReplace').onclick=()=>$('confirm').close()
$('confirm').onclose=()=>{ staged=null }
function accept() {
  const [candidate,data]=staged
  staged=null
  if($('confirm').open) $('confirm').close()
  if($('pasteBox').open) { $('pasteBox').close(); $('input').value='' }
  load(candidate,data)
}
$('replace').onclick=accept
async function prepare(candidate,file) {
  if(busy) return
  busy=true
  $('review').disabled=true
  $('open').disabled=true
  $('paste').disabled=true
  $('sample').disabled=true
  $('input').readOnly=true
  write('review',t('busy'))
  $('pasteError').hidden=true
  notice('busy')
  try {
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    if(file) {
      if(file.size>600000) throw new Error('limit')
      candidate.source=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer())
    }
    if(candidate.pasted && !$('pasteBox').open) { notice(); return }
    if(candidate.pasted && !candidate.source.trim()) throw new Error('missing')
    const data=Winnow.review(candidate.source,candidate.language)
    staged=[candidate,data]
    notice()
    if(!doc.sample && (decisions.size || doc.pasted)) $('confirm').showModal()
    else accept()
  } catch(e) {
    const msg=['missing','limit'].includes(e.message)?e.message:'invalid'
    if($('pasteBox').open) {
      notice()
      $('pasteError').hidden=false
      write('pasteError',t(msg))
      $('input').focus()
    } else notice(msg)
  } finally {
    busy=false
    $('input').readOnly=false
    $('sample').disabled=false
    $('paste').disabled=false
    $('review').disabled=false
    $('open').disabled=false
    write('review',t('review'))
  }
}
$('review').onclick=()=>prepare({name:'snippet.js',source:$('input').value,language:'javascript',pasted:true})
$('sample').onclick=()=>prepare(sample)
$('open').onclick=()=>$('file').click()
$('file').onchange=()=>{
  const file=$('file').files[0]
  $('file').value=''
  if(file) prepare({name:file.name,language:/\.(?:mjs|cjs|js)$/i.test(file.name)?'javascript':'unknown'},file)
}
$('export').onclick=()=>{
  try {
    const list=selected().map(({line,original})=>({line,original}))
    if(!list.length) return
    const result=Winnow.trim(doc.source,doc.language,list)
    const link=node('a')
    const url=URL.createObjectURL(new Blob([result.source],{type:'text/plain;charset=utf-8'}))
    link.href=url
    link.download=doc.name.replace(/(\.[^.]+)$/,'.reviewed$1')
    link.click()
    setTimeout(()=>URL.revokeObjectURL(url),30000)
    notice('saved')
  } catch {notice('failed')}
}
localize()
load(sample,Winnow.review(sample.source,sample.language))
