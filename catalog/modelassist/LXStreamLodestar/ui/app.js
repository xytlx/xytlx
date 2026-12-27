'use strict'
const $=id=>document.getElementById(id)
const key='LXStreamLodestar.lang'
let zh=false, result, source='', filename='', sample='', choice=0, diagnostic=false, raw=false
let selected=0, offset=0, pending, toastTimer, errorKey='', alertKey='', busy=false
const batch=40
try { zh=localStorage.getItem(key)==='zh-CN' } catch {}
const t=k=>labels[k][zh?1:0]
const el=(tag,text,cls)=>{
  const e=document.createElement(tag)
  e.textContent=text
  if(cls)e.className=cls
  return e
}
function icon(k) {
  const box=document.createElementNS('http://www.w3.org/2000/svg','svg')
  box.setAttribute('viewBox','0 0 24 24')
  box.setAttribute('class','icon')
  box.setAttribute('aria-hidden','true')
  const path=document.createElementNS(box.namespaceURI,'path')
  path.setAttribute('d',icons[k])
  box.append(path)
  return box
}
function pressed(id,on){$(id).setAttribute('aria-pressed',String(on))}
function named(e,label){e.setAttribute('aria-label',label);e.title=label}
function announce(msg){
  clearTimeout(toastTimer)
  $('toast').textContent=msg
  toastTimer=setTimeout(()=>$('toast').textContent='',3200)
}
function language(next,remember=true){
  const pos=[$('log').scrollTop,$('page').scrollTop,$('page').scrollLeft]
  zh=next
  const code=zh?'zh-CN':'en'
  if(remember)try{localStorage.setItem(key,code)}catch{}
  document.documentElement.lang=code
  document.title='LXStreamLodestar · '+t('title')
  for(const e of document.querySelectorAll('[data-t]'))e.textContent=t(e.dataset.t)
  for(const e of document.querySelectorAll('[data-aria]'))named(e,t(e.dataset.aria))
  for(const e of document.querySelectorAll('[data-icon]')){
    if(!e.querySelector('svg'))e.prepend(icon(e.dataset.icon))
  }
  $('zhDialog').textContent=zh?'English':'简体中文'
  pressed('zh',zh)
  pressed('en',!zh)
  $('error').textContent=errorKey?t(errorKey):''
  $('alert').textContent=alertKey?t(alertKey):''
  $('toast').textContent=''
  if(result){
    render()
    $('log').scrollTop=pos[0]
    $('page').scrollTop=pos[1]
    $('page').scrollLeft=pos[2]
  }
}
const id=n=>'#'+String(n).padStart(2,'0')
const line=e=>t('line')+' '+e.line+(e.last>e.line?'–'+e.last:'')
const list=()=>diagnostic?result.issues:result.events
const current=()=>result.tracks[choice]
const endPage=()=>Math.floor(Math.max(list().length-1,0)/batch)*batch
const isCut=()=>['interrupted','truncated'].includes(result.status)
const showSource=(v)=>{
  raw=v
  renderText()
  if(!selected)$('page').scrollTop=0
}
function signal(){
  if(!result)return
  const {events,issues,status}=result
  const max= Math.max(1,...events.map(e=>e.characters))
  const focus=issues.find(x=>['invalid_json','stream_error','limit','sequence_gap','block_gap','choice_gap'].includes(x.code))||issues[0]
  const n=isCut()?result.boundaryEvent:(focus?.event||result.boundaryEvent)
  const e=events[n-1]
  const w=Math.max(265,Math.floor($('chart').getBoundingClientRect().width/(parseFloat(getComputedStyle(document.documentElement).zoom)||1)))
  const end=w-(w>640?184:104)
  const bins=Math.min(events.length,Math.floor(end/5))
  const step=(end-12)/bins
  const x=i=>6+(i-.5)*step
  const boundary=Math.min(end,x(n*bins/events.length+.5))
  const color=status==='ended'?'#76edcf':'#ffad85'
  // Numeric geometry only. All capture-derived strings are inserted via textContent.
  let svg='<svg aria-hidden="true" width="100%" height="136" viewBox="0 0 '+w+' 136" preserveAspectRatio="none">'
  svg+='<defs><linearGradient id="bar" x2="0" y2="1"><stop stop-color="#87ffdc"/><stop offset=".52" stop-color="#50e8c3"/><stop offset="1" stop-color="#40bea9"/></linearGradient><pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M0 7L7 0" stroke="'+color+'" stroke-opacity=".13"/></pattern></defs>'
  for(let y=12;y<114;y+=24)svg+='<path d="M0 '+y+'H'+end+'" class="grid"/>'
  const ticks=Math.min(events.length,Math.max(2,Math.floor(end/83)))
  for(let j=0;j<ticks;j++){
    const i=1+Math.round(j*(events.length-1)/Math.max(1,ticks-1))
    const a=x((i-.5)*bins/events.length+.5)
    svg+='<path d="M'+a+' 6v106" class="grid"/><text x="'+a+'" y="130" text-anchor="'+(j===0?'start':j===ticks-1?'end':'middle')+'">'+id(i)+'</text>'
  }
  svg+='<path d="M0 60H'+end+'" stroke="#508b93"/>'
  for(let b=0;b<bins;b++){
    const group=events.slice(Math.floor(b*events.length/bins),Math.floor((b+1)*events.length/bins))
    const h=Math.max(2,96*Math.max(...group.map(item=>item.characters))/max)
    const width=Math.min(9,step*.64)
    const hot=selected && group.some(item=>item.number===selected)
    const issue=group.some(item=>item.number===n) && focus
    svg+='<rect x="'+(x(b+1)-width/2)+'" y="'+(60-h/2)+'" width="'+width+'" height="'+h+'" rx="'+Math.min(4,width/2)+'" fill="'+(hot?'white':issue?color:'url(#bar)')+'"/>'
  }
  if(isCut())svg+='<rect x="'+end+'" y="5" width="'+(w-end)+'" height="108" fill="url(#hatch)"/>'
  svg+='<path d="M'+boundary+' 4v110" stroke="'+color+'" stroke-width="1.5" stroke-dasharray="4 3"/><circle cx="'+boundary+'" cy="60" r="5" fill="'+color+'" stroke="#181d38" stroke-width="2"/>'
  svg+='</svg>'
  const chart=$('chart')
  chart.innerHTML=svg
  const jump=el('button','')
  jump.className='pin'
  jump.style.color=color
  jump.style.width=(w-end-8)+'px'
  jump.append(el('span',t(result.termination==='unconfirmed'?'observedTo':isCut()?'stopAt':focus?'gapAt':'endAt')+' '+id(n)),el('small',line(e)))
  named(jump,t('jump')+' · '+line(e))
  jump.onclick=()=>inspect(n)
  chart.append(jump)
  $('scale').textContent=t(bins<events.length?'binned':'axis')
}
function renderText(){
  const tr=current()
  const {events,issues}=result
  pressed('textTab',!raw)
  pressed('sourceTab',raw)
  $('bodyText').hidden=raw
  $('sourceText').hidden=!raw
  $('boundary').hidden=raw || !tr.text || !isCut()
  $('noText').hidden=raw || !!tr.text
  $('copy').disabled=$('save').disabled=!tr.text
  $('choice').hidden=raw || result.tracks.length<2
  $('fileName').textContent=filename||(sample?t('sampleFile'):t('pasted'))
  $('size').textContent=raw?result.format:tr.characters+' '+t('chars')
  named($('page'),t(raw?'source':'body'))
  $('bodyText').replaceChildren()
  $('sourceText').replaceChildren()
  if(raw){
    const e=events[selected-1]
    if(!e)$('sourceText').textContent=source
    else {
      const lines=source.split(/\r\n?|\n/)
      const before=lines.slice(0,e.line-1).join('\n')
      $('sourceText').append(before?before+'\n':'',el('mark',lines.slice(e.line-1,e.last).join('\n')),'\n'+lines.slice(e.last).join('\n'))
    }
  }else{
    const gaps=issues.filter(x=>['sequence_gap','invalid_json','block_gap','stream_error','invalid_field','unknown'].includes(x.code)).map(x=>x.event).sort((a,b)=>a-b)
    let g=0
    const fragment=document.createDocumentFragment()
    for(const p of tr.pieces){
      if(g<gaps.length && gaps[g]<=p.event){
        const gap=el('button',t('gap')+' · '+id(gaps[g]),'gap')
        const number=gaps[g]
        gap.onclick=()=>inspect(number)
        fragment.append(gap)
        while(g<gaps.length && gaps[g]<=p.event)g++
      }
      const s=el(selected===p.event?'mark':'span',p.text)
      s.title=id(p.event)+' · '+t('line')+' '+p.line+' · '+(p.start+1)+'–'+p.end
      fragment.append(s)
    }
    $('bodyText').append(fragment)
    $('boundary').textContent=t('lastAt')+' · '+tr.characters
  }
  const last=tr.pieces.at(-1)
  $('last').textContent=t('last')+'  '+(last?id(last.event)+' · '+t('line')+' '+last.line:'—')
  $('finish').textContent=t('finish')+'  '+(tr.finish||'—')
  const mark=$('page').querySelector('mark')
  if(mark)$('page').scrollTop=mark.offsetTop-$('page').clientHeight/2
}
function inspect(number){
  selected=number
  raw=true
  const event=result.events[number-1]
  const i=result.tracks.findIndex(x=>event.choices?.includes(x.index))
  if(i>=0 && !event.choices?.includes(current().index))choice=i
  if(!diagnostic)offset=Math.floor((number-1)/batch)*batch
  render()
  const active=$('log').querySelector('[aria-pressed=true]')
  if(active)$('log').scrollTop=active.offsetTop-$('log').clientHeight/2
  $('page').focus({preventScroll:true})
}
function renderLog(){
  const log=$('log'), data=list(), cols=$('columns')
  log.replaceChildren()
  named(log,t(diagnostic?'diagnostics':'timeline'))
  cols.classList.toggle('diag',diagnostic)
  cols.replaceChildren(...(diagnostic?['location','finding']:['event','kind','piece','line']).map(k=>el('span',t(k))))
  if(!data.length)log.append(el('p',t('notice'),'notice'))
  const preview=new Map()
  for(const tr of result.tracks)for(const p of tr.pieces){
    const old=preview.get(p.event)
    if(!old || tr===current())preview.set(p.event,(result.tracks.length>1?'['+tr.index+'] ':'')+p.text.slice(0,100))
  }
  for(const item of data.slice(offset,offset+batch)){
    const e=diagnostic?result.events[item.event-1]:item
    const b=el('button','',diagnostic?'event diag':'event')
    b.setAttribute('aria-pressed',String(e.number===selected))
    b.onclick=()=>inspect(e.number)
    const hasIssue=result.issues.some(x=>x.event===e.number)
    if(hasIssue)b.classList.add('flag')
    if(diagnostic){
      const loc=el('span',id(e.number))
      loc.append(el('small',line(e)))
      b.append(loc,el('span',t(item.code)+(item.detail?' · '+item.detail.replace(/^(\d+)–\1$/,'$1'):'')))
    } else {
      const desc=el('span',t(e.kind),'type')
      const fragment=el('span',preview.get(e.number)||'—','excerpt')
      const num=el('span',id(e.number),'num')
      b.append(num,desc,fragment,el('span',String(e.line),'ln'))
    }
    b.title=[t('jump'),id(e.number),line(e),e.characters+' '+t('chars')].join(' · ')
    log.append(b)
  }
  $('prev').disabled=offset===0
  $('next').disabled=offset+batch>=data.length
  $('range').textContent=data.length?(offset+1)+'–'+Math.min(offset+batch,data.length)+' / '+data.length:'0 / 0'
  $('toEnd').disabled=!data.length
}
function render(){
  $('workspace').hidden=!result
  $('empty').hidden=!!result
  $('reset').disabled=!result
  $('sample').value=sample
  if(!result)return
  const {events,tracks,format,protocol,marker,status,issues}=result
  $('identity').textContent=(protocol==='chat'?'Chat Completions':'Claude Messages')+'   /   '+format
  $('status').className=status
  $('status').replaceChildren(icon(status==='ended'?'check':'warn'),t(result.termination==='unconfirmed'?'unconfirmed':status))
  $('count').textContent=events.length+' '+t('events')
  $('parts').textContent=tracks.reduce((a,b)=>a+b.pieces.length,0)+' '+t('pieces')
  $('end').textContent=t('marker')+'  ·  '+(marker||(format==='JSONL' && protocol==='chat' && tracks.every(v=>v.finish)?t('reasons'):t('absent')))
  $('choice').replaceChildren(...tracks.map((v,i)=>new Option(t('choice')+' '+v.index,String(i))))
  $('choice').value=String(choice)
  $('diagnostics').replaceChildren(t('diagnostics'),el('span',String(issues.length),'badge'))
  pressed('timeline',!diagnostic)
  pressed('diagnostics',diagnostic)
  signal()
  renderText()
  renderLog()
}
function install(next,str='',file='',demo=''){
  result=next
  source=str
  filename=file
  sample=demo
  choice=selected=0
  diagnostic=raw=false
  errorKey=alertKey=''
  $('alert').textContent=$('error').textContent=$('data').value=''
  offset=result?endPage():0
  render()
  $('page').scrollTop=0
  $('log').scrollTop=$('log').scrollHeight
}
function protect(action){
  if(result && !sample){
    pending=action
    $('guard').showModal()
  }else action()
}
function demo(name){
  $('sample').value=sample
  const str=example(name)
  protect(()=>install(StreamRecovery.recover(str),str,'',name))
}
function save(text,type,name){
  const a=el('a','')
  const url=URL.createObjectURL(new Blob([text],{type}))
  a.href=url
  a.download=name
  a.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}
async function load(file){
  if(busy)return
  busy=true
  const fromDialog=!file
  $('busy').hidden=false
  $('recover').disabled=true
  $('recover').textContent=t('working')
  $('alert').textContent=$('error').textContent=''
  $('workspace').inert=true
  document.querySelector('.toolbar').inert=true
  try{
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    if(file && file.size>StreamRecovery.maxBytes)throw Error('size')
    const {text:data,report}=file?StreamRecovery.recoverBytes(await file.arrayBuffer()):
      {text:$('data').value,report:StreamRecovery.recover($('data').value)}
    if(fromDialog && !$('entry').open)return
    if(fromDialog)$('entry').close()
    protect(()=>install(report,data,file?.name))
  }catch(err){
    const code=err.message==='input'?(file?'unsupported':'inputError'):Object.hasOwn(labels,err.message)?err.message:'encoding'
    if(fromDialog){
      errorKey=code
      $('error').textContent=t(code)
      $('data').focus()
    }else{
      alertKey=code
      $('alert').textContent=t(code)
    }
  }finally{
    busy=false
    $('workspace').inert=false
    document.querySelector('.toolbar').inert=false
    $('busy').hidden=true
    $('recover').disabled=false
    $('recover').textContent=t('recover')
  }
}
$('en').onclick=()=>language(false)
$('zh').onclick=()=>language(true)
$('zhDialog').onclick=()=>language(!zh)
$('guide').onclick=()=>$('manual').showModal()
$('sample').onchange=e=>demo(e.target.value)
$('try').onclick=()=>demo('cut')
$('reset').onclick=()=>protect(()=>install(null))
$('confirm').onclick=()=>{ $('guard').close(); pending?.(); pending=null }
$('guard').onclose=()=>{pending=null}
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close()
$('open').onclick=()=>$('file').click()
$('file').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)load(f)}
$('paste').onclick=()=>{
  errorKey=''
  $('error').textContent=''
  $('entry').showModal()
  $('data').focus()
}
$('recover').onclick=()=>load()
$('data').onkeydown=e=>{
  if(e.key==='Enter' && (e.ctrlKey||e.metaKey)){e.preventDefault();load()}
}
$('choice').onchange=e=>{ choice=Number(e.target.value);selected=0;render();$('page').scrollTop=0 }
$('textTab').onclick=()=>showSource(false)
$('sourceTab').onclick=()=>showSource(true)
$('timeline').onclick=()=>{diagnostic=false; offset=endPage(); render(); $('log').scrollTop=$('log').scrollHeight}
$('diagnostics').onclick=()=>{diagnostic=true; offset=0; render(); $('log').scrollTop=0}
$('prev').onclick=()=>{offset-=batch;renderLog();$('log').scrollTop=0}
$('next').onclick=()=>{offset+=batch;renderLog();$('log').scrollTop=0}
$('toEnd').onclick=()=>{offset=endPage();renderLog();$('log').scrollTop=$('log').scrollHeight}
$('save').onclick=()=>save(current().text,'text/plain;charset=utf-8','recovered-'+current().index+'.txt')
$('report').onclick=()=>save(JSON.stringify(result,null,2),'application/json','diagnostics.json')
$('copy').onclick=async()=>{
  const text=current().text
  try{await navigator.clipboard.writeText(text);announce(t('copied'))}
  catch{
    const temp=el('textarea','')
    temp.value=text
    document.body.append(temp)
    temp.select()
    const ok=document.execCommand('copy')
    temp.remove()
    if(!ok){
      $('data').value=text
      $('paste').click()
      $('data').select()
    }
    announce(t(ok?'copied':'copyFail'))
  }
}
new ResizeObserver(()=>{if(result)signal()}).observe($('chart'))
language(zh,false)
demo('cut')
