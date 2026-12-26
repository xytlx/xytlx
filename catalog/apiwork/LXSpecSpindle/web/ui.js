'use strict'
const $=id=>document.getElementById(id)
const strings={
 offline:['Offline','离线运行'],guide:['Guide','使用指南'],sample:['Sample','示例'],load:['Import JSON','导入 JSON'],review:['Review changes','核对变更'],preview:['Preview & export','预览并导出'],
 hold:['Skip all conflicting operations and retain their original requests. Otherwise, correct the inputs to export.','跳过所有冲突操作并保留对应的旧请求。也可以先修正输入再导出。'],
 strategy:['Merge strategy','合并策略'],original:['Local collection','本地集合'],incoming:['Incoming spec','新规范'],privacy:['Files stay on this device. No requests are sent.','文件仅在本机处理，不发送任何请求。'],
 inputHelp:['Paste synthetic JSON or select local files up to 8 MiB each. Leave the collection blank for a first import. Comparing resets merge choices.','粘贴合成 JSON，或选择本地文件，每份上限 8 MiB。首次导入时旧集合留空。重新比较会重置合并选择。'],
 spec:['OpenAPI 3.0 / 3.1','OpenAPI 3.0 / 3.1'],base:['Collection v2.1 · optional','集合 v2.1 · 可选'],choose:['Choose file','选择文件'],demo:['Load sample','加载示例'],clear:['Clear inputs','清空输入'],compare:['Compare','开始比较'],
 exportHelp:['The base URL is example.invalid. Check examples before use. This file excludes auth, scripts and saved responses.','基础地址为 example.invalid。使用前请核对样例。集合不含认证、脚本和保存的响应。'],
 download:['Download collection','下载集合'],plan:['Save merge plan','保存合并方案'],planHelp:['Replay plan.json with the same inputs using the CLI.','在命令行用相同输入和 plan.json 重放合并。'],
 g1:['Use synthetic OpenAPI 3.0.x or 3.1.x JSON only. The importer reads paths, path and query parameters and one JSON body example per operation. Use only local, non-circular references. Never enter credentials.','请仅使用合成的 OpenAPI 3.0.x 或 3.1.x JSON。读取路径、路径与查询参数，以及每个操作的一份 JSON 请求体样例。只能用无循环的局部引用。切勿输入凭据。'],
 g2:['Start with Import JSON. Select a row to compare. A unique operationId or exact method and path links requests. Smart keeps edited values and updates the rest. Local prefers existing examples. Spec replaces them. Row choices override the global strategy. Old-only requests stay unless you select Remove.','从“导入 JSON”开始，选择一行查看差异。通过唯一 operationId 或相同方法与路径配对。智能合并保留手工改动并更新其余值。本地优先沿用旧样例，规范优先替换旧值。单项选择优先于全局策略。旧请求只有明确选中移除才会删除。'],
 g3:['Save the generated collection. Edit path variables, query values or raw JSON locally, preserving the request description that tracks original examples. Reopen this file with your next spec. Keep the original collection as a backup.','保存生成的集合。在本机编辑路径变量、查询值或原始 JSON，保留记录样例基线的请求描述。下次把此文件和新规范一起导入。请另存原集合备份。'],
 g4:['Output is a flat request collection. Folders, custom headers, responses, tests, authentication, original hosts and non-JSON bodies are outside scope. Key-based masking has limits. Use synthetic data only.','仅输出扁平请求集合。文件夹、自定义请求头、响应、测试、认证、原主机和非 JSON 请求体不在范围内。字段脱敏有局限，请只用合成数据。'],
 search:['Find a request','查找请求'],close:['Close','关闭'],smart:['Smart merge','智能合并'],local:['Prefer local','本地优先'],specMode:['Prefer spec','规范优先'],
 all:['All','全部'],added:['Added','新增'],changed:['Changed','变更'],removed:['Removed','已移出'],same:['Unchanged','未变'],conflict:['Conflict','冲突'],held:['Held','锁定保留'],
 requests:['requests','个请求'],manual:['Manual edits','手工修改'],matched:['Matched by','匹配依据'],route:['method + path','方法与路径'],
 none:['No matching requests','没有符合条件的请求'],empty:['No operations in either input','两份输入中都没有操作'],reset:['Clear filters','清除筛选'],select:['Select a request to inspect its examples.','选择请求查看样例。'],details:['Request details','请求详情'],
 path:['Path','路径'],query:['Query','查询'],body:['JSON body','JSON 请求体'],source:['Local','本地'],target:['Incoming','新规范'],result:['Result','合并结果'],noExamples:['No path, query or body examples.','没有路径、查询或请求体样例。'],
 override:['For this request','此请求策略'],inherit:['Use global strategy','跟随全局策略'],keep:['Keep request','保留请求'],drop:['Remove from output','从结果移除'],
 preserved:['Local edits kept','已保留手工修改'],updated:['Using incoming examples','采用新规范样例'],preferred:['Using local examples first','优先采用本地样例'],protected:['No match in the new spec. Kept until you confirm removal.','新规范中没有匹配项，默认保留，移除需要确认。'],
 skipped:['This request will be omitted. Choose Keep to undo.','此请求将不再导出。选择保留即可撤销。'],newInfo:['New request from the specification.','来自新规范的新增请求。'],locked:['Original kept because of ambiguous matching.','因匹配存在歧义，保留原始请求。'],
 blocked:['Duplicate ID or competing matches. Check these inputs.','标识重复或匹配结果不唯一。请核对输入。'],waiting:['Reading JSON…','正在读取 JSON…'],done:['Download requested','已发起下载'],blank:['Paste JSON here','在此粘贴 JSON'],
 total:['Output requests','导出请求'],kept:['Old-only retained','保留的移出项'],dropped:['Confirmed removals','确认移除'],unchanged:['Examples unchanged','样例没有变化'],noTitle:['Request collection','请求集合'],readOnly:['Only the most relevant values are shown. Check the full export.','仅展示部分值，完整内容请查看导出预览。'],
 summary:['Visible','当前显示'],pending:['Pending review','待确认'],edited:['Edited','手工修改'],group:['Group','分组'],keepHint:['Original request retained','保留原始请求'],newOnly:['New','新增'],smartHelp:['Incoming values apply to unedited examples.','未手改的样例采用新规范值。']
}
const icons={
 shield:'M12 3 4 6v6q0 5 8 9 8-4 8-9V6Z M8.5 12l2.5 2.5 5-5',help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M9 9a3 3 0 1 1 4 3q-1 .5-1 2 M12 17h.01',
 right:'M4 12h15m-6-6 6 6-6 6',open:'M3 17V5h7l2 3h8v3 M3 19l3-8h16l-3 8Z',compare:'M3 7h17l-4-4 M21 17H4l4 4',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6',stack:'m2 7 10-5 10 5-10 5Z M2 12l10 5 10-5 M2 17l10 5 10-5',
 file:'M5 2h9l5 5v15H5Z M14 2v6h5 M9 12h6m-6 4h4',lock:'M5 10h14v11H5Z M8 10V7a4 4 0 1 1 8 0v3 M12 15v2',
 close:'M6 6l12 12 M6 18 18 6',braces:'M9 3Q5 3 6 8q0 4-3 4 3 0 3 4-1 5 3 5 M15 3q4 0 3 5 0 4 3 4-3 0-3 4 1 5-3 5',
 save:'M12 3v12l-5-5m5 5 5-5 M4 15v5h16v-5',folder:'M2 6q0-2 2-2h6l2 3h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2Z',chev:'m6 9 6 6 6-6',
 pen:'M4 15 16 3l5 5L9 20l-6 1Z M13 6l5 5',check:'m4 12 5 5L20 6',added:'M5 12h14 M12 5v14',removed:'M5 12h14',same:'M5 9h14 M5 15h14',
 changed:'M12 3 21 12 12 21 3 12Z M12 9v6',conflict:'M12 4v10 M12 19h.01',held:'M6 5v14 M18 5v14',link:'M9 15l6-6 M6 10l-2 2a6 6 0 0 0 8 8l2-2 M10 6l2-2a6 6 0 0 1 8 8l-2 2'
}
const svg=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>'
document.querySelectorAll('[data-i]').forEach(el=>el.innerHTML=svg(el.dataset.i))
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const pref='lx-spec-spindle-language'
let lang='en'
try{if(localStorage.getItem(pref)==='zh-CN')lang='zh-CN'}catch{}
const t=k=>strings[k][lang==='en'?0:1]
const options=(keys,current)=>keys.map(k=>'<option value="'+k+'" '+(k===current?'selected':'')+'>'+t(k==='spec'?'specMode':k)+'</option>').join('')
const modes=['smart','local','spec']
const statuses=['added','changed','removed','same','conflict','held']
const sample=demo(Spindle)
let docs=sample,plan={strategy:'smart',choices:{},hold:false},report=Spindle.review(docs.spec,docs.base,plan)
let selected=report.rows.findIndex(r=>r.manual.length),filter='all',collapsed=new Set(),issue='',pending=0,saved=''
const total=k=>report.rows.filter(r=>r.status===k).length
const tag=m=>'<span class="method '+m+'">'+esc(m)+'</span>'
const mark=s=>'<span class="mark '+s+'">'+svg(s)+'</span>'
const badge=s=>'<span class="badge '+s+'">'+mark(s)+t(s)+'</span>'
function showIssue(code){
 issue=code
 $('issue').hidden=!issue
 $('issue').textContent=issue?message(issue,lang):''
}
function translate(){
 document.documentElement.lang=lang
 for(const el of document.querySelectorAll('[data-t]'))el.textContent=t(el.dataset.t)
 for(const el of document.querySelectorAll('.x'))el.setAttribute('aria-label',t('close'))
 for(const k of ['spec','base'])$(k).placeholder=t('blank')
 $('search').placeholder=t('search')
 $('search').setAttribute('aria-label',t('search'))
 $('detail').setAttribute('aria-label',t('details'))
 $('compare').querySelector('span').textContent=t(pending?'waiting':'compare')
 showIssue(issue)
 paint()
 if($('exportBox').open)preview()
}
function setLang(v){
 lang=v
 try{localStorage.setItem(pref,v)}catch{}
 translate()
}
function paint(){
 $('zh').setAttribute('aria-pressed',lang==='zh-CN')
 $('en').setAttribute('aria-pressed',lang==='en')
 const title=docs.spec.info?.title
 $('title').textContent=typeof title==='string'&&title.trim()?title:t('noTitle')
 $('version').textContent='OpenAPI '+docs.spec.openapi
 $('sample').hidden=docs!==sample
 $('nOld').textContent=report.rows.filter(x=>x.old).length
 $('nNew').textContent=report.rows.filter(x=>x.next).length
 $('strategy').innerHTML=options(modes,plan.strategy)
 $('conflict').hidden=!report.conflicts
 $('hold').checked=plan.hold
 $('preview').disabled=!report.collection
 $('filters').innerHTML=['all',...statuses.filter(s=>total(s)||!['held','conflict'].includes(s))].map(s=>
  '<button data-filter="'+s+'" aria-pressed="'+(filter===s)+'">'+(s==='all'?'':mark(s))+t(s)+' <b>'+(s==='all'?report.rows.length:total(s))+'</b></button>').join('')
 paintRows()
}
function paintRows(){
 const text=$('search').value.toLowerCase().trim()
 const items=report.rows.map((r,i)=>({r,i})).filter(({r})=>(filter==='all'||filter===r.status)&&
  [r.key,r.next?.id,r.old?.id,r.old?.key].some(v=>v?.toLowerCase().includes(text)))
 const groups=new Map()
 for(const item of items){
  const op=item.r.next||item.r.old,name=op.path.split('/')[1]||'/'
  if(!groups.has(name))groups.set(name,[])
  groups.get(name).push(item)
 }
 function side(op,manual){
  return !op?'<span class="node missing">—</span>':'<span class="node">'+tag(op.method)+'<span class="route">'+esc(op.path)+'</span>'+(manual?'<span class="edit" title="'+t('edited')+'">'+svg('pen')+'</span>':'')+'</span>'
 }
 let html=''
 for(const [name,group] of groups){
  const closed=collapsed.has(name)
  const folder=which=>'<span class="folder">'+svg('chev')+svg('folder')+esc(name)+'<small>'+group.filter(x=>x.r[which]).length+'</small></span>'
  html+='<button class="group" data-group="'+esc(name)+'" aria-expanded="'+(!closed)+'">'+folder('old')+'<span></span>'+folder('next')+'</button>'
  if(closed)continue
  for(const {r,i} of group){
   const sub=r.policy==='drop'?t('drop'):t(r.status)
   const label=[r.old?.key,r.next?.key,sub,r.manual.length?t('edited'):''].filter(Boolean).join(' · ')
   html+='<button class="pair '+(r.policy==='drop'?'drop':'')+'" data-key="'+esc(r.key)+'" data-index="'+i+'" aria-pressed="'+(selected===i)+'" title="'+esc(label)+'" aria-label="'+esc(label)+'">'+
    side(r.old,r.manual.length)+'<span class="connector">'+mark(r.status)+'</span>'+side(r.next,false)+'</button>'
  }
 }
 if(!items.length)html='<div class="empty">'+svg('search')+'<strong>'+t(report.rows.length?'none':'empty')+'</strong><button id="clearFilters">'+t(report.rows.length?'reset':'load')+'</button></div>'
 const offset=$('rows').scrollTop
 $('rows').innerHTML=html
 $('rows').scrollTop=offset
 $('summary').textContent=t('summary')+'  '+items.length+' / '+report.rows.length
 $('hand').innerHTML=svg('pen')+t('manual')+'  '+report.rows.filter(r=>r.manual.length).length
 paintDetail(items.find(x=>x.i===selected)?.r)
}
function paintDetail(r){
 const el=$('detail')
 if(!r){el.innerHTML='<div class="empty">'+svg('compare')+t('select')+'</div>';return}
 const op=r.next||r.old, both=r.old&&r.next
 const cell=v=>'<code>'+esc(v===undefined?'—':typeof v==='string'?JSON.stringify(v):v)+'</code>'
 const data=[r.old?.data,r.next?.data,r.result?.data]
 let lines=''
 for(const group of ['vars','query']){
  const keys=new Set(data.flatMap(d=>Object.keys(d?.[group]||{})))
  for(const k of keys){
   const values=data.map(d=>d&&Object.hasOwn(d[group],k)?d[group][k]:undefined)
   lines+='<tr><th scope="row">'+esc(k)+' <small>'+t(group==='vars'?'path':group)+'</small></th>'+
    values.map((v,i)=>'<td class="'+(i===2?'final':i===1&&values[0]!==v?'delta':'')+'">'+cell(v)+'</td>').join('')+'</tr>'
  }
 }
 const hasBody=data.some(d=>d&&Object.hasOwn(d,'body'))
 const useLocal=r.manual.includes('body')&&r.policy!=='spec'
 function bodyBox(k,index){
  const body=data[index]?.body
  return '<div><div class="bodyLabel">'+t(k)+(index===0&&r.manual.includes('body')?' <span>'+svg('pen')+t('edited')+'</span>':'')+'</div><pre tabindex="0">'+esc(body===undefined?'—':JSON.stringify(body,null,2))+'</pre></div>'
 }
 const statusText={added:'newInfo',removed:r.policy==='drop'?'skipped':'protected',held:'locked',conflict:'blocked'}
 let tip=statusText[r.status]||(r.policy==='spec'?'updated':r.policy==='local'?'preferred':r.manual.length?'preserved':'smartHelp')
 const mode=both?options(['inherit',...modes],plan.choices[r.key]||'inherit'):r.status==='removed'?options(['keep','drop'],r.policy):''
 el.innerHTML='<div class="detailTitle"><h2>'+esc(op.id||t('details'))+'</h2>'+badge(r.status)+'</div>'+
  '<div class="endpoint">'+tag(op.method)+'<code>'+esc(op.path)+'</code></div>'+
  (both?'<div class="match">'+svg('link')+t('matched')+' <b>'+(r.match==='id'?'operationId':t('route'))+'</b></div>':'')+
  (r.candidates?.length?'<p>'+esc(r.candidates.join(' · '))+'</p>':'')+
  (lines?'<table><thead><tr><th>'+t('details')+'</th><th>'+t('source')+'</th><th>'+t('target')+'</th><th>'+t('result')+'</th></tr></thead><tbody>'+lines+'</tbody></table>':'')+
  (hasBody?'<h3>'+t('body')+'</h3><div class="bodies">'+bodyBox('source',0)+bodyBox('target',1)+'</div><div class="bodyResult">'+t('result')+' <code>'+esc(data[2]&&Object.hasOwn(data[2],'body')?JSON.stringify(data[2].body):'—')+'</code></div>':!lines?'<p>'+t('noExamples')+'</p>':'')+
  '<div class="decision">'+(mode?'<label>'+t('override')+'<select id="choice">'+mode+'</select></label>':'')+
  '<div class="tip">'+svg(tip==='skipped'||r.status==='conflict'?'conflict':useLocal?'shield':'check')+t(tip)+'</div></div>'
 if($('choice'))$('choice').onchange=e=>{
  const choices={...plan.choices}
  if(e.target.value==='inherit')delete choices[r.key]
  else choices[r.key]=e.target.value
  update({...plan,choices},'choice')
 }
}
function update(next,focus){
 try{
  report=Spindle.review(docs.spec,docs.base,next)
  plan=next
  paint()
  $(focus)?.focus({preventScroll:true})
 }catch(e){paint();$('live').textContent=message(e.message,lang);window.alert(message(e.message,lang))}
}
function preview(){
 const bytes=Spindle.print(report.collection)
 $('output').textContent=bytes
 $('length').textContent=(new TextEncoder().encode(bytes).length/1024).toFixed(1)+' KiB'
 $('resultTitle').innerHTML='<span class="seal">'+svg('stack')+'</span><div><b>'+report.collection.item.length+'</b> '+t('requests')+'<div>Postman Collection v2.1</div></div>'
 const stats=[['added',total('added')],['changed',total('changed')],['same',total('same')],['kept',report.rows.filter(r=>r.policy==='keep').length],['dropped',report.rows.filter(r=>r.policy==='drop').length]]
 $('breakdown').innerHTML=stats.map(([k,v])=>'<div><span>'+t(k)+'</span><b>'+v+'</b></div>').join('')
 $('saved').textContent=saved?t('done')+' · '+saved:''
}
function save(name,value){
 const a=document.createElement('a')
 const url=URL.createObjectURL(new Blob([value],{type:'application/json'}))
 a.href=url;a.download=name
 a.click()
 setTimeout(()=>URL.revokeObjectURL(url),60000)
 saved=name
 $('saved').textContent=t('done')+' · '+saved
}
function fill(data){
 $('spec').value=data?Spindle.print(data.spec):''
 $('base').value=data?.base?Spindle.print(data.base):''
 showIssue('')
}
const languages=document.querySelector('.languages')
function openDialog(dialog){
 const head=dialog.querySelector('.dialogHead')
 head.insertBefore(languages,head.lastElementChild)
 dialog.onclose=()=>document.querySelector('.tools').append(languages)
 dialog.showModal()
}
function load(){
 fill(docs===sample?null:docs)
 openDialog($('importBox'))
 $('spec').focus()
}
function busy(n){
 pending+=n
 for(const k of ['compare','demo','clear','specOpen','baseOpen','spec','base'])$(k).disabled=!!pending
 $('compare').querySelector('span').textContent=t(pending?'waiting':'compare')
}
function resetFilters(){
 filter='all';$('search').value='';collapsed.clear();$('rows').scrollTop=0
}
$('en').onclick=()=>setLang('en')
$('zh').onclick=()=>setLang('zh-CN')
window.addEventListener('storage',e=>{if(e.key===pref){lang=e.newValue==='zh-CN'?'zh-CN':'en';translate()}})
$('load').onclick=load
$('demo').onclick=()=>fill(sample)
$('clear').onclick=()=>{fill(null);$('spec').focus()}
$('guide').onclick=()=>openDialog($('guideBox'))
for(const el of document.querySelectorAll('.x'))el.onclick=()=>el.closest('dialog').close()
for(const k of ['spec','base']){
 $(k+'Open').onclick=()=>$(k+'File').click()
 $(k+'File').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  busy(1)
  try{
   if(file.size>Spindle.maxBytes)throw Error('LIMIT')
   $(k).value=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
   showIssue('')
  }catch(err){showIssue(err.message==='LIMIT'?'LIMIT':'READ')}
  finally{e.target.value='';busy(-1)}
 }
}
$('compare').onclick=async()=>{
 busy(1)
 await new Promise(res=>setTimeout(res,24))
 try{
  const data={spec:Spindle.parse($('spec').value),base:$('base').value.trim()?Spindle.parse($('base').value):undefined}
  const initial={strategy:'smart',choices:{},hold:false}
  const result=Spindle.review(data.spec,data.base,initial)
  docs=JSON.stringify(data)===JSON.stringify(sample)?sample:data
  plan=initial;report=result
  selected=Math.max(0,report.rows.findIndex(r=>r.manual.length))
  resetFilters()
  paint()
  $('importBox').close()
  $('live').textContent=$('summary').textContent
 }catch(err){showIssue(err.message)}
 finally{busy(-1)}
}
$('filters').onclick=e=>{
 const b=e.target.closest('[data-filter]')
 if(!b)return
 filter=b.dataset.filter
 collapsed.clear()
 if(!report.rows.some((r,i)=>i===selected&&(filter==='all'||r.status===filter)))selected=report.rows.findIndex(r=>filter==='all'||r.status===filter)
 paint()
 document.querySelector('[data-filter="'+filter+'"]').focus({preventScroll:true})
}
$('rows').onclick=e=>{
 const b=e.target.closest('button')
 if(!b)return
 if(b.id==='clearFilters'){
  if(!report.rows.length)return load()
  resetFilters();paint();$('search').focus();return
 }
 if(b.dataset.group!==undefined){
  const name=b.dataset.group
  if(collapsed.has(name))collapsed.delete(name);else collapsed.add(name)
  paintRows()
  Array.from(document.querySelectorAll('.group')).find(x=>x.dataset.group===name)?.focus({preventScroll:true})
  return
 }
 selected=Number(b.dataset.index)
 paintRows()
 document.querySelector('[data-index="'+selected+'"]')?.focus({preventScroll:true})
 $('live').textContent=report.rows[selected].key+' · '+t(report.rows[selected].status)
}
$('search').oninput=()=>{collapsed.clear();paintRows()}
$('hold').onchange=e=>update({...plan,hold:e.target.checked},'hold')
$('strategy').onchange=e=>update({...plan,strategy:e.target.value},'strategy')
$('preview').onclick=()=>{saved='';preview();openDialog($('exportBox'));$('output').scrollTop=0}
$('download').onclick=()=>save('collection.json',$('output').textContent)
$('savePlan').onclick=()=>save('plan.json',Spindle.print(plan))
translate()
