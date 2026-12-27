'use strict'
const $=id=>document.getElementById(id)
const strings={
  studio:['MCP Form Studio','MCP 交互表单试验台'],offline:['Offline','离线'],guide:['Guide','使用指南'],
  builder:['Form builder','表单编辑'],sample:['Sample','示例'],import:['Import','导入'],blank:['New','新建'],
  message:['Form message','表单提问'],fields:['Fields','字段'],required:['Required','必填'],add:['Add field','添加字段'],
  privacy:['Formatting preferences only.','仅限排版偏好。'],words:['View glossary','查看词表'],
  client:['Client preview','客户端预览'],live:['Local preview','本地预演'],edit:['Edit','编辑'],finish:['Done','完成'],
  accept:['Accept','同意'],decline:['Decline','拒绝'],cancel:['Cancel','取消'],
  accepted:['Accepted','已同意'],declined:['Declined','已拒绝'],cancelled:['Cancelled','已取消'],
  req:['Request','请求'],res:['Response','回执'],export:['Save JSON','保存 JSON'],
  pending:['Waiting for a decision','等待选择'],hint:['Choose an action in the preview.','在预览中选择同意、拒绝或取消。'],
  local:['Preview only. Nothing is sent.','本地预演，不发送请求。'],
  keep:['Keep editing','继续编辑'],replace:['Replace','替换'],close:['Close','关闭'],remove:['Remove','移除'],
  sampleData:['Sample data','示例数据'],draft:['Your draft','自定义草稿'],loaded:['Imported','已导入'],
  string:['Text','文本'],number:['Number','数字'],choice:['Choice','单选'],boolean:['Boolean','布尔值'],
  key:['Field key','字段键名'],title:['Field label','字段名称'],type:['Type','类型'],
  options:['Choices, separated by commas','选项，用逗号分隔'],
  minimum:['Minimum','最小值'],maximum:['Maximum','最大值'],minLength:['Min characters','最少字符'],maxLength:['Max characters','最多字符'],
  yes:['Yes','是'],no:['No','否'],choose:['Select…','请选择…'],optional:['Optional','可选'],
  noFields:['Add a field to start building.','添加字段开始制作。'],invalid:['Finish the form to see its request.','完善表单后即可查看请求。'],
  unready:['Check the message and fields.','请检查提问和字段。'],empty:['Your message','你的提问'],
  reading:['Reading the selected JSON…','正在读取所选 JSON…'],
  confirm:['Replace this draft?','替换当前草稿？'],loss:['This will replace your fields, preview answers and response. Save any JSON you need first.','将替换字段、预览答案和回执。请先保存需要的 JSON。'],
  delete:['Remove this field and its answer?','移除本字段和已填答案？'],
  wordHelp:['Combine these words for display preferences. Use English keys like fontSize. Avoid names, addresses, links, payment information and secrets.','可组合下列词汇描述显示偏好。键名请用英文，如 fontSize。请勿输入身份、地址、链接、支付信息或机密。'],
  help1:['Try the sample or select New. Edit the message and click a field to change its key, label, type or limits. Turn on Required for answers that must be filled in. Use the glossary for all text.','试用示例或点击新建。修改提问，点击字段可设置键名、名称、类型和限制。打开必填开关可要求填写。所有文字请用词表中的词。'],
  help2:['Review the client preview. Accept validates answers. Decline says no. Cancel dismisses without a decision. Neither sends answers. Changes clear the last response.','检查客户端预览。同意会校验答案，拒绝表示明确不同意，取消表示暂不决定。后两种均不含答案。任何修改都会清除上次回执。'],
  help3:['Save the request and response separately as JSON. Import a request or its params (up to 64 KiB). Only your language choice is stored by this page. Closing it discards the draft.','可分别保存请求与回执 JSON。导入请求或其 params，最大 64 KiB。页面只记住语言选择，关闭后草稿会消失。'],
  help4:['For a real exchange, use the Node adapter and pass the request’s params to check_form, then explicitly call ask_form. Without form support, use this preview. It cannot enable a client feature.','真实交互需使用 Node 适配器，将请求的 params 传给 check_form，再明确调用 ask_form。客户端不支持表单时可在此预演，本页无法启用客户端功能。']
}
const paths={
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2.3Q12 12.5 12 14 M12 17h.01',
 reset:'M4 4v6h6 M4.2 10A8 8 0 1 1 5 16',
 upload:'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6',
 down:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 new:'M5 3h9l5 5v13H5zM14 3v6h5M9 14h6m-3-3v6',
 plus:'M5 12h14M12 5v14',shield:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5z M9 12l2 2 4-5',
 eye:'M2 12Q12-4 22 12 12 28 2 12 M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
 check:'M4 12l5 5L20 6',cross:'M6 6l12 12M6 18 18 6',
 out:'M5 19 19 5M7 5h12v12',in:'M19 5 5 19M5 7v12h12',
 wait:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
 string:'M4 8V5h16v3M12 5v14M9 19h6',number:'M10 3 6 21M18 3l-4 18M3 9h18M2 15h18',
 boolean:'M8 6h8a6 6 0 0 1 0 12H8A6 6 0 0 1 8 6M18.5 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
 choice:'M3 6h2m4 0h12M3 12h2m4 0h12M3 18h2m4 0h12',
 edit:'M4 20l1-5L17 3l4 4L9 19zM14 6l4 4'
}
const pref='LXClaspRosehip.lang'
let lang='en'
try{if(localStorage.getItem(pref)==='zh-CN')lang='zh-CN'}catch{}
const tr=k=>strings[k][lang==='en'?0:1]
const issue=code=>Core.issue(code,lang)
const icon=k=>'<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'
const escapeHTML=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const option=(v,text,selected)=>'<option value="'+escapeHTML(v)+'"'+(selected?' selected':'')+'>'+escapeHTML(text)+'</option>'
const types=['choice','string','number','boolean']
const status={accept:'accepted',decline:'declined',cancel:'cancelled'}
let rows=[], origin='sampleData', editing=-1, dirty=false, params=null, result=null, answerError, note, onConfirm
function localize(){
  document.documentElement.lang=lang
  document.title='LXClaspRosehip · '+tr('studio')
  document.querySelectorAll('[data-t],[data-i]').forEach(el=>{
    el.replaceChildren()
    if(el.dataset.i) el.insertAdjacentHTML('afterbegin',icon(el.dataset.i))
    if(el.dataset.t) el.append(tr(el.dataset.t))
  })
  $('close').setAttribute('aria-label',tr('close'))
  $('message').placeholder=tr('empty')
  for(const id of ['en','zh']) $(id).setAttribute('aria-pressed',String((id==='en')===(lang==='en')))
  for(const id of ['request','response']) $('save-'+id).setAttribute('aria-label',tr('export')+' · '+tr(id==='request'?'req':'res'))
}
for(const id of ['en','zh']) $(id).onclick=()=>{
  lang=id==='zh'?'zh-CN':'en'
  try{localStorage.setItem(pref,lang)}catch{}
  localize(); draw()
}
function modal(title,paragraphs,cb){
  $('dialogtitle').textContent=tr(title)
  $('details').replaceChildren(...paragraphs.map(s=>{const p=document.createElement('p');p.textContent=s;return p}))
  $('confirm').hidden=!cb
  onConfirm=cb
  $('dialog').showModal()
}
$('guide').onclick=()=>modal('guide',['help1','help2','help3','help4'].map(tr))
$('words').onclick=()=>modal('words',[tr('wordHelp'),Core.words[lang],Core.words[lang==='en'?'zh-CN':'en']])
$('close').onclick=$('keep').onclick=()=>$('dialog').close()
$('replace').onclick=()=>{$('dialog').close();onConfirm?.()}
function replace(cb){if(dirty) modal('confirm',[tr('loss')],cb);else cb()}
function load(p,source){
  const demo=source==='sampleData', zh=lang==='zh-CN'
  const answers=demo?{layout:zh?'卡片':'Cards',accent:zh?'玫瑰红':'Rose',columns:'2',cover:'true'}:{}
  const schema=p?.requestedSchema
  rows=Object.entries(schema?.properties||{}).map(([key,f])=>({
    key,title:f.title??'',type:f.enum?'choice':f.type,options:f.enum?.join(', ')||'',
    required:schema.required?.includes(key)||false,answer:answers[key]??'',
    minimum:f.minimum??'',maximum:f.maximum??'',minLength:f.minLength??'',maxLength:f.maxLength??''
  }))
  $('message').value=p?.message||''
  origin=source;editing=-1;dirty=source==='loaded';result=answerError=note=null
  draw()
}
$('new').onclick=()=>replace(()=>{load(null,'draft');$('message').focus()})
$('sample').onclick=()=>replace(()=>load(Core.sample(lang),'sampleData'))
$('import').onclick=()=>$('file').click()
$('file').onchange=async()=>{
  const f=$('file').files[0];$('file').value=''
  if(!f)return
  $('import').disabled=true
  $('warning').textContent=tr('reading')
  try{
    if(f.size>65536) throw Error()
    const v=Core.unpack(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer())))
    $('warning').textContent=''
    replace(()=>load(v,'loaded'))
  }catch(e){note=e.code||'json';$('warning').textContent=issue(note)}
  finally{$('import').disabled=false}
}
function change(schema=true){
  dirty=true;result=answerError=note=null
  if(schema) origin='draft'
}
function fieldInput(id,k,v,wide=false){
  const number=['minimum','maximum','minLength','maxLength'].includes(id)
  return '<label class="'+(wide?'wide':'')+'">'+tr(k)+'<input autocomplete="off" spellcheck="false" id="'+id+
    '" maxlength="'+(id==='key'?32:id==='options'?220:number?12:40)+'"'+(number?' inputmode="decimal"':'')+
    ' value="'+escapeHTML(v)+'"></label>'
}
function controls(r){
  const limits=r.type==='number'?['minimum','maximum']:r.type==='string'?['minLength','maxLength']:[]
  return '<div class="editbox">'+fieldInput('title','title',r.title)+fieldInput('key','key',r.key)+
    '<label class="wide">'+tr('type')+'<select id="type">'+types.map(k=>option(k,tr(k),r.type===k)).join('')+'</select></label>'+
    (r.type==='choice'?fieldInput('options','options',r.options,true):'')+
    limits.map(k=>fieldInput(k,k,r[k])).join('')+
    '<div class="edittools"><label><input type="checkbox" id="required" '+(r.required?'checked':'')+'>'+tr('required')+
    '</label><button id="remove">'+tr('remove')+'</button><button id="finish">'+icon('check')+tr('finish')+'</button></div></div>'
}
function heading(r){
  return '<b>'+escapeHTML(r.title||r.key||tr('title'))+'</b><small>'+tr(r.type)+' · <code>'+escapeHTML(r.key)+'</code></small>'
}
function draw(){
  $('fields').innerHTML=rows.map((r,i)=>{
    const name=escapeHTML(r.title||r.key||tr('title')),open=i===editing
    return '<div class="line'+(open?' open':'')+'"><button class="flat openfield" data-edit="'+i+'" aria-expanded="'+open+'"><span class="fieldicon '+r.type+'">'+
      icon(r.type)+'</span><span class="label">'+heading(r)+'</span></button>'+
      '<label class="toggle"><input type="checkbox" role="switch" data-toggle="'+i+'" aria-label="'+tr('required')+' · '+name+'" '+(r.required?'checked':'')+'></label>'+
      '<button data-pencil="'+i+'" class="flat" aria-label="'+tr('edit')+' · '+name+'" aria-expanded="'+open+'">'+icon(open?'check':'edit')+'</button></div>'+
      (open?controls(r):'')
  }).join('')||'<p class="empty">'+tr('noFields')+'</p>'
  $('count').textContent='('+rows.length+'/8)'
  $('add').disabled=rows.length>=8
  if(editing>=0){
    const r=rows[editing]
    for(const key of ['key','title','options','minimum','maximum','minLength','maxLength']){
      if($(key)) $(key).oninput=e=>{
        r[key]=e.target.value;change()
        document.querySelector('.open .label').innerHTML=heading(r)
        preview()
      }
    }
    $('type').onchange=e=>{
      r.type=e.target.value;r.answer=''
      if(r.type==='choice'&&!r.options)r.options=lang==='en'?'Light, Dark':'浅色, 深色'
      change();draw();$('type').focus()
    }
    $('required').onchange=e=>{
      r.required=e.target.checked
      document.querySelector('.open [data-toggle]').checked=r.required
      change();preview()
    }
    $('finish').onclick=()=>toggleEdit(editing)
    $('remove').onclick=()=>modal('remove',[tr('delete')],()=>{
      rows.splice(editing,1);editing=-1;change();draw();$('add').focus()
    })
  }
  preview()
}
function toggleEdit(i){
  editing=editing===i?-1:i
  draw()
  if(editing>=0)$('title').focus()
  else document.querySelector('[data-edit="'+i+'"]').focus()
}
$('fields').onclick=e=>{
  const button=e.target.closest('button[data-edit],button[data-pencil]')
  if(button)toggleEdit(Number(button.dataset.edit??button.dataset.pencil))
}
$('fields').onchange=e=>{
  if(!e.target.hasAttribute('data-toggle'))return
  const i=Number(e.target.dataset.toggle)
  rows[i].required=e.target.checked
  if(editing===i)$('required').checked=rows[i].required
  change();preview()
}
$('message').oninput=()=>{change();preview()}
$('add').onclick=()=>{
  const key=['theme','color','size','bold','style','format','spacing','font','layout'].find(k=>!rows.some(r=>r.key===k))
  rows.push({key,title:'',type:'string',options:'',required:false,answer:''})
  change();toggleEdit(rows.length-1)
}
function build(){
  const schema={type:'object',properties:{},required:[]}
  for(const r of rows){
    if(!Core.validKey(r.key)||Object.hasOwn(schema.properties,r.key)) throw {code:'key',field:r.key}
    const f={type:r.type==='choice'?'string':r.type}
    if(r.title) f.title=r.title
    if(r.type==='choice') f.enum=r.options.split(/[,，]/).map(s=>s.trim())
    for(const limit of r.type==='number'?['minimum','maximum']:r.type==='string'?['minLength','maxLength']:[]){
      if(r[limit]!==undefined&&r[limit]!=='') f[limit]=numeric(r[limit])
    }
    schema.properties[r.key]=f
    if(r.required) schema.required.push(r.key)
  }
  return Core.validate({mode:'form',message:$('message').value,requestedSchema:schema})
}
function numeric(v){return /^-?(?:\d+\.?\d*|\.\d+)$/.test(v)?Number(v):NaN}
function inputRow(r){
  const f=params.requestedSchema.properties[r.key], id='answer-'+r.key
  let hint='',control
  const attrs='id="'+id+'" '+(r.required?'required':'')
  if(r.type==='choice'||r.type==='boolean'){
    const choices=f.enum||['true','false']
    control='<select '+attrs+'>'+option('',tr('choose'),!r.answer)+choices.map(v=>
      option(v,f.enum?v:tr(v==='true'?'yes':'no'),r.answer===v)).join('')+'</select>'
  }else{
    const n=r.type==='number'
    if(n) hint=(f.minimum??-1000)+' – '+(f.maximum??1000)
    else hint=(f.minLength??1)+' – '+(f.maxLength??48)+(lang==='en'?' characters':' 个字符')
    control='<input type="text" autocomplete="off" spellcheck="false" '+attrs+' '+(n?'inputmode="decimal"':'')+
      ' maxlength="'+(n?18:48)+'" value="'+escapeHTML(r.answer)+'">'
  }
  return '<div class="prompt"><label for="'+id+'">'+escapeHTML(r.title||r.key)+
    (r.required?'<span aria-hidden="true" class="star">*</span>':'')+(hint?'<small>'+hint+'</small>':'')+'</label>'+control+'</div>'
}
function preview(){
  $('origin').textContent=tr(origin)
  $('warning').textContent=note?issue(note):''
  $('question').textContent=$('message').value||tr('empty')
  try{params=build()}catch(e){
    params=null
    if(rows.length&&!note){
      const index=rows.findIndex(r=>r.key===e.field)
      $('warning').textContent=(index<0?'':'#'+(index+1)+' · ')+issue(e.code)
    }
  }
  $('inputs').innerHTML=params?rows.map(inputRow).join(''):'<p class="empty">'+tr(rows.length?'unready':'noFields')+'</p>'
  if(params)for(const r of rows)$('answer-'+r.key).oninput=e=>{
    r.answer=e.target.value;change(false);$('warning').textContent='';transcript()
  }
  for(const id of ['accept','decline','cancel','save-request'])$(id).disabled=!params
  transcript()
}
function decide(action){
  if(!params)return
  result=answerError=null
  const r={action}
  if(action==='accept'){
    r.content={}
    for(const f of rows){
      const value=$('answer-'+f.key).value
      if(value==='')continue
      r.content[f.key]=f.type==='number'?numeric(value):f.type==='boolean'?value==='true':value
    }
  }
  try{result=Core.decide(params,r);dirty=true}catch(e){answerError=e}
  transcript()
  if(answerError?.field)$('answer-'+answerError.field)?.focus()
}
for(const k of Object.keys(status)) $(k).onclick=()=>decide(k)
function packet(response){
  return {jsonrpc:'2.0',id:'preview-1',...(response?{result}:{method:'elicitation/create',params})}
}
function renderCode(el,obj){
  const s=JSON.stringify(obj,null,2)
  el.innerHTML=s.replace(/"(?:[^"\\]|\\.)*"(?=:)?|[^"]+/g,(v,i)=>{
    const safe=escapeHTML(v)
    if(v[0]!=='"')return safe
    return s[i+v.length]===':'?'<i>'+safe+'</i>':'<b>'+safe+'</b>'
  })
}
function transcript(){
  $('error').textContent=answerError?issue(answerError.code):''
  for(const el of $('inputs').querySelectorAll('input,select'))el.removeAttribute('aria-invalid')
  if(answerError?.field)$('answer-'+answerError.field)?.setAttribute('aria-invalid','true')
  $('stage').textContent=tr(result?status[result.action]:'live')
  $('decision').textContent=result?result.action:''
  if(params)renderCode($('request'),packet(false))
  else $('request').textContent=tr('invalid')
  $('waiting').hidden=!!result
  $('response').hidden=!result
  $('save-response').disabled=!result
  if(result)renderCode($('response'),packet(true))
  else $('response').textContent=''
}
for(const part of ['request','response']) $('save-'+part).onclick=()=>{
  const blob=new Blob([JSON.stringify(packet(part==='response'),null,2)+'\n'],{type:'application/json'})
  const link=document.createElement('a')
  link.href=URL.createObjectURL(blob)
  link.download='form-'+(part==='request'?part:result.action)+'.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
localize()
load(Core.sample(lang),'sampleData')
