'use strict'
;(() => {
const $=id=>document.getElementById(id)
const pref='LXMcpGable.lang'
let locale='en'
try { if(localStorage.getItem(pref)==='zh-CN') locale='zh-CN' } catch {}
const words={
  product:['MCP configuration converter','MCP 连接配置转换器'],
  offline:['Offline','离线运行'], guide:['Guide','使用指南'],
  title:['Connection mapper','连接配置转换'], demo:['Sample data','示例数据'],
  lead:['Choose servers for this project, review the mappings and copy the converted configuration.','为当前项目选择服务器，核对字段映射，再复制转换后的配置。'],
  edit:['Edit source','编辑原文'], paste:['Paste config','粘贴配置'],
  project:['Project','项目'],create:['New project','新建项目'],nameLabel:['Project name','项目名称'],
  projectHint:['Start with the current selection. Changes here will only affect the new project.','沿用当前选择。此后调整开关只影响新项目。'],
  badProject:['Choose a unique, nonempty name.','请输入未使用的项目名称。'],
  defaultProject:['My project','我的项目'],servers:['Servers','服务器'],selected:['{0} of {1} on','已启用 {0} / {1}'],
  all:['Enable all','全部启用'], none:['Disable all','全部停用'], guard:['Private by default','隐私保护'],
  guardBody:['Nothing runs or connects. Only your language preference is saved.','不会执行命令或发起连接。仅在本机记住语言偏好。'],
  clear:['Clear workspace','清空工作区'], clearHint:['Remove the source and all project selections from this page? This cannot be undone.','将移除本页的原文和全部项目选择。此操作无法撤销。'],
  mapping:['Field mapping','字段对照'],included:['Included','已纳入'],excluded:['Excluded','未纳入'],
  mapped:['Mapped','已映射'], derived:['Inferred','已推断'],masked:['Placeholder','占位符'],omitted:['Omitted','已忽略'],blocked:['Blocked','冲突'],selection:['Selection','项目选择'],
  review:['Review','审计明细'], snippet:['{0} snippet','{0} 片段'], copy:['Copy {0}','复制 {0}'],
  expand:['Expand or collapse result','展开或收起结果'],result:['Converted configuration','转换结果'],
  guardNote:['Review commands and URLs before use.','使用前请核对命令和网址。'],
  warning:['Fields with placeholders to replace · {0}','使用前需替换 {0} 个占位字段'],
  reviewNote:['Select a field to locate its server.','选择字段可定位到对应服务器。'],
  summary:['Servers {0} · Lines {1}','{0} 台服务器 · {1} 行'],
  emptyList:['No servers. Paste a configuration to begin.','暂无服务器。请先粘贴配置。'],
  noSelection:['Enable a valid server to generate a snippet.','启用可转换的服务器以生成片段。'],
  clean:['No compatibility warnings for this input.','本次输入未发现兼容性警告。'],
  copied:['Snippet copied','已复制片段'],manual:['Text selected. Press Ctrl+C or ⌘C to copy.','已选中文本。按 Ctrl+C 或 ⌘C 复制。'],
  copying:['Copying…','复制中…'],loading:['Checking…','检查中…'],cancel:['Cancel','取消'],apply:['Convert','转换'],
  inputHint:['Paste JSON with mcpServers or TOML with [mcp_servers.name]. Remove real secrets first. The source editor shows your input exactly.','粘贴含 mcpServers 的 JSON 或含 [mcp_servers.name] 的 TOML。请先移除真实凭据，编辑区会明文显示原始内容。'],
  definition:['Source configuration','配置原文'],load:['Load sample','载入示例'],size:['{0} characters','{0} 个字符'],
  replaceHint:['Changing the source resets all project selections. Cancel to keep the current workspace.','更换原文将重置所有项目选择。取消可保留当前工作区。'],
  location:['Line {0}, column {1}. ','第 {0} 行，第 {1} 列。'],
  duplicate:['Duplicate key or table. Rename or remove the repeated entry.','键名或表名重复，请更名或移除重复项。'],
  syntax:['Check quotes, brackets, commas and the supported TOML syntax.','请检查引号、括号、逗号和支持的 TOML 语法。'],
  root:['Expected a mcpServers object or mcp_servers table. Check the root key.','请检查根键，应为 mcpServers 对象或 mcp_servers 表。'],
  empty:['Paste a definition or load a sample.','请粘贴配置或载入示例。'],
  limit:['Reduce input to 262,144 characters, 300 servers and 10,000 values. Avoid deep nesting.','请缩减至 262,144 个字符、300 台服务器和 10,000 个值以内，并减少嵌套。'],
  name:['Use letters A–Z or a–z, digits or _ : @ / . - in the server name.','服务器名请使用英文字母、数字或 _ : @ / . -。'],
  object:['Expected a key-value object.','需要键值对象。'],mixed:['Local and HTTP fields conflict. Choose one transport.','本地字段与 HTTP 字段冲突，请只保留一种传输方式。'],
  transport:['Use JSON type stdio or http. Omit type and transport in TOML.','JSON 的 type 请用 stdio 或 http。TOML 中去掉 type 和 transport。'],
  explicit:['For a JSON URL, set type to http.','JSON 中使用 url 时，请把 type 设为 http。'],
  switches:['Conflicting enabled and disabled flags. Keep just one.','enabled 和 disabled 互相矛盾，请仅保留一项。'],
  required:['Required field missing.','缺少必填字段。'],boolean:['Use true or false.','请使用 true 或 false。'],
  string:['Use a nonempty single-line string.','请使用非空的单行字符串。'],url:['Provide an absolute HTTP or HTTPS URL.','请填写完整的 HTTP 或 HTTPS 网址。'],
  array:['Use an array of strings.','请使用字符串数组。'],header:['Duplicate header, ignoring case.','请求头名称重复，忽略大小写。'],
  pair:['Check the key and use a string value.','请核对键名并使用字符串值。'],unsupported:['Outside this subset. Set manually if needed.','超出转换范围，如有需要请手动设置。'],
  credential:['Credential option omitted. Configure it in the target host.','已忽略凭据选项，请在目标宿主中配置。'],
  replace:['Replace the placeholder locally before use.','使用前请在本机替换占位符。'],
  selectionHint:['Sets the initial switch only. Disabled entries stay out of the snippet.','仅设置开关初值。停用的连接不会写入片段。'],
  infer:['Inferred from {0}','根据 {0} 推断'],hidden:['Value hidden','值已隐藏'],
  inspect:['Inspect {0}','查看 {0}'],toggle:['Include {0} in this project','在本项目中启用 {0}'],
  g1:['1. Paste a definition','1. 粘贴连接定义'],
  b1:['Use a Claude Code style JSON mcpServers object or Codex style TOML mcp_servers tables. The input format sets the direction. This is a limited conversion between two host formats.','使用 Claude Code 风格的 JSON mcpServers 对象或 Codex 风格的 TOML mcp_servers 表。程序按输入格式判断方向，仅转换两种宿主格式的子集。'],
  g2:['2. Check the fields','2. 核对字段'],
  b2:['Local stdio supports command, args and env. Streamable HTTP supports url and headers ↔ http_headers. JSON HTTP requires type http or streamable-http. TOML infers transport from command or url. SSE, OAuth, cwd, timeouts and host-specific settings do not transfer.','本地 stdio 支持 command、args 和 env。流式 HTTP 支持 url 和 headers ↔ http_headers。JSON 的 HTTP 需指定 type 为 http 或 streamable-http。TOML 从 command 或 url 推断传输方式。SSE、OAuth、cwd、超时及宿主专有设置不做转换。'],
  g3:['3. Select and copy','3. 选择并复制'],
  b3:['Select a server name to inspect it. Switches control inclusion only. Use + to create a separate selection. Review lists issues across all servers. Replace placeholders locally. Check omitted settings and permissions before merging manually. Never run untrusted commands.','选择服务器名称查看对照。开关只影响输出。用 + 新建独立的选择组合。审计明细列出全部服务器的问题。请在本机替换占位符，人工合并前核对被忽略的设置和权限。切勿运行不可信命令。'],
  g4:['Privacy and syntax limits','隐私与语法限制'],
  b4:['Environment and header values are always replaced. Detection in arguments, commands and URLs is heuristic. Remove all secrets before pasting. No connection tests or file changes. Only language persists. TOML accepts named tables, single-line strings, arrays, inline maps, booleans and simple numbers. Comments are discarded.','环境变量值和请求头值一律替换。参数、命令和网址采用规则识别，可能遗漏，请先移除全部凭据。不测试连接，不修改文件，只保存语言。TOML 支持命名表、单行字符串、数组、内联表、布尔值和简单数字。注释不保留。']
}
const t=(k,...args)=>words[k][locale==='en'?0:1].replace(/\{(\d+)\}/g,(_,i)=>args[i])
const paths={
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 4 2.8c-1 .4-1 1-1 2M12 17h.01',
  flask:'M9 3h6M10 3v6L4 19q-.5 2 2 2h12q2.5 0 2-2L14 9V3M8 14h8',
  edit:'M13 5H5Q3 5 3 7v12q0 2 2 2h12q2 0 2-2v-7M10 14l1-4 8-8 3 3-8 8z',
  paste:'M9 5H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3M9 3h6v4H9zM8 12h8M8 16h5',
  folder:'M3 6q0-2 2-2h5l2 3h7q2 0 2 2v9q0 2-2 2H5q-2 0-2-2zM3 10h18',
  down:'m7 10 5 5 5-5',plus:'M5 12h14M12 5v14',x:'M6 6l12 12M6 18 18 6',
  shield:'m12 2 8 3v6q0 7-8 11-8-4-8-11V5zM8 12l3 3 5-6',
  trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
  route:'M3 4h5v5H3zM16 15h5v5h-5zM8 6.5h7q4 0 4 4v1M16 17.5H9q-4 0-4-4v-1',
  code:'M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16',
  list:'M10 5h11M10 12h11M10 19h11M3 5l1 1 2-2M3 12l1 1 2-2M3 19l1 1 2-2',
  expand:'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  copy:'M9 9h12v12H9zM5 15H3V3h12v2',
  globe:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20',
  db:'M4 6c0-5 16-5 16 0s-16 5-16 0v12c0 5 16 5 16 0V6M4 12c0 5 16 5 16 0',
  terminal:'M3 4h18v16H3zM7 9l3 3-3 3M13 15h4',
  layers:'m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5',
  arrow:'M3 12h17m-6-6 6 6-6 6',ok:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M7 12l3 3 7-7',
  mapped:'M2 12h20M4 9v6M20 9v6',derived:'M2 12h3m4 0h3m4 0h6m-5-5 5 5-5 5',
  masked:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  omitted:'M4 12h16',blocked:'M12 3 2 21h20zM12 10v4M12 17h.01',selection:'M5 12l5 5L20 7'
}
function icon(id){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('viewBox','0 0 24 24')
  svg.setAttribute('aria-hidden','true')
  const path=document.createElementNS(svg.namespaceURI,'path')
  for(const [k,v] of Object.entries({d:paths[id],fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round'})) path.setAttribute(k,v)
  svg.append(path)
  return svg
}
function el(tag,cls='',text=''){
  const node=document.createElement(tag)
  if(cls) node.className=cls
  node.textContent=text
  return node
}
function label(node,text,art=node.dataset.icon){
  node.replaceChildren()
  if(art) node.append(icon(art))
  if(text) node.append(text)
}
function accessible(node,text){
  node.title=text
  node.setAttribute('aria-label',text)
}
const sampleJson=JSON.stringify({mcpServers:{
  filesystem:{type:'stdio',command:'node',args:['./tools/files.js','./workspace'],env:{ACCESS_KEY:'<REPLACE_ME>'}},
  'docs-search':{type:'http',url:'https://docs.example.invalid/mcp',headers:{Authorization:'<REPLACE_ME>'},timeout:30},
  'local-db':{type:'stdio',command:'db-bridge',args:['--file','./data/demo.db']},
  'browser-tools':{type:'stdio',command:'node',args:['./browser.js'],enabled:false},
  'design-api':{type:'http',url:'https://design.example.invalid/mcp',enabled:false}
}},null,2)
const sampleToml='[mcp_servers.docs]\nurl = "https://docs.example.invalid/mcp"\nhttp_headers = { Authorization = "<REPLACE_ME>" }\nstartup_timeout_sec = 20\n\n[mcp_servers.filesystem]\ncommand = "node"\nargs = ["./tools/files.js", "./Demo Space"]\n\n[mcp_servers.tools]\ncommand = "runner"\nenabled = false'
let raw, data, projects, current, active, reviewing=false, notice='', busy=false
const selected=()=>projects[current].set

const format=()=>data.json?'TOML':'JSON'
function reset(text,parsed){
  raw=text
  data=parsed||Gable.read(raw)
  projects=[{name:'',set:new Set(data.servers.filter(s=>s.enabled&&!s.blocked).map(s=>s.name))}]
  current=0
  active=0
  notice=''
  reviewing=false
  $('result').classList.remove('large')
  $('expand').setAttribute('aria-expanded','false')
  for(const id of ['output','audit','servers']) $(id).scrollTo(0,0)
  render()
}
function render(){
  document.documentElement.lang=locale
  document.title='LXMcpGable · '+t('product')
  for(const node of document.querySelectorAll('[data-t],[data-icon]')) label(node,node.dataset.t?t(node.dataset.t):'')
  for(const node of document.querySelectorAll('[data-label]')) accessible(node,t(node.dataset.label))
  $('en').setAttribute('aria-pressed',locale==='en')
  $('zh').setAttribute('aria-pressed',locale!=='en')
  $('demo').hidden=raw!==sampleJson&&raw!==sampleToml
  $('result').setAttribute('aria-label',t('result'))
  $('instructions').replaceChildren()
  for(let i=1;i<=4;i++) $('instructions').append(el('h3','',t('g'+i)),el('p','',t('b'+i)))
  $('projects').replaceChildren(...projects.map((p,i)=>new Option(p.name||t('defaultProject'),i)))
  $('projects').selectedIndex=current
  const list=$('servers'), scroll=list.scrollTop
  list.replaceChildren()
  if(!data.servers.length) list.append(el('p','empty',t('emptyList')))
  data.servers.forEach((s,i)=>{
    const row=el('div','server')
    const button=el('button','inspect')
    accessible(button,t('inspect',s.name))
    const tile=el('span','tile t'+(i%5))
    tile.append(icon(s.mode==='http'?'globe':/file|folder|notes/i.test(s.name)?'folder':/db|sql/i.test(s.name)?'db':i%2?'terminal':'layers'))
    const detail=el('span')
    const name=el('b','',s.name||'—')
    detail.append(name,el('small',s.blocked?'bad':'',s.blocked?t('blocked'):s.mode==='http'?'HTTP':'stdio'))
    button.append(tile,detail)
    button.onclick=()=>{active=i;drawMap()}
    const input=el('input')
    input.type='checkbox'
    input.setAttribute('role','switch')
    accessible(input,t('toggle',s.name))
    input.checked=selected().has(s.name)
    input.disabled=s.blocked
    input.onchange=()=>{
      if(input.checked) selected().add(s.name)
      else selected().delete(s.name)
      active=i
      notice=''
      drawMap()
      drawOutput()
    }
    row.append(button,input)
    list.append(row)
  })
  list.scrollTop=scroll
  drawMap()
  drawOutput()
}
function formatTitle(isJson,s){
  const node=el('div','format')
  node.append(el('b',isJson?'json':'toml',isJson?'{ }':'[ ]'),isJson?'JSON':'TOML',el('small','',isJson?'Claude Code':'Codex'))
  node.title=(isJson?'mcpServers.':'mcp_servers.')+s.name
  return node
}
function endpoint(f,right){
  const side=el('div','endpoint')
  const key=right?f.to:f.from
  const value=right?f.after:f.before
  if(!key){
    side.append(el('span','hint '+f.state,t(f.state)))
  } else {
    side.append(el('span','field',key))
    const hint=f.state==='derived'&&(right===data.json)
    const masked=f.state==='masked'
    const v=hint?t('infer',key):!right&&masked?'••••••••':value
    if(hint) side.replaceChildren()
    if(v) side.append(el('span','value '+(hint?'hint':masked?'masked':''),v))
  }
  return side
}
function drawMap(){
  const s=data.servers[active]
  const matrix=$('matrix'),legend=$('legend'),inc=$('included')
  document.querySelectorAll('.server').forEach((row,i)=>{
    row.classList.toggle('current',i===active)
    row.firstChild.setAttribute('aria-pressed',i===active)
  })
  $('active').textContent=s?.name||'—'
  matrix.replaceChildren()
  legend.replaceChildren()
  inc.replaceChildren()
  if(!s){matrix.append(el('p','empty',t('emptyList')));return}
  const on=selected().has(s.name)
  inc.className=s.blocked?'bad':on?'on':''
  label(inc,t(s.blocked?'blocked':on?'included':'excluded'),s.blocked?'blocked':on?'ok':'omitted')
  const head=el('div','route formats'), arrow=el('span','direction')
  arrow.append(icon('arrow'))
  head.append(formatTitle(data.json,s),arrow,formatTitle(!data.json,s))
  matrix.append(head)
  const counts={}
  for(const f of s.fields){
    const row=el('div','route')
    const wire=el('div','wire '+f.state)
    const cable=icon('mapped')
    cable.setAttribute('viewBox','0 0 120 34')
    cable.setAttribute('preserveAspectRatio','none')
    cable.firstChild.setAttribute('d',f.state==='blocked'||f.state==='omitted'?'M0 16H45M75 16H120':'M0 16 C27 16 25 27 60 27 S95 16 120 16')
    wire.append(cable)
    wire.setAttribute('role','img')
    accessible(wire,t(f.state))
    row.append(endpoint(f,false),wire,endpoint(f,true))
    matrix.append(row)
    counts[f.state]=(counts[f.state]||0)+1
  }
  for(const key of ['mapped','derived','masked','omitted','selection','blocked']){
    if(!counts[key]) continue
    const item=el('span',key)
    item.append(icon(key),el('b','',t(key)+' · '+counts[key]))
    legend.append(item)
  }
  matrix.scrollTop=0
}
function audit(){
  const pane=$('audit')
  pane.replaceChildren()
  let count=0
  function entry(state,path,reason,index){
    count++
    const row=el('div','auditRow'), status=el('span','label '+state)
    label(status,t(state),state)
    const field=el(index<0?'span':'button','link',path)
    if(index>=0) field.onclick=()=>{
      active=index
      drawMap()
      const btn=document.querySelectorAll('.inspect')[index]
      btn.focus({preventScroll:true})
      btn.scrollIntoView({block:'nearest'})
      $('mapTitle').scrollIntoView({block:'nearest'})
      const r=$('matrix').children[data.servers[index].fields.findIndex(f=>data.servers[index].name+'.'+f.from===path)+1]
      if(r){
        $('matrix').scrollTop=r.offsetTop-60
        r.classList.add('located')
      }
    }
    row.append(status,field,el('p','',t(reason)))
    pane.append(row)
  }
  for(const state of ['blocked','masked','omitted','selection']){
    if(state==='omitted') for(const name of data.extra) entry('omitted',name,'unsupported',-1)
    data.servers.forEach((s,i)=>{
      for(const f of s.fields) if(f.state===state) entry(state,s.name+'.'+f.from,state==='selection'?'selectionHint':f.reason,i)
    })
  }
  if(!count) pane.append(el('p','empty',t('clean')))
  return count
}
function paint(text){
  const pre=$('code')
  pre.replaceChildren()
  const lines=text?text.split('\n'):[]
  $('numbers').textContent=lines.map((_,i)=>i+1).join('\n')
  if(!text){pre.append(el('div','empty',t('noSelection')));return 0}
  const pattern=/"(?:\\.|[^"\\])*"|[a-zA-Z_][\w-]*(?=\s*=)/g
  lines.forEach((line,i)=>{
    if(i) pre.append('\n')
    if(data.json&&line.startsWith('[')) pre.append(el('span','section',line))
    else {
      let start=0
      for(const m of line.matchAll(pattern)){
        pre.append(line.slice(start,m.index))
        start=m.index+m[0].length
        const kind=m[0].includes('<REPLACE_ME>')||m[0].includes('replace.invalid')?'masked':/^[ ]*[:=]/.test(line.slice(start))?'prop':'literal'
        pre.append(el('span',kind,m[0]))
      }
      pre.append(line.slice(start))
    }
  })
  return lines.length
}
function drawOutput(){
  const n=selected().size
  $('count').textContent=t('selected',n,data.servers.length)
  const snippet=Gable.emit(data,selected())
  const lineCount=paint(snippet)
  const count=audit()
  const masked=data.servers.reduce((v,s)=>v+(selected().has(s.name)?s.fields.filter(f=>f.state==='masked').length:0),0)
  label($('snippet'),t('snippet',format()))
  label($('review'),t('review'))
  if(count) $('review').append(el('span','badge',count))
  $('snippet').setAttribute('aria-pressed',!reviewing)
  $('review').setAttribute('aria-pressed',reviewing)
  $('output').hidden=reviewing
  $('audit').hidden=!reviewing
  $('copy').disabled=!snippet||busy
  $('copy').hidden=reviewing
  label($('copy'),busy?t('copying'):t('copy',format()))
  $('summary').textContent=t('summary',n,lineCount)
  $('notice').textContent=notice?t(notice):reviewing?t('reviewNote'):masked?t('warning',masked):t('guardNote')
  $('notice').className=!notice&&masked&&!reviewing?'warn':''
}
function chooseLanguage(code){
  const scroll=['output','audit','matrix'].map(id=>[$(id),$(id).scrollTop,$(id).scrollLeft])
  locale=code
  try{localStorage.setItem(pref,locale)}catch{}
  render()
  for(const [node,y,x] of scroll) node.scrollTo(x,y)
}
$('en').onclick=()=>chooseLanguage('en')
$('zh').onclick=()=>chooseLanguage('zh-CN')
$('projects').onchange=()=>{current=$('projects').selectedIndex;notice='';render()}
$('newProject').onclick=()=>{
  $('projectName').value=''
  $('projectError').textContent=''
  $('add').showModal()
}
$('create').onclick=()=>{
  const name=$('projectName').value.trim()
  if(!name||projects.some(p=>(p.name||t('defaultProject'))===name)){
    $('projectError').textContent=t('badProject')
    return
  }
  projects.push({name,set:new Set(selected())})
  current=projects.length-1
  $('add').close()
  notice=''
  render()
  $('projects').focus()
}
$('projectName').onkeydown=e=>{if(e.key==='Enter') $('create').click()}
for(const id of ['all','none']) $(id).onclick=()=>{
  projects[current].set=new Set(id==='none'?[]:data.servers.filter(s=>!s.blocked).map(s=>s.name))
  notice=''
  render()
}
$('clear').onclick=()=>$('confirm').showModal()
$('reset').onclick=()=>{$('confirm').close();reset('',{json:true,servers:[],extra:[]});$('paste').focus()}
$('help').onclick=()=>$('guide').showModal()
for(const btn of document.querySelectorAll('.close')) btn.onclick=()=>btn.closest('dialog').close()
let editorMode='paste', errorDetails=null
function updateEditor(){
  $('editorTitle').textContent=t(editorMode)
  $('editorLang').textContent=locale==='en'?'简体中文':'English'
  $('editorLang').lang=locale==='en'?'zh-CN':'en'
  $('size').textContent=t('size',$('source').value.length)
  const e=errorDetails
  $('error').textContent=e?t('location',e.line,e.column)+t(e.code):''
}
$('editorLang').onclick=()=>{
  chooseLanguage(locale==='en'?'zh-CN':'en')
  updateEditor()
}
$('editor').onclose=()=>{$('source').value='';errorDetails=null}
function showSource(text){
  $('source').value=text
  $('source').placeholder='{"mcpServers": { … }}   /   [mcp_servers.name]'
  $('source').oninput()
  $('source').focus()
  $('source').setSelectionRange(0,0)
}
$('source').oninput=()=>{
  errorDetails=null
  updateEditor()
}
for(const id of ['edit','paste']) $(id).onclick=()=>{
  editorMode=id
  $('editor').showModal()
  showSource(id==='edit'?raw:'')
}
$('sampleJson').onclick=()=>showSource(sampleJson)
$('sampleToml').onclick=()=>showSource(sampleToml)
$('apply').onclick=async()=>{
  const source=$('source'), text=source.value
  $('apply').disabled=true
  label($('apply'),t('loading'))
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
  try{
    if(!$('editor').open||text!==source.value) return
    const parsed=Gable.read(text)
    if(raw!==text) reset(text,parsed)
    $('editor').close()
  }catch(e){
    if(!e.code || !Object.hasOwn(words,e.code)) throw e
    errorDetails=e
    updateEditor()
    const offset=text.split('\n').slice(0,e.line-1).reduce((n,x)=>n+x.length+1,0)+e.column-1
    source.focus()
    source.setSelectionRange(offset,offset+1)
  }finally{
    $('apply').disabled=false
    label($('apply'),t('apply'))
  }
}
$('source').onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter') $('apply').click()}
for(const id of ['snippet','review']) $(id).onclick=()=>{
  reviewing=id==='review'
  notice=''
  drawOutput()
}
$('expand').onclick=()=>{
  const large=$('result').classList.toggle('large')
  $('expand').setAttribute('aria-expanded',large)
  if(large) $('result').scrollIntoView({block:'nearest'})
}
$('copy').onclick=async()=>{
  const text=Gable.emit(data,selected())
  if(!text||busy) return
  busy=true
  $('copy').disabled=true
  label($('copy'),t('copying'))
  try{
    await navigator.clipboard.writeText(text)
    notice='copied'
  }catch{
    notice='manual'
  }finally{
    busy=false
    if(text!==Gable.emit(data,selected())||reviewing) notice=''
    drawOutput()
    if(notice==='manual'){
      const range=document.createRange()
      range.selectNodeContents($('code'))
      const selection=getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
    }
  }
}
window.addEventListener('pagehide',()=>{
  $('source').value=''
  $('projectName').value=''
})
reset(sampleJson)
})()
