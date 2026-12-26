'use strict'
const $=id=>document.getElementById(id)
const tag=(name,cls='',text='')=>{
  const el=document.createElement(name)
  el.className=cls
  el.textContent=text
  return el
}
const paths={
  lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
  book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  folder:'M3 18V5h7l2 3h9v3 M2 19l3-8h17l-3 8z',
  arrow:'M3 12h18m-7-7 7 7-7 7',
  swap:'M4 8h16l-4-4 M20 16H4l4 4',
  map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z M9 3v15m6-12v15',
  sample:'M5 3h14v18H5z M9 3v18m3-13h4m-4 4h3',
  code:'M7 7l-5 5 5 5m10-10 5 5-5 5m-3-14-4 18',
  markdown:'M3 18V6l5 7 5-7v12m5-11v11m-3-3 3 3 3-3',
  raw:'M3 5h18M3 12h18M3 19h11',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  close:'M6 6l12 12M18 6 6 18',
  review:'M5 5h14v16H5z M9 3h6v4H9z M8 14l3 3 5-6',
  outputs:'M3 4h18v13H3z M9 21h6m-3-4v4M7 8l2.5 2.5L7 13m5 0h4',
  metadata:'M9 3q-4 0-3 5 0 4-3 4 3 0 3 4-1 5 3 5m6-18q4 0 3 5 0 4 3 4-3 0-3 4 1 5-3 5',
  attachments:'M20 11l-8 8a6 6 0 0 1-9-8l8-8a4.3 4.3 0 0 1 6 6l-8 8a2.2 2.2 0 0 1-3-3l7-7',
  link:'M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2 M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
  up:'M6 15l6-6 6 6', down:'M6 9l6 6 6-6', plus:'M12 4v16M4 12h16',
  expand:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5m0-9v.5',
  ok:'M4 12l5 5L20 6',
  notebook:'M5 3h15v18H5zM9 3v18M3 7h4m-4 5h4m-4 5h4'
}
function svgNode(name,attrs){
  const x=document.createElementNS('http://www.w3.org/2000/svg',name)
  for(const [key,val] of Object.entries(attrs)) x.setAttribute(key,val)
  return x
}
function icon(name){
  const el=svgNode('svg',{viewBox:'0 0 24 24',class:'icon','aria-hidden':'true'})
  el.append(svgNode('path',{d:paths[name]}))
  return el
}
const strings={
  privacy:['Offline only','仅限离线'],guide:['Guide','使用指南'],sample:['Sample','示例'],
  example:['Load sample','载入示例'],open:['Open file','打开文件'],reset:['Clear workspace','清空工作区'],
  choose:['Open a .py or .ipynb file','打开 .py 或 .ipynb 文件'],
  local:['Files stay here. Code never runs.','文件仅在本机处理，程序不会执行代码。'],
  busy:['Reading your file…','正在读取文件…'],notebook:['Notebook','笔记本'],script:['Python script','Python 脚本'],
  reverse:['Use the result as input','用转换结果反向转换'],preview:['Linked cell previews','联动单元预览'],
  linked:['Linked scrolling','同步滚动'],review:['Export review','导出检查'],
  saveMap:['Save companion map','保存配套映射'],load:['Load companion map','加载配套映射'],
  remove:['Remove map','移除映射'],clear:['Clear all outputs','清除全部输出'],
  prev:['Previous cell','上一单元'],next:['Next cell','下一单元'],close:['Close','关闭'],
  inspect:['View full cell','查看完整单元'],code:['Code','代码'],markdown:['Markdown','Markdown'],raw:['Raw','原文'],
  outputs:['Outputs','输出'],metadata:['Metadata fields','元数据字段'],attachments:['Attachments','附件'],
  cell:['Cell','单元'],id:['Cell ID','单元 ID'],type:['Type','类型'],input:['Source','源文件'],result:['Result','转换结果'],
  exported:['Only the map keeps outputs, attachments and metadata. Save it separately and keep it private.','只有映射保留输出、附件和元数据。请另存并妥善保管。'],
  clean:['The script keeps cell IDs. A map also preserves original source formatting.','脚本保留单元 ID。映射还会保留原有源码格式。'],
  fresh:['New','新建'],restored:['Restored','已恢复'],edited:['Edited','已修改'],cleared:['Outputs cleared','输出已清空'],
  noMap:['Building from source only. Load a matching map to restore saved details.','当前仅由源码重建。加载匹配的映射可恢复原有信息。'],
  mapped:['Original → retained. Changed cells lose their details. Code changes clear results from that point on.','原有数量 → 保留数量。修改过的单元会丢弃旧信息，代码变化处及后续输出会清空。'],
  ignored:['Marker titles and extra options will be omitted.','分隔行上的标题和额外选项将被丢弃。'],
  noCells:['No cells. You can still download the empty result.','没有单元，仍可下载空白结果。'],
  empty:['Empty cell','空单元'],output:['Output','输出'],details:['Notebook data','笔记本数据'],
  more:['Preview shortened. Open the full cell for all lines.','预览已截短，可查看完整单元。'],
  saved:['Download started','已发起下载'],lost:['The previous preview is still shown.','仍显示之前的预览。'],
  onlyMap:['In map only','仅存于映射'],retained:['Retained','已保留'],
  use:['Convert a file','转换文件'],
  useText:['Open a UTF-8 .ipynb (format 4) or .py file. Review the paired cells and download the result. Each input is limited to 16 MiB and 5,000 cells. Your original is never changed.',
    '打开 UTF-8 的 .ipynb（第 4 版）或 .py 文件，核对两侧单元后下载结果。每个输入文件限 16 MiB、5,000 个单元。原文件不会改动。'],
  keep:['Rebuild with a map','使用映射重建'],
  keepText:['Save the .py and its optional map separately. Keep the id on each # %% line when editing. Reopen the script and load its map. The map contains the original notebook, including potentially sensitive data. Only use your own trusted maps.',
    '分别保存 .py 和可选映射。编辑时保留每行 # %% 上的 id。重新打开脚本并加载配套映射。映射中含原笔记本，可能包含敏感内容，请只用自己可信的映射。'],
  safety:['Review before use','使用前检查'],
  safeText:['Code changes clear outputs and execution counts from the first difference onward. Results are historical. Clear all outputs if dependencies changed. Numeric list previews use saved text. No code, HTML or attachments run here.',
    '从第一处代码变化开始，清空该处及后续输出和执行计数。保留的结果属于历史记录，如依赖变化，请清除全部输出。数列预览取自已存文本。这里不运行代码、HTML 或附件。'],
  keys:['Script format and navigation','脚本格式和定位'],
  keyText:['Use # %% at the start of a line. For # %% [markdown] or [raw], prefix text with #. Scripts use LF. Select a pair and use ↑ or ↓ to move. Enter selects a cell. Use the center arrows to reverse the result with its map in memory.',
    '用行首的 # %% 分隔单元。在 # %% [markdown] 或 [raw] 之后用 # 注释正文。脚本采用 LF 换行。选中后用 ↑ 或 ↓ 定位，回车选择单元。点击中间双箭头可在内存中携带映射反向转换。']
}
const storageKey='LXNotebookBeryl.lang'
let lang='en'
try { if (localStorage.getItem(storageKey)==='zh-CN') lang='zh-CN' } catch {}
const zh=()=>lang==='zh-CN'
const t=k=>strings[k][zh()?1:0]
const num=i=>String(i+1).padStart(2,'0')
const label=(el,key)=>{el.title=t(key);el.setAttribute('aria-label',t(key))}
const example=JSON.stringify({
  nbformat:4,nbformat_minor:5,metadata:{language_info:{name:'python'},title:'Coastal tides'},
  cells:[
    {cell_type:'markdown',id:'overview',metadata:{},source:'# Coastal tide survey\nWater levels at North Pier, sampled every 3 hours.'},
    {cell_type:'code',id:'readings',metadata:{tags:['observations']},
      source:'levels = [0.8, 1.4, 2.3, 1.7, 0.9, 1.3, 2.1, 1.5]\nprint(levels)',execution_count:1,
      outputs:[{output_type:'stream',name:'stdout',text:'[0.8, 1.4, 2.3, 1.7, 0.9, 1.3, 2.1, 1.5]\n'}]},
    {cell_type:'markdown',id:'peak',metadata:{},source:'## High water\nFind the highest reading in meters.\n[Field notes](attachment:notes.txt)',
      attachments:{'notes.txt':{'text/plain':'Synthetic readings for the conversion example.'}}},
    {cell_type:'code',id:'summary',metadata:{tags:['summary']},source:'peak = max(levels)\nprint(f"High water: {peak} m")',
      execution_count:2,outputs:[{output_type:'stream',name:'stdout',text:'High water: 2.3 m\n'}]},
    {cell_type:'code',id:'next',source:'',metadata:{},outputs:[],execution_count:null}
  ]
})
let data, result, active=1, error, notice, generation=0, pageStart=0
const windowSize=60
const fileOut=()=>data.name.replace(/\.(py|ipynb)$/i,result.fromNotebook?'.py':'.ipynb')
const mapOut=()=>data.name.replace(/\.ipynb$/i,'.beryl.json')
function title(parent,left,right){
  parent.replaceChildren(tag('span','',left),icon('arrow'),tag('span','',right))
}
function language(){
  document.documentElement.lang=lang
  document.title='LXNotebookBeryl · '+t('notebook')+' ↔ '+t('script')
  for(const el of document.querySelectorAll('[data-t]')) el.textContent=t(el.dataset.t)
  for(const el of document.querySelectorAll('[data-icon]')) {
    el.querySelector('.icon')?.remove()
    el.prepend(icon(el.dataset.icon))
  }
  for(const el of document.querySelectorAll('[data-label]')) label(el,el.dataset.label)
  $('en').setAttribute('aria-pressed',!zh())
  $('zh').setAttribute('aria-pressed',zh())
}
function fileHead(el,name,isNB,side) {
  const im=tag('span','format '+(isNB?'nb':'py'))
  im.append(icon(isNB?'notebook':'code'))
  const str=tag('strong','',name)
  str.title=name
  el.replaceChildren(im,str,tag('span','kind',t(side)))
}
function paint(code,line){
  const tokens=line.match(/#[^\n]*|"[^"]*"|'[^']*'|\b(?:for|def|if|import|in|from|return|print|max|len|range|as|True|False|None)\b|\b\d+(?:\.\d+)?|./gu) || []
  let plain=''
  for(const v of tokens) {
    const cls=v[0]==='#' ? 'comment' : /^["']/.test(v) ? 'string' : /^\d/.test(v) ? 'number' :
      v.length>1 && /^[a-zA-Z]/.test(v) ? 'keyword' : ''
    if (cls) {
      if (plain) code.append(plain)
      plain=''
      code.append(tag('span',cls,v))
    } else plain+=v
  }
  code.append(plain)
}
function sourceText(str,mode) {
  const box=tag('span','source '+mode)
  const lines=str.slice(0,660).split(/\r\n?|\n/)
  if (!str) box.append(tag('em','',t('empty')))
  for(const line of lines.slice(0,6)) {
    if (!str) break
    const span=tag('span','line')
    if(mode==='markdown') {
      if (/^#{1,3} /.test(line)) span.classList.add('headline')
      span.textContent=line.replace(/^#{1,3} /,'')
    } else if(mode==='raw') span.textContent=line
    else if (mode==='script' && !box.childNodes.length && /^#\s*%%/.test(line)) {
      span.classList.add('marker')
      span.textContent=line
    } else paint(span,line)
    box.append(span)
  }
  if (lines.length>6 || str.length>660) box.append(tag('span','more',t('more')))
  return box
}
// Only finite lists of numbers from saved plain text can produce a chart.
function outputView(outputs){
  const area=tag('span','output')
  const head=tag('span','outTitle',t('output')+(outputs.length>1?' × '+outputs.length:''))
  head.prepend(icon('outputs'))
  const o=outputs[0]
  const plain=Beryl.join(o.output_type==='stream'?o.text:o.data?.['text/plain'] || '')
  const s=plain.slice(0,180).trimEnd()
  area.append(head,tag('span','plainOut',s || o.output_type))
  if (plain.length<=180 && s.trimStart().startsWith('[')) {
    let list
    try {list=JSON.parse(s)} catch {}
    if (Array.isArray(list) && list.length>=3 && list.length<=24 &&
        list.every(v=>Number.isFinite(v)&&Math.abs(v)<1e100)) {
      const min=Math.min(...list),max=Math.max(...list)
      const points=list.map((v,i)=>[6+388*i/(list.length-1),48-39*(v-min)/(max-min || 1)])
      const chart=svgNode('svg',{viewBox:'0 0 400 56',preserveAspectRatio:'none','aria-hidden':'true'})
      const coords=points.map(p=>p.join(',')).join(' ')
      chart.append(svgNode('path',{d:'M6 54V2 M103 54V2 M200 54V2 M297 54V2 M394 54V2 M6 28H394',stroke:'#cddfdc','stroke-dasharray':'3 4'}))
      chart.append(svgNode('polygon',{points:'6,54 '+coords+' 394,54',fill:'#13ad9a','fill-opacity':'.14'}))
      chart.append(svgNode('polyline',{points:coords,fill:'none',stroke:'#078373','stroke-width':'2.3','stroke-linejoin':'round'}))
      for(const [cx,cy] of points) chart.append(svgNode('circle',{cx,cy,r:3.4,fill:'white',stroke:'#078373','stroke-width':2}))
      area.append(chart)
    }
  }
  return area
}
function cellView(row,i,nb) {
  const c=row.cell
  const el=tag('span','sheet '+(nb?'notebook':'scriptPage'))
  const head=tag('span','rowHead')
  const type=tag('span','type',t(c.cell_type))
  type.prepend(icon(c.cell_type))
  head.append(tag('span','index',num(i)),type)
  if (nb && c.execution_count!=null) head.append(tag('span','count','['+c.execution_count+']'))
  if (nb && c.attachments && Object.keys(c.attachments).length) {
    const a=tag('span','count',String(Object.keys(c.attachments).length))
    a.prepend(icon('attachments'))
    head.append(a)
  }
  if (!result.fromNotebook && nb) head.append(tag('span','state '+row.state,t(row.state)))
  el.append(head,sourceText(nb?Beryl.join(c.source):row.script,nb?c.cell_type:'script'))
  if (nb && c.outputs?.length) el.append(outputView(c.outputs))
  if (!nb && result.fromNotebook && (c.outputs?.length || Object.keys(c.attachments||{}).length)) {
    const note=tag('span','omitted',t('onlyMap')+' · '+(c.outputs?.length?t('outputs'):t('attachments')))
    note.prepend(icon('map'))
    el.append(note)
  }
  return el
}
function drawRows(){
  const host=$('paper')
  host.replaceChildren()
  const rows=result.rows
  if (!rows.length) { host.append(tag('p','empty',t('noCells'))); return }
  pageStart=Math.floor(active/windowSize)*windowSize
  const edge=(txt,idx)=>{
    const btn=tag('button','edge',txt)
    btn.onclick=()=>choose(idx,true)
    host.append(btn)
  }
  if (pageStart) edge('↑ '+t('prev'),pageStart-1)
  rows.slice(pageStart,pageStart+windowSize).forEach((row,offset)=>{
    const i=pageStart+offset
    const button=tag('button','pair')
    const track=tag('span','track')
    const point=tag('span','point')
    point.append(icon('link'))
    track.append(point)
    button.append(cellView(row,i,result.fromNotebook),track,cellView(row,i,!result.fromNotebook))
    button.onclick=()=>choose(i,false)
    button.onkeydown=e=>{
      if (['ArrowUp','ArrowDown','Home','End'].includes(e.key)){
        e.preventDefault()
        choose(e.key==='Home'?0:e.key==='End'?rows.length-1:i+(e.key==='ArrowUp'?-1:1),true)
      }
    }
    button.setAttribute('aria-label',t('cell')+' '+num(i)+' · '+t(row.cell.cell_type)+' · '+Beryl.join(row.cell.source).slice(0,100))
    host.append(button)
  })
  if (pageStart+windowSize<rows.length) edge('↓ '+t('next'),pageStart+windowSize)
}

function lineItem(text,value,ico) {
  const el=tag('div','item'), key=tag('span','key',text)
  if (ico) key.prepend(icon(ico))
  const val=tag('strong','',value)
  val.title=value
  el.append(key,val)
  return el
}
function choose(index,focus=false,scroll=true){
  if (!result?.rows.length) return
  active=Math.max(0,Math.min(index,result.rows.length-1))
  if (active<pageStart || active>=pageStart+windowSize) drawRows()
  const pairs=$('paper').querySelectorAll('.pair')
  pairs.forEach((el,i)=>el.setAttribute('aria-pressed',pageStart+i===active))
  const selected=pairs[active-pageStart]
  if (focus) selected.focus({preventScroll:true})
  if (scroll) selected.scrollIntoView({block:'nearest'})
  const row=result.rows[active],c=row.cell
  $('prev').disabled=!active
  $('next').disabled=active===result.rows.length-1
  $('cellTitle').textContent=t('cell')+' '+num(active)
  $('cellStats').replaceChildren(lineItem(t('id'),c.id),lineItem(t('type'),t(c.cell_type)),
    lineItem(t('outputs'),String(c.outputs?.length || 0)),lineItem(t('attachments'),String(Object.keys(c.attachments || {}).length)))
}
function messages(){
  $('error').hidden=!error
  $('error').textContent=error ? Beryl.explain(error,zh())+(result?' '+t('lost'):'') : ''
  $('notice').textContent=notice ? t('saved')+' · '+notice : ''
}
function draw(keep=false) {
  const before=$('paper').scrollTop
  language()
  messages()
  $('workspace').hidden=!result
  $('blank').hidden=Boolean(result)
  $('reset').disabled=!result
  $('sampleTag').hidden=!data?.sample
  if (!result) {
    $('direction').textContent=t('use')
    $('paper').replaceChildren()
    $('cellStats').replaceChildren()
    $('mapName').textContent=''
    $('inputHead').replaceChildren()
    $('outputHead').replaceChildren()
    return
  }
  const {fromNotebook:nb,stats,rows,prior}=result
  title($('direction'),t(nb?'notebook':'script'),t(nb?'script':'notebook'))
  fileHead($('inputHead'),data.name,nb,'input')
  fileHead($('outputHead'),fileOut(),!nb,'result')
  $('save').replaceChildren(icon('download'),(zh()?'下载 ':'Download ')+(nb?'.py':'.ipynb'))
  $('saveMap').hidden=!nb
  $('options').hidden=nb
  $('loadMap').hidden=Boolean(prior)
  $('removeMap').hidden=!prior
  $('clearLine').hidden=!prior
  $('mapName').textContent=data.mapName || ''
  $('clearOutputs').checked=Boolean(data.clear)
  $('detail').hidden=!rows.length
  $('summary').replaceChildren()
  const fields=['outputs','attachments','metadata']
  for(const key of fields) {
    const value=(prior?prior[key]+' → ':'')+stats[key]
    $('summary').append(lineItem(t(key),value,key))
  }
  const hint=nb ? (fields.some(k=>stats[k])?'exported':'clean') : prior?'mapped':'noMap'
  $('advice').replaceChildren(icon('info'),tag('span','',t(hint)+(result.ignored?' '+t('ignored'):'')))
  $('totals').textContent=[zh()?rows.length+' 个单元':rows.length+(rows.length===1?' cell':' cells'),
    ...['code','markdown','raw'].filter(k=>stats[k]).map(k=>stats[k]+' '+t(k))].join('   ·   ')
  drawRows()
  choose(active,false,false)
  $('paper').scrollTop=keep ? before : 0
}
function install(next,index=0,keep=false) {
  const converted=Beryl.convert(next.name,next.text,next.map,next.clear)
  if (new Blob([converted.text]).size>Beryl.limit || (converted.map && new Blob([converted.map]).size>Beryl.limit)) Beryl.fail('size')
  data=next
  result=converted
  active=index
  notice=error=null
  draw(keep)
}
function attempt(fn){
  try { fn() } catch(e) {
    notice=null
    error=e
    messages()
  }
}
function busy(value){
  $('app').setAttribute('aria-busy',String(value))
  $('busy').hidden=!value
  $('workspace').inert=value
}
function replace(fn){
  generation++
  busy(false)
  attempt(fn)
}
async function load(input,asMap){
  const file=input.files[0]
  if (!file) return
  input.value=''
  const current=++generation
  busy(true)
  try {
    if (file.size>Beryl.limit) Beryl.fail('size')
    const text=Beryl.decode(await file.arrayBuffer())
    if (generation!==current) return
    if (asMap) install({...data,map:text,mapName:file.name},active,true)
    else install({name:file.name,text})
  } catch(e) {
    if (generation===current) {error=e;notice=null;messages()}
  } finally { if (generation===current) busy(false) }
}
function download(name,content){
  const el=tag('a')
  el.download=name
  el.href=URL.createObjectURL(new Blob([content],{type:'application/octet-stream'}))
  el.click()
  setTimeout(()=>URL.revokeObjectURL(el.href),30000)
  notice=name
  messages()
}
function modal(heading,items) {
  $('dialogTitle').textContent=heading
  $('dialogText').replaceChildren(...items)
  document.querySelector('dialog').showModal()
  $('dialogText').scrollTop=0
}
function switchLanguage(next,persist) {
  lang=next==='zh-CN'?'zh-CN':'en'
  if (persist) try {localStorage.setItem(storageKey,lang)} catch {}
  draw(true)
}
$('guide').onclick=()=>modal(t('guide'),[['use','useText'],['keep','keepText'],['safety','safeText'],['keys','keyText']]
  .flatMap(([a,b])=>[tag('h3','',t(a)),tag('p','',t(b))]))
$('inspect').onclick=()=>{
  const {cell,script}=result.rows[active]
  modal(t('cell')+' '+num(active),[tag('h3','',t('script')),tag('pre','',script),
    tag('h3','',t('details')),tag('pre','',JSON.stringify(cell,null,2))])
}
$('closeDialog').onclick=()=>{
  document.querySelector('dialog').close()
  $('dialogText').replaceChildren()
}
$('en').onclick=()=>switchLanguage('en',true)
$('zh').onclick=()=>switchLanguage('zh-CN',true)
window.addEventListener('storage',e=>{if (e.key===storageKey) switchLanguage(e.newValue,false)})
$('open').onclick=$('browse').onclick=()=>$('source').click()
$('source').onchange=e=>load(e.target,false)
$('mapping').onchange=e=>load(e.target,true)
$('loadMap').onclick=()=>$('mapping').click()
$('removeMap').onclick=()=>attempt(()=>install({...data,map:null,mapName:null,clear:false},active,true))
$('clearOutputs').onchange=e=>attempt(()=>install({...data,clear:e.target.checked},active,true))
$('reset').onclick=()=>replace(()=>{
  notice=data=result=error=null
  draw()
  $('browse').focus()
})
$('save').onclick=()=>download(fileOut(),result.text)
$('saveMap').onclick=()=>download(mapOut(),result.map)
$('prev').onclick=()=>choose(active-1)
$('next').onclick=()=>choose(active+1)
$('reverse').onclick=()=>attempt(()=>{
  const next={name:fileOut(),text:result.text,sample:data.sample}
  if (result.fromNotebook) Object.assign(next,{map:result.map,mapName:mapOut()})
  install(next,active,true)
})
$('example').onclick=()=>replace(()=>install({name:'coastal_tides.ipynb',text:example,sample:true},1))
$('example').onclick()
