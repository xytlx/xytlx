'use strict'
const $=id=>document.getElementById(id)
const paths={
  folder:'M3 18V5h7l2 3h9v3M3 19l3-8h16l-3 8Z',
  plus:'M12 5v14M5 12h14', sample:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 17h.01',
  shield:'M12 3 4 6v5c0 5 4 8 8 10 4-2 8-5 8-10V6ZM8 12l3 3 5-6',
  jump:'M5 5h5v12h9m-5-5 5 5-5 5',download:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
  trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7',
  close:'M6 6l12 12M6 18 18 6',right:'m9 5 7 7-7 7',left:'m15 5-7 7 7 7',
  error:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M8.5 8.5l7 7m-7 0 7-7',
  warning:'M12 3 2 21h20ZM12 10v4m0 3h.01',
  play:'M6 4v16l14-8Z',pause:'M8 5v14m8-14v14',
  follow:'M4 19h16M6 10l6 5 6-5M6 4l6 5 6-5',
  job:'M12 3 3 8l9 5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5',
  all:'M3 4h7v7H3zM14 4h7v7h-7zM3 15h7v6H3zM14 15h7v6h-7z',
  step:'m6 6 6 6-6 6m7-12 6 6-6 6',group:'M4 6h16M4 6v12h6',end:'M4 6v12h16',
  file:'M5 3h9l5 5v13H5ZM14 3v6h5M9 13h6m-6 4h4',
  info:'M6 12h12'
}
const KEY='LXActionAsphodel.lang'
let lang='en'
try {if(localStorage.getItem(KEY)==='zh-CN') lang='zh-CN'} catch {}
const t=(k,n)=>messages[lang][k].replace('{n}',String(n))
function el(tag,cls='',text=''){
  const node=document.createElement(tag)
  node.className=cls
  node.textContent=text
  return node
}
function icon(k){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  for(const [name,value] of Object.entries({viewBox:'0 0 24 24','aria-hidden':'true',fill:'none',stroke:'currentColor','stroke-width':1.85,'stroke-linejoin':'round','stroke-linecap':'round'})) svg.setAttribute(name,value)
  const p=document.createElementNS(svg.namespaceURI,'path')
  p.setAttribute('d',paths[k])
  svg.append(p)
  return svg
}
function label(node,str){node.title=str; node.setAttribute('aria-label',str)}
function press(node,b){node.setAttribute('aria-pressed',String(b))}
const issue=e=>e.level==='error'||e.level==='warning'
const hm=e=>e.time.match(/\d\d:\d\d:\d\d(?:\.\d{1,3})?/)?.[0]||'—'
let raw=[],state,source='',demo=true,size=0,visible=[],filtered=[],issues=[],chosen=null
let timer,mode='replay',follow=true,unread=0,job=null,step=null,notice='ready',count=0,busy=false
const ROW=30
const log=$('log')
const rows=$('rows')
const limit=4194304
function status(key,n){
  notice=key; count=n
  $('notice').textContent=t(key,n)
  $('notice').classList.toggle('bad',key==='invalid')
}
function translate(){
  document.documentElement.lang=lang
  document.title='LXActionAsphodel · '+t('stream')
  press($('zh'),lang==='zh-CN');press($('en'),lang==='en')
  for(const n of document.querySelectorAll('[data-t]')){
    n.replaceChildren(t(n.dataset.t))
    if(n.dataset.icon)n.prepend(icon(n.dataset.icon))
  }
  for(const n of document.querySelectorAll('[data-label]')){
    label(n,t(n.dataset.label))
    if(n.dataset.icon)n.replaceChildren(icon(n.dataset.icon))
  }
  $('search').placeholder=t('search')
  $('hint').textContent=t(demo?'hintsample':'hint')
  status(notice,count)
  render()
}
function showTree(){
  const tree=$('tree'), oldTop=tree.scrollTop
  const map=new Map()
  for(const e of visible){
    if(!map.has(e.job))map.set(e.job,{steps:new Map(),n:0})
    const g=map.get(e.job)
    g.n++
    if(e.step){
      if(!g.steps.has(e.step))g.steps.set(e.step,{n:0})
      const item=g.steps.get(e.step)
      item.n++
      if(issue(e)&&item.flag!=='error')item.flag=e.level
    }
  }
  $('jobcount').textContent=map.size
  const src=$('source')
  src.replaceChildren(icon('file'),el('span','',demo?'sample.log':source||t(raw.length||state?.tail?'pasted':'empty')))
  if(demo)src.append(el('b','',t('demo')))
  if(!source&&!demo&&!raw.length&&!state?.tail)src.replaceChildren(el('span','','—'))
  src.title=source
  const fragment=document.createDocumentFragment()
  function item(type,name,j,s,n,flag){
    const b=el('button',type)
    if(type!=='child')b.append(icon(type))
    b.append(el('span','',name))
    label(b,name+' · '+t('lines',n)+(flag?' · '+t(flag):''))
    if(flag){
      const mark=el('span','flag '+flag)
      mark.append(icon(flag))
      b.append(mark)
    } else b.append(el('span','count',n))
    press(b,j===job&&s===step)
    b.onclick=()=>{
      job=j;step=s;chosen=null
      status(state.tail?'partial':demo?'ready':'loaded',state.tail.length)
      $('search').value='';$('level').value=''
      render('top')
      tree.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})
    }
    return b
  }
  fragment.append(item('all',t('all'),null,null,visible.length))
  for(const [j,g] of map){
    const box=el('div')
    box.append(item('job',j||t('unassigned'),j,null,g.n))
    for(const [s,v] of g.steps)box.append(item('child',s,j,s,v.n,v.flag))
    fragment.append(box)
  }
  tree.replaceChildren(fragment)
  tree.scrollTop=oldTop
}
function density(){
  const d=$('density'),n=visible.length
  const bins=Math.min(n,Math.max(1,Math.floor(d.clientWidth/25)))
  const items=document.createDocumentFragment()
  for(let b=0;b<bins;b++){
    const lo=Math.floor(b*n/bins), hi=Math.floor((b+1)*n/bins)
    const range=visible.slice(lo,hi)
    const problems=range.filter(issue)
    const target=problems.find(e=>e.level==='error')||problems[0]||range[0]
    const str=t('range',lo+1===hi?hi:(lo+1)+'–'+hi)+' · '+t('errors')+' '+problems.filter(e=>e.level==='error').length+' · '+t('warnings')+' '+problems.filter(e=>e.level==='warning').length
    const bt=el('button',issue(target)?target.level:'')
    label(bt,str)
    if(chosen&&chosen.line>lo&&chosen.line<=hi)bt.classList.add('active')
    const bar=el('i')
    const mean=range.reduce((sum,e)=>sum+e.text.length,0)/range.length
    bar.style.height=(problems.length?70+30*problems.length/range.length:Math.min(62,10+mean))+'%'
    bt.append(bar)
    bt.onmouseenter=bt.onfocus=()=>$('hover').textContent=str
    bt.onmouseleave=bt.onblur=()=>$('hover').textContent=t('start')
    bt.onclick=()=>pick(target,true)
    bt.tabIndex=bt.classList.contains('active')||(!chosen&&!b)?0:-1
    bt.onkeydown=e=>{
      if(!['ArrowRight','ArrowLeft'].includes(e.key))return
      e.preventDefault()
      const next=e.key==='ArrowRight'?bt.nextElementSibling:bt.previousElementSibling
      if(next){bt.tabIndex=-1; next.tabIndex=0;next.focus()}
    }
    items.append(bt)
  }
  d.replaceChildren(items)
  $('hover').textContent=t('start')
  const ticks=Math.min(n,Math.max(2,Math.floor(d.clientWidth/165)))
  $('ruler').replaceChildren(...Array.from({length:ticks},(_,i)=>{
    const e=visible[Math.round((n-1)*i/Math.max(1,ticks-1))]
    return el('span','','#'+e.line)
  }))
}
function showRows(){
  rows.style.height=ROW*filtered.length+'px'
  const start=Math.max(0,Math.floor(log.scrollTop/ROW)-5)
  const end=Math.min(filtered.length,start+Math.ceil(log.clientHeight/ROW)+12)
  const frag=document.createDocumentFragment()
  for(let i=start;i<end;i++){
    const e=filtered[i],b=el('button','entry grid '+e.level)
    b.tabIndex=-1
    b.style.top=i*ROW+'px'
    const kind=el('span','',t(e.level))
    kind.prepend(icon(e.level))
    b.append(el('span','',e.line),el('span','',hm(e)),kind,el('span','',e.text|| (e.level==='end'?e.group:e.raw)))
    press(b,e===chosen)
    b.title=e.raw
    b.onclick=()=>pick(e)
    frag.append(b)
  }
  rows.replaceChildren(frag)
}
function around(){
  return visible.slice(Math.max(0,chosen.line-3),chosen.line+2)
}
function detail(){
  $('detail').hidden=!chosen
  if(!chosen)return
  $('ref').textContent='#'+chosen.line
  $('severity').textContent=t(chosen.level)
  $('severity').className=chosen.level
  $('prev').disabled=!issues.some(e=>e.line<chosen.line)
  $('next').disabled=!issues.some(e=>e.line>chosen.line)
  $('scope').textContent=[t('job')+'   '+(chosen.job||'—'),t('step')+'  '+(chosen.step||'—'),chosen.group?t('group')+' '+chosen.group:'',chosen.time].filter(Boolean).join('\n')
  $('excerpt').replaceChildren(...around().map(e=>{
    const row=el('div',e===chosen?'active':'')
    row.append(el('b','',e.line),el('span','',e.raw.replace(e.time,'').trimStart()))
    return row
  }))
}
function filtersOff(){
  job=step=null
  $('search').value=$('level').value=''
}
function pick(e,global=false){
  if(!e)return
  if(global)filtersOff()
  chosen=e
  follow=false
  render('selected')
  document.querySelector('.dbody').scrollTop=0
  log.focus({preventScroll:true})
}
function controls(){
  const play=$('play')
  play.replaceChildren(icon(mode==='pause'?'pause':'play'),t(mode))
  play.dataset.mode=mode
  play.disabled=!raw.length || busy
  const f=$('follow')
  f.replaceChildren(icon('follow'),t(follow?'following':'follow'))
  press(f,follow)
  f.title=t(follow?'pauseFollow':'follow')
  $('unread').hidden=!unread||follow
  $('unread').replaceChildren(icon('follow'),t('unread',unread))
  $('table').disabled=$('clear').disabled=!raw.length&&!state?.tail
  $('first').disabled=!issues.length
  for(const type of ['error','warning']){
    const n=issues.filter(e=>e.level===type).length
    const b=$(type+'s')
    b.replaceChildren(icon(type),n+' '+t(type+'s'))
    b.disabled=!n
  }
  $('total').textContent=t('lines',visible.length)
  $('position').textContent=t('shown',filtered.length)
}
function render(where){
  const q=$('search').value.toLowerCase(),level=$('level').value
  filtered=visible.filter(e=>(job===null||e.job===job)&&(step===null||e.step===step)&&
    (!level||(level==='issues'?issue(e):level===e.level))&&(!q||e.raw.toLowerCase().includes(q)))
  issues=visible.filter(issue)
  $('empty').hidden=!!filtered.length
  $('empty').textContent=t(visible.length?'noMatch':state?.tail?'pending':'empty')
  showTree();controls();density();detail()
  rows.style.height=ROW*filtered.length+'px'
  if(where==='top') log.scrollTop=0
  if(where==='end')log.scrollTop=log.scrollHeight
  if(where==='selected')log.scrollTop=(filtered.indexOf(chosen)-Math.floor(log.clientHeight/ROW/2))*ROW
  showRows()
}

function stop(){
  clearTimeout(timer)
  mode='replay'
}
function replace(data,name='',sample=false){
  const parsed=Segment.feed(data,undefined,true,40000)
  if(parsed.events.length>40000)throw RangeError()
  stop()
  state=parsed.state
  raw=parsed.events; visible=raw
  size=data.length;source=name;demo=sample
  chosen=null;follow=true;unread=0
  filtersOff()
  status(demo?'ready':raw.length?'loaded':'empty')
  render('top')
}
function guard(fn){
  if(demo||(!raw.length&&!state?.tail))return fn()
  $('confirm').onclick=()=>{
    $('guard').close()
    fn()
  }
  $('guard').showModal()
}
function incoming(k){
  if(!follow)unread+=k
  render(follow?'end':undefined)
}
function tick(){
  const remain=raw.length-visible.length
  if(!remain){
    stop()
    status(state.tail?'partial':'done',state.tail.length)
    controls()
    return
  }
  const k=Math.min(remain,Number($('speed').value))
  visible=raw.slice(0,visible.length+k)
  status('playing',visible.length+' / '+raw.length)
  incoming(k)
  timer=setTimeout(tick,250)
}
function save(filename,body,type){
  const url=URL.createObjectURL(new Blob([body],{type}))
  const a=el('a')
  a.href=url;a.download=filename
  a.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
  status('exported')
}
function bind(){
  $('en').onclick=$('zh').onclick=e=>{
    lang=e.currentTarget.id==='zh'?'zh-CN':'en'
    try{localStorage.setItem(KEY,lang)}catch{}
    translate()
  }
  $('help').onclick=()=>$('guide').showModal()
  for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close()
  $('open').onclick=()=>$('file').click()
  $('file').onchange=async()=>{
    const file=$('file').files[0]
    if(!file)return
    $('file').value=''
    busy=true;status('reading')
    for(const key of ['open','append','sample','clear','play'])$(key).disabled=true
    if(mode==='pause'){clearTimeout(timer);mode='resume'}
    try{
      if(file.size>limit||!file.size)throw RangeError()
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
      if(!text||Segment.feed(text,undefined,true,40000).events.length>40000)throw RangeError()
      status(demo?'ready':raw.length?'loaded':'empty')
      guard(()=>replace(text,file.name))
    }catch{status('invalid')}
    finally{
      busy=false
      for(const key of ['open','append','sample'])$(key).disabled=false
      controls()
    }
  }
  $('sample').onclick=()=>guard(()=>replace(example,'',true))
  $('clear').onclick=()=>guard(()=>replace(''))
  $('append').onclick=()=>{
    $('hint').textContent=t(demo?'hintsample':'hint')
    $('pasteError').textContent=''
    $('entry').showModal()
    $('paste').focus()
  }
  $('apply').onclick=()=>{
    const text=$('paste').value,finish=!$('fragment').checked
    if(!text&&!(state?.tail&&finish)){
      $('pasteError').textContent=t('blank')
      return
    }
    try{
      const units=(demo?0:size)+text.length
      if(units>limit)throw RangeError()
      const result=Segment.feed(text,demo?undefined:state,finish,40000-(demo?0:raw.length))
      if((demo?0:raw.length)+result.events.length>40000)throw RangeError()
      if(demo)replace('')
      const k=result.events.length
      size=units;state=result.state
      raw=raw.concat(result.events)
      if(mode==='replay')visible=raw
      status(state.tail?'partial':'added',state.tail?state.tail.length:k)
      incoming(mode==='replay'?k:0)
      $('paste').value=''
      $('fragment').checked=false
      $('entry').close()
    } catch {$('pasteError').textContent=t('invalid')}
  }
  $('first').onclick=()=>pick(issues[0],true)
  for(const k of ['warning','error'])$(k+'s').onclick=()=>pick(issues.find(e=>e.level===k),true)
  $('next').onclick=()=>pick(issues.find(e=>e.line>chosen.line),true)
  $('prev').onclick=()=>pick(issues.findLast(e=>e.line<chosen.line),true)
  $('dismiss').onclick=()=>{chosen=null;render();log.focus({preventScroll:true})}
  $('level').onchange=$('search').oninput=()=>{chosen=null;render('top')}
  $('play').onclick=()=>{
    if(mode==='pause'){
      clearTimeout(timer);mode='resume';status('paused');controls()
      return
    }
    if(mode==='replay'){
      chosen=null;follow=true;unread=0;filtersOff();visible=[]
    }
    mode='pause';tick()
  }
  $('follow').onclick=()=>{
    follow=!follow
    if(follow){
      unread=0;chosen=null;render('end')
    }else controls()
  }
  $('unread').onclick=()=>{filtersOff();$('follow').click()}
  $('table').onclick=()=>save('build-events.json',Segment.wire({
    source:demo?'sample.log':source||t('pasted'),sample:demo,events:raw,partial:state.tail
  })+'\n','application/json')
  $('save').onclick=()=>{
    const lines=[
      'LXActionAsphodel · '+t('context')+(demo?' · '+t('demo'):''),
      t('line')+' '+chosen.line+' · '+t(chosen.level),
      $('scope').textContent.split('\n').map(s=>Segment.wire(s).slice(1,-1)).join('\n'),'',
      ...around().map(e=>(e===chosen?'> ':'  ')+e.line+'  '+Segment.wire(e.raw))
    ]
    save('context-'+chosen.line+'.txt',lines.join('\n')+'\n','text/plain')
  }
  log.addEventListener('scroll',showRows)
  log.addEventListener('wheel',e=>{
    if(e.deltaY<0&&follow){follow=false;controls()}
  },{passive:true})
  log.onkeydown=e=>{
    if(['ArrowDown','ArrowUp'].includes(e.key)){
      e.preventDefault()
      const i=chosen?filtered.indexOf(chosen)+(e.key==='ArrowDown'?1:-1):Math.floor(log.scrollTop/ROW)
      pick(filtered[i])
    }
  }
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!document.querySelector('dialog[open]')&&chosen)$('dismiss').click()
  })
  new ResizeObserver(()=>{density();showRows()}).observe(log)
}
document.querySelector('.search').prepend(icon('search'))
bind()
replace(example,'',true)
translate()
