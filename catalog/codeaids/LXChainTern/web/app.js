'use strict'
const $=s=>document.querySelector(s)
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icons={
 lock:'M6 10V7a6 6 0 0 1 12 0v3M5 10h14v11H5zM12 14v3',
 guide:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
 sample:'M3 12a9 9 0 1 0 3-6L3 9m0-6v6h6',
 edit:'M12 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7M16 5l3 3M8 16l4-1L22 5l-3-3L9 12z',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 map:'M6 7v10m0-3c0-6 12-1 12-7M6 7a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M18 7a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M6 22a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5',
 repo:'M6 3h13v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2M4 19a3 3 0 0 1 3-3h12M9 6v5l2-2 2 2V6',
 order:'M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1',
 sim:'M9 4 3 10l6 6m6-8 6 6-6 6M3 10h9m9 4h-9',
 merge:'M6 7v10m0-9c0 6 12 2 12 9M6 7a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M18 22a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M6 22a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5',
 undo:'M9 5 3 11l6 6M3 11h12q6 0 6 7',
 close:'M6 6l12 12M18 6 6 18',
 arrow:'M3 12h18m-6-6 6 6-6 6',
 check:'M7 12l3 3 7-7',
 time:'M12 7v5l3 2',
 eye:'M2 12Q12-4 22 12 12 28 2 12M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 dot:'M7 12h.1m4.8 0h.1m4.8 0h.1',
 warn:'M12 7v6m0 4v.1',
 info:'M12 11v6m0-10v.1',
 data:'M4 5c0-4 16-4 16 0s-16 4-16 0v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0',
 file:'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h5'
}
function icon(key) {
  const circle=['check','time','dot','warn','info'].includes(key)
  return '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24">'+(circle?'<circle cx="12" cy="12" r="9.4"/>':'')+'<path d="'+icons[key]+'"/></svg>'
}
const sample=[
  [184,'Define sync protocol','sync-core','main'],
  [185,'Add delta endpoint','delta-api','sync-core'],
  [186,'Cache offline changes','local-cache','sync-core','pending'],
  [187,'Stream partial updates','sync-stream','delta-api'],
  [188,'Handle retry backoff','retry-policy','delta-api','pending'],
  [189,'Show sync progress','progress-ui','local-cache','pending',true,[188]],
  [190,'Test interrupted transfers','sync-tests','sync-stream']
].map(([number,title,head,base,review='approved',draft=false,dependsOn=[]])=>({repo:'orbit/relay',number,title,head,base,review,draft,dependsOn}))
const key='LXChainTern.lang'
let lang='en'
try { if(localStorage.getItem(key)==='zh-CN') lang='zh-CN' } catch {}
const t=(en,zh)=>lang==='zh-CN'?zh:en
let current=Stack.plan({prs:sample}),selected=current.nodes[0].id,isSample=true,view='',dirty=false,buffer='',error=null
const node=id=>current.nodes.find(n=>n.id===id)
const multi=()=>new Set(current.nodes.map(n=>n.repo.toLowerCase())).size>1
const short=id=>multi()?id:'#'+id.split('#')[1]
const name=n=>n.title||n.head
const labels=ids=>ids.map(short).join(', ')||'—'
const stateIcon=s=>({ready:'check',waiting:'time',draft:'dot',merged:'merge',closed:'close',review:'eye'}[s]||'warn')
const badge=(n,compact=false)=>{
  const s=!compact && n.status==='waiting' && n.review==='pending'?'review':n.status
  const text=Stack.label(s,lang)
  return '<span class="state '+s+'" title="'+text+'">'+icon(stateIcon(s))+(compact?'<span class="sr">'+text+'</span>':text)+'</span>'
}
function branch(n) {
  return '<span class="branch"><b>'+esc(n.head)+'</b>'+icon('arrow')+'<b class="'+(n.target===n.base?'':'to')+'">'+esc(n.target)+'</b></span>'
}
const btn=(id,k,en,zh)=>{$('#'+id).innerHTML=icon(k)+t(en,zh)}
function render() {
  document.documentElement.lang=lang
  document.title='LXChainTern · '+t('Stack planner','堆栈排程')
  const active=document.activeElement
  const back=active.dataset.pick?'.'+active.classList[0]+'[data-pick="'+active.dataset.pick+'"]':active.id?'#'+active.id:''
  $('#en').setAttribute('aria-pressed',lang==='en')
  $('#zh').setAttribute('aria-pressed',lang==='zh-CN')
  btn('local','lock','Local only','仅在本地运行')
  btn('guide','guide','Guide','使用指南')
  $('h1').textContent=t('Stack planner','堆栈排程')
  btn('source','data',isSample?'Sample data':'Your data',isSample?'示例数据':'自有数据')
  btn('sample','sample','Load sample','加载示例')
  btn('edit','edit','Edit PRs','编辑请求')
  btn('export','download','Export plan','导出计划')
  btn('mapTitle','map','Dependency map','依赖图')
  btn('orderTitle','order','Merge order','合并顺序')
  $('#repository').innerHTML=icon('repo')+(multi()?t('Multiple repositories','多个仓库'):esc(current.nodes[0].repo))
  $('#count').textContent=t(current.next.length+' ready',current.next.length+' 项可合并')
  $('#legend').innerHTML='<span><i></i>'+t('Branch dependency','分支依赖')+'</span><span><i class="dashed"></i>'+t('Explicit dependency','显式依赖')+'</span><span class="spacer"></span><span>'+icon('map')+t(current.nodes.length+' pull requests',current.nodes.length+' 个拉取请求')+'</span>'
  btn('hint','info','Simulations stay in this tab. Export a JSON plan to resume later.','推演仅保留在当前标签页。导出 JSON 计划可在以后恢复。')
  drawMap()
  const scroll=$('#order').scrollTop
  $('#order').innerHTML=current.nodes.map((n,i)=>'<button class="row" data-pick="'+n.id+'" aria-pressed="'+(n.id===selected)+'" title="'+esc(n.id+' · '+name(n))+'"><span class="index">'+(i<current.order.length?String(i+1).padStart(2,'0'):'—')+'</span><span class="num">#'+n.number+'</span><span class="ellipsis">'+esc(name(n))+'</span>'+badge(n,true)+'</button>').join('')
  $('#order').scrollTop=scroll
  simulatePanel()
  if(back && $(back)) $(back).focus({preventScroll:true})
}
function drawMap() {
  const el=$('#map'),scroll=el.scrollTop
  const width=el.clientWidth
  const items=[],positions=new Map()
  function place(n,depth=0,lane=0) {
    if(positions.has(n.id)) return
    const x=(width<570?18:30)+Math.min(depth,4)*(width<460?12:width<640?22:32)
    const point={n,x,y:items.length*76+38,lane}
    positions.set(n.id,point)
    items.push(point)
    const kids=n.children.map(node).filter(k=>k.branch===n.id)
    kids.forEach((m,i)=>place(m,depth+1,i===0?lane:(lane+i)%3))
  }
  current.nodes.filter(n=>!n.branch).forEach(n=>place(n))
  current.nodes.forEach(n=>place(n))
  const offset=width<570?20:28
  const colors=['#218966','#4779a7','#96662d']
  const lines=[],dots=[],rows=[]
  for (const {n,x,y,lane} of items) {
    const color=colors[lane]
    for(const id of n.parents) {
      const p=positions.get(id)
      if(!p) continue
      const explicit=id!==n.branch
      const returning=p.y>=y
      const route=returning?'M'+p.x+' '+p.y+' H8 V'+(y-14)+' Q8 '+(y-21)+' '+x+' '+(y-21)+' V'+y:
        explicit?'M'+p.x+' '+p.y+' H10 V'+y+' H'+x:
        'M'+p.x+' '+p.y+' V'+(y-21)+' Q'+p.x+' '+y+' '+(p.x+Math.min(x-p.x,20))+' '+y+' H'+x
      lines.push('<path d="'+route+'" stroke="'+(returning && n.issues.includes('cycle')?'#b34a45':explicit?'#657995':color)+'" '+(explicit?'stroke-dasharray="5 5" stroke-width="2"':'')+'/>')
    }
    const on=selected===n.id
    dots.push('<path d="M'+x+' '+y+'h'+offset+'" stroke="'+color+'"/><circle cx="'+x+'" cy="'+y+'" r="'+(on?9:6)+'" fill="white" stroke="'+color+'"/>'+(on?'<circle cx="'+x+'" cy="'+y+'" r="5" fill="'+color+'" stroke="none"/>':''))
    rows.push('<div class="stop" style="--offset:'+(x+offset)+'px"><button class="station" data-pick="'+n.id+'" data-num="'+n.number+'" aria-pressed="'+on+'" title="'+esc(n.id+' · '+name(n)+' · '+n.head+' → '+n.target)+'"><span class="num">#'+n.number+'</span><span class="info"><span class="ellipsis">'+esc((multi()?n.repo+' · ':'')+name(n))+'</span>'+branch(n)+'</span>'+badge(n)+'</button></div>')
  }
  el.innerHTML='<div id="rails"><svg class="track" aria-hidden="true" width="100%" height="100%" stroke-width="3" stroke-linejoin="round" fill="none">'+lines.join('')+dots.join('')+'</svg>'+rows.join('')+'</div>'
  el.scrollTop=scroll
}
function simulatePanel() {
  const n=node(selected),last=current.history.at(-1)
  const list=current.nodes.filter(m=>m.effectiveBranch===n.id && m.state==='open').map(m=>m.id)
  const can=n.status==='ready'
  const original=n.base===n.target?'':'<p>'+t('Original base','原目标')+' · '+esc(n.base)+'</p>'
  const after=can && list.length?t('After merging, retarget '+labels(list)+' to ','模拟合并后，建议将 '+labels(list)+' 的目标改为 ')+esc(n.target)+t('.','。'):Stack.explain(n.status,lang)
  const parents=n.prerequisites.length?'<p>'+t('Prerequisites','前置项')+' · '+esc(labels(n.prerequisites))+'</p>':''
  const detail=(n.headRepo!==n.repo?'<p>'+t('Source repository','来源仓库')+' · '+esc(n.headRepo)+'</p>':'')+
    (n.matches.length?'<p>'+t('Matches','候选')+' · '+esc(n.matches.map(id=>id+' ('+node(id).headRepo+')').join(', '))+'</p>':'')
  const more=n.issues.filter(issue=>issue!==n.status).map(issue=>'<p>'+Stack.explain(issue,lang)+'</p>').join('')
  const actions=n.state==='open'?'<div class="flex" id="actions"><button id="merge" '+(can?'':'disabled')+'>'+icon('merge')+t('Simulate merge','模拟合并')+'</button><button id="close">'+icon('close')+t('Simulate close','模拟关闭')+'</button></div>':''
  let timeline=''
  if(last) {
    let allow=last.action==='merge'
    if(!allow) {
      const prev=Stack.plan({prs:current.prs,roots:current.roots,steps:current.steps.slice(0,-1)})
      allow=prev.next.includes(last.id)
    }
    timeline='<div class="timeline">'+[...current.history].reverse().map((ev,i)=>{
      const swap=!i && allow?'<button class="plain" id="switch">'+icon('sim')+(ev.action==='merge'?t('Switch to close','改为关闭'):t('Switch to merge','改为合并'))+'</button>':''
      return '<div class="line"><button class="rec" data-pick="'+ev.id+'" aria-pressed="'+(selected===ev.id)+'">'+(current.history.length-i)+' · '+esc(short(ev.id))+' '+(ev.action==='merge'?t('merged','已合并'):t('closed','已关闭'))+'</button>'+swap+'</div>'+
        ev.changes.map(c=>'<div class="change">'+esc(short(c.id)+'   '+c.from+' → '+c.to)+'</div>').join('')+
        (ev.action==='close' && ev.affected.length?'<p>'+t('Blocked','受阻')+' · '+esc(labels(ev.affected))+'</p>':'')
    }).join('')+'</div>'
  }
  const review=n.review==='approved'?t('Approved','已批准'):n.review==='pending'?t('Review pending','待审查'):t('Changes requested','需修改')
  $('#simulation').innerHTML='<div class="bar"><h2 id="simTitle">'+icon('sim')+t('Simulation','模拟推演')+'</h2><button class="plain" id="undo" '+(!last?'disabled':'')+'>'+icon('undo')+t('Undo','撤销')+'</button></div>'+
    '<h3><b>'+esc(short(n.id))+'</b>'+esc(name(n))+'</h3>'+branch(n)+original+
    '<p>'+Stack.label(n.status,lang)+(n.state==='open'?' · '+review:'')+(n.fork?' · '+t('Branch split','分叉'):'')+'</p>'+
    parents+detail+'<p>'+after+'</p>'+more+actions+timeline
}

function setLanguage(value,save=true) {
  lang=value==='zh-CN'?'zh-CN':'en'
  if(save) { try {localStorage.setItem(key,lang)} catch {} }
  render()
  if($('#modal').open) dialogBody(true)
}
function selectItem(id) {
  selected=id
  render()
  for(const area of ['#map','#order']) {
    const box=$(area),row=box.querySelector('[aria-pressed=true]')
    const r=row.getBoundingClientRect(),b=box.getBoundingClientRect()
    if(r.top<b.top || r.bottom>b.bottom) box.scrollTop+=r.top-b.top-(box.clientHeight-r.height)/2
  }
  $('#notice').textContent=short(id)+' · '+Stack.label(node(id).status,lang)
}
function replay(action) {
  const steps=current.steps.slice()
  if(action==='undo'||action==='switch') {
    const last=steps.pop()
    selected=last.id
    if(action==='switch') steps.push({id:selected,action:last.action==='merge'?'close':'merge'})
  } else steps.push({id:selected,action})
  current=Stack.plan({prs:current.prs,roots:current.roots,steps})
  selectItem(selected)
  if(!$('#modal').open) {
    const target=$('#merge:not(:disabled)')||$('#undo:not(:disabled)')||$('.station[aria-pressed=true]')
    target.focus({preventScroll:true})
  }
}
const replaceOK=()=>isSample && !current.history.length || confirm(t('Replace this plan and its simulation? Export JSON first if you need it later.','要替换当前计划和模拟记录吗？如需保留，请先导出 JSON。'))
function load(p,sampleMode) {
  current=p
  selected=current.next[0]||current.nodes[0].id
  isSample=sampleMode
  $('#map').scrollTop=$('#order').scrollTop=0
  render()
  $('#notice').textContent=t('Plan loaded.','已载入计划。')
}
function download(md) {
  let text=md?Stack.markdown(current,lang):JSON.stringify(current,null,2)
  if(!md && new TextEncoder().encode(text).length>Stack.MAX) {
    const {format,prs,roots,steps,next,review,order,retargets}=current
    text=JSON.stringify({format,prs,roots,steps,next,review,order,retargets})
  }
  const blob=new Blob([text],{type:md?'text/markdown;charset=utf-8':'application/json'})
  const link=document.createElement('a')
  link.href=URL.createObjectURL(blob)
  link.download='LXChainTern-plan.'+(md?'md':'json')
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  $('#modal').close()
  $('#notice').textContent=t('Download requested.','已请求下载。')
}
const fields=['data','repo','number','head','base','title','review','state','deps','root']
function showDialog(kind) {
  view=kind
  dirty=false
  error=null
  buffer=JSON.stringify({prs:current.prs,roots:current.roots,steps:current.steps},null,2)
  dialogBody()
  $('#modal').showModal()
}
function dialogBody(keep=false) {
  const editor=view==='edit',prev={}
  const show=editor && keep && !$('#form').hidden
  const scroll=editor && keep?$('#data').scrollTop:0
  if(editor && keep) for(const f of fields) prev[f]=$('#'+f).value
  $('#dialog-title').textContent=editor?t('Edit pull requests','编辑拉取请求'):view==='guide'?t('Using the planner','使用指南'):t('Export plan','导出计划')
  $('#dialog-lang').textContent=t('简体中文','English')
  $('#dismiss').innerHTML=icon('close')
  $('#dismiss').setAttribute('aria-label',t('Dismiss','关闭窗口'))
  const c=$('#content')
  if(view==='guide') {
    c.innerHTML='<h3>'+t('1. Bring your stack','1. 载入堆栈')+'</h3><p>'+t('Choose Edit PRs to start a list, paste an array or open a JSON file. Use owner/repo, number, head and base. See the sample for optional fields. Up to 100 PRs and 1 MiB.','点“编辑请求”新建列表、粘贴数组或打开 JSON 文件。提供 owner/repo、编号、来源与目标分支，其他字段可参考示例。最多 100 项、1 MiB。')+'</p>'+
      '<h3>'+t('2. Follow the rails','2. 查看依赖')+'</h3><p>'+t('Solid tracks match a base to a unique head in the same repository. Dashed tracks add explicit dependsOn links. The default roots are main, master, develop and trunk. Set roots in JSON for other targets. Unmatched branches and cycles require review.','实线表示在同一仓库中唯一匹配的分支关系，虚线表示 dependsOn 显式依赖。默认根分支为 main、master、develop 和 trunk，可在 JSON 的 roots 中修改。未匹配项和循环需人工核实。')+'</p>'+
      '<h3>'+t('3. Test an outcome','3. 推演结果')+'</h3><p>'+t('Select a row to inspect it. Order shows dependency layers, not permission to merge. Only approved, non-draft PRs with all prerequisites merged are ready. Close blocks dependents. Undo to try another path. No live checks or repository changes.','点选条目查看详情。顺序仅表示依赖层级。只有通过审查、非草稿且所有前置项已合并的请求才就绪。关闭会阻塞下游。用撤销尝试另一条路径。不会查询实时检查或修改仓库。')+'</p>'+
      '<h3>'+t('4. Keep your work','4. 保存计划')+'</h3><p>'+t('Export JSON to resume or Markdown to share. Only language is remembered locally. Review exported details before sharing.','导出 JSON 可恢复进度，导出 Markdown 可分享计划。仅在本机记住语言选择。分享前请核对导出内容。')+'</p>'
    return
  }
  if(view==='export') {
    c.innerHTML='<p>'+t('JSON keeps supported PR fields and simulation steps for reimport. Markdown summarizes the order, blockers and branch changes. Both include your data.','JSON 保留支持的请求字段和模拟步骤，便于重新导入。Markdown 汇总顺序、阻塞原因和分支改向。两种文件均包含你的数据。')+'</p><div class="flex"><button id="json" class="primary">'+icon('download')+t('Save JSON','保存 JSON')+'</button><button id="md">'+icon('file')+t('Save Markdown','保存 Markdown')+'</button></div>'
    return
  }
  const field=(id,en,zh,placeholder='')=>'<label>'+t(en,zh)+'<input id="'+id+'" autocomplete="off" placeholder="'+placeholder+'"></label>'
  const menu=(id,en,zh,options)=>'<label>'+t(en,zh)+'<select id="'+id+'">'+options.map(([v,a,b])=>'<option value="'+v+'">'+t(a,b)+'</option>').join('')+'</select></label>'
  c.innerHTML='<p>'+t('Paste a PR array or a plan, open JSON, or start a list by hand. The current plan stays unchanged until you apply.','粘贴 PR 数组或计划，打开 JSON 或手动新建列表。应用前不会修改当前计划。')+'</p>'+
    '<div class="flex"><button id="manual">'+icon('edit')+t('New list','新建列表')+'</button><button id="append">'+t('Add a PR','追加一项')+'</button><button id="open">'+icon('file')+t('Open JSON','打开 JSON')+'</button><input type="file" id="file" accept=".json,application/json" hidden></div>'+
    '<div id="form" hidden>'+field('repo','Repository','仓库','owner/repo')+field('number','PR number','PR 编号','42')+field('head','Head branch','来源分支','feature')+field('base','Base branch','目标分支','main')+
    menu('state','State','状态',[['open','Open','开放'],['draft','Draft','草稿'],['merged','Merged','已合并'],['closed','Closed','已关闭']])+
    menu('review','Review','审查',[['pending','Pending','待审查'],['approved','Approved','已批准'],['changes_requested','Changes requested','需修改']])+
    field('title','Title (optional)','标题（可选）')+field('deps','Dependencies (optional)','前置项（可选）','12, team/repo#8')+
    '<div class="wide">'+field('root','Root branches, comma-separated','根分支，以英文逗号分隔')+'</div>'+
    '<button id="add">'+t('Add to JSON','添加到 JSON')+'</button></div>'+
    '<div id="error" role="alert"></div><label>JSON · 1 MiB<textarea spellcheck="false" id="data" rows="10"></textarea></label>'+
    '<div class="flex"><button id="restore">'+t('Restore current','恢复当前计划')+'</button><div class="spacer"></div><button class="primary" id="apply">'+t('Apply plan','应用计划')+'</button></div>'
  $('#data').value=buffer
  $('#base').value='main'
  $('#root').value=current.roots.join(', ')
  if(keep) for(const f of fields) $('#'+f).value=prev[f]
  $('#form').hidden=!show
  $('#data').rows=show?4:10
  $('#data').scrollTop=scroll
  if(error) showError(error)
}
function showError(err) {
  error=err
  $('#error').textContent=!err?'':err.code==='read'?t('Could not read this file. Choose a UTF-8 JSON file.','无法读取该文件，请选择 UTF-8 JSON 文件。'):Stack.message(err,lang)
}
const draftOK=()=>!dirty||confirm(t('Discard unapplied edits?','放弃尚未应用的编辑吗？'))
const parts=x=>x.split(/[,，]/).map(s=>s.trim()).filter(Boolean)
function addRow() {
  const val=id=>$('#'+id).value.trim()
  const input=Stack.parse($('#data').value)
  if(!Array.isArray(input.prs)) throw {code:'prs'}
  if(input.steps?.length && !confirm(t('Adding a PR resets simulation steps in this draft. Continue?','添加请求会清除编辑区里的模拟步骤。继续吗？'))) return
  const x={repo:val('repo'),number:Number(val('number')),head:val('head'),base:val('base'),title:val('title'),review:val('review'),
    state:val('state')==='draft'?'open':val('state'),draft:val('state')==='draft',
    dependsOn:parts(val('deps')).map(d=>/^\d+$/.test(d)?Number(d):d)}
  const next={prs:[...input.prs,x],roots:parts(val('root'))}
  Stack.plan(next)
  $('#data').value=JSON.stringify(next,null,2)
  $('#data').scrollTop=$('#data').scrollHeight
  for(const f of ['number','head','title','deps']) $('#'+f).value=''
  $('#number').focus()
  $('#add').textContent=t('Added · ','已添加 · ')+next.prs.length
  dirty=true
}
async function readFile(e) {
  const file=e.target.files[0]
  if(!file || !draftOK()) return
  const area=$('#data')
  $('#apply').disabled=true
  $('#open').textContent=t('Reading…','正在读取…')
  try {
    if(file.size>Stack.MAX) throw {code:'size'}
    const data=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
    if(area!==$('#data')) return
    area.value=data
    dirty=true
    showError(null)
    $('#form').hidden=true
    area.rows=10
  } catch(err) { if(area===$('#data')) showError(err.code==='size'?err:{code:'read'}) }
  finally {
    if(area===$('#data')) { $('#apply').disabled=false;btn('open','file','Open JSON','打开 JSON') }
  }
}
$('#modal').addEventListener('input',e=>{if(e.target.id!=='file') dirty=true})
$('#modal').addEventListener('change',e=>{if(e.target.id==='file') readFile(e)})
$('#modal').addEventListener('cancel',e=>{if(!draftOK()) e.preventDefault()})
document.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b || b.disabled) return
  const id=b.id
  if(b.dataset.pick) return selectItem(b.dataset.pick)
  if(id==='en'||id==='zh'||id==='dialog-lang') return setLanguage(id==='zh'||(id==='dialog-lang' && lang==='en')?'zh-CN':'en')
  if(['undo','switch','merge','close'].includes(id)) return replay(id)
  if(['guide','edit','export'].includes(id)) return showDialog(id)
  if(id==='dismiss' && draftOK()) $('#modal').close()
  if(id==='sample' && replaceOK()) load(Stack.plan({prs:sample}),true)
  if(id==='json'||id==='md') return download(id==='md')
  if(id==='restore' && draftOK()) {dirty=false;error=null;dialogBody()}
  if(id==='open') {$('#file').value='';$('#file').click()}
  if(id==='append'||id==='manual') {
    if(id==='manual') {
      if(!draftOK()) return
      $('#data').value='[]'
      $('#root').value=Stack.rootsDefault.join(', ')
      dirty=true
    }
    $('#form').hidden=false
    $('#data').rows=4
    $('#repo').focus()
    showError(null)
  }
  if(id==='apply'||id==='add') {
    try {
      showError(null)
      if(id==='add') return addRow()
      const p=Stack.plan(Stack.parse($('#data').value))
      if(!replaceOK()) return
      dirty=false
      $('#modal').close()
      load(p,false)
    } catch(err) { showError(err) }
  }
})
window.addEventListener('storage',e=>{if(e.key===key) setLanguage(e.newValue,false)})
let mapWidth
new ResizeObserver(()=>{
  if(mapWidth!==$('#map').clientWidth) {
    mapWidth=$('#map').clientWidth
    const focused=document.activeElement.classList.contains('station')
    const id=focused?document.activeElement.dataset.pick:null
    drawMap()
    if(focused) $('.station[data-pick="'+id+'"]').focus({preventScroll:true})
  }
}).observe($('#map'))
render()
