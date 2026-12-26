'use strict'
let files=[], all=[], results=[], project=null, example=false, reverse=false, offset=0, query=''
let active=null, target=null, start=0, selected=new Map(), lastReport=[]
const pageSize=50, windowSize=36
const titleOf=s=>s.rows[0].exampleTitle||s.title||t('noTitle')
const leaf=path=>path.split(/[\\/]/).filter(Boolean).pop()||path||t('unknown')
const stamp=hit=>hit.row?hit.row.time:hit.session.time
const options=()=>({path:$('path').value,repo:$('repo').value,project,query})
function manage(){
  $('sourceStatus').replaceChildren(t(example?'sampleName':'files'),span(' · '+files.length,'sourceCount'))
  $('clear').disabled=!files.length
  $('sample').hidden=example
  $('info').disabled=!files.length
  const value=$('repo').value
  const repos=[...new Set(all.map(s=>s.repo).filter(Boolean))].sort()
  $('repo').replaceChildren(new Option(t('repo'),''),...repos.map(v=>new Option(v,v)))
  if(repos.includes(value))$('repo').value=value
}
function listProjects(limit=80){
  const box=$('projects')
  const filtered=Archive.find(all,{...options(),project:null,query:''})
  const folders=new Map()
  for(const {session:s} of filtered) folders.set(s.path,(folders.get(s.path)||0)+1)
  const row=(path,count)=>{
    const b=button('',()=>{project=path;refresh();box.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true})},'project')
    b.setAttribute('aria-pressed',project===path)
    const body=block('folderText')
    body.append(el('strong','',path===null?t('all'):leaf(path)))
    if(path){body.append(span(path));b.title=path}
    b.append(icon(path===null?'grid':path?'folder':'help'),body,span(String(count),'count'))
    return b
  }
  const paths=[...folders].sort((a,b)=>Number(!a[0])-Number(!b[0]))
  const list=paths.slice(0,limit)
  if(project!==null&&folders.has(project)&&!list.some(([k])=>k===project)) list.unshift([project,folders.get(project)])
  box.replaceChildren(row(null,filtered.length),...list.map(([key,n])=>row(key,n)))
  if(paths.length>limit) box.append(button(t('next'),()=>listProjects(limit+80),'more'))
}
function choose(hit){
  active=hit?.session||null
  target=hit?.row||null
  start=Math.max(0,(target?.index||0)-3)
}
function refresh(keep=false){
  query=$('query').value.trim()
  results=Archive.find(all,options())
  if(query) results.sort((a,b)=>(stamp(b)??-Infinity)-(stamp(a)??-Infinity))
  if(reverse)results.reverse()
  if(!keep){offset=0;choose(results[0])}
  listProjects()
  drawList()
  reader()
  $('live').textContent=results.length+' '+t(query?'results':'sessions')
}
function reset(){
  project=null
  $('repo').value=$('path').value=$('query').value=''
  refresh()
}
function drawList(){
  $('indexLabel').textContent=t(query?'results':'sessions')
  $('total').textContent=results.length
  $('order').textContent=t(reverse?'oldest':'newest')
  const box=$('list')
  box.replaceChildren()
  let date=''
  for(const hit of results.slice(offset,offset+pageSize)){
    const s=hit.session,r=hit.row,when=stamp(hit)
    if(day(when)!==date){
      date=day(when)
      box.append(el('h3','date',date))
    }
    const b=button('',()=>{
      choose(hit)
      for(const other of box.querySelectorAll('button[aria-pressed]'))other.setAttribute('aria-pressed',other===b)
      reader()
      if(document.body.clientWidth<900)$('stream').focus()
    },'entry '+(r?'hit':'session'))
    b.setAttribute('aria-pressed',active===s && (!r||target===r))
    const meta=block('entryMeta')
    meta.append(span(clock(when),'time'),span(s.source,'provider'))
    if(s.boundaries.length)meta.append(label(span('','compact'),t('boundary')))
    meta.append(span(leaf(s.path),'leaf'))
    const name=el('strong','entryName',titleOf(s))
    b.append(meta,name)
    if(r){
      const snippet=span('','snippet')
      highlight(snippet,r.text,query,true)
      b.append(snippet)
    }else{
      const detail=block('entryDetail')
      detail.append(icon('message'),span(s.rows.length-s.boundaries.length+' '+t('messages')))
      const branch=s.rows.find(row=>row.branch)?.branch
      if(branch)detail.append(icon('branch'),span(branch,'leaf'))
      b.append(detail)
    }
    b.title=s.path||t('unknown')
    box.append(b)
  }
  if(results.length>pageSize)box.append(pageControls(offset,pageSize,results.length,n=>{
    offset=n;drawList();box.scrollTop=0;box.focus()
  }))
  if(!results.length){
    const empty=block('empty')
    empty.append(el('strong','',t(all.length?'noMatch':'empty')),el('p','',t(all.length?'tryAgain':'start')))
    if(all.length)empty.append(button(t('reset'),reset,'outline','reset'))
    box.append(empty)
  }
}
function details(row){
  const s=active, r=row||s.rows[0]
  const items=[]
  const show=(k,val)=>{
    if(!val)return
    const line=block('pair')
    line.append(el('strong','',t(k)),span(val))
    items.push(line)
  }
  show('session',s.id)
  show('folder',s.path||t('unknown'))
  show('branch',row?r.branch:[...new Set(s.rows.map(x=>x.branch).filter(Boolean))].join(' · '))
  show('fork',r.fork)
  show('side',(row?r.side:s.rows.some(x=>x.side))?'✓':'')
  if(row){
    show('parent',r.parent)
    show('source',r.file+' ['+r.uid.slice(0,8)+'] · '+t('line')+' '+r.line)
    show('reading',r.time===null?t('noTime'):new Date(r.time).toISOString())
  } else show('source',[...new Set(s.rows.map(x=>x.file+' ['+x.uid.slice(0,8)+']'))].join(' · '))
  modal(t(row?'sourceInfo':'detail'),items)
}
function reader(){
  const s=active
  const head=$('head')
  const name=el('h2','',s?titleOf(s):t(all.length?'noMatch':'reading'))
  name.id='readerTitle'
  head.replaceChildren()
  if(s){
    const bar=block('crumbs')
    const info=label(button('',()=>details()),t('detail'))
    info.append(icon('detail'))
    bar.append(icon('folder'),span(s.path||t('unknown'),'location'),span(s.source,'badge'),info)
    const meta=block('metadata')
    const branch=s.rows.find(r=>r.branch)?.branch
    if(branch)meta.append(icon('branch'),span(branch,'branch'))
    meta.append(icon('time'),span(day(s.time)+' · UTC'))
    if(s.boundaries.length){
      const jump=button(t('jump'),()=>{
        const next=s.boundaries.find(n=>n>(target?.index??-1))??s.boundaries[0]
        move(next)
      },'jump','jump')
      jump.prepend(icon('boundary'))
      meta.append(jump)
    }
    head.append(bar,name,meta)
  }else head.append(name)
  stream()
}
function move(index){
  target=active.rows[index]
  start=Math.max(0,index-3)
  stream(true)
}
function stream(focus=false){
  const box=$('stream'),s=active
  box.replaceChildren()
  if(!s){
    box.append(el('p','empty',t(all.length?'tryAgain':'start')))
    selection()
    return
  }
  if(start>0)box.append(button(t('earlier'),()=>{
    target=s.rows[start-1]
    start=Math.max(0,start-windowSize)
    stream(true)
  },'more'))
  for(const r of s.rows.slice(start,start+windowSize)){
    const divider=r.role==='boundary'
    const node=el('article',(divider?'boundary':'turn '+r.role)+(r===target?' current':''))
    node.tabIndex=-1
    const time=label(button(clock(r.time),()=>details(r),'time'),t('sourceInfo')+' · '+r.file+' · '+t('line')+' '+r.line)
    if(divider){
      const bar=block('break')
      bar.append(icon('boundary'),el('strong','',t('boundary')),time)
      for(const [dir,k] of [[-1,'before'],[1,'after']]){
        if(s.rows[r.index+dir]) bar.append(button(t(k),()=>move(r.index+dir)))
      }
      node.append(bar)
    }else{
      const top=block('turnTop')
      const glyph=span('','avatar')
      glyph.append(icon(r.role==='user'?'user':'assistant'))
      const pick=button('',()=>{
        if(selected.has(r.uid))selected.delete(r.uid)
        else selected.set(r.uid,r)
        selection()
      },'pick')
      pick.append(icon('bookmark'))
      pick.dataset.index=r.index
      top.append(glyph,el('strong','',t(r.role)),time)
      if(r.side)top.append(span(t('side'),'side'))
      if(r.siblings>1){
        const cycle=button(t('reply')+' '+r.sibling+'/'+r.siblings,()=>{
          const reply=s.rows.find(x=>x.parent===r.parent && x.sibling===(r.sibling%r.siblings)+1)
          if(reply)move(reply.index)
        },'sibling')
        label(cycle,cycle.textContent+' · '+t('sibling'))
        top.append(cycle)
      }
      top.append(pick)
      node.append(top)
    }
    if(r.text){
      const text=el('p','message')
      highlight(text,r.text,query)
      node.append(text)
    }
    box.append(node)
  }
  if(start+windowSize<s.rows.length)box.append(button(t('later'),()=>move(start+windowSize),'more'))
  selection()
  box.scrollTop=0
  const current=box.querySelector('.current')
  if(current){
    if(focus)current.focus({preventScroll:true})
    const mark=current.querySelector('mark')||current
    const rect=mark.getBoundingClientRect()
    box.scrollTop+=rect.top-box.getBoundingClientRect().top-Math.max(12,(box.clientHeight-Math.min(rect.height,box.clientHeight))/2)
  }
}
function pickable(){return active?active.rows.filter(r=>r.role!=='boundary'):[]}
function selection(){
  const rows=pickable()
  for(const b of document.querySelectorAll('.pick')){
    const r=active.rows[Number(b.dataset.index)]
    const checked=selected.has(r.uid)
    b.setAttribute('aria-pressed',checked)
    label(b,t(checked?'unpick':'pick')+' · '+(r.index+1))
  }
  $('pickAll').disabled=!rows.length
  $('pickText').textContent=t(rows.length&&rows.every(x=>selected.has(x.uid))?'deselect':'select')
  $('reviewText').textContent=t('review')
  $('picked').textContent=selected.size
}
function review(offset=0){
  const rows=[...selected.values()]
  if(!rows.length){modal(t('review'),[el('p','',t('selectFirst'))]);return}
  const items=[el('p','notice',t('notice'))]
  for(const r of rows.slice(offset,offset+20)){
    const node=block('excerpt')
    const remove=button(t('remove'),()=>{
      selected.delete(r.uid);selection();review(Math.max(0,offset>=selected.size?offset-20:offset))
    })
    node.append(remove,el('strong','',r.source+' · '+t(r.role)+' · '+clock(r.time)),el('p','',r.text))
    items.push(node)
  }
  if(rows.length>20)items.push(pageControls(offset,20,rows.length,review))
  const download=button(t('download'),()=>{
    const text=Archive.markdown(rows,lang)
    const link=el('a')
    link.href=URL.createObjectURL(new Blob([text],{type:'text/markdown;charset=utf-8'}))
    link.download='LXRunVellum.md'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),10000)
    const feedback=el('p','',t('saved'))
    feedback.role='status'
    $('actions').replaceChildren(feedback,button(t('done'),closeDialog))
  },'primary','download')
  modal(t('review')+' · '+rows.length,items,[download])
}
function showReport(report,added){
  const box=block('report')
  box.id='report'
  if(added!==undefined)box.append(el('strong','',t('added')+' · '+added))
  for(const item of report){
    const line=block('file')
    line.append(el('strong','',item.name+(item.digest?' ['+item.digest.slice(0,8)+']':'')))
    if(item.error)line.append(el('p','warn',t(item.error)))
    else line.append(el('p','',t('readable')+' · '+item.rows.length))
    if(item.bad)line.append(el('p','warn',item.bad+' '+t('invalid')+' ('+t('line')+' '+item.lines.join(', ')+')'))
    box.append(line)
  }
  modal(t(added===undefined?'files':'report'),[box],[button(t('done'),closeDialog,'primary')])
}
function install(batch,isExample){
  example=isExample
  selected.clear()
  files=batch
  all=Archive.sessions(files)
  lastReport=[]
  manage();reset()
}
async function load(chosen){
  if(!chosen.length)return
  let stopped=false
  const cancel=()=>{stopped=true;closeDialog()}
  const status=el('p'),progress=el('progress')
  label(progress,t('read'))
  modal(t('read'),[status,progress],[button(t('cancel'),cancel)])
  const next=example?[]:files.slice()
  const known=new Set(next.map(f=>f.digest))
  let bytes=next.reduce((n,f)=>n+f.size,0),count=next.reduce((n,f)=>n+f.rows.length,0)
  const report=[]
  let added=0
  const cancelled=()=>stopped||!$('modal').open
  $('modal').onclose=()=>{stopped=true}
  const lim=Archive.limits
  for(const file of chosen){
    if(cancelled())return
    if(report.length>=lim.files){report.push({name:t('many'),error:'limit'});break}
    status.textContent=(report.length+1)+' / '+chosen.length+' · '+file.name
    progress.value=0
    try{
      if(file.size>lim.file||bytes+file.size>lim.total||next.length>=lim.files)throw Error('size')
      const f=await Archive.read(file,cancelled,n=>progress.value=n/file.size)
      if(cancelled())return
      if(!f.rows.length){report.push({...f,error:'failed'});continue}
      if(known.has(f.digest)){report.push({name:f.name,error:'duplicate'});continue}
      if(count+f.rows.length>lim.rows)throw Error('rows')
      bytes+=f.size
      count+=f.rows.length
      known.add(f.digest)
      next.push(f);report.push(f);added++
    }catch(e){
      if(cancelled())return
      report.push({name:file.name,error:['size','rows'].includes(e.message)?'limit':'cannot'})
    }
  }
  $('modal').onclose=null
  if(added){
    if(example)install(next,false)
    else {files=next;all=Archive.sessions(files);manage();reset()}
  }
  lastReport=report
  showReport(report,added)
}
function change(next,save){
  const zones=['sidebar','projects','list','stream']
  const positions=zones.map(id=>$(id).scrollTop)
  lang=next
  if(save)try{localStorage.setItem(key,lang)}catch{}
  localize();manage();refresh(true)
  zones.forEach((id,i)=>$(id).scrollTop=positions[i])
}
async function init(){
  document.querySelectorAll('[data-i]').forEach(n=>n.append(icon(n.dataset.i)))
  localize()
  $('en').onclick=()=>change('en',true)
  $('zh').onclick=()=>change('zh-CN',true)
  window.addEventListener('storage',e=>{if(e.key===key)change(e.newValue==='zh-CN'?'zh-CN':'en',false)})
  $('query').oninput=()=>refresh()
  $('repo').onchange=$('path').oninput=()=>{project=null;refresh()}
  $('filterReset').onclick=reset
  $('sort').onclick=()=>{reverse=!reverse;refresh()}
  $('close').onclick=closeDialog
  $('help').onclick=()=>modal(t('help'),['instructions','locate','explain','guidance','security','limit'].map(k=>el('p','',t(k))))
  $('import').onclick=()=>$('files').click()
  $('files').onchange=()=>{
    const chosen=[...$('files').files]
    $('files').value=''
    load(chosen)
  }
  $('clear').onclick=()=>confirmAction(t('clear'),t('warning'),()=>install([],false))
  const demo=async()=>install(await examples(),true)
  $('sample').onclick=()=>files.length?confirmAction(t('sample'),t('replace'),demo):demo()
  $('info').onclick=()=>showReport([...files,...lastReport.filter(f=>f.error)])
  $('pickAll').onclick=()=>{
    const rows=pickable(),off=rows.every(r=>selected.has(r.uid))
    for(const r of rows)if(off)selected.delete(r.uid);else selected.set(r.uid,r)
    selection()
  }
  $('review').onclick=()=>review()
  document.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!$('modal').open){
      e.preventDefault();$('query').focus();$('query').select()
    }
  })
  await demo()
}
init()
