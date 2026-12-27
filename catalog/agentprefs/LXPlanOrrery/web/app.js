'use strict'
const $=id=>document.getElementById(id)
const dict={
  'Offline':'离线运行','Help':'帮助','Projects':'项目','New project':'新建项目',
  'Project index':'项目索引','Import index':'导入索引','Export index':'导出索引','Reservations':'预留记录',
  'Local files only':'仅处理本地文件','Sample':'示例','Load sample':'加载示例','Naming template':'命名模板',
  'Date':'日期','Branch':'分支','Plans':'计划','Import Markdown':'导入 Markdown','Add plan':'添加计划',
  'Number sequence':'编号预览','Start at':'起始编号','Auto':'自动','Download ZIP':'下载 ZIP',
  'Undo reservation':'撤回本轮预留','Start next batch':'开始下一批','Existing files':'已有文件',
  'Set a naming rule, then review the numbers before reserving.':'设置命名规则，核对编号后再预留。',
  'Download a copy to keep your reservations.':'请下载副本，保存本批预留记录。',
  'Reset template':'恢复默认模板','Replace this rule with PLAN-{n}-{slug}.md?':'将此规则替换为 PLAN-{n}-{slug}.md？','Number':'序号','Title':'标题短名','Preview':'预演','Reserved':'已预留',
  'Insert':'插入','Edit title':'编辑标题','Plan title':'计划标题','Edit Markdown':'编辑 Markdown 正文',
  'Remove plan':'移除计划','Enter a plan title':'输入计划标题','Download':'下载','Existing':'已有',
  'Skipped':'跳过','Names available':'编号可用',
  'Reserve names to download Markdown and the updated index.':'预留后可下载 Markdown 文件和更新后的索引。',
  'Includes this batch and the updated JSON index.':'压缩包包含本批计划及更新后的 JSON 索引。',
  'Edit titles directly. Use the pencil to add Markdown.':'直接编辑标题。点铅笔图标添加 Markdown 正文。',
  'Select a file to download it separately.':'点击文件可单独下载。','Add a plan or import Markdown to begin.':'添加计划或导入 Markdown 即可开始。',
  'Enter a title to see the filename.':'输入标题即可预览文件名。','Check the input to continue.':'请修正输入后继续。',
  'Close':'关闭','Cancel':'取消','Save':'保存','Project name':'项目名','Create project':'创建项目',
  'That project is already open. Choose a different name.':'项目已打开，请另选一个名称。',
  'One .md filename per line. Auto starts after the highest matching number.':'每行填写一个 .md 文件名。自动模式从匹配的最大编号之后开始。',
  'Markdown body':'Markdown 正文','Leave blank to generate a heading from the title.':'留空可根据标题生成一级标题。',
  'This removes the plan and its text from this batch.':'这将从本批次移除该计划及正文。',
  'Replace':'替换','Replace current work?':'替换当前工作？',
  'This replaces the open project of the same name, including any unsaved plans.':'这将替换同名项目及其中未保存的计划。',
  'Start a new batch?':'开始新的一批？',
  'Save your ZIP first. Starting over keeps the index but clears these drafts.':'请先保存 ZIP。继续将保留索引并清空本批草稿。',
  'No reservations yet.':'还没有预留记录。','Release the last batch in this index?':'撤回此索引的最近一批预留？',
  'Downloaded files and older index copies will stay unchanged.':'已下载的文件和旧索引副本保持不变。',
  'Reading local files…':'正在读取本地文件…','Import failed':'导入失败',
  'Choose one valid v1 JSON index up to 2 MiB.':'请选择一份有效的 v1 JSON 索引，文件不超过 2 MiB。',
  'Choose UTF-8 .md files, up to 50 plans and 256 KiB in total.':'请选择 UTF-8 的 .md 文件，最多 50 份计划，合计不超过 256 KiB。',
  'Quick guide':'使用指南','Create a project or import its latest index. Paste old names under Existing files.':'新建项目或导入最新索引。在“已有文件”里粘贴已有的文件名。',
  'Keep one number token. {n} uses three digits, {n:4} uses four. Use {slug} for a short title, {date} for YYYY-MM-DD and {branch} for a branch. Separate tokens with punctuation.':'保留一个序号字段。{n} 至少三位，{n:4} 至少四位。{slug} 是标题短名，{date} 是 YYYY-MM-DD 日期，{branch} 是分支。建议用标点分隔字段。',
  'Auto continues after the highest match. Type a start number to fill gaps. Occupied numbers are skipped.':'自动模式接续最大匹配编号。指定起点可补空号，已占用编号会自动跳过。',
  'Reserve, then download the ZIP. The index saves names, numbers and rules only. Export it again after undoing. No disk locks or background scans.':'预留后下载 ZIP。索引只记录名称、编号和规则。撤回后请重新导出索引。程序不会锁定文件或后台扫描。',
  'Only the language is saved on this device. Use the separate Node adapter for MCP.':'本机只记住语言选择。接入 MCP 请使用单独的 Node 适配器。',
  'Undo latest batch':'撤回最近一批','Download ready':'可下载'
}
const key='LXPlanOrrery.lang'
let lang='en'
try{if(localStorage.getItem(key)==='zh-CN')lang='zh-CN'}catch{}
const t=k=>lang==='zh-CN'?dict[k]??k:k
const icons={
  plus:'M12 5v14M5 12h14',close:'M6 6l12 12M6 18 18 6',
  help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9.5 9a2.5 2.5 0 1 1 4.2 1.8Q12 12 12 13.5M12 17h.01',
  in:'M12 16V3m-5 8 5 5 5-5M4 15v5h16v-5',out:'M12 3v13M7 8l5-5 5 5M4 15v5h16v-5',
  stack:'m3 7 9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4',
  clock:'M4 6v5h5M4 11a8 8 0 1 1 2 7M12 8v5l3 2',
  shield:'M4 6l8-3 8 3v5q0 6-8 10-8-4-8-10zM9 12l2 2 4-4',
  braces:'M9 3C3 3 9 12 3 12c6 0 0 9 6 9M15 3c6 0 0 9 6 9-6 0 0 9-6 9',
  reset:'M4 5v6h6M4 11a8 8 0 1 1 2 7',check:'M4 12l5 5L20 6',
  spark:'M10 3q0 9 8 9-8 0-8 9 0-9-8-9 8 0 8-9M19 2v6m-3-3h6',
  pen:'m4 16 12-12q2-2 4 0t0 4L8 20l-5 1zM14 6l4 4',
  bin:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  arrow:'M4 12h16M14 6l6 6-6 6',turn:'M5 4v9h14m-5-5 5 5-5 5',
  alert:'M12 8v5m0 3h.02M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0',
  folder:'M2 6q0-2 2-2h5l3 3h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2zM3 10h18',
  doc:'M5 2h9l5 5v15H5zM14 2v6h5M8.5 12h7M8.5 16h5'
}
function icon(k){
  const s=document.createElementNS('http://www.w3.org/2000/svg','svg')
  s.setAttribute('viewBox','0 0 24 24')
  s.setAttribute('aria-hidden','true')
  const p=document.createElementNS(s.namespaceURI,'path')
  p.setAttribute('d',icons[k])
  s.append(p)
  return s
}
function el(tag,cls,text){
  const node=document.createElement(tag)
  if(cls)node.className=cls
  if(text!==undefined)node.textContent=text
  return node
}
function caption(node,text,k){
  node.replaceChildren()
  if(k)node.append(icon(k))
  if(text)node.append(document.createTextNode(text))
}
function label(node,text){
  node.title=text
  node.setAttribute('aria-label',text)
}
function btn(cls,text,k,onClick){
  const b=el('button',cls)
  b.type='button'
  caption(b,text,k)
  b.onclick=onClick
  return b
}
function fresh(name){
  const now=new Date()
  return {name,template:Orrery.DEFAULT,existing:[],reservations:[],last:0,
    plans:[{title:''}],start:'',date:new Date(now-now.getTimezoneOffset()*60000).toISOString().slice(0,10),branch:'main',dirty:false}
}
function demo(i){
  const p=fresh(['Atlas Engine','Lumen Web','Relay SDK'][i])
  p.sample=true
  p.start=['42','',''][i]
  p.template=[Orrery.DEFAULT,'{date}_{n:4}-{slug}.md','SDK-{n}-{branch}-{slug}.md'][i]
  p.existing=[
    ['PLAN-036-search-index.md','PLAN-038-route-cache.md','PLAN-039-query-parser.md',
      'PLAN-040-request-tracing.md','PLAN-041-auth-guard.md','PLAN-043-api-gateway.md'],
    ['2026-03-15_0017-navbar.md','2026-03-18_0021-locales.md'],
    ['SDK-008-main-client.md']
  ][i]
  p.plans=[
    ['Session recovery','Offline sync queue','Export audit log'],
    ['Keyboard navigation','Contrast settings'],
    ['Retry policy','Streaming client','Usage examples','Timeout controls']
  ][i].map(title=>({title}))
  return p
}
const projects=[demo(0),demo(1),demo(2)]
let active=0,current=projects[0],preview
const indexFor=p=>({version:1,project:p.name,template:p.template,existing:p.existing,reservations:p.reservations,last:p.last})
function applyIndex(p,v){
  p.template=v.template
  p.existing=v.existing
  p.reservations=v.reservations
  p.last=v.last
}
function request(action){
  const a={action,index:indexFor(current),plans:current.plans}
  if(current.start!=='')a.start=/^\d+$/.test(current.start)?Number(current.start):NaN
  if(current.template.includes('{branch}'))a.branch=current.branch
  if(current.template.includes('{date}'))a.date=current.date
  return Orrery.run(a)
}
function select(i){
  active=i
  current=projects[i]
  render()
}
function showProjects(){
  $('projects').replaceChildren(...projects.map((p,i)=>{
    const b=btn('project','', 'folder',()=>select(i))
    b.append(el('span','',p.name),el('small','',p.plans.filter(s=>s.title).length))
    b.title=p.name
    if(i===active)b.setAttribute('aria-current','true')
    return b
  }))
}

function render(){
  document.documentElement.lang=lang
  document.querySelectorAll('[data-t],[data-icon]').forEach(node=>caption(node,node.dataset.t?t(node.dataset.t):'',node.dataset.icon))
  for(const code of ['en','zh'])$(code).setAttribute('aria-pressed',String(code===lang.slice(0,2)))
  showProjects()
  label($('default'),t('Reset template'))
  label($('close'),t('Close'))
  $('name').textContent=current.name
  $('sampleTag').hidden=!current.sample
  $('subtitle').textContent=t(current.result?'Download a copy to keep your reservations.':'Set a naming rule, then review the numbers before reserving.')
  caption($('existing'),t('Existing files')+' ('+current.existing.length+')','stack')
  for(const k of ['template','date','branch','start']){
    $(k).value=current[k]
    $(k).disabled=!!current.result
  }
  $('tokens').replaceChildren(...Object.entries({n:'Number',slug:'Title',date:'Date',branch:'Branch'}).map(([k,v])=>{
    const code='{'+k+'}'
    const b=btn('token','',null,()=>{
      const input=$('template')
      const template=input.value
      if(input.selectionStart!==input.selectionEnd){
        input.setRangeText(code,input.selectionStart,input.selectionEnd,'end')
      }else if(k==='date'||k==='n')input.value=code+'-'+template
      else if(k==='branch'&&template.includes('{slug}'))input.value=template.replace('{slug}',code+'-{slug}')
      else input.value=template.replace(/(?:\.md)?$/,'-'+code+'.md')
      input.focus()
      input.dispatchEvent(new Event('input'))
    })
    b.append(el('code','',code),t(v))
    label(b,t('Insert')+' '+code+' · '+t(v))
    return b
  }))
  $('editHint').textContent=t(current.result?'Select a file to download it separately.':'Edit titles directly. Use the pencil to add Markdown.')
  $('foot').textContent=t(current.result?'Includes this batch and the updated JSON index.':'Reserve names to download Markdown and the updated index.')
  for(const id of ['addPlan','importMd','reserve'])$(id).hidden=!!current.result
  for(const id of ['zip','undo','next'])$(id).hidden=!current.result
  for(const id of ['existing','default','auto'])$(id).disabled=!!current.result
  $('tokens').hidden=!!current.result
  $('rows').replaceChildren(...current.plans.map((plan,i)=>{
    if(current.result){
      const f=current.result.files[i]
      const file=btn('file','', 'doc',()=>save(f.name,new Blob([f.content],{type:'text/markdown;charset=utf-8'})))
      const box=el('span')
      box.append(el('strong','',plan.title),el('code','',f.name))
      file.append(box,icon('in'))
      label(file,t('Download')+' '+f.name)
      return file
    }
    const row=el('div','row')
    const box=el('div','inputbox')
    const input=el('input','title')
    input.value=plan.title
    input.placeholder=t('Enter a plan title')
    label(input,t('Edit title')+' '+(i+1))
    input.oninput=()=>{
      plan.title=input.value
      change()
      showProjects()
    }
    box.append(input,el('div','preview'))
    const edit=btn('edit'+(plan.body!==undefined?' written':''),'','pen',()=>editBody(plan,i))
    const remove=btn('remove','','bin',()=>removePlan(plan,i))
    label(edit,t('Edit Markdown')+' '+(i+1))
    label(remove,t('Remove plan')+' '+(i+1))
    row.append(icon('doc'),box,edit,remove)
    return row
  }))
  if(!current.plans.length)$('rows').append(el('p','empty',t('Add a plan or import Markdown to begin.')))
  update()
}
function change(){current.dirty=true;update()}
function update(){
  const p=current,done=!!p.result
  $('branch').parentNode.hidden=!p.template.includes('{branch}')
  $('date').parentNode.hidden=!p.template.includes('{date}')
  $('count').textContent=p.plans.length
  $('auto').setAttribute('aria-pressed',String(!p.start))
  $('start').placeholder=t('Auto')
  $('addPlan').disabled=p.plans.length>=50
  for(const b of $('tokens').children){
    const name=b.firstChild.textContent
    b.disabled=name==='{n}'?/\{n(?::\d)?\}/.test(p.template):p.template.includes(name)
  }
  let error
  try{preview=p.result||request('preview')}catch(e){error=e;preview=null}
  $('reserve').disabled=!preview
  $('saveIndex').disabled=false
  try{Orrery.validateIndex(indexFor(current))}catch{$('saveIndex').disabled=true}
  $('status').className=done?'done':''
  $('status').textContent=t(done?'Reserved':'Preview')
  $('reserve').textContent=lang==='en'?'Reserve '+p.plans.length+(p.plans.length===1?' name':' names'):'预留 '+p.plans.length+' 个文件名'
  $('reserve').append(icon('arrow'))
  document.querySelectorAll('.preview').forEach((node,i)=>{
    node.replaceChildren(icon('turn'))
    const file=preview?.files[i]
    if(!file){
      node.append(t(!p.plans[i].title?'Enter a title to see the filename.':'Check the input to continue.'))
    }else{
      const code=el('code')
      const digits=String(file.number).padStart(preview.width,'0')
      const head=p.template.split(/\{n(?::[1-6])?\}/)[0]
      const start=head.replace('{date}',p.date).replace('{branch}',()=>Orrery.slug(p.branch)).replace('{slug}',()=>Orrery.slug(p.plans[i].title)).length
      code.append(file.name.slice(0,start),el('b','',digits),file.name.slice(start+digits.length))
      node.append(code)
    }
    node.previousSibling.setAttribute('aria-invalid',String(!!error&&error.at===i+1&&error.code==='title'))
  })
  for(const k of ['template','start','date','branch'])$(k).setAttribute('aria-invalid',String(error?.code===(k==='start'?'number':k)))
  const track=$('sequence'),msg=$('message')
  track.replaceChildren()
  msg.className=''
  if(error){
    const empty=error.code==='plans'||(error.code==='title'&&!p.plans[error.at-1]?.title)
    const text=empty?t(error.code==='plans'?'Add a plan or import Markdown to begin.':'Enter a title to see the filename.'):Orrery.explain(error,lang)
    msg.className=empty?'':'warning'
    caption(msg,text,empty?'pen':'alert')
    return
  }
  const {highest,files,skipped,width}=preview
  $('start').placeholder=String(highest+1).padStart(width,'0')
  const list=[...skipped.map(f=>({...f,skip:true})),...files.map((f,i)=>({...f,title:p.plans[i].title}))].sort((a,b)=>a.number-b.number)
  const prev=list[0].number-1
  const rule=Orrery.compile(p.template)
  const old=p.existing.find(s=>rule.read(s)===prev)||p.reservations.find(r=>r.number===prev)?.name
  if(old&&!done)list.unshift({name:old,number:prev,old:true})
  for(const item of list){
    const line=el('div','slot'+(item.skip?' skip':item.old?' old':done?' booked':''))
    const num=el('span','ticket',String(item.number).padStart(width,'0'))
    const text=el('div','slotInfo')
    text.append(el('strong','',item.skip?t('Skipped'):item.old?t('Existing'):item.title),el('span','',item.name))
    line.append(num,text)
    track.append(line)
  }
  if(skipped.length){
    msg.className='warning'
    const n=skipped.length
    caption(msg,lang==='zh-CN'?'已自动跳过 '+n+' 个被占用的编号。':(n===1?'1 occupied number skipped':n+' occupied numbers skipped'),'alert')
  }else{
    msg.className='ok'
    caption(msg,t(done?'Download ready':'Names available'),'check')
  }
}
