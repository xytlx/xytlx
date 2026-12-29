const $=id=>document.getElementById(id)
const icons={
  shield:'M12 2 3 6v5c0 5 4 9 9 11 5-2 9-6 9-11V6z M8 12l3 3 5-6',
  stop:'M6 6h12v12H6z',play:'M6 4v16l13-8z',check:'M4 12l5 5L20 6',x:'M5 5l14 14M19 5 5 19',
  refresh:'M21 4v6h-6M3 20v-6h6M4 9a8 8 0 0 1 14-3l3 4M3 14l3 4a8 8 0 0 0 14-3',
  settings:'M4 6h5m4 0h7M4 18h9m4 0h3M11 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4M15 16a2 2 0 1 0 0 4 2 2 0 0 0 0-4M4 12h1m4 0h11M7 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4',
  history:'M3 5v5h5M3 10a9 9 0 1 1 2 8M12 7v5l3 2',
  trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  plus:'M5 12h14M12 5v14',minus:'M5 12h14',upload:'M4 15v5h16v-5M12 15V3m-5 5 5-5 5 5',
  compare:'M3 5h10M3 9h6M3 15h10M3 19h6M18 3v8m-4-4h8M14 17h8',
  layers:'m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  template:'M9 4H7a2 2 0 0 0-2 2v4l-2 2 2 2v4a2 2 0 0 0 2 2h2M15 4h2a2 2 0 0 1 2 2v4l2 2-2 2v4a2 2 0 0 1-2 2h-2M10 12h4',
  chip:'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3',
  copy:'M8 8h12v13H8zM4 16V3h12',arrow:'M3 12h18m-6-6 6 6-6 6',clock:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 2',
  warning:'M12 3 2 21h20zM12 10v4m0 3v.2'
}
function node(tag,cls='',text){
  const n=document.createElement(tag)
  if(cls)n.className=cls
  if(text!==undefined)n.textContent=text
  return n
}
function line(...items){
  const x=node('div','row')
  x.append(...items)
  return x
}
const space=()=>node('span','spacer')
function icon(key){
  const n=node('i')
  n.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[key]+'"/></svg>'
  return n
}
function symbol(type,sign){
  const x=node('span','symbol '+type)
  x.append(icon(sign))
  return x
}
function button(label,handler,cls=''){
  const n=node('button',cls,label)
  n.onclick=handler
  return n
}
function label(n,s){
  n.title=s
  n.setAttribute('aria-label',s)
}
function read(key){try{return localStorage.getItem(key)}catch{return null}}
let token=location.hash.slice(1)
try{
  if(token)sessionStorage.setItem('nerine.session',token)
  else token=sessionStorage.getItem('nerine.session')
}catch{}
history.replaceState(null,'','/')
let lang=read('nerine.lang')==='zh-CN'?'zh-CN':'en'
const translations={}
await Promise.all(['en','zh-CN'].map(async k=>{translations[k]=await (await fetch('/'+k+'.json')).json()}))
const t=k=>translations[lang][k]||k
const error=k=>t(k==='model'?'modelError':k)
async function api(op,fields={}){
  let res
  try{res=await fetch('/api',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({op,...fields})})}
  catch{throw Error('network')}
  const data=await res.json()
  if(!res.ok)throw Error(data.error)
  return data
}

let data={services:[]},url,models=[],loading=false,selected='',key='A',inputs={A:'',B:''}
let inspecting=-1,page='result',notice='',serviceError='',connecting=false,working=false
let records=[],selectedRecord=null,sequence=0
const types=['compare','budget','template']
const typeOf=name=>types[data.services.findIndex(s=>s.name===name)]
const active=()=>working||!!data.connecting||['executing','answering','planning','pending'].includes(data.run?.phase)
const current=()=>selectedRecord?.run||data.run
function show(msg=''){
  notice=msg
  $('notice').hidden=!msg
  $('notice').textContent=msg?error(msg):''
}
function serviceMessage(msg=''){
  serviceError=msg
  $('serviceError').hidden=!msg
  $('serviceError').textContent=msg?error(msg):''
}
function language(value,save=false){
  lang=value
  if(save)try{localStorage.setItem('nerine.lang',lang)}catch{}
  document.documentElement.lang=lang
  document.querySelectorAll('[data-t]').forEach(n=>n.textContent=t(n.dataset.t))
  document.querySelectorAll('[data-label]').forEach(n=>label(n,t(n.dataset.label)))
  $('en').setAttribute('aria-pressed',lang==='en')
  $('zh').setAttribute('aria-pressed',lang==='zh-CN')
  $('task').placeholder=t('placeholder')
  $('source').placeholder=t('paste')
  show(notice)
  serviceMessage(serviceError)
  drawModels()
  render()
}
function drawModels(){
  const prev=$('model').value
  $('model').replaceChildren()
  if(!models.length)$('model').add(new Option(t(loading?'loading':'none'),''))
  for(const m of models)$('model').add(new Option(m.name,m.name))
  if(models.some(m=>m.name===prev))$('model').value=prev
  $('model').title=$('model').value
  $('endpoint').textContent='Ollama · '+(url||'').replace('http://','')
  $('endpoint').className=models.length?'up':''
}
async function refresh(){
  if(loading)return
  loading=true
  show()
  $('refresh').disabled=true
  try{models=(await api('models',{url})).models}
  catch(e){models=[];show(e.message)}
  finally{loading=false;$('refresh').disabled=false;drawModels()}
}
function drawServices(){
  const count=data.services.filter(s=>s.connected).length
  $('count').textContent=count+' / '+data.services.length
  $('services').replaceChildren()
  data.services.forEach(({app,connected},i)=>{
    const type=types[i]
    const n=button('',()=>service(app,connected),connected?'connected':'')
    n.id=app
    n.dataset.on=connected
    n.setAttribute('aria-pressed',connected)
    n.disabled=active()
    label(n,(connected?t('disconnect'):t('start'))+' · '+app)
    const desc=node('span','serviceLabel')
    desc.append(node('b','',app),node('small','',data.connecting===app?t('loading'):t(type)))
    n.append(symbol(type,type==='budget'?'layers':type),desc,node('span','switch'))
    $('services').append(n)
  })
}
const paths=new Map()
async function service(app,connected){
  if(connected){
    try{data=await api('disconnect',{app});render()}catch(e){show(e.message)}
    return
  }
  selected=app
  serviceMessage()
  $('serviceTitle').textContent=app
  try{
    const info=await api('path',{app})
    $('path').value=paths.get(app)||info.path
    $('browse').hidden=!info.picker
    $('service').showModal()
    $('connect').focus()
  }catch(e){show(e.message)}
}
$('browse').onclick=async()=>{
  $('browse').disabled=true
  const app=selected
  try{
    const {path}=await api('pick')
    if(path&&selected===app)$('path').value=path
  }catch(e){serviceMessage(e.message)}
  finally{$('browse').disabled=false}
}
$('connect').onclick=async()=>{
  const path=$('path').value.trim().replace(/^"|"$/g,'')
  if(!path)return serviceMessage('path')
  $('connect').disabled=true
  connecting=true
  $('connect').textContent=t('loading')
  try{
    data=await api('connect',{app:selected,path,consent:true})
    paths.set(selected,path)
    $('service').close()
    render()
  }catch(e){serviceMessage(e.message)}
  finally{connecting=false;$('connect').disabled=false;$('connect').textContent=t('start')}
}
document.querySelectorAll('.dismiss').forEach(n=>n.onclick=()=>n.closest('dialog').close())
$('service').onclose=async()=>{if(connecting)try{data=await api('cancel');render()}catch{}}
$('settings').onclick=()=>{
  $('port').value=new URL(url).port
  $('config').showModal()
}
$('save').onclick=()=>{
  if(!$('port').reportValidity())return
  url='http://127.0.0.1:'+$('port').value
  $('config').close()
  refresh()
}
$('refresh').onclick=refresh
$('model').onchange=()=>{$('model').title=$('model').value}
function drawTabs(){
  const keys=Object.keys(inputs).sort()
  $('tabs').replaceChildren(...keys.map(k=>{
    const tab=button(k,()=>{key=k;drawTabs()})
    label(tab,t('inputs')+' '+k)
    tab.setAttribute('aria-pressed',k===key)
    return tab
  }))
  if($('source').value!==inputs[key])$('source').value=inputs[key]
  label($('source'),t('inputs')+' '+key)
  $('add').disabled=active()||keys.length>=4
  $('remove').disabled=active()||keys.length<=1
}
$('add').onclick=()=>{
  key=[...'ABCD'].find(k=>!Object.hasOwn(inputs,k))
  inputs[key]=''
  drawTabs()
  $('source').focus()
}
$('remove').onclick=()=>{
  if(inputs[key]&&!confirm(t('remove')+' '+key+'?'))return
  delete inputs[key]
  key=Object.keys(inputs).sort()[0]
  drawTabs()
}
$('file').onclick=()=>$('upload').click()
$('upload').onchange=async()=>{
  const file=$('upload').files[0]
  if(!file)return
  $('upload').value=''
  const k=key,target=inputs
  try{
    if(file.size>768*1024)return show('large')
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
    if(active()||target!==inputs||!Object.hasOwn(inputs,k))return
    inputs[k]=text
    drawTabs()
  }catch{show('invalid')}
}
$('source').oninput=()=>{inputs[key]=$('source').value}
const json=x=>JSON.stringify(x,null,2)
function examples(type){
  if(type==='compare')return {A:json({region:'north',retries:3,timeout:30,cache:true}),B:json({cache:false,region:'north',retries:5,timeout:45})}
  if(type==='budget')return {A:json({window:4096,reserve:768,requiredTurns:[1],messages:[
    {role:'user',content:'Review the release checklist.',tokens:480},
    {role:'user',content:'Check earlier drafts.',tokens:1180},
    {role:'user',content:'Compare the previous build.',tokens:1350},
    {role:'user',content:'Include the timing notes.',tokens:710},
    {role:'user',content:'Summarize the remaining issues.',tokens:620}
  ]})}
  return {A:'Review {{document}} for {{team}}.\nUse {{language}} and report findings to {{team}}.'}
}
$('sample').onchange=async()=>{
  const type=$('sample').value
  $('sample').value=''
  if(!type)return
  if(!current()&&($('task').value||Object.values(inputs).some(Boolean))&&!confirm(t('replace')))return
  await reset()
  $('task').value=t('examples'+type[0].toUpperCase()+type.slice(1))
  inputs=examples(type)
  drawTabs()
}
async function reset(clear=false){
  try{data=await api('clear')}catch(e){show(e.message);return}
  if(clear)records=[]
  selectedRecord=null
  inspecting=-1
  $('task').value=''
  inputs={A:'',B:''}
  key='A'
  show()
  render()
}
$('new').onclick=()=>reset()
$('clear').onclick=()=>{if(confirm(t('clearConfirm')))reset(true)}
function codeBlock(value){
  const text=typeof value==='string'?value:json(value)
  const pre=node('pre')
  if(text.length>20000){pre.textContent=text;return pre}
  let pos=0
  for(const m of text.matchAll(/"(?:\\.|[^"\\])*"|true|false|null|-?\d+(?:\.\d+)?/g)){
    pre.append(text.slice(pos,m.index))
    pos=m.index+m[0].length
    const cls=m[0][0]!=='"'?'number':/^\s*:/.test(text.slice(pos,pos+16))?'key':'string'
    pre.append(node('span',cls,m[0]))
  }
  pre.append(text.slice(pos))
  return pre
}
function copy(value){
  const n=button('',async()=>{
    try{
      await navigator.clipboard.writeText(typeof value==='string'?value:json(value))
      n.replaceChildren(icon('check'))
      label(n,t('copied'))
      setTimeout(()=>{n.replaceChildren(icon('copy'));label(n,t('copy'))},1400)
    }catch{show('copyFail')}
  },'icon')
  label(n,t('copy'))
  n.append(icon('copy'))
  return n
}
function metrics(items){
  const n=node('div','metric')
  for(const [key,v] of items){
    const x=node('div')
    x.append(node('b','',v),node('span','',t(key)))
    n.append(x)
  }
  return n
}
function result(panel,step,type){
  const v=step.facts
  if(type==='compare'){
    panel.append(metrics([['changes',v.count],['ignored',v.ignored]]))
    if(v.equivalent)panel.append(node('p','item kept',t('equal')))
    for(const c of v.changes.slice(0,100)){
      const item=node('div','item')
      const values=line(node('code','',c.left??'—'),icon('arrow'),node('code','',c.right??'—'))
      values.className='change'
      item.append(line(node('code','',c.pointer||'/'),space(),node('small','',t(c.kind))),values)
      panel.append(item)
    }
  }else if(type==='budget'){
    panel.append(metrics([['used',v.used],['reserved',v.reserve],['remaining',v.remaining]]))
    const meter=node('progress')
    meter.max=v.window
    meter.value=v.used+v.reserve
    label(meter,t('used')+' + '+t('reserved'))
    panel.append(meter,line(node('small','minor',t(v.estimated?'estimated':'tokens')),space(),node('code','',v.window)))
    for(const group of step.data.groups){
      const row=line(node('b','',t(group.type)+' '+String(group.number).padStart(2,'0')),space(),node('code','muted',group.tokens),
        node('span',group.included?'kept':'omitted',t(group.included?'kept':'omitted')))
      row.classList.add('item')
      panel.append(row)
    }
  }else{
    panel.append(metrics([['names',v.byName.length],['occurrences',v.totalOccurrences]]))
    for(const {name,count,positions} of v.byName){
      const item=node('div','item')
      item.append(line(node('code','',name),space(),node('b','kept','× '+count)))
      for(const p of positions){
        item.append(line(node('small','',t('line')+' '+p.line+' · '+t('column')+' '+p.column)))
      }
      panel.append(item)
    }
  }
  const raw=node('details')
  raw.append(node('summary','',t('raw')),codeBlock(step.data))
  panel.append(raw)
}
function inspect(){
  const run=current(),panel=$('inspect')
  const step=run?.pending||run?.steps.at(inspecting)||run?.last
  panel.replaceChildren()
  $('actions').hidden=!run?.pending||!!selectedRecord
  $('badge').textContent=step?t('readonly'):''
  $('badge').className=step?'active':''
  if(!step){
    const empty=node('div','empty')
    empty.innerHTML='<svg viewBox="0 0 140 104" aria-hidden="true"><g stroke-dasharray="3 5"><ellipse cx="70" cy="52" rx="64" ry="30" transform="rotate(-25 70 52)"/><ellipse cx="70" cy="52" rx="64" ry="30" transform="rotate(25 70 52)"/></g><path d="M30 25 70 52 111 26M30 79 70 52l41 26"/><g fill="#12263d"><circle cx="30" cy="25" r="6"/><circle cx="111" cy="26" r="6"/><circle cx="30" cy="79" r="6"/><circle cx="111" cy="78" r="6"/><circle cx="70" cy="52" r="22"/></g><path stroke="#59dfef" stroke-width="2" d="m70 40 10 5v8q0 6-10 12-10-6-10-12v-8zM66 52l3 3 6-7"/></svg>'
    empty.append(node('span','',t('nothing')))
    panel.append(empty)
    return
  }
  const type=typeOf(step.name)
  const title=node('div')
  title.append(node('h3','',data.services.find(s=>s.name===step.name).app),node('code','',step.name))
  const head=line(symbol(type,type==='budget'?'layers':type),title)
  head.classList.add('inspectorTitle')
  panel.append(head)
  const views=node('div','views')
  const tab=step.data?page:'args'
  for(const k of (step.data?['result','args']:['args'])){
    const b=button(t(k),()=>{page=k;inspect()},k===tab?'selected':'')
    b.setAttribute('aria-pressed',k===tab)
    views.append(b)
  }
  views.append(space(),copy(tab==='args'?step.args:step.data))
  panel.append(views)
  if(tab==='result')result(panel,step,type)
  else{
    for(const [field,id] of Object.entries(step.refs)){
      const item=node('div','arg')
      item.append(line(node('b','',field),space(),node('span','',t('inputs')+' '+id)),codeBlock(field==='plan'?step.args:step.args[field]))
      panel.append(item)
    }
  }
}
function replyText(text){
  const p=node('p','reply')
  // Only code spans have a special presentation. Preserve the original for copying.
  const fragments=text.split(/(\x60[^\x60\n]+\x60)/g)
  fragments.forEach((s,i)=>p.append(i%2?node('code','inline',s.slice(1,-1)):s.replace(/\n\n/g,'\n')))
  return p
}
function drawFeed(){
  const run=current(),feed=$('feed')
  feed.replaceChildren()
  const phase=run?.phase||'idle'
  document.body.dataset.phase=phase
  document.body.classList.toggle('busy',active())
  $('phase').textContent=t(phase)
  const event=(sign,color,title,...extra)=>{
    const item=node('div','event')
    const body=node('div')
    body.append(line(node('h3','',t(title)),...extra))
    item.append(symbol(color,sign),body)
    feed.append(item)
    return body
  }
  if(!run){
    feed.append(node('p','blank',t('waiting')))
    return
  }
  if(phase==='planning')event('chip','budget','planning')
  for(const [i,step] of run.steps.entries()){
    const tool=data.services.find(s=>s.name===step.name)
    const view=button(t('view'),()=>{inspecting=i;page='result';inspect()})
    view.disabled=!!run.pending
    event('chip','budget','modelChoice',node('code','',tool.app+' · '+Object.values(step.refs).join(' → ')))
    event('check','template','toolResult',node('span','minor',step.ms+' ms'),space(),view)
  }
  if(run.pending){
    const step=run.pending
    const body=event('chip','budget','modelChoice')
    body.append(node('code','',step.name+' ('+Object.values(step.refs).join(', ')+')'))
    event('shield','compare','pending')
  }
  if(phase==='executing')event('clock','compare','executing')
  if(phase==='answering'||run.answer){
    const message=event('chip','budget','response',space(),copy(run.answer))
    message.append(replyText(run.answer||'…'))
  }
  if(phase==='failed'){
    const body=event('warning','budget','failed')
    body.append(node('p','',error(run.error)))
    if(run.retryable&&!selectedRecord)body.append(button(t('retry'),()=>perform('retry',{id:run.id})))
  }
  if(['stopped','rejected'].includes(phase))event('x','budget',phase)
}
function drawHistory(){
  const list=$('history')
  list.replaceChildren()
  $('clear').disabled=active()||!records.length
  if(!records.length)list.append(node('span','blank',t('empty')))
  for(const record of records){
    const b=button('',()=>{
      selectedRecord=record
      inspecting=-1
      page='result'
      $('task').value=record.job.task
      inputs={...record.job.sources}
      key=Object.keys(inputs)[0]
      $('limit').value=record.job.limit
      show()
      render()
    },record.run.id===current()?.id?'active':'')
    b.disabled=active()
    const time=new Date(record.run.started).toTimeString().slice(0,5)
    b.append(node('b','',record.job.task),node('small','',time+' · '+t(record.run.phase)))
    list.append(b)
  }
}
function elapsed(){
  const run=current()
  $('elapsed').textContent=run?.started?(((run.finished||Date.now())-run.started)/1000).toFixed(1)+' s':''
}
function render(){
  const busy=active()
  for(const id of ['model','go','sample','file','new','limit','settings'])$(id).disabled=busy
  $('refresh').disabled=busy||loading
  $('task').readOnly=busy
  $('source').readOnly=busy
  $('stop').disabled=!busy
  drawTabs()
  drawServices()
  drawHistory()
  drawFeed()
  inspect()
  elapsed()
}
let job
async function perform(op,fields){
  const serial=++sequence
  working=true
  show()
  selectedRecord=null
  inspecting=-1
  page='result'
  render()
  let polling=false
  const timer=setInterval(async()=>{
    if(polling||sequence!==serial)return
    polling=true
    try{
      const state=await api('state')
      if(sequence!==serial)return
      const same=data.run?.phase===state.run?.phase&&data.run?.id===state.run?.id&&data.run?.steps.length===state.run?.steps.length
      data=state
      if(same)drawFeed()
      else render()
    }catch(e){show(e.message)}
    finally{polling=false}
  },250)
  try{
    const state=await api(op,fields)
    if(sequence!==serial)return
    data=state
    const run=state.run
    if(run?.finished&&job){
      records=[{run,job},...records.filter(r=>r.run.id!==run.id)].slice(0,16)
    }
  }catch(e){if(serial===sequence)show(e.message)}
  finally{
    clearInterval(timer)
    if(serial===sequence){
      sequence++
      working=false
      render()
    }
  }
}
$('go').onclick=()=>{
  if(active())return
  if(!data.services.some(s=>s.connected))return show('service')
  if(!$('model').value)return show(models.length?'missing':'offline')
  const nonempty=Object.fromEntries(Object.entries(inputs).filter(([,v])=>v.trim()))
  if(!$('task').value.trim()||!Object.keys(nonempty).length)return show('invalidInput')
  job={task:$('task').value,sources:nonempty,limit:Number($('limit').value),model:$('model').value,lang}
  perform('run',{url,job,id:data.run?.id})
}
$('stop').onclick=async()=>{
  const serial=sequence
  try{
    const snapshot=await api('state')
    if(serial===sequence)perform('cancel',{id:snapshot.run?.id})
  }catch(e){show(e.message)}
}
for(const id of ['allow','deny'])$(id).onclick=()=>{
  if(working||!data.run?.pending)return
  perform('decision',{id:data.run.id,key:data.run.pending.id,allow:id==='allow'})
}
$('en').onclick=()=>language('en',true)
$('zh').onclick=()=>language('zh-CN',true)
window.onstorage=e=>{if(e.key==='nerine.lang')language(e.newValue==='zh-CN'?'zh-CN':'en')}
document.onkeydown=e=>{
  if((e.metaKey||e.ctrlKey)&&e.key==='Enter'&&!document.querySelector('dialog[open]')){
    e.preventDefault()
    $('go').click()
  }
}
for(const n of document.querySelectorAll('[data-i]'))n.replaceWith(icon(n.dataset.i))
async function resume(serial){
  while(serial===sequence&&(data.connecting||['planning','executing','answering'].includes(data.run?.phase))){
    await new Promise(ok=>setTimeout(ok,350))
    if(serial!==sequence)return
    const next=await api('state')
    if(serial!==sequence)return
    data=next
    if(data.run?.finished&&job)records=[{run:data.run,job}]
    render()
  }
}
try{
  data=await api('resume')
  url=data.base
  job=data.job
  if(job){
    inputs={...job.sources}
    key=Object.keys(inputs)[0]
    $('task').value=job.task
    $('limit').value=job.limit
    if(data.run?.finished)records=[{run:data.run,job}]
  }
  language(lang)
  document.body.hidden=false
  const resumeJob=job
  refresh().then(()=>{
    if(resumeJob&&models.some(m=>m.name===resumeJob.model)){
      $('model').value=resumeJob.model
      $('model').title=resumeJob.model
    }
    $('refresh').disabled=active()
  })
  setInterval(elapsed,500)
  await resume(sequence)
}catch(e){
  language(lang)
  document.body.hidden=false
  show(e.message)
}
