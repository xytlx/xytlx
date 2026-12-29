'use strict'
;(() => {
const C=Trellor, $=id=>document.getElementById(id)
const langs=['en','zh-CN'], pref='LXCallTrellor.language'
let lang=0
try{lang=+(localStorage.getItem(pref)==='zh-CN')}catch{}
const words={
  title:['Sequence diagram editor','时序图编辑器'],fresh:['New','新建'],open:['Open','打开'],save:['Save project','保存项目'],help:['Quick guide','快速上手'],export:['Export','导出'],
  code:['Source','源码'],outline:['Outline','大纲'],language:['Sequence source','时序图源码'],syntaxHelp:['Syntax guide','语法指南'],sample:['Load example','载入示例'],
  undo:['Undo (Ctrl / ⌘ Z)','撤销 (Ctrl / ⌘ Z)'],redo:['Redo (Ctrl / ⌘ Shift Z)','重做 (Ctrl / ⌘ Shift Z)'],smaller:['Zoom out','缩小'],larger:['Zoom in','放大'],actual:['Actual size','原始大小'],fit:['Fit diagram','适应窗口'],
  tip:['Select a participant or message to edit its style.','选择参与者或消息，编辑其样式。'],inspector:['Inspector','样式检查器'],reset:['Reset this style','重置当前样式'],local:['Offline','离线运行'],
  participants:['Participants','参与者'],messages:['Messages','消息'],message:['Message','消息'],participant:['Participant','参与者'],actor:['Actor','角色'],addP:['Add participant','添加参与者'],addM:['Add message','添加消息'],add:['Add','添加'],
  label:['Label','标签'],alias:['Display name','显示名称'],line:['Line','线条'],text:['Text','文字'],stroke:['Color','颜色'],fill:['Fill','填色'],width:['Weight','粗细'],dash:['Line style','线型'],head:['Arrowhead','箭头'],bold:['Bold','加粗'],solid:['Solid','实线'],dashed:['Dashed','虚线'],dotted:['Dotted','点线'],filled:['Filled arrow','实心箭头'],none:['No arrow','无箭头'],openHead:['Open arrow','开放箭头'],
  styleLane:['Box & lifeline','边框与生命线'],laneDash:['Lifeline','生命线'],empty:['Start with a participant or paste a sequence in Source.','先添加参与者，也可在源码中粘贴时序图。'],noMessages:['Add a message between two participants or make a self-call.','添加参与者之间的消息，或创建自调用。'],
  ready:['Ready','就绪'],changed:['Unsaved changes','有未保存的更改'],saved:['Project download started','已开始下载项目'],opened:['Project opened','项目已打开'],working:['Preparing file…','正在处理文件…'],done:['Image download started','已开始下载图片'],
  header:['Start with sequenceDiagram.','首行应为 sequenceDiagram。'],syntax:['Check the participant or message syntax.','请检查参与者或消息语法。'],duplicate:['Use a unique participant ID.','参与者标识不能重复。'],limit:['Limit reached. Check the syntax guide.','超出限制，请查看语法指南。'],fix:['Showing the last valid diagram. Fix Source to continue.','已保留上次有效图形，请修改源码后继续。'],
  archive:['Cannot open this file. Choose a valid project JSON or UTF-8 sequence text.','无法打开此文件。请选择有效的项目 JSON 或 UTF-8 时序图文本。'],failed:['Could not create the image. Try SVG or a smaller diagram.','无法生成图片，请尝试 SVG 或缩小图表规模。'],
  close:['Close','关闭'],cancel:['Cancel','取消'],okay:['Continue','继续'],replace:['Replace this diagram?','替换当前图表？'],recover:['You can undo this change during this session. Save a project to keep a permanent copy.','本次使用期间可以撤销。要长期保留，请先保存项目。'],
  id:['Identifier','标识符'],idHint:['Use letters, digits and underscores.','使用字母、数字和下划线。'],kind:['Type','类型'],from:['From','发送方'],to:['To','接收方'],return:['Return','返回'],call:['Call','调用'],
  image:['Export diagram','导出时序图'],exportHint:['Images omit the selection. Use Save project for an editable JSON file.','图片不含选中框。要继续编辑，请使用“保存项目”下载 JSON 文件。'],vector:['SVG · Vector image','SVG · 矢量图'],raster:['PNG · Bitmap image','PNG · 位图'],
  guide:['Select a box or arrow to style it. Use + in Outline to add items. Edit or remove lines in Source. Open accepts a project JSON or UTF-8 text. Only the language is remembered. Save before closing.','选择方框或箭头即可调整样式。点大纲中的加号添加项目，在源码中修改或删除行。可打开项目 JSON 或 UTF-8 文本。只记忆语言，关闭前请保存。'],
  rules:['Use one statement per line. Use as for aliases and %% for comments. Reverse the endpoints or use left arrows. Double hyphens indicate a return. Repeat an ID for a self-call. Blocks, notes and directives are unsupported.','每行一条语句。用 as 指定别名，%% 开头表示注释。交换两端或使用左箭头即可反向。双连字符表示返回，重复同一标识即自调用。不支持分支块、注释框和指令。'],
  bounds:['Up to 32 participants, 160 messages and 64,000 UTF-16 units. IDs 48, names 120, labels 500. Independent syntax subset.','最多 32 个参与者、160 条消息，共 64000 个 UTF-16 单元。标识、名称、标签上限分别为 48、120、500。仅支持独立实现的语法子集。'],
  invalid:['Check the fields and use a unique ID.','请检查各字段并使用唯一标识。'],storage:['Language changed for this session only','语言仅在本次使用期间生效'],last:['Last valid preview','上次有效预览'],summary:['{p} participants  ·  {m} messages','{p} 个参与者  ·  {m} 条消息']
}
const t=k=>words[k][lang], esc=C.esc
const paths={
  new:'M5 3h9l5 5v13H5z M14 3v6h5 M9 15h6 M12 12v6',
  folder:'M2 18V5h7l2 3h10v3M2 19h17l3-8H5z',
  save:'M4 3h13l4 4v14H3V3z M8 3v6h8V3 M7 21v-8h10v8',
  help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M9 9a3 3 0 1 1 4 3q-1 .5-1 2 M12 17v.1',
  export:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  layers:'M2 7l10-5 10 5-10 5z M2 12l10 5 10-5M2 17l10 5 10-5',
  code:'M7 6l-5 6 5 6M17 6l5 6-5 6M14 3l-4 18',
  sample:'M4 3h16v18H4z M8 7h8M8 12h5M8 17h8',undo:'M9 5l-6 6 6 6M4 11h10q6 0 6 7',
  redo:'M15 5l6 6-6 6M20 11H10q-6 0-6 7',reset:'M4 5v6h6M4 11a8 8 0 1 1 1 6',
  plus:'M5 12h14M12 5v14',minus:'M5 12h14',fit:'M3 9V4h5m8 0h5v5m0 6v5h-5M8 20H3v-5 M8 9h8v6H8z',
  pointer:'M4 3l16 8-7 2-3 7z M14 14l6 6',sliders:'M3 6h3m4 0h11M3 17h10m4 0h4 M6 3h4v6H6zM13 14h4v6h-4z',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',actor:'M15 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0M12 9v6m-6-4h12M8 21l4-6 4 6',
  participant:'M5 5h14q2 0 2 2v10q0 2-2 2H5q-2 0-2-2V7q0-2 2-2z',arrow:'M2 12h19m-6-6 6 6-6 6',back:'M22 12H3m6-6-6 6 6 6',loop:'M4 5h12q4 0 4 4v4q0 4-4 4H5m5-5-5 5 5 5'
}
const icon=k=>`<svg class="ic" aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="${paths[k]}"/></svg>`
const demo=`sequenceDiagram
  actor C as Customer
  participant S as Storefront
  participant P as Payments
  participant B as Bank

  C->>S: Place order
  S->>P: Create payment
  P->>B: Authorize card
  B->>B: Check balance
  B-->>P: Approved
  P-->>S: Payment received
  S-->>C: Show receipt`
const example=()=>({source:demo,key:'m2',styles:{
  'p.C':{stroke:'#8951CA',text:'#6129A2'},'p.P':{fill:'#CDE6E6'},'p.B':{fill:'#E5E6F3',stroke:'#546887',text:'#344962'},
  m2:{stroke:'#8F4DDB',width:3,bold:true}
}})
let doc=example(), model=C.parse(doc.source), error=null,mode='outline',zoom=null,state='ready',busy=false
let past=[],future=[],edit=null,layout
const measureContext=document.createElement('canvas').getContext('2d')
measureContext.font='700 16px '+C.font
const measure=str=>Math.ceil(measureContext.measureText(str).width)
const item=()=>model.nodes.find(n=>n.key===doc.key)||model.messages.find(m=>m.key===doc.key)
const number=k=>String(+k.slice(1)+1).padStart(2,'0')
function status(key=state){
  $('status').textContent=t(key)
  $('status').classList.toggle('warn',['archive','failed','storage','last','invalid'].includes(key))
}
function patch(next,group=''){
  if(!group||edit!==group){past.push({doc,model});if(past.length>80)past.shift()}
  edit=group;future=[];doc={...doc,...next};state='changed'
}
function parseDoc(){
  try{
    const next=C.parse(doc.source)
    model=next;error=null
    if(!item())doc={...doc,key:next.nodes[0]?.key||''}
  }catch(e){error=e}
}
function history(back){
  const src=back?past:future, dest=back?future:past
  if(!src.length||busy)return
  edit=null;dest.push({doc,model})
  const snapshot=src.pop()
  doc=snapshot.doc;model=snapshot.model;state='changed'
  parseDoc()
  if(error)mode='code'
  render()
}
function labels(){
  document.documentElement.lang=langs[lang]
  document.title='LXCallTrellor · '+t('title')
  for(const el of document.querySelectorAll('[data-t],[data-label]')){
    const {t:key,label,icon:g}=el.dataset
    if(label)el.title=t(label)
    if(key||g)el.innerHTML=(g?icon(g):'')+(key?t(key):'')
    if(label)el.setAttribute('aria-label',t(label))
  }
  for(const [id,key] of [['editor','outline'],['inspector','inspector'],['canvas','title']])$(id).setAttribute('aria-label',t(key))
  $('en').setAttribute('aria-pressed',lang===0)
  $('zh').setAttribute('aria-pressed',lang===1)
}
function bars(){
  $('outline').setAttribute('aria-pressed',mode==='outline')
  $('outline').disabled=!!error
  $('code').setAttribute('aria-pressed',mode==='code')
  $('list').hidden=mode!=='outline';$('sourcePane').hidden=mode!=='code'
  $('undo').disabled=busy||!past.length;$('redo').disabled=busy||!future.length
  $('reset').disabled=!!error||!doc.styles[doc.key]
  $('save').disabled=$('export').disabled=busy||!!error||!model.nodes.length
  $('error').hidden=!error
  if(error)$('error').textContent=`${lang?'第 '+error.line+' 行':'Line '+error.line} · ${t(error.code)} ${t('fix')}`
  $('summary').textContent=t('summary').replace('{p}',model.nodes.length).replace('{m}',model.messages.length)
  status(busy?'working':error?'last':state)
}
function outline(){
  function heading(k,size,add){
    return `<div class="sub"><h2>${t(k)}<span>${size}</span></h2><button data-add="${add}" title="${t(add)}" aria-label="${t(add)}" ${add==='addM'&&!model.nodes.length?'disabled':''}>${icon('plus')}</button></div>`
  }
  $('list').innerHTML=heading('participants',model.nodes.length,'addP')+model.nodes.map(n=>{
    const s=C.look(n,doc.styles)
    return `<button class="row" data-select="${n.key}" aria-pressed="${n.key===doc.key}" title="${esc(n.name)}"><span class="chip" style="background:${s.fill};color:${s.stroke}">${icon(n.actor?'actor':'participant')}</span><span class="truncate">${esc(n.name)}</span><small>${n.id}</small></button>`
  }).join('')+heading('messages',model.messages.length,'addM')+model.messages.map(m=>{
    const a=model.nodes.findIndex(n=>n.id===m.from),b=model.nodes.findIndex(n=>n.id===m.to)
    return `<button class="row" data-select="${m.key}" aria-pressed="${m.key===doc.key}" title="${esc(m.name)}"><b>${number(m.key)}</b><span style="color:${C.look(m,doc.styles).stroke};display:flex">${icon(a===b?'loop':a<b?'arrow':'back')}</span><span class="truncate">${esc(m.name)}</span></button>`
  }).join('')+(!model.messages.length?`<div class="empty">${t(model.nodes.length?'noMessages':'empty')}</div>`:'')
}
function resize(){
  if(!layout)return
  const {w,h}=layout
  const view=$('viewport')
  const fit=Math.max(.001,Math.min(1.4,(view.clientWidth-36)/w,(view.clientHeight-36)/h))
  const scale=zoom==='fit'?fit:(zoom??Math.max(.70,fit))
  $('board').style.width=(w*scale)+'px';$('board').style.height=(h*scale)+'px'
  $('zoom').textContent=Math.round(scale*100)+'%'
  $('minus').disabled=scale<=.35;$('plus').disabled=scale>=2.5
  $('fit').setAttribute('aria-pressed',Math.abs(scale-fit)<.001)
}
function preview(){
  for(const key of ['zoom','fit','plus','minus'])$(key).disabled=!model.nodes.length
  if(!model.nodes.length){
    layout=null;$('board').removeAttribute('style')
    $('board').innerHTML=`<div class="empty"><p>${t('empty')}</p><button class="primary" data-add="addP">${t('addP')}</button></div>`
    $('zoom').textContent='100%'
  }else{
    layout=C.draw(model,doc.styles,{selected:doc.key,measure})
    $('board').innerHTML=layout.svg
    resize()
  }
  $('board').inert=!!error
}

const palette=['#8F4DDB','#749AE7','#138177','#146B70','#4164A3','#795898','#273B3D']
const pastels=['#DFE8FC','#C2F4F8','#D8EEE4','#DCEFEA','#D6E6FA','#E5E6F3','#FFFFFF']
function color(prop,value,key=prop){
  const name=t(key)
  return `<div><div class="pair"><label for="${prop}">${name}</label><span class="colorfield"><input type="color" id="${prop}" data-prop="${prop}" value="${value}"><span>${value.toUpperCase()}</span></span></div>
  <div class="swatches">${(prop==='fill'?pastels:palette).map(c=>`<button data-style="${prop}" data-value="${c}" aria-pressed="${value.toUpperCase()===c}" aria-label="${name} ${c}" title="${c}"><span class="dot" style="background:${c}"></span></button>`).join('')}</div></div>`
}
function segments(prop,val,isNode){
  const values=prop==='dash'?['solid','dashed','dotted']:['filled','open','none']
  return `<div class="pair"><span>${t(isNode?'laneDash':prop)}</span><div class="seg">${values.map((v,i)=>{
    const name=t(v==='open'?'openHead':v)
    const arrow=prop==='head'&&i!==2?`<path d="M22 4L30 9L22 14${i?'':'Z'}" fill="${i?'none':'currentColor'}"/>`:''
    return `<button title="${name}" aria-label="${name}" data-style="${prop}" data-value="${v}" aria-pressed="${v===val}"><svg aria-hidden="true" viewBox="0 0 32 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 9H29" stroke-dasharray="${prop==='dash'?['none','5 4','1 4'][i]:'none'}"/>${arrow}</svg></button>`
  }).join('')}</div></div>`
}
function inspector(){
  const n=item(),box=$('settings')
  if(!n||error){
    box.innerHTML=`<p class="empty">${t(error?'fix':'empty')}</p>`;return
  }
  const s=C.look(n,doc.styles),node=!!n.id
  const name=id=>esc(model.nodes.find(r=>r.id===id).name)
  const route=node?esc(n.id):`<span>${name(n.from)}</span>${icon(n.from===n.to?'loop':'arrow')}<span>${name(n.to)}</span>`
  box.innerHTML=`<div class="block"><div class="eyebrow">${node?t(n.actor?'actor':'participant'):t('message')+' '+number(n.key)}</div>
  <div class="route">${route}</div>
  <label class="field">${t(node?'alias':'label')}<input id="label" required maxlength="${node?120:500}" value="${esc(n.name)}"></label></div>
  <div class="block"><h3>${t(node?'styleLane':'line')}</h3>
  ${node?color('fill',s.fill):''}
  ${color('stroke',s.stroke)}
  <div><label for="width">${t('width')}</label><div class="range"><input type="range" data-prop="width" min="1" max="5" step="1" id="width" value="${s.width}"><output for="width">${s.width} px</output></div></div>
  ${segments('dash',s.dash,node)}
  ${node?'':segments('head',s.head,false)}</div>
  <div class="block"><h3>${t('text')}</h3>${color('text',s.text,'stroke')}
  <div class="pair"><span>${t('bold')}</span><button class="toggle" data-style="bold" aria-label="${t('bold')}" aria-pressed="${s.bold}">B</button></div></div>`
}
function render(){
  if($('source').value!==doc.source)$('source').value=doc.source
  bars();outline();inspector();preview()
}
function select(key,keyboard=false){
  if(error)return
  edit=null;doc={...doc,key}
  if(!item())return
  preview();outline();inspector();bars()
  $('settings').scrollTop=0
  const selected=$('board').querySelector('[aria-pressed=true]')
  if(keyboard)selected?.focus({preventScroll:true})
  selected?.scrollIntoView({block:'nearest',inline:'nearest'})
  $('list').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'})
  if(mode==='code'){
    const line=item().line
    if(line){
      const rows=doc.source.split('\n'),start=rows.slice(0,line-1).join('\n').length+(line>1?1:0)
      $('source').setSelectionRange(start,start+rows[line-1].length)
      $('source').scrollTop=Math.max(0,(line-4)*26)
    }
  }
}
function style(prop,val,continuous=false){
  const styles={...doc.styles},key=doc.key
  if(!prop)delete styles[key]
  else styles[key]={...styles[key],[prop]:val}
  patch({styles},continuous?prop:'')
  preview();outline();bars()
  if(continuous){
    const el=$(prop)
    el.nextElementSibling.textContent=prop==='width'?val+' px':val
    if(prop!=='width')for(const b of $('settings').querySelectorAll(`[data-style="${prop}"]`))b.setAttribute('aria-pressed',b.dataset.value===val)
  }else{
    inspector()
    if(prop)$('settings').querySelector(`[data-style="${prop}"][aria-pressed=true],.toggle[data-style="${prop}"]`)?.focus({preventScroll:true})
  }
}
function changeSource(source,group='',preferred=''){
  try{
    const next=C.parse(source)
    const key=preferred||C.mapping(model,next).get(doc.key)||next.nodes[0]?.key||''
    patch({source,key,styles:C.remap(model,next,doc.styles)},group)
    model=next;error=null
  }catch(e){
    if(group!=='source'){status('invalid');return false}
    patch({source},group);error=e
  }
  if(group==='label'){
    $('source').value=source;preview();outline();bars()
  }else render()
  return true
}
function editLabel(input){
  const name=input.value.trim()
  if(!name)return
  const n=item(),rows=doc.source.split('\n')
  if(n.id){
    const line=`    ${n.actor?'actor':'participant'} ${n.id} as ${name}`
    if(n.line)rows[n.line-1]=line
    else rows.push(line)
  }else rows[n.line-1]=rows[n.line-1].split(':')[0]+': '+name
  changeSource(rows.join('\n'),'label',n.key)
}
function modal(title,content,confirm='',callback=null){
  const dialog=$('modal')
  dialog.innerHTML=`<form><h2 id="dialogTitle">${t(title)}</h2>${content}<div role="alert" id="warning"></div><div class="buttons"><button type="button" id="close">${t(confirm?'cancel':'close')}</button>${confirm?`<button class="primary" id="accept">${t(confirm)}</button>`:''}</div></form>`
  $('close').onclick=()=>dialog.close()
  dialog.querySelector('form').onsubmit=e=>{
    e.preventDefault()
    if(callback&&callback(new FormData(e.target))===false)return
    dialog.close()
  }
  dialog.showModal()
}
function add(kind){
  const node=kind==='addP'
  const field=(key,len,req=true)=>`<label class="field">${t(key)}<input name="${key}" maxlength="${len}" ${req?'required':''}></label>`
  const choices=(key,items,idx=0)=>`<label class="field">${t(key)}<select name="${key}">${items.map(([k,v],i)=>`<option value="${k}" ${i===idx?'selected':''}>${esc(v)}</option>`).join('')}</select></label>`
  const lanes=model.nodes.map(n=>[n.id,n.name+' ('+n.id+')'])
  modal(kind,node?choices('kind',[['participant',t('participant')],['actor',t('actor')]])+field('id',48)+'<small>'+t('idHint')+'</small>'+field('alias',120,false):
    choices('from',lanes)+choices('to',lanes,lanes.length>1?1:0)+choices('kind',[['->>',t('call')],['-->>',t('return')]])+field('label',500),
    'add',data=>{
      const v=k=>data.get(k).trim()
      const row=node?`${v('kind')} ${v('id')}${v('alias')?' as '+v('alias'):''}`:`${v('from')}${v('kind')}${v('to')}: ${v('label')}`
      if(node?(!/^[\p{L}\p{N}_][\p{L}\p{M}\p{N}_.]*$/u.test(v('id'))||lanes.some(l=>l[0]===v('id'))):!v('label')){
        $('warning').textContent=t('invalid');return false
      }
      const rows=doc.source.split('\n')
      let at=rows.length
      if(node&&model.messages.length&&model.nodes.every(n=>n.line))at=model.messages[0].line-1
      rows.splice(at,0,'    '+row)
      const key=node?'p.'+v('id'):'m'+model.messages.length
      if(!changeSource(rows.join('\n'),'',key)){$('warning').textContent=t('limit');return false}
      select(key)
    })
}
function replace(next,modeNext='outline',key='changed'){
  const load=()=>{
    patch(next);parseDoc();mode=modeNext;state=key;zoom=null;render()
    $('settings').scrollTop=$('list').scrollTop=0
  }
  if(state==='changed'||error)modal('replace',`<p>${t('recover')}</p>`,'okay',load)
  else load()
}
function guide(){
  modal('help',`<p>${t('guide')}</p><pre>sequenceDiagram
    actor A as Mira
    participant B as Lab
    A->>B: Request
    B->B: Check
    B-->>A: OK</pre><p>${t('rules')}</p><p>${t('bounds')}</p>`)
}
function lock(value){
  busy=value
  document.querySelector('main').inert=value
  for(const key of ['fresh','sample','open'])$(key).disabled=value
  bars()
}
function download(blob,name){
  const link=document.createElement('a')
  link.href=URL.createObjectURL(blob);link.download=name
  document.body.append(link);link.click();link.remove()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
async function openFile(){
  const file=$('file').files[0]
  if(!file)return
  $('file').value='';lock(true)
  try{
    if(file.size>500000)throw Error()
    const raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
    const project=/\.json$/i.test(file.name)||raw.trimStart().startsWith('{')
    const d=project?C.unpack(raw):{source:raw,styles:{}}
    d.source=d.source.replace(/\r\n?/g,'\n')
    const m=C.parse(d.source)
    lock(false)
    replace({...d,key:m.nodes[0]?.key||''},project?'outline':'code','opened')
  }catch{lock(false);status('archive')}
}
function exportDialog(){
  const {w,h,svg}=C.draw(model,doc.styles,{measure})
  const factor=Math.min(2,8192/Math.max(w,h),Math.sqrt(16000000/(w*h)))
  const width=Math.floor(w*factor),height=Math.floor(h*factor)
  modal('image',`<p>${t('exportHint')}</p><button type="button" class="choice" id="svg">${icon('export')}${t('vector')}</button><button type="button" class="choice" id="png">${icon('export')}${t('raster')} · ${width} × ${height}</button>`)
  const blob=new Blob([svg],{type:'image/svg+xml;charset=utf-8'})
  $('svg').onclick=()=>{
    $('modal').close();download(blob,'sequence.svg');status('done')
  }
  $('png').onclick=async()=>{
    $('modal').close();lock(true)
    const rasterSvg=svg.replace('width="'+w+'" height="'+h+'"','width="'+width+'" height="'+height+'"')
    const url=URL.createObjectURL(new Blob([rasterSvg],{type:'image/svg+xml;charset=utf-8'}))
    try{
      const image=new Image()
      image.src=url;await image.decode()
      const canvas=document.createElement('canvas')
      canvas.width=width;canvas.height=height
      canvas.getContext('2d').drawImage(image,0,0,width,height)
      const bitmap=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
      if(!bitmap)throw Error()
      download(bitmap,'sequence.png');lock(false);status('done')
    }catch{lock(false);status('failed')}
    finally{URL.revokeObjectURL(url)}
  }
}

$('open').onclick=()=>$('file').click()
$('file').onchange=openFile
$('save').onclick=()=>{
  download(new Blob([C.pack(doc)],{type:'application/json'}),'sequence.lxct.json')
  state='saved';status()
}
$('export').onclick=exportDialog
$('sample').onclick=()=>replace(example())
$('fresh').onclick=()=>replace({source:'sequenceDiagram\n',key:'',styles:{}})
$('syntaxHelp').onclick=$('help').onclick=guide
$('reset').onclick=()=>style()
$('undo').onclick=()=>history(true)
$('redo').onclick=()=>history(false)
for(const [index,key] of ['en','zh'].entries())$(key).onclick=()=>{
  lang=index;labels();render()
  try{localStorage.setItem(pref,langs[lang])}catch{status('storage')}
}
window.addEventListener('storage',e=>{
  if(e.key===pref||!e.key){lang=+(e.newValue==='zh-CN');labels();render()}
})
for(const key of ['outline','code'])$(key).onclick=()=>{
  mode=key;bars()
  if(key==='code')$('source').focus()
}
$('source').oninput=e=>changeSource(e.target.value,'source')
$('source').onblur=()=>{edit=null}
$('settings').oninput=e=>{
  const el=e.target,prop=el.dataset.prop
  if(prop)style(prop,prop==='width'?+el.value:el.value.toUpperCase(),true)
  if(el.id==='label')editLabel(el)
}
$('settings').onfocusout=e=>{
  if(e.target.id==='label'&&item())e.target.value=item().name
  edit=null
}
$('settings').onchange=()=>{edit=null}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-key],[data-select],[data-style],[data-add]')
  if(!b)return
  const d=b.dataset
  if(d.add)add(d.add)
  else if(d.style)style(d.style,d.style==='bold'?!C.look(item(),doc.styles).bold:d.value)
  else{
    select(d.key||d.select,!!d.key&&e.detail===0)
    if(d.select)$('list').querySelector('[aria-pressed=true]')?.focus({preventScroll:true})
  }
})
document.addEventListener('keydown',e=>{
  if($('modal').open||busy)return
  if(e.target.dataset.key&&['Enter',' '].includes(e.key)){
    e.preventDefault();select(e.target.dataset.key,true)
  }
  if(!e.ctrlKey&&!e.metaKey)return
  const k=e.key.toLowerCase()
  if(k==='z'||k==='y'){e.preventDefault();history(k==='z'&&!e.shiftKey)}
  if(k==='s'){e.preventDefault();$('save').click()}
})
for(const key of ['plus','minus','zoom','fit'])$(key).onclick=()=>{
  const current=parseInt($('zoom').textContent)/100
  if(key==='fit')zoom='fit'
  else if(key==='zoom')zoom=1
  else zoom=Math.min(2.5,Math.max(.35,current+(key==='plus' ? .1 : -.1)))
  resize()
}
new ResizeObserver(resize).observe($('viewport'))
labels();render()
})()
