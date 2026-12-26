'use strict'
const $=id=>document.getElementById(id)
const icons={
 find:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
 fork:'M5 19V5m0 7h6c6 0 8-4 8-8M16 7l3-3 3 3M2 8l3-3 3 3M5 21v-3',
 merge:'M5 21V3m0 9h6c6 0 8 4 8 8M2 6l3-3 3 3',
 refresh:'M4 11a8 8 0 1 1 2 7M4 5v6h6',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 17h.01',
 folder:'M2 19V5h8l2 3h10v11zM2 10h20',
 open:'M3 19V5h7l2 3h8v2M3 19l3-8h16l-3 8z',
 down:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
 file:'M5 3h10l4 4v14H5zM14 3v6h5M9 13h6M9 17h5',
 pen:'M4 20l1-5L17 3l4 4L9 19zM14 6l4 4',
 check:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M7.5 12l3 3 6-6',
 warn:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 7v6M12 17h.01',
 shield:'M12 2L3 6v6c0 5 6 9 9 10 3-1 9-5 9-10V6zM8 12l3 3 5-6',
 next:'M9 6l6 6-6 6',undo:'M4 10h10a6 6 0 0 1 0 12M9 5l-5 5 5 5'
}
const words={
 split:['Split collection','分解集合'],rebuild:['Rebuild','重组集合'],local:['Offline','离线运行'],sample:['Reload sample','重载样例'],
 example:['Sample','样例'],tree:['Requests','请求目录'],search:['Find a request','搜索请求'],help:['Quick guide','使用指南'],
 open:['Open JSON','打开 JSON'],load:['Open ZIP or files','打开 ZIP 或分件'],folder:['Open folder','打开文件夹'],download:['Download ZIP','下载 ZIP'],save:['Save JSON','保存 JSON'],
 single:['Download this file','下载当前文件'],empty:['No matches. Clear the search to see all requests.','未找到请求。清空搜索可查看全部。'],
 zero:['No requests in this collection. Open another JSON file.','集合中没有请求。请打开其他 JSON 文件。'],
 manifest:['File manifest','文件清单'],exact:['Exact round trip','逐字节一致'],verified:['Files verified','分件核对通过'],
 same:['Rebuilt JSON matches the source byte for byte.','重组后的 JSON 与源文件逐字节一致。'],
 match:['All request files match the index. The collection is ready to save.','所有请求文件均与索引一致，可保存重组集合。'],
 changed:['Changes detected','检测到改动'],accept:['I reviewed the changes.','我已核对改动。'],
 dup:['Requests with duplicate IDs are kept in order.','标识重复的请求已按顺序保留。'],
 index:['Index','索引'],request:['Request JSON','请求 JSON'],diff:['Changes','差异'],edit:['Edit','编辑'],undo:['Undo','撤销'],
 apply:['Review edit','核对编辑'],cancel:['Cancel','取消'],review:['Before sharing','分享前检查'],
 privacy:['Keep private exports and environment files in your ignore rules. Check for secrets manually.','在忽略规则中排除私有导出和环境文件。请手动检查敏感信息。'],
 size:['Source size','源文件大小'],sizeOut:['Rebuilt size','重组大小'],files:['Request files','请求文件'],hash:['Checksums','校验算法'],
 close:['Got it','知道了'],wait:['Checking files…','正在检查文件…'],saved:['Download started.','已开始下载。'],
 stored:['Language changed for this session. Storage unavailable.','存储不可用。语言已切换，仅本次生效。'],
 restore:['Resolve or cancel your edit first.','请先核对或取消当前编辑。'],
 readonly:['For edits, extract the ZIP and open its folder. Select only a dedicated folder with no unrelated files.','要导入已修改的分件，请解压 ZIP 后打开其目录。仅选择不含无关文件的专用目录。'],
 how:['Open a synthetic Hoppscotch JSON export. Select a request to inspect it. Download ZIP saves the index and all requests. Edits start a new baseline when you download the ZIP.','打开合成的 Hoppscotch JSON 导出，选择请求查看详情。下载的 ZIP 包含索引和全部请求。如有编辑，新 ZIP 将以当前内容为基准。'],
 how2:['Open a ZIP from this tool, or check the current split. For a folder on disk, use the CLI to check for links. Browser file selection cannot inspect filesystem links.','打开本工具生成的 ZIP，或核对当前分件。要检查磁盘目录中的链接，请使用命令行。浏览器选择文件时无法检查文件系统链接。'],
 safety:['Only the chosen language is remembered. Nothing is sent or run. Saving a request as JSON preserves script text.','仅记忆语言选择。不发送请求或执行脚本。保存 JSON 时会保留脚本文本。'],
 prompt:['Use only secret-free sample data.','仅处理不含秘密的样例数据。'],
 file:['File','文件'],source:['Open a collection to begin.','打开集合以开始。']
}
let zh=false
try { zh=localStorage.getItem('trail.language')==='zh-CN' } catch {}
const say=(en,cn)=>zh?cn:en
const t=k=>(words[k]||notices[k]||notices.io)[Number(zh)]
function esc(s) {
  return String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
}
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>'
const press=(id,yes)=>$(id).setAttribute('aria-pressed',String(!!yes))
const label=(id,key)=>{ $(id).title=t(key); $(id).setAttribute('aria-label',t(key)) }
const number=n=>String(n).padStart(2,'0')
const size=s=>{const n=Trail.bytes(s).length;return n>1023 ? (n/1024).toFixed(1)+' KiB' : n+' B'}
function example(){
  const group=(name,items)=>({v:12,name,folders:[],requests:items.map(([method,title,route],i)=>({
    v:17,name:title,method,endpoint:'https://atlas.example.invalid/v1/'+route,
    params:i?[]:[{key:'limit',value:'20',active:true}],
    headers:[{key:'Accept',value:'application/json',active:true}],
    auth:{authType:'none',authActive:true},body:{contentType:null,body:null},
    preRequestScript:'',testScript:'',requestVariables:[],responses:{}
  }))})
  return JSON.stringify([{v:12,name:'Woodland Atlas',folders:[
    group('Trails',[['GET','List trails','trails'],['GET','Trail details','trails/42'],['POST','Create trail','trails'],['PUT','Update trail','trails/42']]),
    group('Waypoints',[['GET','List waypoints','waypoints'],['POST','Add waypoint','waypoints'],['DELETE','Remove waypoint','waypoints/9']]),
    group('Field notes',[['GET','List notes','notes'],['POST','Publish note','notes']])
  ],requests:[]}],null,2)
}
let doc,base,filename='',mode='split',selected=0,tab='request',editing=false,busy=false,accepted=false,notice=null
function message(key,detail='',success=false){
  notice=key?[key,detail,success]:null
  $('message').innerHTML=!key?'':'<div '+(success?'class="success"':'id="error" role="alert"')+'>'+esc(t(key))+' '+esc(detail)+'</div>'
}
async function execute(fn) {
  if (busy) return
  busy=true
  message('wait','',true)
  document.querySelector('main').setAttribute('aria-busy','true')
  for(const id of ['open','folder','download','rebuild','split','sample']) $(id).disabled=true
  try {
    await fn()
    if (notice?.[0]==='wait') message()
  } catch (e) {
    message(Object.hasOwn(notices,e.code)?e.code:'io',Trail.validPath(e.path)?e.path:'')
  } finally {
    busy=false
    document.querySelector('main').removeAttribute('aria-busy')
    refreshButtons()
  }
}
function reset(next,name) {
  doc=next
  base=new Map(doc.parts)
  filename=name
  $('search').value=''
  selected=Math.max(0,doc.rows.findIndex(r=>doc.changes.includes(r.path)))
  tab=doc.rows.length?'request':'index'
  editing=accepted=false
  render()
  $('tree').scrollTop=0
}
async function load(text,name){
  const p=await Trail.split(text)
  const checked=await Trail.check(p.parts)
  if(checked.text!==text) Trail.fail('index')
  reset(checked,name)
}
function sample(){
  execute(async()=>{mode='split';await load(example(),'')})
}
function refreshButtons(){
  const join=mode==='rebuild'
  for (const id of ['open','folder','sample','split','rebuild','single','requestTab','indexTab','download']) $(id).disabled=busy||editing||!doc
  $('requestTab').disabled ||= !doc?.rows.length
  $('download').disabled ||= !!doc?.changes.length && join && !accepted
  $('single').disabled ||= join && !!doc?.changes.length && !accepted
  $('pick').multiple=join
  $('pick').accept=join?'.json,.zip':'.json'
}
function drawTree(){
  const term=$('search').value.toLowerCase().trim()
  const groups=new Map()
  doc.rows.forEach(({group,r,duplicate,path},i)=>{
    const groupName=(group.length>1 && !Array.isArray(doc.data) || group.length>1 && doc.data.length===1 ? group.slice(1) : group).join(' / ')
    if (![groupName,r.name,r.method,r.endpoint].join(' ').toLowerCase().includes(term)) return
    if (!groups.has(groupName)) groups.set(groupName,[])
    const method=r.method||'API'
    const cls=['POST','PUT','DELETE'].includes(method)?method.toLowerCase():''
    groups.get(groupName).push('<button class="request" data-n="'+i+'" aria-pressed="'+(selected===i && tab!=='index')+'" title="'+esc(group.join(' / ')+' / '+r.name+' · '+path)+'" '+(editing?'disabled':'')+'><b class="'+cls+'">'+esc(method.slice(0,7))+'</b><span>'+esc(r.name)+'</span>'+(duplicate||doc.changes.includes(path)?icon('warn'):'')+'</button>')
  })
  $('count').textContent=doc.rows.length
  const scroll=$('tree').scrollTop
  $('tree').innerHTML=[...groups].map(([name,items])=>'<div class="group">'+icon('folder')+esc(name)+'<small>'+items.length+'</small></div><div class="branch">'+items.join('')+'</div>').join('')||'<div id="empty">'+t(doc.rows.length?'empty':'zero')+'</div>'
  $('tree').scrollTop=scroll
}
function highlight(line){
  let pos=0,out=''
  for(const m of line.matchAll(/"(?:[^"\\]|\\.)*"|\b(?:true|false|null|\d+)\b/g)){
    const tag=m[0][0]!=='"'?'strong':/^\s*:/.test(line.slice(m.index+m[0].length))?'b':'em'
    out+=esc(line.slice(pos,m.index))+'<'+tag+'>'+esc(m[0])+'</'+tag+'>'
    pos=m.index+m[0].length
  }
  return out+esc(line.slice(pos))
}
// A single contiguous block between common prefix and suffix, not a merge.
function diff(a,b) {
  const A=a.split('\n'),B=b.split('\n')
  let start=0,end=0
  while(start<Math.min(A.length,B.length) && A[start]===B[start]) start++
  while(end<Math.min(A.length,B.length)-start && A[A.length-end-1]===B[B.length-end-1]) end++
  return '<code id="diff">'+A.map((s,i)=>{
    const changed=i>=start && i<A.length-end
    return (i===start?insert():'')+(changed?'':line(i+1,s))
  }).join('')+(A.length===start?insert():'')+'</code>'
  function insert(){
    const del=A.slice(start,A.length-end).map(s=>line('−',s,'minus')).join('')
    return del+B.slice(start,B.length-end).map(s=>line('+',s,'plus')).join('')
  }
}
function line(n,s,kind=''){
  return '<span class="line '+kind+'"><i aria-hidden="true">'+n+'</i><span>'+(kind?esc(s):highlight(s))+'</span></span>'
}
function action(id,key=id,symbol=''){
  return '<button id="'+id+'">'+(symbol?icon(symbol):'')+t(key)+'</button>'
}
const current=()=>tab==='index'?'index.json':doc.rows[selected]?.path
function paper(){
  const path=current(), row=doc.rows[selected], index=tab==='index', raw=doc.parts.get(path)
  const modified=base.get(path)!==raw
  $('filename').textContent=path
  $('filename').title=path
  $('number').textContent=index?'00':number(selected+1)
  $('single').innerHTML=icon('down')
  label('single','single')
  $('info').innerHTML=index?'<h2>index.json</h2>':'<h2>'+esc(row.r.name)+'</h2><div class="route"><b>'+esc(row.r.method||'API')+'</b><span>'+esc(row.r.endpoint)+'</span></div>'
  $('requestTab').textContent=t('request')
  $('indexTab').textContent=t('index')
  press('requestTab',tab==='request')
  press('indexTab',index)
  const actions=$('actions')
  actions.innerHTML=editing?action('cancel')+action('apply','apply','check'):index?'':(modified?action('showDiff','diff')+action('undo','undo','undo'):'')+action('edit','edit','pen')
  const view=$('viewer')
  if(editing){
    if(!$('draft')){
      view.innerHTML='<textarea id="draft" spellcheck="false"></textarea>'
      $('draft').value=raw
    }
    label('draft','edit')
  } else if(tab==='diff') view.innerHTML=diff(base.get(path),raw)
  else view.innerHTML='<code>'+raw.split('\n').map((s,i)=>line(i+1,s)).join('')+'</code>'
  $('stats').textContent=size(raw)+'   ·   '+raw.split('\n').length+say(' lines',' 行')
}
function contours(){
  let d=''
  for(let j=0;j<14;j++){
    d+='<path d="M '+(7+j*8)+' -10 q -9 32 27 36 t 30 26 q -5 22 23 25 t 37 28 t 50 4" transform="translate(0 '+(-j*2)+')"/>'
  }
  return '<svg aria-hidden="true" class="contour" viewBox="0 0 150 114" fill="none" stroke="currentColor">'+d+'</svg>'
}
function review(){
  const c=doc.changes.length,join=mode==='rebuild'
  const metric=(k,v)=>'<div class="metric"><span>'+t(k)+'</span><b>'+v+'</b></div>'
  const detail=c?(say('Changed request files','变动请求文件')+' · '+c+' / '+doc.rows.length+'<br>'+esc(doc.changes[0].slice(9))):t(join?'match':'same')
  $('review').innerHTML='<div class="seal '+(c?'changed':'')+'" '+(join&&!c?'id="ready"':'')+'>'+contours()+icon(c?'warn':'check').replace('<svg','<svg class="big"')+
    '<h2>'+t(c?'changed':join?'verified':'exact')+'</h2><p>'+detail+'</p></div>'+
    '<div class="summary"><h2>'+t('manifest')+'</h2>'+
    '<button id="manifest" class="fileRow" '+(editing?'disabled':'')+'>'+icon('file')+'index.json'+icon('next')+'</button>'+
    metric('files',doc.rows.length)+metric('hash','SHA-256')+metric(join?'sizeOut':'size',size(doc.text))+
    (doc.duplicates?'<p class="warn" id="duplicate">'+t('dup')+' ('+doc.duplicates+')</p>':'')+
    (join&&c?'<label class="warn"><input id="confirm" type="checkbox" '+(accepted?'checked':'')+'>'+t('accept')+'</label>':'')+'</div>'+
    '<div class="footnote">'+icon('shield')+'<div><b>'+t('review')+'</b><p>'+t('prompt')+' '+t('privacy')+'</p></div></div>'
  if($('confirm')) $('confirm').onchange=e=>{accepted=e.target.checked;refreshButtons()}
  $('manifest').onclick=()=>{switchTab('index');$('indexTab').focus()}
}
function render(){
  document.documentElement.lang=zh?'zh-CN':'en'
  document.title='LXTrailMast · '+t(mode)
  document.querySelectorAll('[data-t]').forEach(el=>el.textContent=t(el.dataset.t))
  document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon)+(el.dataset.button?t(el.dataset.button):''))
  press('zh',zh);press('en',!zh)
  press('split',mode==='split');press('rebuild',mode==='rebuild')
  label('search','search');label('help','help');label('tree','tree')
  $('search').placeholder=t('search')
  $('folder').hidden=mode!=='rebuild'||!('webkitdirectory' in $('directory'))
  $('folder').innerHTML=icon('folder')+t('folder')
  $('open').innerHTML=icon('open')+t(mode==='split'?'open':'load')
  $('download').innerHTML=icon('down')+t(mode==='split'?'download':'save')
  $('helpTitle').textContent=t('help')
  $('guidance').innerHTML=['split','rebuild','review'].map((k,i)=>'<h3>'+t(k)+'</h3><p>'+[t('how'),t('how2')+' '+t('readonly'),notices.privacy[Number(zh)]+' '+t('safety')][i]+'</p>').join('')
  $('close').textContent=t('close')
  if(notice) message(...notice)
  if(!doc) return
  const roots=Array.isArray(doc.data)?doc.data:[doc.data]
  $('title').textContent=roots[0].name+(roots.length>1?' +'+(roots.length-1):'')
  $('badge').hidden=!!filename
  $('subtitle').dataset.source=filename
  $('subtitle').textContent=(filename||'woodland-atlas.json')+'  ·  '+doc.folders+say(' collections',' 个集合')+'  ·  '+doc.rows.length+say(' requests',' 条请求')
  drawTree();paper();review();refreshButtons()
}
function switchTab(next){
  if(editing||busy) return
  tab=next
  $('viewer').scrollTop=0
  drawTree();paper();refreshButtons()
}
function language(value){
  zh=value
  const top=$('viewer').scrollTop
  render()
  $('viewer').scrollTop=top
  try {localStorage.setItem('trail.language',zh?'zh-CN':'en')} catch {message('stored','',true)}
}
function save(name,data){
  const link=document.createElement('a')
  link.download=name
  link.href=URL.createObjectURL(new Blob([data],{type:name.endsWith('.zip')?'application/zip':'application/json'}))
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),20000)
  message('saved','',true)
}
$('en').onclick=()=>language(false)
$('zh').onclick=()=>language(true)
$('help').onclick=()=>document.querySelector('dialog').showModal()
$('close').onclick=()=>document.querySelector('dialog').close()
$('sample').onclick=sample
$('search').oninput=drawTree
$('tree').onclick=e=>{
  const el=e.target.closest('.request')
  if(!el||busy||editing) return
  selected=Number(el.dataset.n)
  switchTab('request')
  $('tree').querySelector('[aria-pressed=true]')?.focus({preventScroll:true})
}
$('requestTab').onclick=()=>switchTab('request')
$('indexTab').onclick=()=>switchTab('index')
$('actions').onclick=e=>{
  const id=e.target.closest('button')?.id
  if(busy) return
  if(id==='edit'){editing=true;render();$('draft').focus()}
  if(id==='cancel'){editing=false;message();render();$('edit').focus()}
  if(id==='showDiff') switchTab('diff')
  if(id==='apply'||id==='undo') execute(async()=>{
    const path=current(),raw=doc.parts.get(path)
    let data=id==='apply'?$('draft').value:base.get(path)
    if(id==='apply' && data===raw.replace(/\r\n?/g,'\n')) data=raw
    const next=new Map(doc.parts).set(path,data)
    doc=await Trail.check(next)
    editing=accepted=false
    message()
    tab=base.get(path)===data?'request':'diff'
    render()
    $('viewer').scrollTop=0
    $('viewer').focus({preventScroll:true})
  })
}
$('split').onclick=()=>{mode='split';accepted=false;message();render()}
$('rebuild').onclick=()=>execute(async()=>{
  doc=await Trail.check(doc.parts)
  mode='rebuild';accepted=false
  render()
})
$('open').onclick=()=>$('pick').click()
$('folder').onclick=()=>$('directory').click()
$('directory').onchange=$('pick').onchange=e=>{
  const files=[...e.target.files]
  e.target.value=''
  if(!files.length) return
  execute(async()=>{
    if(files.length>Trail.COUNT+1 || files.reduce((a,f)=>a+f.size,0)>Trail.TOTAL+1500000) Trail.fail('limit')
    const read=async f=>Trail.decode(await f.arrayBuffer())
    if(mode==='split') return load(await read(files[0]),files[0].name)
    let parts=new Map()
    const root=e.target.id==='directory'?files[0].webkitRelativePath.split('/')[0]:''
    const zip=!root && files.length===1&&/\.zip$/i.test(files[0].name)
    if(zip) parts=Archive.open(new Uint8Array(await files[0].arrayBuffer()))
    else for(const file of files){
      const key=file.name==='index.json'?file.name:'requests/'+file.name
      if(root && file.webkitRelativePath!==root+'/'+key) Trail.fail('extra')
      if(parts.has(key) || (key!=='index.json'&&!Trail.validPath(key))) Trail.fail('path')
      parts.set(key,await read(file))
    }
    reset(await Trail.check(parts),zip?files[0].name:(root||'index.json'))
  })
}
$('single').onclick=()=>save(current().split('/').pop(),doc.parts.get(current()))
$('download').onclick=()=>execute(async()=>{
  const checked=await Trail.check(doc.parts)
  if(mode==='rebuild'){
    if(!checked.changes.length || accepted) save('collection.json',checked.text)
  }else{
    const pack=await Trail.split(checked.text)
    save('collection-parts.zip',Archive.pack(pack.parts))
  }
})
render()
sample()
