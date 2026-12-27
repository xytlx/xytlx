const $=id=>document.getElementById(id)
const icons={
  help:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M9.5 9a2.5 2.5 0 1 1 4 2c-1 .6-1.5 1-1.5 2.3M12 17h.01',
  folder:'M3 18V6a2 2 0 0 1 2-2h5l2.5 3H20a1 1 0 0 1 1 1v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM3 10h18',
  file:'M5 3h9l5 5v13H5zM14 3v6h5M8 13h8M8 17h5',
  refresh:'M3 5v5h5M21 19v-5h-5M4 10a8 8 0 0 1 15-2M20 14a8 8 0 0 1-15 2',
  undo:'M9 5l-6 6 6 6M4 11h10c5 0 7 3 7 8',
  export:'M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5',
  map:'M5 7v10M19 7v10M5 12c10 0 5-7 12-7M5 12c10 0 5 7 12 7M3 3h4v4H3zM17 3h4v4h-4zM3 17h4v4H3zM17 17h4v4h-4z',
  scope:'M12 2v5m0 10v5M2 12h5m10 0h5M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 12h.01',
  diff:'M4 3h16v18H4zM8 8h8M8 15h8m-4-4v8',
  split:'M3 4h18v16H3zM12 4v16', inline:'M3 4h18v16H3zM3 12h18',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3',
  x:'M6 6l12 12M6 18 18 6',check:'M4 12l5 5L20 6',
  link:'M9 15l6-6M8 11l-3 3a4 4 0 0 0 6 6l3-3M16 13l3-3a4 4 0 0 0-6-6l-3 3',
  code:'M8 6l-6 6 6 6m8-12 6 6-6 6m-3-14-2 16',
  arrow:'M4 12h16m-6-6 6 6-6 6',down:'M5 9l7 7 7-7',
  same:'M5 9h14M5 15h14',loose:'M5 12h14',
  suggested:'M3 12h3m3 0h3m3 0h6m-6-6 6 6-6 6',
  move:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6',
  sample:'M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M8 5l9 5',
  rows:'M8 5h13M8 12h13M8 19h13M3 5h.1M3 12h.1M3 19h.1',
  overlap:'M15 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0M21 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0'
}
function el(tag,cls='',text=''){
  const node=document.createElement(tag)
  node.className=cls
  node.textContent=text
  return node
}
function svg(tag,attrs,parent){
  const node=document.createElementNS('http://www.w3.org/2000/svg',tag)
  for(const [key,val] of Object.entries(attrs)) node.setAttribute(key,val)
  if(parent) parent.append(node)
  return node
}
function icon(key){
  const node=svg('svg',{viewBox:'0 0 24 24','aria-hidden':'true',class:'ico'})
  svg('path',{d:icons[key]||icons.help},node)
  return node
}
const key='LXMoveRaintree.lang'
let lang='en'
try{if(localStorage.getItem(key)==='zh-CN') lang='zh-CN'} catch {}
const t=k=>messages[lang][k]
const sampleCode=[
  'export function drawLayer(layer: Layer) {',
  '  const opacity = 0.6;',
  '  const scale = layer.scale;',
  '  canvas.save();',
  '  canvas.setAlpha(opacity);',
  '  paint(layer, scale);',
  '  canvas.restore();',
  '}'
].join('\n')
const file=(path,text)=>({path,text})
const colors='export const coast = "#216a7f";\nexport const land = "#92c799";'
const parse='export function parse(text: string) {\n  return JSON.parse(text);\n}'
const route='export const routes = ["summit", "harbor", "meadow"];'
const readme='# Field atlas\nA tiny map renderer.'
const sample={
 old:[file('src/colors.ts',colors),file('src/layers.ts',sampleCode),file('src/parser.ts',parse),
  file('src/routes.ts',route),file('config/atlas.json','{\n  "zoom": 6,\n  "labels": true\n}'),
  file('config/legacy.json','{"archive": "old atlas"}'),file('README.md',readme)],
 new:[file('src/parser.ts',parse),file('src/route-plan.ts',route),
  file('src/renderer.ts',sampleCode.replace('0.6','0.85').replace('  canvas.save();','  if (!layer.visible) return;\n  canvas.save();')),
  file('src/theme.ts',colors),file('config/atlas.json','{\n  "zoom": 8,\n  "labels": true\n}'),
  file('config/labels.json','{"fonts": ["sans-serif"]}'),file('README.md',readme)]
}
let data,report,index,from,to,decisions,historyStack,unified=false
let notice='',wires=[],buttons,threshold=65
const paired=p=>report.pairs.find(x=>x.from===p)
const reverse=p=>report.pairs.find(x=>x.to===p)
const excluded=(a,b)=>decisions.some(x=>x.action==='reject'&&x.from===a&&x.to===b)
const ranked=p=>report.candidates.filter(c=>c.from===p)
const selected=()=>report.candidates.find(x=>x.from===from&&x.to===to)
function best(p){return paired(p)?.to||ranked(p)[0]?.to||null}
function reset(next) {
  data=next
  decisions=[]
  historyStack=[]
  threshold=65
  $('threshold').value=threshold
  $('only').checked=false
  unified=false
  notice=''
  index={old:MoveReview.prepare(data.old),new:MoveReview.prepare(data.new)}
  compute()
  from=data===sample?'src/layers.ts':report.candidates[0]?.from||data.old[0]?.path||null
  to=best(from)||(!from ? data.new[0]?.path : null)
  $('scroll').scrollTop=0
  render()
}
function compute(){
  report=MoveReview.review({...data,decisions,threshold})
}
function pick(side,path) {
  notice=''
  if(side==='old'){
    from=path
    to=best(path)
  } else {
    to=path
    const inbound=reverse(path)||report.candidates.find(x=>x.to===path)
    from=inbound?.from||(!paired(from)&&!excluded(from,path)?from:null)
  }
  render()
  buttons[side].get(path)?.focus({preventScroll:true})
}
function decide(action) {
  historyStack.push({from,to,decisions})
  if(historyStack.length>100)historyStack.shift()
  if(action==='release') decisions=decisions.filter(x=>x.action!=='accept'||x.from!==from)
  else decisions=[...decisions,{from,to,action}]
  compute()
  if(action==='reject') to=best(from)
  notice=action==='accept'?'done':action==='reject'?'denied':'released'
  render()
  $('undo').focus({preventScroll:true})
}
$('undo').onclick=()=>{
  const previous=historyStack.pop()
  if(!previous) return
  ;({from,to,decisions}=previous)
  compute()
  notice='undone'
  render()
}
$('threshold').oninput=()=>{
  threshold=Number($('threshold').value)
  compute()
  to=best(from)
  notice=''
  render()
}
function translate(){
  document.documentElement.lang=lang
  document.title='LXMoveRaintree · '+t('title')
  for(const n of document.querySelectorAll('[data-i],[data-icon],[data-label]')){
    if(n.dataset.i) n.textContent=t(n.dataset.i)
    if(n.dataset.label)n.setAttribute('aria-label',t(n.dataset.label))
    if(n.dataset.icon)n.replaceChildren(icon(n.dataset.icon),n.dataset.i?t(n.dataset.i):'')
  }
  for(const id of ['en','zh']) $(id).setAttribute('aria-pressed',(lang==='en')===(id==='en'))
}
for(const id of ['en','zh']) $(id).onclick=()=>{
  lang=id==='en'?'en':'zh-CN'
  try{localStorage.setItem(key,lang)}catch{}
  translate()
  render(true)
}
function fileIcon(path){
  const ext=path.split('.').pop().toLowerCase()
  const label={ts:'TS',js:'JS',json:'{}',md:'M↓',txt:'T'}
  if(!Object.hasOwn(label,ext))return icon('file')
  const node=el('span','fileIcon '+ext,label[ext])
  node.setAttribute('aria-hidden','true')
  return node
}
function drawTree(side,links) {
  const root=$(side+'Tree')
  const files=data[side]
  $(side+'Count').textContent=files.length===1?t('one'):t('countFiles').replace('{n}',files.length)
  root.replaceChildren()
  let last=''
  for(const item of files){
    const path=item.path,cut=path.lastIndexOf('/'),dir=path.slice(0,cut+1)
    if(dir && dir!==last){
      const folder=el('div','folder')
      folder.append(icon('down'),icon('folder'),el('span','name',dir.slice(0,-1)))
      folder.title=dir
      root.append(folder)
    }
    last=dir
    const active=(side==='old'?from:to)===path
    const prop=side==='old'?'from':'to'
    const link=links.find(x=>x[prop]===path)
    const state=link?.kind||link?.status||(report.candidates.some(c=>c[prop]===path)?'ambiguous':'loose')
    const b=el('button',dir?'file nested':'file')
    const mark=el('span','mark')
    mark.append(icon(state==='ambiguous'?'help':state))
    b.dataset.state=state
    b.title=path+' · '+t(state)
    b.setAttribute('aria-label',b.title)
    b.setAttribute('aria-pressed',active)
    b.append(fileIcon(path),el('span','name',path.slice(cut+1)),mark)
    b.onclick=()=>pick(side,path)
    root.append(b)
    buttons[side].set(path,b)
  }
}
function map(){
  const suggested=report.candidates.filter(c=>c.status==='suggested')
  const links=[...report.pairs,...suggested]
  buttons={old:new Map(),new:new Map()}
  for(const side of ['old','new'])drawTree(side,links)
  wires=links.filter(c=>c.from!==from&&c.to!==to)
  if(from&&to)wires.push({from,to,active:true,kind:paired(from)?.kind})
  $('empty').hidden=!!(data.old.length||data.new.length)
  $('legend').replaceChildren()
  const counts={same:report.pairs.filter(p=>p.kind==='same').length,suggested:suggested.length,
    move:report.pairs.filter(p=>p.kind==='move').length,loose:report.unpaired.old.length+report.unpaired.new.length}
  for(const [k,v] of Object.entries(counts)){
    const node=el('span',k)
    const sym=icon(k)
    sym.classList.add(k)
    node.append(sym,k==='loose'?v===1?t('singlePending'):t('pendingCount').replace('{n}',v):t(k)+' '+v)
    $('legend').append(node)
  }
  drawWires()
}
function drawWires(){
  const root=$('wires'),w=$('bridge').clientWidth,h=$('bridge').clientHeight
  if(!w||!h)return
  root.replaceChildren()
  root.setAttribute('viewBox','0 0 '+w+' '+h)
  const gradient=svg('linearGradient',{id:'flow',gradientUnits:'userSpaceOnUse',x1:0,x2:w},svg('defs',{},root))
  svg('stop',{offset:0,'stop-color':'#72e6be'},gradient)
  svg('stop',{offset:1,'stop-color':'#86bdff'},gradient)
  const label=$('scoreLabel')
  label.hidden=true
  for(const link of wires){
    const left=buttons.old.get(link.from),right=buttons.new.get(link.to)
    const y1=left.offsetTop+left.offsetHeight/2,y2=right.offsetTop+right.offsetHeight/2
    const active=link.active,muted=link.kind==='same'
    const bend=active?0.46:y1<y2?0.22:0.69
    const d='M0 '+y1+' C'+w*bend+' '+y1+' '+w*(bend+.08)+' '+y2+' '+w+' '+y2
    if(active) svg('path',{d,stroke:'#11171c','stroke-width':7,fill:'none'},root)
    svg('path',{d,stroke:muted&&!active?'#83919f':'url(#flow)',opacity:active?1:muted?.56:.73,
      'stroke-width':active?2.7:1.55,'stroke-dasharray':!link.kind&&!active?'6 4':'none',fill:'none'},root)
    for(const [cx,cy,color] of [[0,y1,'#87e8c9'],[w,y2,'#8ec2ff']])
      svg('circle',{cx,cy,r:active?4.5:3,fill:muted&&!active?'#82919f':color,stroke:'#15191e','stroke-width':1.4},root)
    if(active){
      label.textContent=MoveReview.evidence(index.old.get(from),index.new.get(to)).score+'%'
      label.style.top=(y1+y2)/2+'px'
      label.hidden=false
    }
  }
}
function actionButton(id,symbol,action,primary=false) {
  const button=el('button',primary?'primary':'')
  button.id=id
  button.append(icon(symbol),t(id))
  button.onclick=action
  return button
}
function inspect(){
  const details=$('details'),pair=paired(from),candidate=selected()
  const a=index.old.get(from),b=index.new.get(to)
  const state=pair?.kind||candidate?.status||(a&&b?'manual':'loose')
  $('state').className='tag '+state
  $('state').textContent=t(state)
  details.replaceChildren()
  if(a&&b){
    const info=MoveReview.evidence(a,b)
    const score=el('div'),row=el('div','similarity')
    row.append(el('strong','',info.score+'%'),el('span','',t(info.exact&&!info.blank?'exact':'sim')))
    const meter=el('div','meter')
    meter.style.setProperty('--level',info.score+'%')
    score.append(row,meter)
    const dl=el('dl')
    const clues=['name','directory','extension'].filter(k=>info[k]).map(t).join(' · ')
    for(const [k,sym,value] of [
      ['shared','rows',info.shared+' / '+Math.max(info.oldLines,info.newLines)],
      ['fragments','overlap',info.fragments+'%'],['clues','folder',clues||t('none')]]){
      const dt=el('dt'),line=el('div')
      dt.append(icon(sym),t(k))
      line.append(dt,el('dd','',value))
      dl.append(line)
    }
    details.append(score,dl)
    if(!pair){
      const warning=info.blank?'blank':info.duplicate?'duplicate':state==='ambiguous'?'unclear':state==='manual'?'below':null
      if(warning)details.append(el('p','warn',t(warning)))
    }
  } else details.append(el('p','',t(!a?(data.old.length?'pickOld':'more'):'noMatch')))
  if(pair){
    const box=el('div','choose')
    box.append(el('span','',t('target')),el('div','name',pair.to),el('p','',t(pair.kind==='same'?'locked':'approved')))
    box.title=pair.to
    details.append(box)
    if(pair.kind==='move')details.append(actionButton('release','x',()=>decide('release')))
  }else if(a){
    const box=el('div','choose'),label=el('label','',t('target')),select=el('select')
    label.htmlFor=select.id='target'
    const available=report.unpaired.new.filter(p=>!excluded(from,p))
    const candidates=ranked(from)
    if(available.length){
      select.add(new Option(t('choose'),''))
      for(const p of new Set([...candidates.map(c=>c.to),...available])){
        const entry=candidates.find(c=>c.to===p)
        select.add(new Option(p+'  ·  '+(entry?entry.score+'%':t('manual')),p))
      }
      select.value=to||''
      select.title=to||t('choose')
      select.onchange=()=>{
        to=select.value||null
        notice=''
        render()
        $('target').focus({preventScroll:true})
      }
      box.append(label,select)
    }else box.append(el('p','',t('noChoice')))
    const controls=el('div','row decide')
    for(const [k,sym] of [['reject','x'],['accept','check']]){
      const button=actionButton(k,sym,()=>decide(k),k==='accept')
      button.disabled=!b
      controls.append(button)
    }
    details.append(box,controls)
  }
}
function sourceLine(node,s){
  const regex=/\b(export|const|let|function|return|if|true|false|import|from|class)\b|("[^"]*"|'[^']*'|\b\d+\.?\d*\b)|([\w$]+)(?=\()/g
  let start=0
  for(const hit of s.matchAll(regex)){
    node.append(s.slice(start,hit.index),el(hit[1]?'b':hit[2]?'i':'em','',hit[0]))
    start=hit.index+hit[0].length
  }
  node.append(s.slice(start))
}
function cell(op,right=false){
  const add=op?.op==='+',del=op?.op==='-'
  const node=el('div','cell '+(add?'add':del?'del':''))
  if(!op)return node
  const num=n=>el('span','num',n||'')
  if(unified)node.append(num(add?null:op.line),num(del?null:op.next||op.line))
  else node.append(num(right?op.next||op.line:op.line))
  const code=el('code')
  const content=op.text.replace(/(?:\r\n|\r|\n)$/,'')
  if(/\.[cm]?[jt]sx?$|\.json$/i.test((right||add?to:from)||'')&&content.length<2500)sourceLine(code,content)
  else code.textContent=content
  if(add||del){
    const suffix=op.text.slice(content.length)
    const other=(add?index.old.get(from):index.new.get(to))?.text
    if(other!==undefined&&(other.includes(content+'\r')||other.includes(content+'\n')||other.endsWith(content))){
      const end=suffix==='\r\n'?'CRLF':suffix==='\n'?'LF':suffix==='\r'?'CR':t('noEnd')
      if(!linesEndingSame(other,content,suffix))code.append(el('span','eol',end))
    }
  }
  node.append(el('span','sign',add?'+':del?'−':''),code)
  return node
}
function linesEndingSame(other,content,suffix){
  return MoveReview.lines(other).includes(content+suffix)
}
function showDiff(){
  const area=$('diff')
  area.replaceChildren()
  $('paths').replaceChildren()
  for(const path of [from,to]){
    const title=el('span')
    if(path)title.append(fileIcon(path),document.createTextNode(path))
    else title.textContent='—'
    $('paths').append(title)
  }
  $('inline').setAttribute('aria-pressed',unified)
  $('split').setAttribute('aria-pressed',!unified)
  const old=index.old.get(from)?.text,next=index.new.get(to)?.text
  const ops=MoveReview.diff(old||'',next||'')
  const both=!!(from&&to)
  const plus=ops.filter(o=>o.op==='+').length,minus=ops.filter(o=>o.op==='-').length
  $('stats').replaceChildren()
  if(both)$('stats').append(el('span','plus','+'+plus),el('span','minus','−'+minus))
  if(!both||old===next)area.append(el('div','note',t(!both?'noPair':'unchanged')))
  if(!both)return
  const row=(a,b)=>{
    const line=el('div',unified?'line unified':'line')
    line.append(cell(a))
    if(!unified)line.append(cell(b,true))
    area.append(line)
  }
  for(let i=0;i<ops.length;){
    const op=ops[i]
    if(op.op==='='){
      if(!$('only').checked)row(op,op)
      i++
    }else if(unified)row(ops[i++])
    else{
      const dels=[],adds=[]
      while(i<ops.length&&ops[i].op!=='='){
        const v=ops[i++]
        ;(v.op==='-'?dels:adds).push(v)
      }
      for(let j=0;j<Math.max(dels.length,adds.length);j++)row(dels[j],adds[j])
    }
  }
}
$('only').onchange=showDiff
for(const id of ['inline','split'])$(id).onclick=()=>{unified=id==='inline';showDiff()}
function render(keep=false){
  const top=$('scroll').scrollTop,diffTop=$('diff').scrollTop
  $('undo').disabled=!historyStack.length
  $('source').className='tag'+(data===sample?'':' user')
  $('source').replaceChildren(icon(data===sample?'sample':'folder'),t(data===sample?'sampleData':'user'))
  $('note').textContent=t(notice)||''
  $('value').textContent=threshold+'%'
  $('threshold').style.setProperty('--pos',threshold+'%')
  map()
  inspect()
  showDiff()
  $('scroll').scrollTop=top
  $('diff').scrollTop=keep?diffTop:0
}
const modal=$('dialog')
let pending=null,session=0
function openBox(box,title) {
  for(const section of ['loadBox','saveBox','helpBox','guardBox']) $(section).hidden=section!==box
  $('modalTitle').textContent=t(title)
  if(!modal.open)modal.showModal()
  $('close').focus()
}
function replaceWith(next){
  if(data!==sample&&(data.old.length||data.new.length)){
    pending=next
    openBox('guardBox','guardTitle')
    $('keep').focus()
  }else{
    modal.close()
    reset(next)
  }
}
$('discard').onclick=()=>{modal.close();reset(pending);pending=null}
$('sample').onclick=()=>replaceWith(sample)
$('help').onclick=()=>openBox('helpBox','help')
$('export').onclick=()=>openBox('saveBox','export')
for(const id of ['close','cancel','keep'])$(id).onclick=()=>modal.close()
modal.onclose=()=>{session++;pending=null}
function problem(code){
  $('problem').textContent=t(code)||t('format')
  $('problem').hidden=!code
}
function busy(value){
  for(const id of ['oldData','newData','oldPick','newPick','oldDir','newDir','apply'])$(id).disabled=value
}
$('import').onclick=()=>{
  session++
  busy(false)
  problem('')
  for(const side of ['old','new'])$(side+'Data').value=data===sample?'':JSON.stringify(data[side],null,2)
  openBox('loadBox','import')
  $('oldPick').focus()
}
for(const side of ['old','new']){
  for(const [button,key] of [['Pick','Files'],['Dir','Folder']]){
    const picker=$(side+key)
    $(side+button).onclick=()=>picker.click()
    picker.onchange=async()=>{
      const ticket=session, files=Array.from(picker.files)
      picker.value=''
      if(!files.length)return
      busy(true)
      problem('reading')
      try{
        if(files.length>60)throw new Error('count')
        if(files.some(f=>f.size>72000))throw new Error('size')
        const entries=[]
        for(const f of files){
          const path=f.webkitRelativePath?f.webkitRelativePath.split('/').slice(1).join('/'):f.name
          const text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await f.arrayBuffer())
          if(session!==ticket)return
          entries.push({path,text})
        }
        MoveReview.prepare(entries)
        if(session===ticket){
          $(side+'Data').value=JSON.stringify(entries,null,2)
          problem('')
        }
      }catch(e){if(session===ticket)problem(Object.hasOwn(messages[lang],e.message)?e.message:'readError')}
      finally{if(session===ticket)busy(false)}
    }
  }
}
$('apply').onclick=async()=>{
  const ticket=session
  busy(true)
  problem('working')
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
  if(ticket!==session||!modal.open)return
  try{
    const parse=side=>{
      const s=$(side+'Data').value
      if(s.length>2097152)throw new Error('limit')
      try{return JSON.parse(s)}catch{throw new Error('json')}
    }
    const next={old:parse('old'),new:parse('new')}
    MoveReview.prepare(next.old)
    MoveReview.prepare(next.new)
    problem('')
    replaceWith(next)
  }catch(e){problem(e.message)}
  finally{busy(false)}
}
for(const id of ['json','pairs','unpaired'])$(id).onclick=()=>{
  const json=id==='json'
  const body=json?JSON.stringify({...report,source:data===sample?'sample':'import'},null,2):'\ufeff'+MoveReview.csv(report,id)
  const url=URL.createObjectURL(new Blob([body],{type:json?'application/json':'text/csv;charset=utf-8'}))
  const link=el('a')
  link.download='LXMoveRaintree-'+(data===sample?'sample-':'')+(json?'review.json':id+'.csv')
  link.href=url
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
  modal.close()
  notice='saved'
  $('note').textContent=t(notice)
}
translate()
reset(sample)
new ResizeObserver(drawWires).observe($('bridge'))
