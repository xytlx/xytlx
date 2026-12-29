'use strict'
;(()=>{
const $=id=>document.getElementById(id)
const all=q=>Array.from(document.querySelectorAll(q))
const el=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n}
const svg=(tag,attrs={})=>{
  const n=document.createElementNS('http://www.w3.org/2000/svg',tag)
  for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v))
  return n
}
const glyphs={
  shield:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5Z M8 12l3 3 5-6',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  help:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2l-2 2v1m0 3h.01',
  globe:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20',
  upload:'M12 15V3M6 9l6-6 6 6M3 15v5h18v-5',
  download:'M12 3v12M6 9l6 6 6-6M3 15v5h18v-5',
  layers:'m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  cut:'M10 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0m0 9a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M9 10l12 10M9 15l12-11',
  reel:'M3 5h18v14H3ZM7 5v14M17 5v14M3 10h4m-4 4h4m10-4h4m-4 4h4',
  code:'m7 6-5 6 5 6m10-12 5 6-5 6M14 3l-4 18',
  play:'M7 4v16l13-8Z', pause:'M8 5v14m8-14v14',back:'M5 5v14M19 5 9 12l10 7Z',next:'M19 5v14M5 5l10 7-10 7Z',
  left:'M21 12H3m7-7-7 7 7 7',right:'M3 12h18m-7-7 7 7-7 7',
  start:'M6 4v16m13-8H9m5-5-5 5 5 5',end:'M18 4v16M5 12h10m-5-5 5 5-5 5',
  plus:'M12 4v16M4 12h16',close:'m6 6 12 12M6 18 18 6',alert:'M12 3 2 21h20ZM12 9v5m0 3h.1',
  ws:'M3 8h17l-5-5M21 16H4l5 5',rpc:'M3 3h7v7H3ZM14 14h7v7h-7ZM10 6h7v8M6 10v7h8',
  unknown:'M5 12h.1m7 0h.1m7 0h.1'
}
function icon(name){
  const n=svg('svg',{viewBox:'0 0 24 24','aria-hidden':true,class:'icon'})
  n.append(svg('path',{d:glyphs[name]}))
  return n
}
all('[data-i]').forEach(n=>n.replaceWith(icon(n.dataset.i)))
let zh=false
try{zh=localStorage.getItem('jacana.language')==='zh-CN'}catch{}
const t=(a,b)=>zh?b:a
const tr=s=>t(...s.split('|'))
function label(n,text){n.setAttribute('aria-label',text);n.title=text}
function localize(){
  document.documentElement.lang=t('en','zh-CN')
  all('[data-t]').forEach(n=>n.textContent=tr(n.dataset.t))
  all('[data-a]').forEach(n=>label(n,tr(n.dataset.a)))
  document.title='LXStreamJacana · '+t('Session packer','双向接口会话包')
}
let set=example(),sample=true,active=0,index=2,clips=[],joined=null,context=false
let timer=null,toast=0,busy=false
const current=()=>active<0?joined.sessions[0]:set.sessions[active]
const frames=()=>current().frames
const total=()=>frames().at(-1).offsetMs
const fmt=n=>String(+n.toFixed(3))
const duration=n=>fmt(n/1000)+' s'
const pad=n=>String(n).padStart(2,'0')
const flow=d=>({in:t('Inbound','接收'),out:t('Outbound','发出'),unknown:t('Unknown','未知')})[d]
const flags=()=>({reverse:t('Clock reversed','时间倒退'),time:t('Missing time','时间缺失'),fault:t('Error','错误'),flow:t('Unknown flow','方向未知'),masked:t('Masked','已遮盖')})
const unusual=f=>f.flags.some(k=>k!=='masked')
const proto=s=>{
  const r=s.frames[0].record
  return typeof r.protocol==='string'?r.protocol:r.method?'RPC':t('Log','日志')
}
const countFrames=n=>t(n+(n===1?' frame':' frames'),n+' 帧')
function notify(text,error=false){
  clearTimeout(toast)
  $('status').textContent=(error?'⚠ ':'')+text
  toast=setTimeout(()=>$('status').textContent='',4000)
}
const report=e=>Jacana.explain(e,document.documentElement.lang)
function show(id){pause();$('status').textContent='';$(id).showModal()}
function sessionList(){
  $('count').textContent=set.sessions.length
  $('origin').textContent=sample?t('Sample data','示例数据'):t('Imported logs','已导入日志')
  $('demo').hidden=sample
  $('sessions').replaceChildren()
  set.sessions.forEach((s,i)=>{
    const p=proto(s)
    const b=el('button','session')
    const g=el('span',/rpc/i.test(p)?'rpc':'ws')
    g.append(icon(/rpc/i.test(p)?'rpc':'ws'))
    const copy=el('span','sessionText')
    copy.append(el('strong','',s.id),el('small','',p+'  ·  '+countFrames(s.frames.length)))
    b.append(g,copy)
    b.title=s.id
    b.setAttribute('aria-pressed',String(i===active))
    b.onclick=()=>{select(i);$('sessions').children[i].focus({preventScroll:true})}
    $('sessions').append(b)
  })
}
function queue(){
  $('clipCount').textContent=clips.length
  $('hint').hidden=!!clips.length
  $('preview').disabled=!clips.length
  $('preview').setAttribute('aria-pressed',String(active<0))
  $('clips').replaceChildren()
  clips.forEach((clip,i)=>{
    const line=el('li'),remove=el('button','plain'),text=el('span')
    text.append(el('strong','',clip.session),el('small','','#'+clip.from+' – '+clip.to+' · '+countFrames(clip.to-clip.from+1)))
    remove.append(icon('close'))
    label(remove,t('Remove clip ','删除片段 ')+(i+1))
    remove.onclick=()=>{
      clips.splice(i,1)
      joined=clips.length?Jacana.join(set,clips):null
      if(active<0)select(joined?-1:0)
      else queue()
      const target=$('clips').querySelector('button')||$('add')
      target.focus()
    }
    line.append(el('span','ord',pad(i+1)),text,remove)
    $('clips').append(line)
  })
}
function select(i){
  pause()
  active=i
  index=0
  render(true)
}
function render(reset=false){
  localize()
  sessionList()
  queue()
  const a=frames()
  $('title').textContent=active<0?t('Merged preview','合并预览'):current().id
  $('title').title=$('title').textContent
  $('protocol').textContent=active<0?t('Clips','片段'):proto(current())
  $('totals').textContent=countFrames(a.length)+'  ·  '+duration(total())
  $('seek').max=a.length-1
  $('seek').disabled=a.length===1
  for(const key of ['from','to','startHere','endHere','add'])$(key).disabled=active<0
  for(const key of ['from','to'])$(key).max=a.length
  if(reset){$('from').value=1;$('to').value=a.length}
  $('flag').replaceChildren(icon('alert'),String(a.filter(unusual).length))
  $('flag').disabled=!a.some(unusual)
  const masked=a.filter(f=>f.flags.includes('masked')).length
  $('mask').textContent=t('Frames with masking · ','含遮盖标记的帧 · ')+masked
  graph()
  sequence()
  focusFrame(index)
  updatePlay()
}
function graph(){
  const g=$('graph'),w=Math.max(230,g.clientWidth),h=105,d=total()
  g.replaceChildren()
  g.setAttribute('viewBox','0 0 '+w+' '+h)
  g.setAttribute('aria-label',t('Frame size and direction over elapsed seconds','帧大小和方向随时间（秒）的变化'))
  const left=18,right=w-18
  const ticks=w<490?4:6
  for(let j=0;j<=ticks*4;j++){
    const x=left+(right-left)*j/(ticks*4)
    g.append(svg('path',{d:'M'+x+' 21V95',stroke:j%4?'#192438':'#2b3b57','stroke-dasharray':j%4?'2 4':'3 3'}))
    if(j%4===0){
      const n=svg('text',{x,y:13,'text-anchor':j===0?'start':j===ticks*4?'end':'middle',fill:'#a1b5d1'})
      n.textContent=d?Number((d*j/(ticks*4000)).toPrecision(3))+'s':(j===0?'0s':'')
      g.append(n)
    }
  }
  g.append(svg('path',{d:'M'+left+' 57H'+right,stroke:'#405270'}))
  const sizes=frames().map(f=>Math.log2(1+new TextEncoder().encode(JSON.stringify(f.record)).length))
  const largest=Math.max(...sizes)
  const xAt=f=>left+(d?f.offsetMs/d:0)*(right-left)
  frames().forEach((f,i)=>{
    const x=xAt(f)
    const y=57+(f.direction==='out'?-1:f.direction==='in'?1:0)*(4+25*sizes[i]/largest)
    const color=f.direction==='out'?'#56B4E9':f.direction==='in'?'#CC79A7':'#fff'
    const group=svg('g',{class:'mark'})
    const title=svg('title')
    title.textContent='#'+(i+1)+' · '+duration(f.offsetMs)+' · '+flow(f.direction)
    group.append(title,svg('path',{d:'M'+x+' 57V'+y,stroke:color,'stroke-width':2.5}),
      f.direction==='in'?svg('rect',{fill:color,x:x-3,y:y-3,width:6,height:6}):svg('circle',{fill:color,cx:x,cy:y,r:3.3}))
    group.onclick=()=>jump(i)
    g.append(group)
  })
  const marker=svg('g',{id:'cursor','pointer-events':'none'})
  marker.append(svg('path',{d:'M0 20V99',stroke:'#e8f2ff','stroke-width':1.4}),svg('path',{d:'M-5 19H5L0 26Z',fill:'#e8f2ff'}))
  g.append(marker)
  g.onclick=e=>{
    if(e.target.closest('.mark'))return
    const at=(e.clientX-g.getBoundingClientRect().left-left)/(right-left)*d
    let j=0
    frames().forEach((f,i)=>{if(Math.abs(f.offsetMs-at)<Math.abs(frames()[j].offsetMs-at))j=i})
    jump(j)
  }
  marker.setAttribute('transform','translate('+xAt(frames()[index])+',0)')
}
function nameFor(r){
  for(const v of [r.event,r.method,r.type,r.payload?.op,r.payload?.type,r.data?.event,r.message,r.payload,r.data]){
    if(typeof v==='string'&&v.trim())return v.slice(0,150)
  }
  return JSON.stringify(r.payload??r.data??r.body??r).slice(0,150)
}
function sequence(){
  const frag=document.createDocumentFragment()
  frames().forEach((f,i)=>{
    const n=el('button','grid row')
    n.dataset.index=i
    const gap=f.deltaMs===null?'—':fmt(f.deltaMs)
    const msg=el('span','msg '+f.direction)
    const name=nameFor(f.record)
    const flowIcon=icon(f.direction==='in'?'left':f.direction==='out'?'right':'unknown')
    msg.append(flowIcon,el('span','',name))
    if(f.flags.includes('masked'))msg.append(icon('shield'))
    if(unusual(f))msg.append(icon('alert'))
    if(i&&f.cut)n.classList.add('cut')
    n.append(el('span','idx',pad(i+1)),el('span','gap',gap),msg)
    label(n,'#'+(i+1)+' · '+flow(f.direction)+' · '+gap+' ms · '+name+' '+f.flags.map(k=>flags()[k]).join(', '))
    n.tabIndex=-1
    n.onclick=()=>jump(i)
    frag.append(n)
  })
  $('sequence').replaceChildren(frag)
  $('sequence').scrollTop=0
}
function showCode(obj){
  const raw=JSON.stringify(obj,null,2)
  const pre=$('detail')
  pre.replaceChildren()
  if(raw.length>60000)pre.textContent=raw
  else{
    const parts=raw.split(/("(?:[^"\\]|\\.)*"\s*:?|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:e[+-]?\d+)?)/gi)
    for(let i=0;i<parts.length;i++){
      const v=parts[i]
      if(i%2===0)pre.append(v)
      else pre.append(el('span',v.endsWith(':')?'key':v.includes('[REDACTED]')?'secret':v.startsWith('"')?'str':'val',v))
    }
  }
  pre.scrollTop=0
}
function inspect(){
  const f=frames()[index]
  $('number').textContent='#'+pad(index+1)
  const p=$('properties')
  p.replaceChildren()
  function prop(k,v,cls=''){
    const row=el('div')
    row.append(el('span','',k),el('strong',cls,v))
    p.append(row)
  }
  prop(t('Direction','方向'),flow(f.direction),f.direction)
  prop(t('Elapsed','已过时间'),duration(f.offsetMs))
  prop(t('Original gap','原始时差'),f.deltaMs===null?'—':fmt(f.deltaMs)+' ms')
  if(f.flags.length)prop(t('Flags','标记'),f.flags.map(k=>flags()[k]).join(' · '),'marked')
  $('raw').setAttribute('aria-pressed',String(!context))
  $('context').setAttribute('aria-pressed',String(context))
  const {record,...rest}=f
  showCode(context?rest:record)
}
function focusFrame(i){
  index=Math.max(0,Math.min(frames().length-1,i))
  const selected=$('sequence').querySelector('[aria-current]')
  if(selected){selected.removeAttribute('aria-current');selected.tabIndex=-1}
  const row=$('sequence').children[index]
  row.setAttribute('aria-current','true')
  row.tabIndex=0
  const box=$('sequence'),bounds=box.getBoundingClientRect(),r=row.getBoundingClientRect()
  if(r.top<bounds.top||r.bottom>bounds.bottom)box.scrollTop+=r.top-bounds.top-4
  $('seek').value=index
  const f=frames()[index]
  $('clock').textContent=duration(f.offsetMs)+' / '+duration(total())
  $('cursor').setAttribute('transform','translate('+(18+(total()?f.offsetMs/total():0)*($('graph').clientWidth-36))+',0)')
  $('back').disabled=!index
  $('next').disabled=index===frames().length-1
  inspect()
}
function jump(i){pause();focusFrame(i)}
function updatePlay(){
  $('play').replaceChildren(icon(timer===null?'play':'pause'))
  label($('play'),timer===null?t('Play locally','本地回放'):t('Pause','暂停'))
  $('play').disabled=frames().length<2
}
function pause(){
  if(timer!==null)clearTimeout(timer)
  timer=null
  updatePlay()
}
function play(){
  if(timer!==null)return pause()
  if(index>=frames().length-1)focusFrame(0)
  const base=frames()[index].offsetMs,started=performance.now(),speed=parseFloat($('speed').value)
  function tick(){
    const at=base+(performance.now()-started)*speed
    let j=index
    while(j<frames().length-1&&frames()[j+1].offsetMs<=at)j++
    if(j!==index)focusFrame(j)
    if(j>=frames().length-1)return pause()
    timer=setTimeout(tick,Math.max(12,Math.min(60000,(frames()[j+1].offsetMs-at)/speed)))
  }
  tick()
  updatePlay()
}
$('play').onclick=play
$('back').onclick=()=>jump(index-1)
$('next').onclick=()=>jump(index+1)
$('speed').onchange=()=>{if(timer!==null){pause();play()}}
$('seek').oninput=()=>jump(Number($('seek').value))
$('flag').onclick=()=>{
  const a=frames()
  for(let j=1;j<=a.length;j++)if(unusual(a[(index+j)%a.length]))return jump((index+j)%a.length)
}
$('sequence').onkeydown=e=>{
  const diff={ArrowDown:1,ArrowUp:-1,Home:-index,End:frames().length}[e.key]
  if(typeof diff==='number'){
    e.preventDefault()
    jump(index+diff)
    $('sequence').children[index].focus({preventScroll:true})
  }
}
$('raw').onclick=()=>{context=false;inspect()}
$('context').onclick=()=>{context=true;inspect()}
$('startHere').onclick=()=>{$('from').value=index+1}
$('endHere').onclick=()=>{$('to').value=index+1}
$('add').onclick=()=>{
  const c={session:current().id,from:Number($('from').value),to:Number($('to').value)}
  try{
    joined=Jacana.join(set,clips.concat(c))
    clips.push(c)
    queue()
    $('clips').scrollTop=$('clips').scrollHeight
  }catch(e){notify(report(e),true)}
}
$('preview').onclick=()=>select(-1)
$('lang').onclick=()=>{
  zh=!zh
  try{localStorage.setItem('jacana.language',t('en','zh-CN'))}catch{}
  $('status').textContent=''
  render()
}
$('help').onclick=()=>show('guide')
all('[data-close]').forEach(n=>n.onclick=()=>n.closest('dialog').close())
function replace(next,isSample){
  pause()
  set=next;sample=isSample;clips=[];joined=null;active=0;index=isSample?2:0;context=false
  render(true)
}
$('demo').onclick=()=>{
  if(confirm(t('Replace the current sessions and clips with the sample?','用示例替换当前会话和片段？')))replace(example(),true)
}
function filename(){
  $('filename').textContent=$('file').files[0]?.name||t('Choose a JSON or JSONL file','选择 JSON 或 JSONL 文件')
}
$('import').onclick=()=>{
  $('problem').textContent=''
  filename()
  show('importer')
}
$('importer').onclose=()=>{$('paste').value='';$('file').value=''}
$('importer').oncancel=e=>{if(busy)e.preventDefault()}
$('file').onchange=()=>{if($('file').files.length)$('paste').value='';filename()}
$('paste').oninput=()=>{$('file').value='';filename()}
$('load').onclick=async()=>{
  if(busy)return
  busy=true
  const controls=all('#importer button,#importer input,#importer textarea')
  controls.forEach(n=>n.disabled=true)
  $('problem').textContent=t('Reading locally…','正在本地读取…')
  try{
    await new Promise(resolve=>setTimeout(resolve,35))
    const file=$('file').files[0]
    if(file?.size>Jacana.maxBytes)throw {code:'size'}
    const text=file?new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()):$('paste').value
    const next=Jacana.pack(text)
    replace(next,false)
    $('importer').close()
    notify(t('Sessions loaded','会话已载入'))
  }catch(e){
    $('problem').textContent='⚠ '+(e.code?report(e):t('Cannot read file. Use UTF-8.','无法读取文件，请使用 UTF-8。'))
  }finally{busy=false;controls.forEach(n=>n.disabled=false)}
}
$('export').onclick=()=>{
  $('saveAll').querySelector('small').textContent=countFrames(set.sessions.reduce((n,s)=>n+s.frames.length,0))
  $('saveReel').querySelector('small').textContent=countFrames(joined?.sessions[0].frames.length||0)
  $('saveReel').disabled=!joined
  show('exporter')
}
function save(data,name){
  const a=el('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
  a.download='Jacana-'+name+'.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  $('exporter').close()
}
$('saveAll').onclick=()=>save(set,'sessions')
$('saveReel').onclick=()=>save(joined,'clips')
function search(){
  const query=$('query').value.toLowerCase().trim()
  const list=$('actions')
  list.replaceChildren()
  for(const key of ['import','export','play','back','next','flag','from','to','add','preview','raw','context','startHere','endHere','seek','speed','help','lang','demo']){
    const node=$(key)
    const name=node.title||node.innerText||node.closest('label')?.innerText
    if(!name||node.hidden||node.disabled||!name.toLowerCase().includes(query))continue
    const b=el('button','plain',name)
    b.onclick=()=>{$('palette').close();node.focus()}
    list.append(b)
  }
  if(!list.children.length)list.append(el('p','muted',t('No matching action','没有匹配的操作')))
}
$('find').onclick=()=>{$('query').value='';show('palette');search();$('query').focus()}
$('query').oninput=search
$('query').onkeydown=e=>{
  if(e.key==='Enter'){e.preventDefault();$('actions').querySelector('button')?.click()}
}
document.addEventListener('keydown',e=>{
  if(e.altKey&&(e.code==='Slash'||e.key==='/')&&!document.querySelector('dialog[open]')){
    e.preventDefault();$('find').click()
  }
})
render(true)
new ResizeObserver(graph).observe($('graph'))
})()
