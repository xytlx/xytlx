'use strict'
const $=id=>document.getElementById(id)
const icons={
  shield:'M12 3 4 6v5q0 6 8 10 8-4 8-10V6Z M8 12l3 3 5-6',
  globe:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M3 12h18 M12 3q-8 9 0 18 8-9 0-18',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6',
  file:'M6 3h8l5 5v13H6Z M14 3v6h5 M9 13h6 M9 17h5',
  download:'M12 3v12m-5-5 5 5 5-5 M4 15v5h16v-5',
  upload:'M12 15V3m-5 5 5-5 5 5 M4 15v5h16v-5',
  help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M9 9a3 3 0 1 1 5 2q-2 1-2 3 M12 17h.01',
  branch:'M3 9h6v6H3Z M15 3h6v6h-6Z M15 15h6v6h-6Z M9 12h3V6h3m-3 6v6h3',
  inspect:'M13 3H4v17h7 M8 7h6 M8 11h2 M20 14a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M19 17l3 4',
  code:'m7 7-5 5 5 5m10-10 5 5-5 5m-4-13-3 16',
  close:'M6 6l12 12M6 18 18 6',
  check:'m5 12 5 5 9-10',clock:'M12 6v6l4 2 M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
  alert:'M12 3 2 20h20Z M12 9v5m0 3h.01',arrow:'M3 12h17m-5-5 5 5-5 5',
  person:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 20q0-6 8-6t8 6Z'
}
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>'
const escapeText=x=>String(x??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const pref='LXDelegationIbis.language'
let lang='en'
try {if(localStorage.getItem(pref)==='zh-CN')lang='zh-CN'}catch{}
const t=key=>messages[lang][key]??Ibis.label(key,lang)
const sample=[
  {type:'root',id:'T01',agent:'Coordinator',task:'Prepare a field survey report for the estuary.'},
  {type:'delegate',id:'T02',parent:'T01',by:'Coordinator',agent:'Research',task:'Compare shoreline changes across the last three surveys.'},
  {type:'delegate',id:'T03',parent:'T02',by:'Research',agent:'Archive',task:'Locate survey maps for all three seasons.'},
  {type:'delegate',id:'T04',parent:'T03',by:'Archive',agent:'Map review',task:'Confirm the projection on the oldest survey.'},
  {type:'delegate',id:'T05',parent:'T01',by:'Coordinator',agent:'Analysis',task:'Estimate changes in wetland area.'},
  {type:'delegate',id:'T06',parent:'T05',by:'Analysis',agent:'Data check',task:'Validate all area units in the field sheets.'},
  {type:'delegate',id:'T07',parent:'T01',by:'Coordinator',agent:'Editorial',task:'Review the survey report for publication.'},
  {type:'delegate',id:'T08',parent:'T07',by:'Editorial',agent:'Copy edit',task:'Check the site names in the captions.'},
  {type:'return',id:'T03',result:'Located three maps. The earliest projection is unverified.'},
  {type:'return',id:'T06',result:'All areas are in hectares.'},
  {type:'return',id:'T05',result:'Two plots show wetland expansion.'},
  {type:'followup',id:'T02',by:'Coordinator',message:'Note any limits on the comparison.'},
  {type:'return',id:'T02',result:'The north bank shifted inland in two surveys. The earliest map still needs a projection check.'},
  {type:'followup',id:'T08',encrypted:true},
  {type:'return',id:'T07',result:'Draft reviewed. Site names remain open.'},
  {type:'return',id:'T01',result:'Draft ready for review with two open checks.'}
].map(x=>JSON.stringify(x)).join('\n')
let data,raw,isDemo,fileName,selected,tab,page,selectedGap,showSource,group,children,parents
let draft='',noticeKey='',busy=false
const perPage=60
const sourceLines=n=>[...n.assignments,...n.returns,...n.updates].map(x=>x.line).sort((a,b)=>a-b)
function setData(input,name,demo){
  const parsed=Ibis.audit(input)
  data=parsed;isDemo=demo;fileName=name
  raw=input.split(/\r\n?|\n/)
  for(const g of data.gaps)raw[g.line-1]=''
  selected=demo?1:0;page=0;selectedGap=0;tab=data.nodes.length?'tree':'gap'
  $('search').value='';showSource=false
  group=[];parents=[];children=data.nodes.map(()=>[])
  const stack=[]
  data.nodes.forEach((n,i)=>{
    stack[n.depth]=i
    group[i]=stack[0]
    if(n.depth){
      parents[i]=stack[n.depth-1]
      children[parents[i]].push(i)
    }
  })
  render()
  $('rows').scrollTop=0;$('inspector').scrollTop=0
}
function render(){
  document.documentElement.lang=lang
  document.title=t('audit')+' · LXDelegationIbis'
  document.querySelectorAll('[data-t]').forEach(el=>el.textContent=t(el.dataset.t))
  document.querySelectorAll('.close').forEach(el=>el.setAttribute('aria-label',t('close')))
  for(const id of ['lang','draftLang']){
    const span=$(id).querySelector('span')
    span.textContent=lang==='en'?'简体中文':'English'
    span.lang=lang==='en'?'zh-CN':'en'
  }
  $('inspector').setAttribute('aria-label',t(tab==='gap'?'gaps':'detail'))
  $('sample').hidden=!isDemo
  $('filename').textContent=fileName||t('user')
  $('fileName').textContent=draft||t('or')
  $('notice').textContent=noticeKey?t(noticeKey):''
  $('source').placeholder=t('inputHere')
  for(const [id,key] of [['source','source'],['search','search'],['find','actions'],['file','pick']])$(id).setAttribute('aria-label',t(key))
  $('search').placeholder=t('search')
  const s=data.summary
  $('total').textContent='·  '+s.accepted+' '+t('count')
  $('summary').classList.toggle('large',s.total>=100)
  const pct=s.total?Math.round(s.returned*100/s.total):0
  $('summary').innerHTML='<div class="numbers"><div><b>'+s.total+'</b>'+t('total')+'</div><div><b>'+s.levels+'</b>'+t('levels')+'</div></div>'+
    '<div class="coverage" title="'+t('returnRate')+'">'+t('coverage')+'<strong>'+(s.total?pct+'%':'—')+'</strong></div>'+
    '<div class="meter"><div style="width:'+pct+'%"></div></div>'+
    '<div class="legend"><span>'+s.returned+' '+t('returned')+'</span><span>'+s.noReturn+' '+t('noReturn')+'</span></div>'
  drawChart();list();inspect()
}
function toggleLanguage(){
  lang=lang==='en'?'zh-CN':'en'
  try{localStorage.setItem(pref,lang)}catch{}
  render()
}
function choose(i,fromChart){
  selected=i;showSource=false
  if(fromChart){
    $('search').value='';tab='tree';page=Math.floor(i/perPage)
  }
  list();drawChart();inspect()
  const row=$('rows').querySelector('[data-index="'+i+'"]')
  if(fromChart && row)$('rows').scrollTop=Math.max(0,row.offsetTop-55)
  const target=(fromChart?$('chart'):$('rows')).querySelector('[data-index="'+i+'"]')
  target?.focus({preventScroll:true})
  $('inspector').scrollTop=0
  $('announce').textContent=t('focus')+' '+data.nodes[i].id
}
function drawChart(){
  const nodes=data.nodes,el=$('chart')
  if(!nodes.length){el.textContent=t('nothing');return}
  const root=group[selected], members=[]
  let deep=0
  for(let i=root;group[i]===root;i++){
    members.push(i);deep=Math.max(deep,nodes[i].depth)
  }
  const partial=deep>3||members.filter(i=>!children[i].length).length>4
  let shown=members
  if(partial){
    shown=[selected,...children[selected].slice(0,4)]
    if(parents[selected]!=null)shown.unshift(parents[selected])
  }
  const allowed=new Set(shown), slots=new Map()
  let leaves=0
  function place(i,level){
    const kids=children[i].filter(c=>allowed.has(c))
    const ys=kids.map(c=>place(c,level+1))
    const y=kids.length?(ys[0]+ys.at(-1))/2:leaves++
    slots.set(i,{y,level});return y
  }
  place(shown[0],0)
  const cols=Math.max(...[...slots.values()].map(p=>p.level))+1
  const top=partial||members.length!==nodes.length?26:0
  const W=Math.max(el.clientWidth,cols*176),H=el.clientHeight-top
  const gap=W/cols,bw=Math.min(175,gap*.78)
  for(const p of slots.values()){
    p.x=(p.level+.5)*gap
    p.y=top+H*(p.y+.5)/leaves
  }
  let edges='',buttons=''
  const route=new Set()
  for(let i=selected;allowed.has(i);i=parents[i])route.add(i)
  for(const i of shown){
    const n=nodes[i],p=slots.get(i),par=slots.get(parents[i])
    if(par){
      const x=par.x+bw/2-2, end=p.x-bw/2+2, mid=(x+end)/2
      edges+='<path d="M'+x+' '+par.y+' C'+mid+' '+par.y+' '+mid+' '+p.y+' '+end+' '+p.y+'" class="'+(route.has(i)?'active':'')+'"/>'
      edges+='<circle cx="'+(end-3)+'" cy="'+p.y+'" r="3"/>'
    }
    const name=escapeText(n.agent||n.id)
    const state=n.returns.length?'returned':n.flags.includes('noReturn')?'noReturn':'orphan'
    buttons+='<button data-index="'+i+'" aria-pressed="'+(i===selected)+'" class="node '+state+'" style="left:'+p.x+'px;top:'+p.y+'px;width:'+bw+'px" title="'+name+' · '+t(state)+'"><span class="dot">'+icon(state==='returned'?'check':state==='noReturn'?'clock':'alert')+'</span><span class="nodeLabel">'+name+'</span><span class="sr">'+t(state)+'</span></button>'
  }
  el.innerHTML='<div class="drawing" style="width:'+W+'px">'+(top?'<span class="scope">'+(partial?t('part'):t('scope'))+' · '+shown.length+' / '+nodes.length+'</span>':'')+
    '<svg class="paths" aria-hidden="true" width="'+W+'" height="'+(H+top)+'">'+edges+'</svg>'+buttons+'</div>'
  const active=slots.get(selected)
  if(active.x>el.clientWidth+el.scrollLeft-bw/2||active.x<el.scrollLeft+bw/2)el.scrollLeft=active.x-el.clientWidth/2
}
function stateBadge(n){
  const issue=n.flags.find(f=>f!=='noReturn')
  return '<span class="badge '+(issue?'issue':n.returns.length?'ok':'waiting')+'">'+icon(issue?'alert':n.returns.length?'check':'clock')+
    t(issue||(n.returns.length?'returned':'noReturn'))+'</span>'
}
function list(){
  const s=data.summary
  for(const [k,key,count] of [['tree','tree',s.total],['flag','flags',s.flagged],['gap','gaps',s.skipped]]){
    const el=$(k+'Tab')
    el.innerHTML=t(key)+' <small>'+count+'</small>'
    el.setAttribute('aria-pressed',tab===k)
  }
  const gaps=tab==='gap',query=$('search').value.trim().toLowerCase()
  $('search').disabled=gaps
  $('columns').className=gaps?'gapRow':'taskRow'
  $('columns').innerHTML=(gaps?['line','why']:['record','by','status','line']).map(k=>'<span>'+t(k)+'</span>').join('')
  const src=gaps?data.gaps:data.nodes
  const ids=[]
  src.forEach((n,i)=>{
    if(tab==='flag'&&!n.flags.length)return
    if(!gaps && query && ![n.id,...sourceLines(n).map(l=>raw[l-1])].some(x=>x.toLowerCase().includes(query)))return
    ids.push(i)
  })
  const max=Math.ceil(ids.length/perPage)
  page=Math.max(0,Math.min(page,max-1))
  const html=ids.slice(page*perPage,(page+1)*perPage).map(i=>{
    const n=src[i]
    if(gaps)return '<button class="gapRow" data-gap="'+i+'" aria-pressed="'+(i===selectedGap)+'"><code>L'+n.line+'</code><span>'+t(n.reason)+'</span></button>'
    const indent=Math.min(n.depth,4)*17
    return '<button class="taskRow" data-index="'+i+'" aria-pressed="'+(selected===i)+'">'+
      '<span class="rowName" style="padding-left:'+indent+'px">'+(n.depth?'<span class="hook"></span>':'')+
      '<code>'+escapeText(n.id)+'</code><b>'+escapeText(n.agent)+'</b></span><span>'+escapeText(n.by)+'</span><span>'+stateBadge(n)+'</span><code>'+n.line+'</code></button>'
  }).join('')
  $('rows').innerHTML=html||'<p class="empty">'+t(gaps?'none':'emptyList')+'</p>'
  $('pages').innerHTML=max>1?'<button id="prev" '+(page?'':'disabled')+'>'+t('prev')+'</button> '+(page+1)+' / '+max+' <button id="next" '+(page+1<max?'':'disabled')+'>'+t('next')+'</button>':''
}
function inspect(){
  const el=$('inspector'),n=data.nodes[selected]
  const gap=tab==='gap'
  el.setAttribute('aria-label',t(gap?'gaps':'detail'))
  $('raw').hidden=gap||!n
  if(gap){
    const g=data.gaps[selectedGap]
    el.innerHTML=g?'<h3>'+t(g.reason)+' · L'+g.line+'</h3><p>'+t('hidden')+'</p>':'<p>'+t('none')+'</p>'
    return
  }
  if(!n){el.textContent=t('nothing');return}
  $('raw').querySelector('span').textContent=t(showSource?'back':'raw')
  const lines=sourceLines(n)
  let html='<div class="entity"><code>'+escapeText(n.id)+'</code><h3>'+escapeText(n.agent)+'</h3>'+stateBadge(n)+'</div>'
  if(showSource)html+=lines.map(l=>'<h4>'+t('line')+' '+l+'</h4><pre>'+escapeText(raw[l-1])+'</pre>').join('')
  else {
    if(n.flags.some(f=>f!=='noReturn'))html+='<p class="issues">'+n.flags.map(t).join(' · ')+'</p>'
    const item=(key,line,txt,actor='')=>'<div class="item"><h4>'+t(key)+(line?'<code>L'+line+'</code>':'')+'</h4>'+
      (actor?'<small>'+escapeText(actor)+'</small>':'')+'<div class="value">'+escapeText(txt??t('unavailable'))+'</div></div>'
    for(const a of n.assignments){
      html+='<div class="meta"><span>'+t('by')+' <b>'+escapeText(a.by)+'</b></span><span>'+t('parent')+' <b>'+escapeText(a.parent)+'</b></span></div>'
      if(n.assignments.length>1)html+='<b>'+t('agent')+' '+escapeText(a.agent)+'</b>'
      html+=item('task',a.line,a.task)
    }
    for(const u of n.updates)html+=item('updates',u.line,u.message,[u.by,u.agent].filter(Boolean).join(' → '))
    for(const r of n.returns)html+=item('result',r.line,r.result,r.agent)
    if(!n.returns.length)html+=item('result',0,t('noResult'))
  }
  el.innerHTML=html
}
function showImport(){
  $('importBox').showModal();$('source').focus()
}
function notice(key){
  noticeKey=key;$('notice').textContent=key?t(key):''
}
function busyState(on){
  busy=on
  for(const id of ['run','choose','demo','clear','source'])$(id).disabled=on
  $('importBox').setAttribute('aria-busy',on)
}
function clearDraft(){
  $('source').value='';draft='';$('fileName').textContent=t('or');notice('')
}
$('clear').onclick=()=>{if(!$('source').value || confirm(t('askClear')))clearDraft()}
$('load').onclick=showImport
$('demo').onclick=()=>{
  if((!isDemo||$('source').value)&&!confirm(t('askSample')))return
  clearDraft();setData(sample,'estuary-survey.jsonl',true);$('importBox').close()
}
$('choose').onclick=()=>$('file').click()
$('file').onchange=async()=>{
  const f=$('file').files[0];$('file').value=''
  if(!f)return
  if(f.size>2097152)return notice('size')
  if($('source').value && !confirm(t('replace')))return
  busyState(true);notice('loadingFile')
  try{
    const txt=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer())
    $('source').value=txt;draft=f.name;$('fileName').textContent=draft;notice('')
  }catch{notice('badFile')}finally{busyState(false)}
}
$('source').oninput=()=>{draft='';$('fileName').textContent=t('or');notice('')}
$('run').onclick=async()=>{
  if(busy)return
  busyState(true);notice('loading')
  await new Promise(resolve=>setTimeout(resolve,45))
  try{
    if(!$('importBox').open)return
    setData($('source').value,draft,false)
    clearDraft();$('importBox').close();$('announce').textContent=t('finished')
  }catch(e){notice(['empty','size'].includes(e.message)?e.message:'badFile')}
  finally{busyState(false)}
}
$('export').onclick=()=>{
  $('preview').textContent=Ibis.report(data,lang)
  $('reportBox').showModal();$('preview').scrollTop=0
}
function download(json){
  const body=json?JSON.stringify({...data,language:lang,source:isDemo?'sample':'import',labels:Object.fromEntries(Object.keys(Ibis.labels).map(k=>[k,t(k)]))},null,2):$('preview').textContent
  const a=document.createElement('a')
  a.download=(isDemo?'sample-':'')+'delegation-audit.'+(json?'json':'txt')
  a.href=URL.createObjectURL(new Blob([body],{type:json?'application/json':'text/plain;charset=utf-8'}))
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
$('json').onclick=()=>download(true)
$('txt').onclick=()=>download(false)
$('guide').onclick=()=>$('helpBox').showModal()
$('start').onclick=()=>{$('helpBox').close();showImport()}
$('lang').onclick=$('draftLang').onclick=toggleLanguage
$('raw').onclick=()=>{showSource=!showSource;inspect();$('inspector').scrollTop=0}
$('search').oninput=()=>{page=0;list();$('rows').scrollTop=0}
for(const k of ['gap','tree','flag'])$(k+'Tab').onclick=()=>{
  tab=k;page=0;showSource=false;list()
  const first=$('rows').querySelector('[data-index]')
  if(first && !$('rows').querySelector('[aria-pressed=true]')){selected=+first.dataset.index;list();drawChart()}
  inspect();$('rows').scrollTop=0
}
for(const id of ['rows','chart'])$(id).onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.dataset.index!==undefined)choose(+b.dataset.index,id==='chart')
  else if(b.dataset.gap!==undefined){
    selectedGap=+b.dataset.gap;list();inspect()
    $('rows').querySelector('[aria-pressed=true]')?.focus({preventScroll:true})
  }
}
$('pages').onclick=e=>{
  if(e.target.tagName==='BUTTON'){page+=e.target.id==='prev'?-1:1;list();$('rows').scrollTop=0;$('rows').querySelector('button')?.focus()}
}
let previous
function find(){
  const q=$('find').value.toLowerCase()
  const options=['load','export','search','treeTab','flagTab','gapTab','raw','guide','lang'].filter(id=>!$(id).hidden&&!$(id).disabled)
  $('options').innerHTML=options.map(id=>{
    const s=$(id).textContent.trim()||$(id).placeholder
    return s.toLowerCase().includes(q)?'<button data-go="'+id+'">'+escapeText(s)+icon('arrow')+'</button>':''
  }).join('')||'<p>'+t('noAction')+'</p>'
}
$('quick').onclick=()=>{
  previous=document.activeElement;$('find').value='';find();$('finder').showModal();$('find').focus()
}
$('find').oninput=find
$('find').onkeydown=e=>{
  if(e.key==='Enter'){e.preventDefault();$('options').querySelector('button')?.click()}
}
$('options').onclick=e=>{
  const b=e.target.closest('button')
  if(b){$('finder').close();$(b.dataset.go).focus()}
}
document.addEventListener('keydown',e=>{
  if(e.altKey && (e.code==='Slash'||e.key==='/') && !document.querySelector('dialog[open]')){
    e.preventDefault();$('quick').click()
  }else if(e.key==='Escape'&&$('finder').open){e.preventDefault();$('finder').close();previous?.focus()}
})
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close())
document.querySelectorAll('.close').forEach(b=>b.innerHTML=icon('close'))
document.querySelectorAll('[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon))
setData(sample,'estuary-survey.jsonl',true)
new ResizeObserver(drawChart).observe($('chart'))
