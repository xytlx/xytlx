;(()=>{
'use strict'
const {clean,contents,validLang,readBook,insert,standalone,plan}=Citrine
const $=q=>document.querySelector(q)
const host=document.body.classList.contains('host')
const api=host?acquireVsCodeApi():null
const post=(type,data={})=>api.postMessage({type,...data})
const dialog=$('dialog')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
let lang='en',book=standalone([]),name='',count=0,at=0,drafts=[],chosen=new Set(),marked=new Set()
let sample=false,modified=false,undo=[],history=[],feedback='start',busy=false,modal=null
if(!host)try{lang=validLang(localStorage.getItem('lxdc.lang'))}catch{}
const t=(en,zh)=>lang==='en'?en:zh
const pad=n=>String(n).padStart(2,'0')
const shapes={
 open:'M3 19V5h7l2 3h9v3M3 19l3-8h16l-3 8Z',
 add:'M5 12h14M12 5v14',code:'m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
 book:'M5 3h15v18H5zM3 7h4m-4 5h4m-4 5h4M11 8h5',
 pen:'M4 20l1-5L17 3l4 4L9 19zM14 6l4 4',
 down:'M12 4v16m-6-6 6 6 6-6',up:'M12 20V4m-6 6 6-6 6 6',
 right:'M3 12h18m-7-7 7 7-7 7',left:'M21 12H3m7-7-7 7 7 7',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 undo:'M4 11h10a6 6 0 0 1 6 6v2M9 6l-5 5 5 5',
 trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2l-2 2v1m0 3h.01',
 lock:'M5 10h14v10H5zM8 10V7a4 4 0 1 1 8 0v3',
 text:'M3 5h18M12 5v15M8 20h8',
 close:'m6 6 12 12m0-12L6 18',
 lab:'M9 3h6M10 3v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3M8 14h8',
 eye:'M2 12Q12-3 22 12 12 27 2 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 tick:'m4 12 5 5L20 6'
}
const icon=id=>id?`<svg class="glyph" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${shapes[id]}"/></svg>`:''
const btn=(id,label,shape='',cls='',disabled=false)=>`<button id="${id}" class="${cls}" ${disabled?'disabled':''}>${icon(shape)}${label}</button>`
function status(key){
  feedback=key
  const text={
    start:t('Try the sample or open your own .ipynb.','试用示例或打开自己的 .ipynb 文件。'),
    ready:t('Drafts stay in this tab. Export before closing.','草稿仅在当前标签页内保留，关闭前请导出。'),
    copied:t('Copied into the draft pad without outputs.','已复制到草稿区，已去除输出。'),
    cleared:t('Draft cleared. Use Undo to restore it.','草稿已清空，可撤销恢复。'),
    added:t('Edit the draft, then check the cells to insert.','编辑草稿后勾选要插入的单元。'),
    restored:t('Previous draft restored.','已恢复上一步草稿。'),
    undone:t('Last insertion undone.','已撤销上次插入。'),
    inserted:host?t('Inserted. Focus the notebook to undo or save.','已插入。请在笔记本中撤销或保存。'):t('Inserted into the working copy. Download it to keep your changes.','已插入工作副本，下载副本即可保留更改。'),
    saved:t('Download requested. Check your downloads.','已请求下载，请在下载记录中查看。'),
    exported:t('Draft exported to a new notebook.','草稿已导出为新笔记本。'),
    failed:t('Could not complete the action. Check access and try again.','操作失败。请检查读写权限后重试。'),
    changed:t('Notebook changed. Check the position and preview again.','笔记本已更改，请核对位置并重新预览。'),
    missing:t('Show the original notebook beside this tab or export your draft.','请在旁边显示原笔记本，或先导出草稿。'),
    newFile:t('Choose a new, unused local .ipynb filename.','请使用尚不存在的本地 .ipynb 文件名。'),
    empty:t('Select at least one cell first.','请先选择至少一个单元。'),
    memory:t('Language changed for this session only.','本次切换仅在当前会话生效。'),
    invalid:t('Invalid file. Choose a UTF-8 .ipynb v4 with valid cells and IDs.','文件无效，请选择单元和 ID 正确的 UTF-8 版 .ipynb v4 文件。'),
    large:t('Choose a notebook up to 20 MiB and 2,000 cells.','请选择不超过 20 MiB 和 2,000 个单元的笔记本。'),
    wait:t('Working…','正在处理…'),
    reviewing:t('Review the cells and insertion point.','请核对单元内容和插入位置。'),
    cancel:t('Cancelled. Nothing was inserted.','已取消，未插入单元。')
  }
  $('#status').textContent=text[key]||text.failed
  $('#status').classList.toggle('error',['invalid','newFile','failed','changed','large','missing'].includes(key))
}
const typeName=kind=>kind==='code'?t('Code','代码'):kind==='markdown'?t('Markdown','标记文本'):t('Raw','原始文本')
const label=(i,kind)=>pad(i+1)+' · '+typeName(kind)
const position=i=>i===0?t('At the start','开头'):t('After cell ','单元 ')+pad(i)+t('',' 之后')
const code=source=>clean({cell_type:'code',source})
const note=source=>clean({cell_type:'markdown',source})
function reset(useSample,b=standalone([]),file=''){
  sample=useSample
  book=useSample?standalone([
    note('# Citrus harvest\nCompare yields across three orchard plots.'),
    code('plots = ["North", "East", "West"]\nyield_kg = [42.5, 38.0, 51.2]'),
    code('total = sum(yield_kg)\nmean = total / len(plots)'),
    code('print(f"Mean harvest: {mean:.1f} kg")')
  ]):b
  name=useSample?'citrus_fieldwork.ipynb':file||'untitled.ipynb'
  count=book.cells.length
  drafts=useSample?[
    note('## Yield by plot\nFlag the plots above the daily mean.'),
    code('above = [p for p, kg in zip(plots, yield_kg)\n         if kg > mean]\nprint(above)'),
    code('spread = max(yield_kg) - min(yield_kg)')
  ]:[]
  chosen=new Set(useSample?[2]:[])
  marked=new Set(useSample?[0,1]:[])
  at=useSample?3:count
  modified=false;history=[];undo=[]
  render(useSample?'start':'ready')
}
function remember(){
  history.push({drafts:drafts.map(c=>({...c})),marked:new Set(marked)})
  if(history.length>30)history.shift()
  modified=true
}
function draftOp(fn,key='added',index){
  remember()
  fn()
  drawDraft()
  update()
  status(key)
  if(index!==undefined)$('#draft').children[index]?.querySelector('textarea').focus()
}
function append(cells,focus=false){
  if(!cells.length)return status('empty')
  const start=drafts.length
  draftOp(()=>{
    for(const c of cells){marked.add(drafts.length);drafts.push(c)}
  },focus?'added':'copied',focus?start:undefined)
  if(!focus)$('#draft').children[start]?.scrollIntoView({block:'nearest'})
}
function move(i,j){
  if(j<0||j>=drafts.length)return
  draftOp(()=>{
    const a=marked.has(i),b=marked.has(j)
    ;[drafts[i],drafts[j]]=[drafts[j],drafts[i]]
    marked[b?'add':'delete'](i);marked[a?'add':'delete'](j)
  },'added',j)
}
function remove(i){
  draftOp(()=>{
    drafts.splice(i,1)
    marked=new Set([...marked].filter(k=>k!==i).map(k=>k>i?k-1:k))
  },'added',Math.min(i,drafts.length-1))
}
function controls(i){
  const small=(cls,title,glyph,disable=false)=>`<button class="mini ${cls}" title="${title}" aria-label="${title} ${i+1}" ${disable?'disabled':''}>${icon(glyph)}</button>`
  return small('up',t('Move up','上移'),'up',i===0)+small('down',t('Move down','下移'),'down',i===drafts.length-1)+small('remove',t('Remove cell','删除单元'),'close')
}
function card(cell,i,isDraft){
  const sel=isDraft?marked:chosen
  const kind=cell.cell_type,src=contents(cell)
  const row=label(i,kind)
  const text=esc(src)
  return `<article class="cell ${kind} ${sel.has(i)?'checked':''}" data-i="${i}">
  <div class="cellhead"><label><input aria-label="${t('Select','选择')} ${row}" type="checkbox" ${sel.has(i)?'checked':''}>
  <span>${pad(i+1)}</span>${icon(kind==='code'?'code':'text')}${typeName(kind)}</label>
  ${isDraft?controls(i):`<button class="here" aria-pressed="${i+1===at}" aria-label="${t('Set position after cell ','设为插入点，单元 ')}${i+1}">${icon('left')}${t('Set position','设为插入点')}</button>`}</div>
  ${isDraft?`<textarea spellcheck="false" aria-label="${t('Edit','编辑')} ${row}" rows="${Math.min(9,Math.max(2,src.split('\n').length))}" placeholder="${t('Write here…','在这里输入…')}"></textarea>`:`<pre tabindex="0">${text}</pre>`}
  </article>`
}
function drawSource(){
  if(host)return
  $('#source').innerHTML=book.cells.map((cell,i)=>card(cell,i,false)).join('')||`<p class="empty">${t('Empty notebook. Add a draft, then preview it here.','笔记本为空。新增草稿后即可预览插入。')}</p>`
  $('#total').textContent=count
  drawPosition()
}
function drawPosition(){
  $('#position').innerHTML=Array.from({length:count+1},(_,i)=>`<option value="${i}" ${at===i?'selected':''}>${position(i)}</option>`).join('')
  if(host)return
  $('#source').classList.toggle('first',at===0)
  document.querySelectorAll('.here').forEach((el,i)=>el.setAttribute('aria-pressed',String(i+1===at)))
}
function drawDraft(){
  $('#draft').innerHTML=drafts.map((cell,i)=>card(cell,i,true)).join('')||`<p class="empty">${icon('pen')}${t('Copy selected cells or add a new cell above.','复制所选单元，或用上方按钮新建单元。')}</p>`
  document.querySelectorAll('#draft textarea').forEach((el,i)=>el.value=drafts[i].source)
}
function update(){
  $('#draftTotal').textContent=drafts.length
  $('#selection').textContent=t(marked.size+' selected','已选 '+marked.size+' 项')
  $('#preview').disabled=!marked.size
  $('#restore').disabled=!history.length
  $('#clear').disabled=$('#export').disabled=!drafts.length
  if(!host){
    $('#undo').disabled=!undo.length
    $('#copy').disabled=!chosen.size
    $('#copyCount').textContent='('+chosen.size+')'
  }
}
function render(key=feedback){
  const sx=$('#source')?.scrollTop,dx=$('#draft')?.scrollTop
  document.documentElement.lang=lang
  const fileInput=id=>`<input type="file" hidden id="${id}" accept=".ipynb">`
  $('#locale').innerHTML=btn('en','English')+btn('zh','简体中文')
  $('#en').lang='en';$('#zh').lang='zh-CN'
  for(const b of [$('#en'),$('#zh')])b.setAttribute('aria-pressed',String(lang===b.lang))
  $('#menu').innerHTML=(host?'':btn('open',t('Open notebook','打开笔记本'),'open','paper')+fileInput('sourceFile')+btn('newBook',t('New','新建'),'add')+btn('sample',t('Sample','示例'),'lab'))+btn('help',t('Help','帮助'),'help')
  const named=`<span class="file" title="${esc(name)}">${esc(name)}</span>`
  if(!host)$('#left').innerHTML=`<div class="paneHead"><div class="heading">${icon('book')}<h2 id="sourceHeading">${t('Source notebook','源笔记本')}</h2><span id="total"></span></div>
    <div class="info">${named}${sample?`<span class="tag">${t('Sample','示例')}</span>`:''}</div>
    <div class="tools">${btn('copy',t('Copy to draft ','复制到草稿 ' )+'<span id="copyCount"></span>','right','violet')}${btn('undo',t('Undo insert','撤销插入'),'undo')}</div></div>
    <div id="source" class="list" role="group" aria-label="${t('Source cells','源单元')}"></div><div class="foot">${icon('lock')}<span>${t('Original untouched','原文件保持不变')}</span>${btn('download',t('Download copy','下载副本'),'download','violet')}</div>`
  $('#right').innerHTML=`<div class="paneHead"><div class="heading">${icon('pen')}<h2 id="draftHeading">${t('Draft pad','独立草稿')}</h2><span id="draftTotal"></span>${btn('export',t('Export draft','导出草稿'),'download')}</div>
  <div class="info">${host?named:t('Edits stay here until you insert a selection.','编辑只保留在此处，确认后才插入所选单元。')}</div>
  <div class="tools">${host?btn('copy',t('Copy selection','复制所选'),'right','paper'):''}
  ${btn('addCode',t('Code','代码'),'add','outlined')}${btn('addNote',t('Markdown','标记文本'),'add','outlined')}
  ${host?'':btn('load',t('Open draft','打开草稿'),'open')+fileInput('draftFile')}
  ${btn('restore',t('Undo','撤销'),'undo')}${btn('clear',t('Clear','清空'),'trash')}</div></div>
  <div class="list" id="draft" role="group" aria-label="${t('Draft cells','草稿单元')}"></div>
  <div class="foot"><label id="destination">${icon('left')}${t('Insert','插入')}<select id="position"></select></label><span id="selection"></span>${btn('preview',t('Preview insert','预览插入'),'eye','citrus')}</div>`
  $('#privacy').innerHTML=icon('lock')+t('Local only · No code runs','仅限本地 · 不执行代码')
  if(host)drawPosition()
  drawSource();drawDraft();update();status(key)
  if(sx)$('#source').scrollTop=sx
  if(dx)$('#draft').scrollTop=dx
}

function ask(title,details,action,callback){
  modal=callback
  dialog.innerHTML=`<h2 id="question">${title}</h2>${details}<div class="actions">${action?btn('cancel',t('Cancel','取消')):''}${btn('confirm',action||t('Close','关闭'),action?'tick':'close','citrus')}</div>`
  dialog.showModal()
  ;($('#cancel')||$('#confirm')).focus()
}
function showPreview(choice,id){
  status('reviewing')
  const items=choice.cells.map((c,i)=>`<div class="review"><b>${label(choice.at+i,c.cell_type)}</b><pre tabindex="0">${esc(c.source)}</pre></div>`).join('')
  const note=host?t('One notebook edit. Undo in the notebook.','作为一次编辑插入，可在笔记本中撤销。'):t('Only the working copy changes.','仅更改当前工作副本。')
  ask(t('Preview insertion','预览插入'),`<p class="target">${icon('left')} ${esc(name)} · ${position(choice.at)}</p><div class="reviews">${items}</div>
    <p>${t('Text only. No outputs or execution counts.','仅复制文本，不带输出和执行计数。')} ${note}</p>`,
    t('Insert '+choice.cells.length+(choice.cells.length===1?' cell':' cells'),'插入 '+choice.cells.length+' 个单元'),()=>{
      if(host)return send('commit',{id})
      undo.push({book,at,chosen:new Set(chosen)})
      if(undo.length>30)undo.shift()
      book=insert(book,choice)
      at=choice.at+choice.cells.length
      count=book.cells.length;modified=true
      chosen=new Set(choice.cells.map((_,i)=>choice.at+i))
      drawSource();update();status('inserted')
      $('#source').children[choice.at]?.scrollIntoView({block:'start'})
    })
}
function cancel(){
  dialog.close()
  modal=null
  if(feedback==='reviewing')status('cancel')
  if(host)post('cancel')
}
dialog.addEventListener('cancel',e=>{e.preventDefault();cancel()})
function guide(){
  const messages=[
    host?t('Keep the original notebook visible. Select cells there, then use Copy selection.','保持原笔记本可见，在其中选择单元，再点“复制所选”。'):t('Open a .ipynb or start with the sample. Check source cells and copy them to the draft pad.','打开 .ipynb 或试用示例。勾选左侧单元并复制到草稿区。'),
    t('Edit the text, use the arrows to reorder and check only the drafts you want.','修改文本，用箭头调整顺序，仅勾选要插入的草稿。'),
    t('Pick an insertion point and preview. Check the destination and confirm. No outputs, attachments or original cell metadata are copied.','选择插入点并预览。核对位置后确认。不会复制输出、附件和原单元元数据。'),
    host?t('Focus the notebook for native Undo. The extension never saves it. Editor Auto Save settings still apply.','聚焦笔记本后可原生撤销。扩展不主动保存，编辑器的自动保存设置仍然有效。'):t('Download copy keeps existing cells and outputs. Open draft replaces only the pad. Files must be UTF-8 v4 .ipynb, up to 20 MiB and 2,000 cells.','下载副本保留原单元和输出。打开草稿只替换右栏。限 UTF-8 的 v4 .ipynb 文件，最多 20 MiB、2,000 个单元。'),
    t('Export draft saves all draft cells as a separate notebook. Drafts are temporary. Export before closing.','导出草稿将所有草稿单元另存为独立笔记本。草稿是临时的，请在关闭前导出。')
  ]
  ask(t('Using the draft pad','使用草稿区'),'<ol>'+messages.map(s=>'<li>'+s+'</li>').join('')+'</ol>')
}
function replace(action,draftOnly=false){
  if(!(modified || (!sample && (drafts.length||(!draftOnly && count)))))return action()
  ask(draftOnly?t('Replace the draft?','替换草稿？'):t('Replace the workspace?','替换工作区？'),
    '<p>'+(draftOnly?t('The source will stay open. Export the current draft first if you need it.','源笔记本保持打开。如需保留现有草稿，请先导出。'):
    t('Both columns and undo history will be replaced. Download any changes you need first.','两栏及撤销记录都将被替换。请先下载要保留的改动。'))+'</p>',t('Replace','替换'),action)
}
function working(value){
  busy=value
  $('main').inert=busy
  $('header').inert=busy
  if(value)status('wait')
}
async function load(input){
  const f=input.files[0],draftOnly=input.id==='draftFile'
  if(!f)return
  input.value=''
  if(f.size>20*1024*1024)return status('large')
  working(true)
  try{
    if(!/\.ipynb$/i.test(f.name))throw Error()
    const next=readBook(new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()))
    if(next.cells.length>2000)return status('large')
    status('ready')
    replace(()=>{
      if(!draftOnly)return reset(false,next,f.name)
      drafts=next.cells.map(clean);marked=new Set(drafts.map((_,i)=>i))
      history=[];modified=true
      drawDraft();update();status('ready')
    },draftOnly)
  }catch{status('invalid')}
  finally{working(false)}
}
function save(data,suffix){
  try{
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,1)+'\n'],{type:'application/json'}))
    a.download=name.replace(/\.ipynb$/i,'')+suffix+'.ipynb'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
    status('saved')
  }catch{status('failed')}
}
function send(type,data){
  working(true)
  post(type,data)
}
function language(value,fromUser=false){
  lang=validLang(value)
  render()
  if(fromUser){
    if(host)post('language',{value:lang})
    else try{localStorage.setItem('lxdc.lang',lang)}catch{status('memory')}
    $(lang==='en'?'#en':'#zh').focus()
  }
}
const actions={
  en:()=>language('en',true),zh:()=>language('zh-CN',true),
  help:guide,open:()=>$('#sourceFile').click(),load:()=>$('#draftFile').click(),
  sample:()=>replace(()=>reset(true)),newBook:()=>replace(()=>reset(false)),
  copy:()=>host?send('import'):append(book.cells.filter((_,i)=>chosen.has(i)).map(clean)),
  addNote:()=>append([note('')],true),addCode:()=>append([code('')],true),
  export:()=>host?send('export',{cells:drafts}):save(standalone(drafts),'-draft'),
  download:()=>save(book,'-copy'),
  clear:()=>ask(t('Clear the draft?','清空草稿？'),'<p>'+t('All draft cells will be removed. The source stays unchanged.','将移除全部草稿单元，源笔记本不受影响。')+'</p>',
    t('Clear draft','清空草稿'),()=>draftOp(()=>{drafts=[];marked.clear()},'cleared')),
  restore:()=>{
    const old=history.pop()
    drafts=old.drafts;marked=old.marked
    drawDraft();update();status('restored')
  },
  preview:()=>{
    const indices=[...marked]
    if(host)return send('preview',{cells:drafts,indices,at,count})
    showPreview(plan(drafts,indices,at,count))
  },
  undo:()=>{
    const old=undo.pop()
    book=old.book;at=old.at;chosen=old.chosen;count=book.cells.length
    drawSource();update();status('undone')
  },
  cancel,
  confirm:()=>{
    const apply=modal
    dialog.close();modal=null
    if(apply)apply()
  }
}
document.addEventListener('click',event=>{
  const b=event.target.closest('button')
  if(!b || b.disabled || busy)return
  if(actions[b.id])return actions[b.id]()
  const article=b.closest('article')
  if(!article)return
  const i=Number(article.dataset.i)
  if(b.matches('.here')){at=i+1;drawPosition()}
  if(b.matches('.up'))move(i,i-1)
  if(b.matches('.down'))move(i,i+1)
  if(b.matches('.remove'))remove(i)
})
document.addEventListener('change',event=>{
  const el=event.target
  if(el.type==='file')return load(el)
  if(el.id==='position'){
    at=Number(el.value);drawPosition()
    if(!host)$('#source').children[Math.max(0,at-1)]?.scrollIntoView({block:'nearest'})
  }
  if(el.type==='checkbox'){
    const card=el.closest('article')
    card.classList.toggle('checked',el.checked)
    const set=el.closest('#draft')?marked:chosen
    set[el.checked?'add':'delete'](Number(card.dataset.i))
    update()
  }
})
document.addEventListener('input',event=>{
  const el=event.target
  if(el.matches('textarea')){
    if(!el.dataset.started){remember();el.dataset.started='yes';update()}
    drafts[Number(el.closest('article').dataset.i)].source=el.value
    el.rows=Math.min(9,Math.max(2,el.value.split('\n').length))
  }
})
document.addEventListener('focusout',e=>{if(e.target.matches('textarea'))delete e.target.dataset.started})
if(host){
  window.addEventListener('message',({data:m})=>{
    if(m.type==='language'){if(lang!==m.value)language(m.value);return}
    working(false)
    if(m.count!==undefined){count=m.count;at=m.at}
    if(m.type==='init'){
      name=m.name;lang=validLang(m.language);drafts=m.initial;marked=new Set(drafts.map((_,i)=>i))
      return render('ready')
    }
    if(m.type==='preview')return showPreview(m.choice,m.id)
    if(m.count!==undefined)drawPosition()
    if(m.type==='import'){
      if(dialog.open)cancel()
      return append(m.cells)
    }
    status(m.type)
  })
  post('ready')
}else{
  window.addEventListener('storage',e=>{if(e.key==='lxdc.lang')language(e.newValue)})
  reset(true)
}
})()
