const D=Directory,E=D.esc,$=id=>document.getElementById(id)
const storeKey='LXFolderPuffin.lang'
let lang='en'
try{if(localStorage.getItem(storeKey)==='zh-CN')lang='zh-CN'}catch{}
const t=k=>messages[lang][k]
const paths={
  plus:'M12 5v14M5 12h14',up:'M6 15l6-6 6 6',down:'M6 9l6 6 6-6',right:'M9 6l6 6-6 6',
  help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 5 2.2Q12 12 12 14m0 3h.01',
  folder:'M2.5 6q0-2 2-2h5l2.5 3h7.5q2 0 2 2v9q0 2-2 2h-15q-2 0-2-2z',
  repo:'M5 18V5a2 2 0 0 1 2-2h12v18H7a2.5 2.5 0 1 1 0-5h12M9 7h6M9 10h4',
  save:'M4 4h13l3 3v13H4ZM8 4v6h8V4M8 20v-6h8v6',
  import:'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6',
  export:'M12 3v13m-5-5 5 5 5-5M4 15v5h16v-5',
  search:'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0M16 16l5 5',
  rules:'M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zm6 10h4v4h-4z',
  edit:'M14 6l4 4M4 20l5-1L21 7l-4-4L5 15Z',
  undo:'M8 5L3 10l5 5m-5-5h12a5 5 0 0 1 0 10h-3',
  eye:'M2 12q10-15 20 0-10 15-20 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  x:'M6 6l12 12M18 6 6 18',collapse:'M7 3l5 5 5-5M7 21l5-5 5 5',
  expand:'M7 9l5-5 5 5M7 15l5 5 5-5',sample:'M4 4h12v13H4ZM8 17v3h12V8h-4',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 15v2',
  inbox:'M3 13l4-9h10l4 9v7H3Zm0 0h6l1 3h4l1-3h6',
  pin:'M9 3h6l-1 6 4 5H6l4-5zM12 14v7',move:'M4 12h16m-6-6 6 6-6 6'
}
const icon=id=>'<svg class="i '+id+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[id]+'"/></svg>'
const button=(id,label,symbol,cls='',attrs='')=>'<button type="button" '+(id?'id="'+id+'"':'')+' class="'+cls+'" '+attrs+'>'+(symbol?icon(symbol):'')+label+'</button>'
const mini=(id,label,symbol,attrs='')=>button(id,'',symbol,'mini','title="'+E(label)+'" aria-label="'+E(label)+'" '+attrs)
const option=(value,label,selected)=>'<option value="'+E(value)+'" '+(selected?'selected':'')+'>'+E(label)+'</option>'
function sample(){
  const data=[
    ['tidal-atlas','Python','Map coastal observations and tidal ranges.','maps'],
    ['contour-kit','TypeScript','Draw elevation contours from terrain grids.','maps'],
    ['current-trails','Rust','Trace ocean currents across a vector field.','maps'],
    ['shelf-tiles','Go','Build tiled maps for offline fieldwork.','tiles'],
    ['buoy-reader','Python','Collect hourly readings from weather buoys.','data'],
    ['salt-parser','Go','Normalize salinity logs and sensor tables.','data'],
    ['tide-clock','JavaScript','A compact daily tide chart.','web'],
    ['drift-notes','HTML','A field journal for shore surveys.','web'],
    ['wind-rose','Python','Plot wind directions by season.','wind'],
    ['survey-notes','Markdown','Checklists for coastal transects.','notes']
  ]
  const inventory=JSON.stringify(data.map(([name,language,description,tag])=>({full_name:'bayfolio/'+name,visibility:'public',description,language,topics:[tag]})))
  const rules=[['topic','maps','Mapping'],['topic','tiles','Mapping/Tile servers'],['topic','data','Data tools'],['name','wind','Data tools'],['topic','web','Web projects']].map(([field,value,folder])=>({field,value,folder}))
  return {...D.create({inventory,rules,title:'Coastal Atlas'}).project,sample:true}
}
let p=sample(),demo=true,dirty=false,history=[],closed=new Set(),query='',markdown=false,notice='',summary=null
const dialog=$('modal')
$('bookStyle').textContent=D.bookCSS
function publicProject(){return p.defaultTitle?{...p,title:t('titleDefault')}:p}
function status(){
  $('status').textContent=notice?t(notice):summary?t('imported').replace('{n}',p.repos.length).replace('{s}',summary.skipped):t(demo?'demoNote':'notice')
  $('state').textContent=t(dirty?'unsaved':'offline')
}
function render(){
  const oldTop=$('tree')?.scrollTop||0,oldProof=$('result')?.scrollTop||0
  document.documentElement.lang=lang
  document.title='LXFolderPuffin · '+t('app')
  $('root').innerHTML='<a class="skip" href="#result">'+t('skip')+'</a>'+
    '<header><div class="wrap bar"><div class="brand">'+logo+'LXFolderPuffin</div><nav>'+
    button('example',t('example'),'sample')+button('help',t('help'),'help')+
    '<div class="switch">'+button('en','English','','','lang="en" aria-pressed="'+(lang==='en')+'"')+
    button('zh','简体中文','','','lang="zh-CN" aria-pressed="'+(lang==='zh-CN')+'"')+'</div></nav></div></header>'+
    '<main class="wrap"><div class="toolbar"><div class="headline"><h1>'+t('app')+'</h1><span class="tag '+(demo?'demo':'')+'">'+t(demo?'sample':'mine')+'</span></div>'+
    '<div class="tools">'+mini('undo',t('undo'),'undo',history.length?'':'disabled')+button('import',t('import'),'import','primary')+
    button('save',t('save'),'save')+button('export',t('export'),'export','',p.repos.length?'':'disabled')+'</div></div>'+
    '<div class="layout"><section class="drawer"><div class="panelHead"><h2>'+t('folders')+'</h2><div class="actions">'+
    button('rules',t('rules'),'rules','text')+button('add',t('add'),'plus','soft')+'</div></div>'+
    '<div class="filter"><label>'+icon('search')+'<input id="search" type="search" aria-label="'+t('search')+'" placeholder="'+t('search')+'" value="'+E(query)+'"></label><span id="toggle"></span></div>'+
    '<div id="tree" tabindex="0" role="region" aria-label="'+t('folders')+'"></div><div class="hint">'+t('hint')+'</div></section>'+
    '<section class="preview"><div class="panelHead"><h2>'+icon('eye')+t('view')+'</h2><div class="actions">'+mini('editTitle',t('editTitle'),'edit')+
    '<div class="switch">'+button('proof',t('proof'),'','','aria-pressed="'+!markdown+'"')+button('md',t('md'),'','','aria-pressed="'+markdown+'"')+'</div></div></div>'+
    '<div id="result" tabindex="0" role="region" aria-label="'+t('view')+'"></div></section></div></main>'+
    '<footer class="wrap"><span role="status" id="status"></span><span>'+icon('lock')+'<span id="state"></span></span></footer>'
  drawTree()
  $('tree').scrollTop=oldTop
  $('result').innerHTML=markdown?'<pre>'+E(D.output(publicProject(),lang).markdown)+'</pre>':'<div class="book">'+D.book(publicProject(),lang,true)+'</div>'
  $('result').scrollTop=oldProof
  status()
  $('search').oninput=e=>{query=e.target.value;drawTree()}
}
function drawTree(){
  const groups=D.groups(p),q=query.trim().toLowerCase()
  const all=closed.size===p.folders.length+1
  $('toggle').innerHTML=mini('collapse',t(all?'expand':'collapse'),all?'expand':'collapse',q?'disabled':'')
  function arrows(kind,id,name){
    return '<span class="arrows">'+[-1,1].map(n=>{
      const d=n<0?'up':'down'
      return mini('',t(d)+' · '+name,d,'data-step="'+n+'" data-'+kind+'-id="'+id+'"')
    }).join('')+'</span>'
  }
  function repo(r){
    const id=r.full_name
    return '<div class="repoRow"><button type="button" class="rowAction" data-repo="'+id+'" title="'+t('move')+' · '+id+'">'+icon('repo')+
      '<span class="repoName">'+(demo?id.split('/')[1]:id)+'</span>'+('manual'in r?'<span aria-label="'+t('manual')+'" role="img">'+icon('pin')+'</span>':'')+
      (r.language?'<span class="language" style="--dot:'+D.color(r.language)+'">'+E(r.language)+'</span>':'')+
      '</button>'+arrows('repo',id,id)+'</div>'
  }
  function folder(f,show=false){
    const match=show||f.name.toLowerCase().includes(q)
    const subs=f.id?p.folders.filter(v=>v.parent===f.id).map(v=>folder(v,match)):[]
    const rows=groups.get(f.id).filter(r=>match||[r.full_name,r.language,r.description,...r.topics].join(' ').toLowerCase().includes(q))
    const count=rows.length+subs.reduce((n,s)=>s.count+n,0)
    if(q&&!count&&!match)return {html:'',count:0}
    const open=!!q||!closed.has(f.id)
    const controls=f.id?mini('',t('edit')+' · '+f.name,'edit','data-edit="'+f.id+'"')+arrows('folder',f.id,f.name):''
    return {count,html:'<div class="branch"><div class="folderRow"><button type="button" class="rowAction" data-folder="'+f.id+'" aria-expanded="'+open+'" '+(q?'disabled':'')+'>'+
      icon(open?'down':'right')+icon(f.id?'folder':'inbox')+'<span>'+E(f.name)+'</span><small>'+count+'</small></button>'+controls+'</div>'+
      (open?'<div class="nested">'+rows.map(repo).join('')+subs.map(s=>s.html).join('')+'</div>':'')+'</div>'}
  }
  const roots=p.folders.filter(f=>!f.parent)
  if(p.repos.length||roots.length)roots.push({id:'',name:t('left')})
  $('tree').innerHTML=roots.map(f=>folder(f).html).join('')||'<p class="empty">'+t(q?'nomatch':'empty')+'</p>'
}
function remember(){
  history.push({p,demo,dirty,closed:new Set(closed)})
  if(history.length>15)history.shift()
}
function commit(next,options={}){
  const safe=D.restore(next)
  remember()
  if(options.fresh){closed.clear();query='';demo=safe.sample===true}
  if(options.open!==undefined)closed.delete(options.open)
  p=safe;dirty=!options.reset
  summary=options.summary||null;notice=summary||options.reset?'':'ready'
  if(dialog.open)dialog.close()
  render()
}
const copy=()=>structuredClone(p)
function pathsFor(project){
  const list=[]
  function walk(parent,prefix){
    for(const f of project.folders.filter(x=>x.parent===parent)){
      const path=prefix+f.name
      list.push({...f,path});walk(f.id,path+' / ')
    }
  }
  walk('','')
  return list
}
function places(id,chosen,top,skip,automatic=false){
  return '<select id="'+id+'">'+(automatic?option('auto',t('auto'),chosen===undefined):'')+
    (top?option('',t(top),chosen===''):'')+pathsFor(p).filter(f=>f.id!==skip).map(f=>option(f.id,f.path,chosen===f.id)).join('')+'</select>'
}
function fail(message){$('error').textContent=message;$('error').scrollIntoView({block:'nearest'})}
function modal(title,content,submit,remove){
  dialog.innerHTML='<form novalidate><div class="modalHead"><h2 id="dialogTitle">'+t(title)+'</h2>'+mini('close',t('close'),'x')+'</div>'+
    content+'<p role="alert" id="error"></p><div class="bottom">'+(remove?button('remove',t('delete'),'','danger'):'')+
    button('cancel',t(submit?'cancel':'close'))+(submit?'<button class="primary" id="apply" type="submit">'+t('apply')+'</button>':'')+'</div></form>'
  $('close').onclick=$('cancel').onclick=()=>dialog.close()
  if(remove)$('remove').onclick=()=>{try{remove()}catch(e){fail(D.message(e,lang))}}
  dialog.querySelector('form').onsubmit=e=>{
    e.preventDefault()
    if(submit)try{submit()}catch(err){fail(D.message(err,lang))}
  }
  dialog.showModal()
}
const input=(id,label,value='',max=60)=>'<label>'+t(label)+'<input autocomplete="off" id="'+id+'" value="'+E(value)+'" maxlength="'+max+'"></label>'
const paragraph=key=>'<p>'+t(key)+'</p>'
function editFolder(id){
  const f=p.folders.find(v=>v.id===id)
  modal(f?'edit':'add',input('folderName','folderName',f?.name||'')+'<label>'+t('parent')+places('parent',f?.parent||'','root',id)+'</label>',()=>{
    const q=copy(),item={name:$('folderName').value,parent:$('parent').value,id:id||D.nextId(p)}
    if(f)Object.assign(q.folders.find(x=>x.id===id),item)
    else q.folders.push(item)
    commit(q,{open:item.parent})
  },f?()=>{
    if(!confirm(t('deleteFolder')))return
    const q=copy()
    q.folders=q.folders.filter(v=>v.id!==id)
    for(const child of q.folders)if(child.parent===id)child.parent=f.parent
    for(const r of q.repos)if(r.manual===id)delete r.manual
    q.rules=q.rules.filter(r=>r.folder!==id)
    commit(q)
  }:null)
  $('folderName').focus()
}
function move(id){
  const row=p.repos.find(r=>r.full_name===id)
  modal('move','<p><strong>'+id+'</strong></p><p>'+E([row.language,...row.topics].filter(Boolean).join(' · '))+'</p><label>'+t('dest')+places('dest',row.manual,'left',null,true)+'</label>',()=>{
    const q=copy(),r=q.repos.find(r=>r.full_name===id)
    if($('dest').value==='auto')delete r.manual
    else r.manual=$('dest').value
    commit(q,{open:D.location(q,r)})
  },()=>{if(confirm(t('removeRepo')))commit({...p,repos:p.repos.filter(r=>r!==row)})})
  $('dest').focus()
}
function importPanel(){
  modal('import',paragraph('intro')+'<label>'+t('file')+'<input type="file" id="file" accept=".json,.csv,.txt"></label>'+
    '<label>'+t('data')+'<textarea spellcheck="false" id="data" rows="6" placeholder="full_name,visibility,language&#10;bayfolio/tidal-atlas,public,Python"></textarea></label>'+
    '<label class="check"><input type="checkbox" id="confirmLinks">'+t('confirm')+'</label>'+
    (!demo?'<label class="check"><input type="checkbox" id="merge">'+t('merge')+'</label>':'')+paragraph('privacy'),()=>{
    const value=$('data').value.trim(),merge=!!$('merge')?.checked
    const obj=value.startsWith('{')?JSON.parse(value):null
    const projectFile=obj && ('version' in obj || 'repos' in obj || 'folders' in obj)
    if(merge && projectFile)return fail(t('projectMerge'))
    const result=projectFile?{project:D.restore(obj),skipped:0}:D.merge(merge?p:{...D.blank(),defaultTitle:true},value,$('confirmLinks').checked)
    if(!merge && (dirty||!demo) && !confirm(t('replace')))return
    commit(result.project,{fresh:!merge,summary:{skipped:result.skipped}})
  })
  const file=$('file'),data=$('data'),apply=$('apply')
  file.onchange=async()=>{
    const f=file.files[0]
    if(!f)return
    if(data.value && !confirm(t('replace'))){file.value='';return}
    apply.disabled=data.disabled=file.disabled=true
    $('confirmLinks').checked=false
    $('error').textContent=t('busy')
    try{
      if(f.size>8000000)throw new Error()
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer())
      if(file.isConnected){data.value=text;$('error').textContent=''}
    }catch{if(file.isConnected)fail(t('readError'))}
    finally{apply.disabled=data.disabled=file.disabled=false}
  }
  data.oninput=()=>{$('confirmLinks').checked=false}
  data.focus()
}
function rules(){
  if(!p.folders.length){modal('rules',paragraph('needFolder'));return}
  const q=copy(),names=new Map(pathsFor(q).map(f=>[f.id,f.path]))
  let editing=null
  modal('rules',paragraph('ruleHelp')+'<div id="ruleList"></div><div class="fields"><label>'+t('field')+
    '<select id="field">'+['topic','language','name'].map(k=>option(k,t(k))).join('')+'</select></label>'+input('match','match','',100)+'</div>'+
    '<label>'+t('dest')+places('target')+'</label>'+button('ruleAdd',t('ruleAdd'),'plus','soft'),()=>{
      if($('match').value.trim()||editing)return fail(t('unfinished'))
      commit(q)
    })
  function list(){
    $('ruleList').innerHTML=q.rules.map((r,i)=>'<div class="rule"><span>'+E(t(r.field)+' “'+r.value+'” → '+names.get(r.folder))+'</span>'+
      ['up','down','editRule','delete'].map((k,j)=>mini('',t(k),['up','down','edit','x'][j],'data-rule="'+i+'" data-op="'+k+'"')).join('')+'</div>').join('')
  }
  function reset(){
    $('match').value='';editing=null;$('ruleAdd').textContent=t('ruleAdd');$('error').textContent='';list()
  }
  $('ruleList').onclick=e=>{
    const b=e.target.closest('button')
    if(!b)return
    const r=q.rules[Number(b.dataset.rule)],op=b.dataset.op
    if(op==='editRule'){
      editing=r;$('field').value=r.field;$('target').value=r.folder;$('match').value=r.value;$('match').focus()
      $('ruleAdd').textContent=t('update')
    }else if(op==='delete'){
      q.rules.splice(q.rules.indexOf(r),1)
      if(editing===r)reset()
    }else D.shift(q.rules,r,op==='up'?-1:1)
    list()
  }
  $('ruleAdd').onclick=()=>{
    const rule={field:$('field').value,value:$('match').value.trim(),folder:$('target').value}
    if(!rule.value||(!editing&&q.rules.length>=100))return fail(D.message({code:rule.value?'limit':'rule'},lang))
    if(editing)Object.assign(editing,rule)
    else q.rules.push(rule)
    reset()
  }
  list()
}
function download(name,content,type){
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([content],{type:type+';charset=utf-8'}))
  link.download=name;link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  if(dialog.open)dialog.close()
  notice='saving';status()
}
function exportPanel(){
  modal('exportTitle',(demo?paragraph('warnSample'):'')+paragraph('warn')+
    button('downloadMd','<span>README.md<small>'+t('markdownHelp')+'</small></span>','export','choice')+
    button('downloadPage','<span>'+t('downloadPage')+'<small>'+t('htmlHelp')+'</small></span>','export','choice'))
  $('downloadMd').onclick=()=>download('README.md',D.output(publicProject(),lang).markdown,'text/markdown')
  $('downloadPage').onclick=()=>download('index.html',D.page(publicProject(),lang),'text/html')
}
function step(kind,id,offset){
  const q=copy(),list=kind==='repo'?q.repos:q.folders
  const r=list.find(v=>(v.full_name||v.id)===id)
  const same=kind==='repo'?v=>D.location(q,v)===D.location(q,r):v=>v.parent===r.parent
  if(D.shift(list,r,offset,same)){
    commit(q)
    document.querySelector('[data-'+kind+'="'+id+'"]')?.focus()
  }
}
function language(next,persist){
  lang=next==='zh-CN'?'zh-CN':'en'
  if(persist)try{localStorage.setItem(storeKey,lang)}catch{}
  render()
  if(persist)$(lang==='en'?'en':'zh').focus({preventScroll:true})
}
const actions={
  en:()=>language('en',true),zh:()=>language('zh-CN',true),
  example:()=>{if((!dirty&&demo)||confirm(t('replace')))commit(sample(),{fresh:true,demo:true,reset:true})},
  help:()=>modal('how',['step1','step2','step3','limits'].map(paragraph).join('')),
  import:importPanel,export:exportPanel,add:()=>editFolder(),rules,
  save:()=>{download('LXFolderPuffin.json',JSON.stringify(p),'application/json');dirty=false;status()},
  editTitle:()=>{
    modal('editTitle',input('title','title',publicProject().title,80),()=>commit({...p,title:$('title').value,defaultTitle:false}))
    $('title').focus()
  },
  proof:()=>{markdown=false;render();$('result').scrollTop=0;$('proof').focus()},
  md:()=>{markdown=true;render();$('result').scrollTop=0;$('md').focus()},
  undo:()=>{
    if(!history.length)return
    const prev=history.pop()
    p=prev.p;demo=prev.demo;dirty=prev.dirty;closed=prev.closed;query='';notice='undone';summary=null;render()
  },
  collapse:()=>{closed=closed.size===p.folders.length+1?new Set():new Set(['',...p.folders.map(f=>f.id)]);drawTree();$('collapse').focus()}
}
$('root').addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b)return
  const d=b.dataset
  if(b.id && Object.hasOwn(actions,b.id))actions[b.id]()
  else if(d.edit)editFolder(d.edit)
  else if(d.step)step(d.repoId?'repo':'folder',d.repoId||d.folderId,Number(d.step))
  else if(d.repo)move(d.repo)
  else if('folder' in d){
    if(closed.has(d.folder))closed.delete(d.folder)
    else closed.add(d.folder)
    drawTree()
    document.querySelector('[data-folder="'+d.folder+'"]').focus({preventScroll:true})
  }
})
$('root').addEventListener('keydown',e=>{
  if(!e.altKey || !['ArrowUp','ArrowDown'].includes(e.key))return
  const d=e.target.dataset
  if(d.repo||d.folder){e.preventDefault();step(d.repo?'repo':'folder',d.repo||d.folder,e.key==='ArrowUp'?-1:1)}
})
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}})
render()
