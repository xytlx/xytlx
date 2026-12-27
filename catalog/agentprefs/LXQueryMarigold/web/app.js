'use strict';
const $=selector=>document.querySelector(selector);
const el=(tag,txt,cls)=>{
  const item=document.createElement(tag);
  if(txt!==undefined)item.textContent=txt;
  if(cls)item.className=cls;
  return item;
};
const paths={
  folder:'M3 7V5h6l2 2h10v12H3ZM3 11h18',
  plus:'M12 5v14M5 12h14',
  book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1Zm0 0v14',
  help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 5 2.2Q12 12 12 14M12 17h.01',
  left:'M14 6l-6 6 6 6',right:'M10 6l6 6-6 6',x:'M6 6l12 12M18 6L6 18',
  paper:'M5 3h9l5 5v13H5ZM13 3v6h6M9 13h6M9 17h4',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  checklist:'M9 5H5v16h14V5h-4M9 3h6v4H9Zm-1 11 3 3 5-6',
  later:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',
  tick:'M4 12l5 5L20 6',undo:'M9 4 4 9l5 5M4 9h10a5 5 0 1 1 0 10h-4',
  pause:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M10 9v6M14 9v6',
  lock:'M5 10h14v11H5Zm3 0V7a4 4 0 1 1 8 0v3M12 14v3',
  draft:'m4 16 12-12 4 4L8 20H4ZM13 7l4 4',
  pending:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0'
};
function icon(key){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  svg.classList.add('icon');
  const p=document.createElementNS(svg.namespaceURI,'path');
  p.setAttribute('d',paths[key]);svg.append(p);return svg;
}
const pref='LXQueryMarigold.lang';
let lang='en';
try{if(localStorage.getItem(pref)==='zh-CN')lang='zh-CN';}catch{}
const tr=(k,a,b)=>messages[lang][k].replace('{a}',a).replace('{b}',b);
function label(node,text){
  node.replaceChildren();
  if(node.dataset.icon)node.append(icon(node.dataset.icon));
  if(text)node.append(document.createTextNode(text));
}
function translate(){
  document.documentElement.lang=lang;
  document.title='LXQueryMarigold · '+tr('sheetTag');
  document.querySelectorAll('[data-t],[data-icon]').forEach(n=>label(n,n.dataset.t?tr(n.dataset.t):''));
  for(const n of document.querySelectorAll('[data-close]:not([data-t]),#prev,#next')){
    n.setAttribute('aria-label',tr(n.id||'close'));n.title=tr(n.id||'close');
  }
  $('#en').setAttribute('aria-pressed',lang==='en');
  $('#zh').setAttribute('aria-pressed',lang==='zh-CN');
}
function language(value){
  lang=value;
  try{localStorage.setItem(pref,lang);}catch{}
  translate();render();
}
$('#en').onclick=()=>language('en');$('#zh').onclick=()=>language('zh-CN');
const sample={
  id:'spring-guide',version:'1',title:messages.en.sampleTitle,
  questions:Array.from({length:5},(_,i)=>({
    id:'Q'+(i+1),version:'1',topic:messages.en['t'+i],prompt:messages.en['q'+i],
    context:messages.en['c'+i],options:[0,1,2].map(j=>messages.en['o'+i+j])
  }))
};
let sheet=sample,kind='sampleTag',index=0,filter=false,dirty=false,unsavedOriginal=false;
let saved=new Map(),drafts=new Map(),notice='',warning='';
const questions=()=>sheet.questions;
const current=()=>questions()[index];
const isSample=()=>kind==='sampleTag';
const confirmed=q=>saved.has(q.id)&&!saved.get(q.id).deferred;
const topic=(q,i)=>isSample()?tr('t'+i):q.topic||q.prompt;
const status=q=>drafts.has(q.id)?'draft':confirmed(q)?'answered':saved.has(q.id)?'deferred':'pending';
const state=()=>drafts.get(current().id)||saved.get(current().id);
const num=n=>String(n).padStart(2,'0');
function queue(){
  const done=questions().filter(confirmed).length, total=questions().length;
  $('#title').textContent=isSample()?tr('sampleTitle'):sheet.title;
  $('#tag').textContent=tr(kind);$('#version').textContent='v'+sheet.version;
  $('#progressText').textContent=tr('progress',done,total);
  $('#pct').textContent=Math.round(done/total*100)+'%';
  $('#meter').style.width=done/total*100+'%';
  $('#all').setAttribute('aria-pressed',!filter);$('#pending').setAttribute('aria-pressed',filter);
  $('#pending').textContent=tr('pending')+' ('+(total-done)+')';
  const nav=$('#queue');nav.setAttribute('aria-label',tr('all'));nav.replaceChildren();
  questions().forEach((q,i)=>{
    if(filter && confirmed(q) && !drafts.has(q.id))return;
    const btn=el('button'),s=status(q);
    if(i===index)btn.setAttribute('aria-current','step');
    const info=el('span',undefined,'entry');
    info.append(el('b',topic(q,i)),el('small',tr(s)));
    const mark=el('span',undefined,'mark '+s);
    mark.append(icon({draft:'draft',answered:'tick',deferred:'later',pending:'pending'}[s]));
    btn.title=topic(q,i);
    btn.append(el('span',num(i+1),'number'),info,mark);btn.onclick=()=>go(i);
    nav.append(btn);
  });
  if(!nav.childElementCount)nav.append(el('p',tr('empty')));
  $('#verify').disabled=kind==='replyTag';
  $('#original').disabled=kind==='replyTag';
  $('#original').title=kind==='replyTag'?tr('needOriginal'):tr('original');
  $('#verify').title=kind==='replyTag'?tr('needOriginal'):tr('verifyInfo');
}
function feedback(){
  const q=current(),draft=drafts.has(q.id);
  const fallback=draft?'draftInfo':confirmed(q)?(kind==='replyTag'?'disclaimer':'saved'):saved.has(q.id)?'deferredInfo':'';
  $('#notice').textContent=(notice||fallback)?tr(notice||fallback):'';
  $('#warning').textContent=warning?tr(warning):'';
  $('#clearAnswer').hidden=!draft&&!saved.has(q.id);
  label($('#clearAnswer'),tr(draft?'discard':'clear'));
  label($('#confirm'),tr(confirmed(q)?'update':'confirm'));
}
function edit(value){
  const q=current();
  drafts.set(q.id,{id:q.id,...value});notice='';warning='';
  queue();feedback();
}
function render(){
  queue();
  const q=current(),chosen=state(),area=$('#answers');
  $('#counter').textContent=tr('position',num(index+1),num(questions().length));
  $('#prompt').textContent=isSample()?tr('q'+index):q.prompt;
  $('#context').textContent=isSample()?tr('c'+index):q.context||'';
  $('#meta').textContent=sheet.id+'  /  '+q.id+'  ·  v'+q.version;
  $('#prev').disabled=index===0;$('#next').disabled=index===questions().length-1;
  area.replaceChildren();
  const custom=el('textarea');
  custom.id='custom';custom.rows=2;custom.maxLength=1200;custom.placeholder=tr('placeholder');
  custom.setAttribute('aria-label',tr('custom'));custom.value=chosen?.custom??'';
  custom.hidden=!!q.options.length && chosen?.custom===undefined;
  custom.oninput=()=>edit({custom:custom.value});
  function option(text,checked,onchange,detail){
    const row=el('label',undefined,'option'),radio=el('input');
    radio.type='radio';radio.name='answer';radio.checked=checked;
    radio.onchange=onchange;
    const words=el('span'); words.append(el('b',text));
    if(detail)words.append(el('small',detail));
    row.append(radio,words);area.append(row);return radio;
  }
  q.options.forEach((value,i)=>option(isSample()?tr('o'+index+i):value,chosen?.choice===value,()=>{
    custom.hidden=true;edit({choice:value});
  },isSample()&&index===0?tr('d'+i):''));
  if(q.options.length){
    const customRadio=option(tr('custom'),chosen?.custom!==undefined,()=>{
      custom.hidden=false;edit({custom:custom.value});custom.focus();
    });
    customRadio.id='customRadio';
  }
  area.append(custom);feedback();
}
function go(i,message='',error=''){
  index=i;notice=message;warning=error;
  if(filter&&confirmed(current())&&!drafts.has(current().id))filter=false;
  render();
  $('#prompt').focus({preventScroll:true});
  const bounds=$('.paper').getBoundingClientRect();
  if(bounds.top<0 || bounds.top>innerHeight*.5)$('.paper').scrollIntoView({block:'start'});
}
$('#prev').onclick=()=>go(index-1);$('#next').onclick=()=>go(index+1);
$('#all').onclick=()=>{filter=false;queue();};
$('#pending').onclick=()=>{
  filter=true;
  const i=questions().findIndex(q=>!confirmed(q));
  if(confirmed(current())&&i>=0)go(i);else queue();
};
function record(a){
  saved.set(a.id,a);drafts.delete(a.id);dirty=true;
  const next=questions().findIndex((q,i)=>i>index&&!saved.has(q.id)&&!drafts.has(q.id));
  const first=questions().findIndex(q=>!saved.has(q.id)&&!drafts.has(q.id));
  const target=next>=0?next:first>=0?first:index;
  if(questions().every(confirmed)){filter=false;go(index,'finished');}
  else go(target);
}
$('#confirm').onclick=()=>{
  const q=current(),a=state();
  try{
    if(!a||a.deferred)throw Error();
    Marigold.resume({sheet,answers:[a]});
  }catch{warning='select';feedback();return;}
  record(a);
};
function protect(title,description,action,fn){
  $('#protectTitle').textContent=tr(title);
  $('#protectText').textContent=tr(description);
  $('#replace').textContent=tr(action);
  $('#replace').onclick=()=>{$('#protect').close();fn();};
  $('#protect').showModal();
}
$('#defer').onclick=()=>{
  const later=()=>record({id:current().id,deferred:true});
  if(drafts.has(current().id)||confirmed(current()))protect('lose','loseInfo','defer',later);
  else later();
};
$('#clearAnswer').onclick=()=>{
  if(drafts.has(current().id)){
    protect('loseDraft','discardInfo','discard',()=>{drafts.delete(current().id);go(index);});
  }else protect('lose','loseInfo','clear',()=>{saved.delete(current().id);dirty=true;go(index);});
};
function reply(){
  return Marigold.resume({sheet,answers:questions().filter(q=>saved.has(q.id)).map(q=>saved.get(q.id))});
}
function download(data,type){
  const a=el('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}));
  a.download='LXQueryMarigold-'+type+'.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  warning='';notice=type==='reply'?'downloaded':'originalSaved';feedback();
}
$('#export').onclick=()=>{
  if(drafts.size)return go(questions().findIndex(q=>drafts.has(q.id)),'','exportDraft');
  download(reply(),'reply');dirty=false;unsavedOriginal=false;
};
$('#original').onclick=()=>{download(sheet,'sheet');unsavedOriginal=false;};
const unsaved=()=>dirty||unsavedOriginal||drafts.size;
window.addEventListener('beforeunload',e=>{if(unsaved()){e.preventDefault();e.returnValue=true;}});

function openSheet(data,type){
  const apply=()=>{
    document.querySelectorAll('dialog[open]').forEach(d=>d.close());
    kind=type;sheet=data.sheet;saved=new Map(data.answers.map(a=>[a.id,a]));
    drafts=new Map();filter=false;dirty=false;unsavedOriginal=type==='created';
    if(unsavedOriginal)kind='sheetTag';
    const i=questions().findIndex(q=>!confirmed(q));
    go(Math.max(i,0),unsavedOriginal?'createInfo':type==='replyTag'?'disclaimer':'');
  };
  if(unsaved())protect('protect','protectBody','replace',apply);
  else apply();
}
$('#sample').onclick=()=>openSheet({sheet:sample,answers:[]},'sampleTag');
$('#help').onclick=()=>$('#guide').showModal();
document.querySelectorAll('[data-close]').forEach(btn=>btn.onclick=()=>btn.closest('dialog').close());
let verifying=false,fileRequest=0;
function reader(check){
  verifying=check;
  $('#readTitle').textContent=tr(check?'verify':'open');
  $('#tips').textContent=tr(check?'verifyInfo':'openInfo');
  $('#load').textContent=tr(check?'verify':'open');$('#load').disabled=false;
  $('#problem').textContent='';$('#raw').value='';$('#file').value='';
  $('#source').hidden=false;$('#result').hidden=true;
  $('#reader').showModal();
}
$('#reader').onclose=()=>{fileRequest++;};
$('#open').onclick=()=>reader(false);$('#verify').onclick=()=>reader(true);
$('#file').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  const ticket=++fileRequest;
  $('#raw').value='';
  $('#problem').textContent=tr('loading');$('#load').disabled=true;
  try{
    if(file.size>1048576)throw Error('size');
    const bytes=await file.arrayBuffer();
    if(ticket!==fileRequest)return;
    $('#raw').value=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
    $('#problem').textContent='';
  }catch(err){
    if(ticket===fileRequest)$('#problem').textContent=tr(err.message==='size'?'size':'readFail');
  }finally{if(ticket===fileRequest)$('#load').disabled=false;}
};
function report(data){
  const {items}=Marigold.check(sheet,data),list=$('#report');list.replaceChildren();
  $('#readTitle').textContent=tr('checkTitle');
  $('#resultInfo').textContent=tr('checked',items.filter(x=>x.status==='passed').length,items.length);
  items.forEach(item=>{
    const row=el('li'),info=el('div'),i=questions().findIndex(q=>q.id===item.id);
    info.append(el('b',i<0?item.id:topic(questions()[i],i)));
    info.append(el('small',item.answer?.choice??item.answer?.custom??tr(item.reason)));
    row.append(info,el('span',tr(item.status),item.status));list.append(row);
  });
  $('#source').hidden=true;$('#result').hidden=false;$('#result button').focus();
}
const errorText=e=>tr(Object.hasOwn(messages.en,e.message)?e.message:'format');
$('#load').onclick=()=>{
  try{
    const raw=$('#raw').value;
    if(raw.length>1048576)throw Error('size');
    const data=Marigold.parse(raw);
    if(verifying)return report(data);
    if(data&&Object.hasOwn(data,'answers'))openSheet(Marigold.resume(data),'replyTag');
    else openSheet({sheet:Marigold.create(data),answers:[]},'sheetTag');
  }catch(err){$('#problem').textContent=errorText(err);}
};
function addQuestion(){
  const box=el('div',undefined,'form');
  for(const [key,len] of [['ask',500],['context',1200],['variants',1608]]){
    const label=el('label',tr(key)),input=el(key==='variants'?'textarea':'input',undefined,key);
    input.maxLength=len;label.append(input);box.append(label);
  }
  const remove=el('button',tr('remove'));
  remove.onclick=()=>{box.remove();formState();};
  box.append(remove);$('#forms').append(box);formState();
  box.querySelector('input').focus();
}
function formState(){
  const forms=document.querySelectorAll('.form');
  forms.forEach(box=>box.querySelector('button').hidden=forms.length===1);
  $('#add').disabled=forms.length>=30;
}
$('#new').onclick=()=>{
  $('#sheetTitle').value='';$('#forms').replaceChildren();$('#buildError').textContent='';
  addQuestion();$('#builder').showModal();$('#sheetTitle').focus();
};
$('#add').onclick=addQuestion;
$('#start').onclick=()=>{
  const title=$('#sheetTitle').value;
  const items=[...document.querySelectorAll('.form')].map((box,i)=>({
    id:'Q'+(i+1),version:'1',prompt:box.querySelector('.ask').value,context:box.querySelector('.context').value,
    options:box.querySelector('.variants').value.split('\n').filter(s=>s.trim())
  }));
  try{
    if(!title.trim()||items.some(q=>!q.prompt.trim()))throw Error('fill');
    const sheet=Marigold.create({id:'sheet-'+crypto.randomUUID(),version:'1',title,questions:items});
    openSheet({sheet,answers:[]},'created');
  }catch(err){$('#buildError').textContent=errorText(err);}
};
translate();render();
