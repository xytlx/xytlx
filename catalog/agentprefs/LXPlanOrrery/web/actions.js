const dialog=document.querySelector('dialog')
function modal(title,content,action,fn){
  $('dialogTitle').textContent=t(title)
  $('dialogContent').replaceChildren(...content)
  $('dialogError').textContent=''
  $('apply').hidden=!action
  $('apply').textContent=action?t(action):''
  $('cancel').textContent=t(action?'Cancel':'Close')
  $('form').onsubmit=e=>{
    e.preventDefault()
    try{
      if(fn)fn()
      dialog.close()
    }catch(err){$('dialogError').textContent=err.code?Orrery.explain(err,lang):err.message}
  }
  dialog.showModal()
  dialog.querySelector('input,textarea')?.focus()
}
const para=k=>el('p','',t(k))
function field(id,name,value,multi=false){
  const wrap=el('label','',t(name))
  const node=el(multi?'textarea':'input')
  node.id=id
  node.value=value
  node.spellcheck=false
  wrap.append(node)
  return wrap
}
$('close').onclick=$('cancel').onclick=()=>dialog.close()
function confirmChange(title,text,action,fn){modal(title,[para(text)],action,fn)}
function editBody(plan,i){
  modal('Edit Markdown',[el('p','',plan.title),field('body','Markdown body',plan.body??'',true),
    para('Leave blank to generate a heading from the title.')],'Save',()=>{
    const body=$('body').value
    if(body!==plan.body?.replace(/\r\n?/g,'\n')){
      if(body)plan.body=body
      else delete plan.body
    }
    current.dirty=true
    render()
  })
}
function removePlan(plan,i){
  const remove=()=>{current.plans.splice(i,1);current.dirty=true;render()}
  if(plan.title||plan.body!==undefined)confirmChange('Remove plan','This removes the plan and its text from this batch.','Remove plan',remove)
  else remove()
}
for(const [id,code] of [['en','en'],['zh','zh-CN']]){
  $(id).onclick=()=>{
    lang=code
    try{localStorage.setItem(key,code)}catch{}
    const [x,y]=[scrollX,scrollY]
    render()
    window.scrollTo(x,y)
  }
}
for(const id of ['template','start','date','branch']){
  $(id).oninput=()=>{current[id]=$(id).value; change()}
}
$('auto').onclick=()=>{$('start').value='';$('start').oninput()}
$('default').onclick=()=>{
  if(current.template!==Orrery.DEFAULT)confirmChange('Reset template','Replace this rule with PLAN-{n}-{slug}.md?','Replace',()=>{
    $('template').value=Orrery.DEFAULT
    $('template').oninput()
  })
}
$('addPlan').onclick=()=>{
  current.plans.push({title:''})
  current.dirty=true
  render()
  Array.from(document.querySelectorAll('.title')).at(-1).focus()
}
$('existing').onclick=()=>{
  modal('Existing files',[para('One .md filename per line. Auto starts after the highest matching number.'),
    field('oldNames','Existing files',current.existing.join('\n'),true)],'Save',()=>{
    const known=new Set(current.reservations.map(r=>r.name))
    const existing=$('oldNames').value.split(/\r?\n/).filter(s=>s!==''&&!known.has(s))
    Orrery.validateIndex({...indexFor(current),existing,template:Orrery.DEFAULT})
    current.existing=existing
    current.dirty=true
    render()
  })
}
const match=name=>projects.findIndex(p=>Orrery.fold(p.name)===Orrery.fold(name))
$('newProject').onclick=()=>{
  modal('New project',[field('projectName','Project name','')],'Create project',()=>{
    const p=fresh($('projectName').value)
    Orrery.validateIndex(indexFor(p))
    if(match(p.name)>=0)throw Error(t('That project is already open. Choose a different name.'))
    projects.push(p)
    select(projects.length-1)
  })
}
function openProject(p){
  const i=match(p.name)
  if(i<0){projects.push(p);select(projects.length-1);return}
  const replace=()=>{projects[i]=p; select(i)}
  if(!projects[i].sample||projects[i].dirty){
    confirmChange('Replace current work?','This replaces the open project of the same name, including any unsaved plans.','Replace',replace)
  }else replace()
}
$('sample').onclick=()=>openProject(demo(0))
$('reserve').onclick=()=>{
  if(!preview||current.result)return
  current.result=request('reserve')
  applyIndex(current,current.result.index)
  current.dirty=true
  render()
  $('zip').focus({preventScroll:true})
}
function undo(){
  const {index}=Orrery.run({action:'undo',index:indexFor(current)})
  applyIndex(current,index)
  delete current.result
  current.dirty=true
  render()
}
$('undo').onclick=undo
$('next').onclick=()=>confirmChange('Start a new batch?','Save your ZIP first. Starting over keeps the index but clears these drafts.','Start next batch',()=>{
  current.plans=[{title:''}]
  current.start=''
  delete current.result
  render()
})
$('history').onclick=()=>{
  const rows=current.reservations.map(r=>el('code','history',r.name))
  if(!rows.length)rows.push(para('No reservations yet.'))
  if(current.last)rows.push(para('Downloaded files and older index copies will stay unchanged.'))
  modal('Reservations',rows,current.last?'Undo latest batch':null,current.last?undo:null)
}
$('help').onclick=()=>modal('Quick guide',[
  'Create a project or import its latest index. Paste old names under Existing files.',
  'Keep one number token. {n} uses three digits, {n:4} uses four. Use {slug} for a short title, {date} for YYYY-MM-DD and {branch} for a branch. Separate tokens with punctuation.',
  'Auto continues after the highest match. Type a start number to fill gaps. Occupied numbers are skipped.',
  'Reserve, then download the ZIP. The index saves names, numbers and rules only. Export it again after undoing. No disk locks or background scans.',
  'Only the language is saved on this device. Use the separate Node adapter for MCP.'
].map(para))
function save(filename,blob){
  const a=el('a')
  a.href=URL.createObjectURL(blob)
  a.download=filename
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function indexFile(){
  return {name:'LXPlanOrrery-index.json',content:JSON.stringify(Orrery.validateIndex(indexFor(current)),null,2)+'\n'}
}
$('saveIndex').onclick=()=>{
  const file=indexFile()
  save(file.name,new Blob([file.content],{type:'application/json'}))
}
$('zip').onclick=()=>save('LXPlanOrrery-'+current.name+'.zip',archive([...current.result.files,indexFile()]))
$('importIndex').onclick=()=>$('indexInput').click()
$('importMd').onclick=()=>$('markdownInput').click()
const read=async f=>new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await f.arrayBuffer())
async function loadFiles(input,isIndex){
  const files=[...input.files]
  input.value=''
  if(!files.length)return
  modal('Reading local files…',[])
  dialog.oncancel=e=>e.preventDefault()
  $('close').disabled=$('cancel').disabled=true
  try{
    if(isIndex){
      if(files.length!==1||files[0].size>2097152)throw Error()
      const v=Orrery.validateIndex(JSON.parse((await read(files[0])).replace(/^\uFEFF/,'')))
      const p=fresh(v.project)
      applyIndex(p,v)
      dialog.close()
      openProject(p)
    }else{
      const plans=current.plans.filter(p=>p.title||p.body!==undefined)
      if(plans.length+files.length>50||files.some(f=>!/^.+\.md$/i.test(f.name))
        ||files.reduce((n,f)=>n+f.size,0)>262144)throw Error()
      for(const f of files){
        const body=await read(f)
        const title=body.match(/^\uFEFF?#\s+([^\r\n]+)/)?.[1]||f.name.slice(0,-3)
        plans.push({title,body})
      }
      Orrery.run({project:current.name,plans:plans.map(p=>({...p,title:'x'}))})
      current.plans=plans
      current.dirty=true
      dialog.close()
      render()
    }
  }catch(e){
    dialog.close()
    const msg=isIndex?'Choose one valid v1 JSON index up to 2 MiB.':'Choose UTF-8 .md files, up to 50 plans and 256 KiB in total.'
    modal('Import failed',[el('p','',e.code?Orrery.explain(e,lang):t(msg))])
  }finally{
    dialog.oncancel=null
    $('close').disabled=$('cancel').disabled=false
  }
}
$('indexInput').onchange=()=>loadFiles($('indexInput'),true)
$('markdownInput').onchange=()=>loadFiles($('markdownInput'),false)
render()
