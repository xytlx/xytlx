'use strict'
;(()=>{
const $=id=>document.getElementById(id)
const E=(tag,cls='',text='')=>{const n=document.createElement(tag);if(cls)n.className=cls;n.textContent=text;return n}
const replace=(el,...nodes)=>el.replaceChildren(...nodes)
const icons={
  code:'M8 6l-6 6 6 6M16 6l6 6-6 6M14 3l-4 18',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.3Q12 12.5 12 14m0 3v.2',
  add:'M12 4v16M4 12h16',swap:'M3 8h17l-4-4M21 16H4l4 4',
  resolve:'M4 4h7l4 4-4 4H4zM15 8h5M4 17h5m4 0 3 3 5-6',
  search:'M17 10A7 7 0 1 1 3 10a7 7 0 0 1 14 0m-2 5 6 6',
  shield:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8 11l3 3 5-5',
  map:'M3 5h4m3 0h11M3 12h4m3 0h6M3 19h4m6 0h8',
  branch:'M6 7v10m0-5q12 0 12-5M9 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0m12 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0M9 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  list:'M4 5h1m4 0h11M4 12h1m4 0h11M4 19h1m4 0h11',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  report:'M5 2h10l4 4v16H5zM9 10h6m-6 4h6m-6 4h4M14 2v5h5',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  reset:'M4 4v6h6M4 10a8.5 8.5 0 1 1 1 7',
  upload:'M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5',
  edit:'M15 5l4 4M4 16 17 3l4 4L8 20l-5 1z',
  check:'M4 12l5 5 11-11',done:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M7 12l3 3 7-7',
  alert:'M12 3 2 21h20zM12 9v5m0 3v.2',remove:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  box:'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10M7 5l9 5',
  minus:'M4 12h16',clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2'
}
const ns='http://www.w3.org/2000/svg'
function svg(tag,attrs) {
  const el=document.createElementNS(ns,tag)
  for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value)
  return el
}
function icon(key) {
  const node=svg('svg',{viewBox:'0 0 24 24',class:'ico','aria-hidden':'true'})
  node.append(svg('path',{d:icons[key]}))
  return node
}
let language='en'
try{if(localStorage.getItem('lxvb.language')==='zh-CN')language='zh-CN'}catch{}
const words={
newRegistry:['New registry','新建登记表'],confirmNew:['Start empty? This replaces the current registrations.','要新建空白登记表并替换当前登记吗？'],chartArea:['Registration results','登记结果'],context:['MCP tool registry','MCP 工具版本登记'],title:['Tool versions','工具版本'],actions:['Find an action','查找操作'],help:['Guide','使用指南'],
edit:['Edit JSON','编辑 JSON'],add:['Add version','添加版本'],demo:['Restore sample','恢复示例'],sample:['Sample registry','示例登记表'],custom:['Your registry','自定义登记表'],
baseline:['Baseline','基准版本'],target:['Target release','目标版本'],swap:['Swap releases','交换版本'],resolve:['Resolve versions','解析版本'],
rule:['Match the server release, exclude deprecated tools, then rank by priority and version.','先匹配服务版本并排除弃用项，再按优先级和工具版本排序。'],
map:['Version ranges','版本范围'],diff:['Upgrade diff','升级对比'],filter:['Filter registrations','筛选登记行'],
out:['Target manifest','目标清单'],json:['Show JSON','查看 JSON'],list:['Show selected versions','查看所选版本'],
saveList:['Save tools/list','保存 tools/list'],saveReport:['Save decision report','保存选择报告'],fileHint:['JSON files go to your browser downloads.','JSON 文件保存至浏览器下载位置。'],
privacy:['Offline · No tools run. Only your language choice is saved.','离线运行 · 不执行工具，仅保存语言偏好。'],
editor:['Edit registry JSON','编辑登记表 JSON'],editorInfo:['Paste an array or open a local JSON file (256 KiB max). Apply replaces the current registry. Save your data before closing the page.','粘贴数组或打开本地 JSON 文件（最多 256 KiB）。应用后将替换当前登记表，关闭页面前请保存数据。'],
import:['Open JSON','打开 JSON'],saveInput:['Save this draft','保存当前草稿'],raw:['Registration array','登记数组'],cancel:['Cancel','取消'],apply:['Apply registry','应用登记'],
name:['Tool name','工具名'],version:['Tool version','工具版本'],range:['Server range','服务版本范围'],priority:['Priority','优先级'],description:['Description','说明'],schema:['Input schema (JSON)','输入模式（JSON）'],deprecated:['Deprecated','已弃用'],remove:['Delete row','删除此行'],
close:['Close','关闭'],findHint:['Enter focuses the first match. Esc returns to your previous control.','按 Enter 聚焦首项，Esc 回到原控件。'],
picked:['tools selected','个工具入选'],one:['tool selected','个工具入选'],rows:['registrations','条登记'],excluded:['excluded','条淘汰'],
editRow:['Edit row','编辑行'],changed:['Changed','已改选'],added:['Added','新增'],removed:['Removed','移除'],unchanged:['Unchanged','不变'],absent:['Not selected','均未选'],all:['All rows','全部登记'],winners:['Selected','已选中'],losers:['Excluded','已淘汰'],conflicts:['Conflicts','冲突'],conflict:['Conflict','冲突'],change:['Decision','选择结果'],outcome:['Outcome','结果'],
optional:['Optional','选填'],before:['Before','升级前'],after:['After','升级后'],row:['Row','行号'],busy:['Resolving…','解析中…'],dirty:['Resolve to refresh','请重新解析'],error:['Check your input','请检查输入'],tie:['Resolve ties first','请先解决并列冲突'],
empty:['No registrations. Add a version or open a JSON array.','没有登记，请添加版本或打开 JSON 数组。'],noRows:['No matching rows. Change the filter.','无匹配行，请更换筛选条件。'],none:['No tools selected. Check the target release and ranges.','没有工具入选，请核对目标版本和范围。'],
draft:['Results are paused until you resolve the current inputs.','请解析当前输入以更新结果。'],needBase:['Enter a baseline to compare two releases.','请填写基准版本以对比两个版本。'],
match:['Selected range','入选范围'],ticks:['Sampled releases · equally spaced','版本采样 · 等距排列'],tool:['Tool','工具'],chart:['Release samples','版本采样'],why:['Selected row','入选行'],saveOk:['Download requested','已请求下载'],invalidFile:['Choose a readable UTF-8 JSON file up to 256 KiB.','请选择不超过 256 KiB 的可读 UTF-8 JSON 文件。'],
confirmDraft:['Replace the edited draft?','替换已编辑的草稿？'],confirmSample:['Replace this registry and both releases with the sample?','用示例替换此登记表及两个版本？'],confirmRemove:['Delete this registration?','删除这条登记？'],discard:['Discard unsaved edits?','放弃未保存的编辑？'],missing:['No matching action','未找到操作'],
how:['1. Bring your definitions','1. 导入定义'],howBody:['Choose New registry to start empty and Add version to enter a row, or use Edit JSON to open an array. Each row needs name, version and range. Optional fields are priority (−9999 to 9999, default 0), deprecated (default false), title, description, inputSchema and outputSchema. Omitted input schemas describe an object with no declared fields. Up to 500 rows.','用“新建登记表”从空白开始，“添加版本”逐行登记，或在“编辑 JSON”中导入数组。每行必填 name、version 和 range。可选 priority（−9999 到 9999，默认 0）、deprecated（默认 false）、title、description、inputSchema 和 outputSchema。省略输入模式时使用未声明字段的对象。最多 500 行。'],
ranges:['2. Match a server release','2. 匹配服务版本'],rangesBody:['Use full SemVer such as 2.1.0 or 2.1.0-rc.1. Ranges accept *, exact versions, or up to 8 space-separated tests like >=1.0.0 <3.0.0. Use = > >= < <= directly before the version. A single ~ stops at the next minor, ^ at the next change to the first nonzero component (patch for 0.0.0). Prereleases compare directly. Build labels never break ties. No x, || or hyphen ranges. Dots sample ordered releases, not elapsed time.','请用完整版本，如 2.1.0 或 2.1.0-rc.1。范围支持 *、精确版本，或由空格分隔的最多 8 个条件，如 >=1.0.0 <3.0.0。运算符 = > >= < <= 紧接版本号。单独使用 ~ 时上界为下一次版本，^ 为首个非零位递增后的版本（0.0.0 递增补丁位），均不含上界。预发布版直接参与排序，构建标签不用于打破并列。不支持 x、|| 和连字符范围。图中圆点按版本顺序采样，不代表时间间隔。'],
decide:['3. Review and export','3. 核对并导出'],decideBody:['Resolve chooses the highest priority, then highest tool version per exact name. Edit tied rows to unlock export. Clear Baseline for a target-only check. Save tools/list for static definitions, the report for row decisions, or the JSON draft to reopen later. No schema references are fetched. Review untrusted content before using it elsewhere.','解析时按工具名精确分组，先选高优先级，再选高工具版本。编辑并列行后即可导出。留空基准版本可单独解析目标。tools/list 保存静态定义，选择报告记录每行原因，JSON 草稿可重新导入。不读取模式中的外部引用。在其他地方使用前，请自行检查不可信内容。']
}
const t=k=>words[k][language==='en'?0:1]
const sample=()=>[
  {name:'find_notes',version:'1.4.0',range:'>=1.0.0 <2.0.0',description:'Search by title.'},
  {name:'find_notes',version:'2.1.0',range:'^2.0.0',priority:10,description:'Search titles and text.',inputSchema:{type:'object',properties:{query:{type:'string'}},required:['query']}},
  {name:'read_note',version:'1.2.0',range:'>=1.0.0 <3.0.0',description:'Read a single note.'},
  {name:'read_note',version:'2.0.0',range:'>=2.0.0 <4.0.0',priority:5,description:'Read a note and its labels.'},
  {name:'list_spaces',version:'1.0.0',range:'*',description:'List available spaces.'},
  {name:'export_pdf',version:'1.0.0',range:'>=2.4.0',description:'Describe a PDF export.'},
  {name:'sync_notes',version:'1.3.0',range:'^1.0.0',description:'List pending updates.'},
  {name:'tag_note',version:'1.1.0',range:'*',deprecated:true,description:'Replace a label.'},
  {name:'tag_note',version:'1.5.0',range:'>=1.6.0 <4.0.0',description:'Set multiple labels.'}
]
let entries=sample(),demo=true,mode='map',view='listView',filter='all',current=null,report=null,problem=null,dirty=false,busy=false
let rowIndex=-1,original='',previous,toastTimer,reading=false
const stringify=x=>JSON.stringify(x,null,2)
const versions=()=>({target:$('target').value.trim(),baseline:$('baseline').value.trim()})
function translate() {
  document.documentElement.lang=language
  document.title='LXVersionBorage · '+t('context')
  for(const node of document.querySelectorAll('[data-t]'))node.textContent=t(node.dataset.t)
  for(const node of document.querySelectorAll('[data-a]')){
    node.title=t(node.dataset.a)
    node.setAttribute('aria-label',node.title)
  }
  for(const node of document.querySelectorAll('[data-i]')){
    node.querySelector('.ico')?.remove()
    node.prepend(icon(node.dataset.i))
  }
  for(const button of document.querySelectorAll('.switchLang')){
    button.textContent=language==='en'?'简体中文':'English'
    button.lang=language==='en'?'zh-CN':'en'
  }
  if($('rowEditor').open)$('rowTitle').textContent=rowIndex<0?t('add'):t('editRow')+' '+(rowIndex+1)
  $('baseline').placeholder=t('optional')
  for(const id of ['en','zh'])$(id).setAttribute('aria-pressed',String((id==='en')===(language==='en')))
  const help=$('instructions')
  replace(help)
  for(const key of ['how','ranges','decide']){
    help.append(E('h3','',t(key)),E('p','',t(key+'Body')))
  }
  if(!dirty&&!busy)compute()
  else paint()
}
function compute() {
  const {baseline,target}=versions()
  current=null;report=null;problem=null;dirty=false;busy=false
  try{
    const args={entries,target,language}
    report=baseline?Registry.compare({...args,baseline}):Registry.resolve(args)
    current=report.after||report
    if(!baseline||!report.ok)mode='map'
  }catch(err){problem=err;mode='map'}
  paint()
}
let sequence=0
function run() {
  const seq=++sequence
  busy=true;dirty=false;problem=null;current=null;report=null;paint()
  setTimeout(()=>{if(seq===sequence)compute()},90)
}
function invalidate() {
  sequence++;busy=false;current=null;report=null;problem=null;dirty=true;paint()
}
function diagram() {
  const el=$('diagram');replace(el)
  if(!current)return
  if(!report.ok)return
  const right=current.decisions
  const rows=report.changes?.filter(d=>d.from||d.to).slice(0,8)||
    right.filter(d=>d.reason==='selected').slice(0,8).map(d=>({kind:'unchanged'}))
  if(!rows.length)return
  const graph=svg('svg',{viewBox:'0 0 400 112',preserveAspectRatio:'xMidYMid meet'})
  for(let x=10;x<400;x+=16)for(let y=8;y<112;y+=16)graph.append(svg('circle',{cx:x,cy:y,r:1,fill:'#b5cfff',opacity:'.18'}))
  rows.forEach((d,i)=>{
    const y=rows.length===1?56:12+88*i/(rows.length-1)
    const kind=d.kind
    const a=kind==='added'?166:18,b=kind==='removed'?244:382
    const bend=kind==='unchanged'?0:(i%2===0?1:-1)*Math.min(24,110/rows.length)
    const stroke={unchanged:'#9cbaff',changed:'#75d7ff',added:'#62efce',removed:'#c0a3ff'}[kind]
    const start=y+(kind==='added'?bend:0),end=y+(kind==='removed'?bend:0)
    const path=kind==='changed'?'M18 '+y+' H108 C152 '+y+' 150 '+(y+bend)+' 198 '+(y+bend)+' H220 C264 '+(y+bend)+' 255 '+y+' 302 '+y+' H382':
      'M'+a+' '+start+' C204 '+start+' 200 '+end+' '+b+' '+end
    graph.append(svg('path',{d:path,stroke,fill:'none','stroke-width':2,'stroke-dasharray':kind==='removed'?'5 4':'none'}))
    const nodes=[[a,start],[b,end]]
    if(kind==='changed')nodes.push([207,y+bend])
    for(const [cx,cy] of nodes)graph.append(svg('circle',{cx,cy,r:4,fill:'#142754',stroke,'stroke-width':2.4}))
  })
  el.append(graph)
}
function samples() {
  const {baseline,target}=versions()
  const endpoints=entries.flatMap(e=>Registry.interval(e.range).bounds).filter(x=>x&&x.length<=128)
  const axis=[]
  for(const value of [baseline,target,...endpoints]) {
    if(value&&axis.length<6&&!axis.some(v=>Registry.order(v,value)===0))axis.push(value)
  }
  axis.sort(Registry.order)
  return axis.map((v,i)=>({v,x:(axis.length===1?50:5+90*i/(axis.length-1)),type:!Registry.order(v,target)?'goal':baseline&&!Registry.order(v,baseline)?'base':''}))
}
function ruler(axis,d) {
  const el=E('div',d?'track':'track scale')
  const put=(tag,key,pos)=>{const mark=E(tag,key);mark.style.left=pos+'%';el.append(mark);return mark}
  if(!d){
    el.setAttribute('aria-label',t('chart'))
    for(const {v,x,type} of axis) {
      const n=put('span',type,x),label=v.replace(/\.0$/,'')
      n.textContent=label.length<=4?label:label.slice(0,3)+'…'
      n.title=v
    }
  } else {
    el.setAttribute('aria-hidden','true')
    const matches=axis.filter(p=>Registry.match(p.v,d.range))
    for(const p of axis)put('b',p.type,p.x)
    if(matches.length) {
      const line=put('i',d.reason==='selected'?'hit':d.reason==='deprecated'?'retired':'',matches[0].x)
      line.style.width=(matches.at(-1).x-matches[0].x)+'%'
    }
    for(const {v,x,type} of matches) {
      const dot=put('u',type==='goal'?'active':type==='base'?'passed':'',x)
      dot.title=v+' · '+d.range
    }
    el.title=d.range
  }
  return el
}
function flag(key,txt) {
  const el=E('span','flag '+key,txt)
  const pic=({selected:'check',conflict:'alert',deprecated:'clock',outside:'minus',priority:'minus',older:'clock',changed:'swap',added:'add',removed:'minus',unchanged:'check'})[key]
  if(pic)el.prepend(icon(pic))
  return el
}
function drawGrid(){
  const grid=$('grid'),legend=$('legend'),dual=mode==='diff'&&!!report?.changes
  const pos=grid.scrollTop
  replace(grid);replace(legend)
  for(const id of ['map','diff'])$(id).setAttribute('aria-pressed',String(id===(dual?'diff':'map')))
  $('diff').disabled=!report?.changes
  $('diff').title=report?.changes?t('diff'):!versions().baseline?t('needBase'):report?t('tie'):t('dirty')
  $('diffCount').textContent=report?.changes?.filter(x=>['added','removed','changed'].includes(x.kind)).length??''
  $('diffCount').hidden=!report?.changes
  const filters=dual?['all','changed','added','removed','unchanged','absent']:['all','winners','losers','conflicts']
  if(!filters.includes(filter))filter='all'
  replace($('filter'),...filters.map(k=>new Option(t(k),k)))
  $('filter').value=filter
  $('filter').disabled=!current
  const conflictSet=new Set((report?.before?.conflicts||[]).flatMap(g=>g.rows))
  const data=dual?report.changes.filter(x=>filter==='all'||x.kind===filter):
    current?.decisions.filter(d=>filter==='all'||(filter==='winners'&&d.reason==='selected')||(filter==='losers'&&d.reason!=='selected')||(filter==='conflicts'&&(d.reason==='conflict'||conflictSet.has(d.row))))||[]
  legend.hidden=!data.length
  if(!data.length) {
    const el=E('p','empty',t(!current?busy?'busy':'draft':entries.length?'noRows':'empty'))
    el.id='empty';grid.append(el);return
  }
  const table=E('table'),head=table.createTHead().insertRow(),body=table.createTBody()
  const axis=dual?[]:samples()
  const headings=dual?['tool','before','after','change']:['tool','version','range','priority','chart','outcome','editRow']
  const widths=dual?['28%','25%','25%','22%']:['18%','12%','16%','9%','', '144px','47px']
  headings.forEach((key,i)=>{
    const th=E('th',key==='priority'?'num':'')
    th.scope='col';th.style.width=widths[i]
    if(key==='chart')th.append(ruler(axis))
    else if(key!=='editRow')th.textContent=t(key)
    else th.setAttribute('aria-label',t(key))
    head.append(th)
  })
  function cell(tr,node,cls=''){const td=tr.insertCell();td.className=cls;td.append(node);return td}
  for(const d of data) {
    const tr=body.insertRow()
    const name=cell(tr,E('code','toolName',d.name))
    if(dual){
      for(const w of [d.from,d.to]){
        const td=cell(tr,E('code','',w?w.version:'—'))
        if(w)td.append(E('span','muted','  ·  #'+w.row))
      }
      cell(tr,flag(d.kind,t(d.kind)))
    }else{
      name.prepend(E('span','index',String(d.row).padStart(2,'0')))
      cell(tr,E('code','',d.version))
      cell(tr,E('code','range',d.range))
      cell(tr,String(d.priority),'num')
      cell(tr,ruler(axis,d))
      const conflict=conflictSet.has(d.row)&&d.reason!=='conflict'
      const badge=flag(d.reason,d.reason==='conflict'?t('conflict'):d.message)
      if(d.winner)badge.title=t('why')+' #'+d.winner
      const status=cell(tr,badge)
      if(conflict)status.append(flag('conflict',t('baseline')))
      const edit=E('button','editRow')
      edit.append(icon('edit'));edit.title=t('editRow')+' '+d.row
      edit.setAttribute('aria-label',edit.title+' · '+d.name)
      edit.onclick=()=>openRow(d.row-1)
      cell(tr,edit)
    }
  }
  grid.append(table);grid.scrollTop=pos
  if(dual)legend.textContent=t('baseline')+'  '+versions().baseline+'   →   '+t('target')+'  '+current.target
  else{
    for(const [k,c] of [['baseline','prev'],['target','curr'],['match','']]){
      if(k==='baseline'&&!versions().baseline)continue
      const label=E('span','',t(k))
      label.prepend(E('b',c));legend.append(label)
    }
    legend.append(E('span','push',t('ticks')))
  }
}
function output(){
  const el=$('result'),pos=el.scrollTop
  replace(el)
  for(const id of ['listView','jsonView'])$(id).setAttribute('aria-pressed',String(view===id))
  const valid=!!report?.ok
  $('saveList').disabled=!valid;$('saveReport').disabled=!report
  if(!valid) {
    el.append(E('p','empty',t(current?'tie':busy?'busy':'draft')))
    return
  }
  const caption=E('div','line caption')
  caption.append(E('code','','tools/list'),E('span','',t('target')+'  '+current.target))
  el.append(caption)
  const tools=current.manifest.tools
  if(view==='jsonView')el.append(E('pre','',stringify(current.manifest)))
  else if(!tools.length)el.append(E('div','empty',t('none')))
  else for(const tool of tools){
    const d=current.decisions.find(x=>x.name===tool.name&&x.reason==='selected')
    const item=E('div','item')
    item.append(icon('box'),E('code','toolName',tool.name),E('code','push',d.version))
    el.append(item)
  }
  el.scrollTop=pos
}
function paint() {
  $('origin').textContent=t(demo?'sample':'custom')
  $('origin').classList.toggle('custom',!demo)
  const selected=current?.decisions.filter(x=>x.reason==='selected').length||0
  const text=busy?t('busy'):dirty?t('dirty'):problem?t('error'):!report.ok?t('tie'):
    selected+' '+t(selected===1?'one':'picked')
  const headline=E('strong','',text)
  headline.prepend(icon(report?.ok?'done':busy?'clock':'alert'))
  replace($('summary'),headline,E('span','',entries.length+' '+t('rows')+(report?.ok?' · '+(entries.length-selected)+' '+t('excluded'):'')))
  const alerts=[]
  if(problem)alerts.push(Registry.explain(problem,language))
  for(const [key,side] of [['baseline',report?.before],['target',current]]){
    if(side&&!side.ok)for(const group of side.conflicts)alerts.push(t(key)+' · '+group.name+'  #'+group.rows.join(', #'))
  }
  if(current&&!report.ok)alerts.push(Registry.label('conflict',language))
  $('warning').hidden=!alerts.length
  $('warning').textContent=alerts.join('  /  ')
  $('resolve').setAttribute('aria-busy',String(busy))
  diagram();drawGrid();output()
}
function save(data,name){
  const a=E('a'),url=URL.createObjectURL(new Blob([data],{type:'application/json'}))
  a.href=url;a.download='LXVersionBorage-'+name+'.json';document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),3000)
  clearTimeout(toastTimer)
  $('toast').textContent=t('saveOk');$('toast').hidden=false
  toastTimer=setTimeout(()=>$('toast').hidden=true,1700)
}
function enterRows(next){
  Registry.resolve({entries:next,target:'0.0.0'})
  entries=next;demo=false;filter='all';mode='map'
  $('grid').scrollTop=0;run()
}
function show(dialog) {
  $('toast').hidden=true;dialog.showModal()
}
function openRow(i) {
  rowIndex=i
  const e=entries[i]||{version:'1.0.0',range:'*'}
  $('rowTitle').textContent=i<0?t('add'):t('editRow')+' '+(i+1)
  $('toolName').value=e.name||''
  $('version').value=e.version
  $('range').value=e.range.replace(/[\r\n]+/g,' ')
  $('priority').value=e.priority??0
  $('description').value=e.description??''
  $('schema').value=stringify(e.inputSchema||{type:'object',properties:{}})
  $('deprecated').checked=e.deprecated||false
  $('rowError').textContent='';$('remove').hidden=i<0
  original=rowDraft()
  show($('rowEditor'))
}
function rowDraft(){
  return JSON.stringify(['toolName','version','range','priority','description','schema'].map(k=>$(k).value).concat($('deprecated').checked))
}
$('rowForm').onsubmit=event=>{
  event.preventDefault()
  try{
    const saved=entries[rowIndex]||{}
    const entry={...saved,name:$('toolName').value,version:$('version').value}
    // Browser controls normalize line endings. Keep untouched JSON values verbatim.
    const [initial,now]=[JSON.parse(original),JSON.parse(rowDraft())]
    if(rowIndex<0||initial[2]!==now[2])entry.range=now[2]
    if(initial[3]!==now[3])entry.priority=Number(now[3])
    if(initial[4]!==now[4])entry.description=now[4]
    if(initial[5]!==now[5])entry.inputSchema=Registry.read(now[5])
    if(initial[6]!==now[6])entry.deprecated=now[6]
    const next=entries.slice()
    next[rowIndex<0?next.length:rowIndex]=entry
    enterRows(next)
    $('rowEditor').close()
  }catch(err){$('rowError').textContent=Registry.explain(err,language)}
}
$('remove').onclick=()=>{
  if(!confirm(t('confirmRemove')))return
  enterRows(entries.filter((_,i)=>i!==rowIndex));$('rowEditor').close()
}
$('add').onclick=()=>openRow(-1)
$('edit').onclick=()=>{
  $('raw').value=stringify(entries)
  if(Registry.bytes($('raw').value)>262144)$('raw').value=JSON.stringify(entries)
  original=$('raw').value
  $('editError').textContent='';show($('editor'))
}
$('import').onclick=()=>$('file').click()
$('file').onchange=async()=>{
  const file=$('file').files[0];$('file').value=''
  if(!file||reading)return
  if($('raw').value!==original&&!confirm(t('confirmDraft')))return
  reading=true;$('raw').readOnly=true;$('apply').disabled=true;$('import').disabled=true
  $('editError').textContent=t('busy')
  try{
    if(file.size>262144)throw Error()
    const draft=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
    $('raw').value=draft;$('editError').textContent=''
  }catch{$('editError').textContent=t('invalidFile')}
  finally{reading=false;$('raw').readOnly=false;$('apply').disabled=false;$('import').disabled=false}
}
$('saveInput').onclick=()=>save($('raw').value,'registry')
$('apply').onclick=()=>{
  try{
    enterRows(Registry.read($('raw').value))
    $('editor').close()
  }catch(err){$('editError').textContent=Registry.explain(err,language)}
}
function allowClose(d){
  if(reading)return false
  const changed=d===$('editor')?original!==$('raw').value:d===$('rowEditor')?original!==rowDraft():false
  return !changed||confirm(t('discard'))
}
for(const button of document.querySelectorAll('[data-close]')){
  const d=button.closest('dialog')
  button.onclick=()=>{if(allowClose(d))d.close()}
  d.oncancel=e=>{if(!allowClose(d))e.preventDefault()}
}
$('saveList').onclick=()=>save(stringify(current.manifest),'tools-list')
$('saveReport').onclick=()=>save(stringify(report),'decisions')
$('newRegistry').onclick=()=>{
  if(entries.length&&!confirm(t('confirmNew')))return
  enterRows([]);view='listView';$('add').focus()
}
$('demo').onclick=()=>{
  if(!demo&&!confirm(t('confirmSample')))return
  entries=sample();demo=true;filter='all';mode='map';view='listView'
  $('target').value='2.4.0';$('baseline').value='1.6.0';run()
}
$('help').onclick=()=>show($('guide'))
$('versions').onsubmit=e=>{e.preventDefault();run()}
$('baseline').oninput=$('target').oninput=invalidate
$('swap').onclick=()=>{
  const {target,baseline}=versions()
  $('target').value=baseline;$('baseline').value=target;run()
}
for(const id of ['map','diff'])$(id).onclick=()=>{mode=id;filter='all';$('grid').scrollTop=0;drawGrid()}
for(const id of ['listView','jsonView'])$(id).onclick=()=>{view=id;output()}
$('filter').onchange=e=>{filter=e.target.value;$('grid').scrollTop=0;drawGrid()}
for(const [id,lang] of [['en','en'],['zh','zh-CN']])$(id).onclick=()=>{
  language=lang
  try{localStorage.setItem('lxvb.language',lang)}catch{}
  $('toast').hidden=true;translate()
}
for(const b of document.querySelectorAll('.switchLang'))b.onclick=()=>{
  if(reading)return
  $('editError').textContent='';$('rowError').textContent=''
  $(language==='en'?'zh':'en').click()
}
function choices() {
  const q=$('query').value.trim().toLowerCase()
  const root=$('choices')
  replace(root)
  for(const id of ['target','baseline','resolve','swap','edit','newRegistry','add','map','diff','filter','listView','jsonView','saveList','saveReport','help','demo','en','zh']){
    const control=$(id),name=control.title||control.textContent.trim()
    const label=id==='target'||id==='baseline'?t(id):id==='diff'?t('diff'):name
    if(control.disabled||!(label+' '+id).toLowerCase().includes(q))continue
    const button=E('button','',label)
    button.onclick=()=>{$('finder').close();control.focus()}
    root.append(button)
  }
  if(!root.children.length)root.append(E('p','',t('missing')))
}
$('search').onclick=()=>{
  previous=document.activeElement
  $('query').value='';choices();show($('finder'));$('query').focus()
}
$('finder').oncancel=()=>{requestAnimationFrame(()=>previous?.focus())}
$('query').oninput=choices
$('query').onkeydown=e=>{
  if(e.key==='Enter'||e.key==='ArrowDown'){
    e.preventDefault()
    const b=$('choices').querySelector('button')
    if(e.key==='Enter')b?.click()
    else b?.focus()
  }
}
document.addEventListener('keydown',e=>{
  if(e.altKey&&(e.code==='Slash'||e.key==='/')&&!document.querySelector('dialog[open]')){
    e.preventDefault();$('search').click()
  }
})
translate()
})()
