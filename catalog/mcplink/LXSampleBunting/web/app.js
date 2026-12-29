'use strict';
const $=id=>document.getElementById(id);
const all=selector=>[...document.querySelectorAll(selector)];
const key='lxsb.language';
let lang='en';
try{if(localStorage.getItem(key)==='zh-CN')lang='zh-CN'}catch{}
const t=id=>labels[lang][id];
const paths={
  search:'M16 16l5 5 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0',
  moon:'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z',
  help:'M22 12A10 10 0 1 0 2 12a10 10 0 0 0 20 0M9 9a3 3 0 1 1 5 2l-2 2v1m0 3h.1',
  offline:'M9 11V6a3 3 0 0 1 6 0v5M5 11h14v10H5zM12 15v2',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  pen:'m4 15-1 6 6-1L21 8l-5-5Zm9-9 5 5M14 20h7',
  reset:'M3 5v6h6M3 11a9 9 0 1 1 2 7',
  plus:'M12 5v14M5 12h14',remove:'M6 6l12 12M18 6 6 18',
  play:'M6 3v18l14-9Z',stop:'M5 5h14v14H5Z',
  route:'M3 7h17m-5-5 5 5-5 5M21 17H4m5 5-5-5 5-5',
  copy:'M8 8h12v13H8Zm-4 8V3h11',
  steps:'M3 5h4v4H3zm7 2h11M3 15h4v4H3zm7 2h11',
  replay:'M3 4v6h6M3 10a9 9 0 1 1 2 8M10 9l5 3-5 3Z',
  lock:'M5 10h14v11H5ZM8 10V7a4 4 0 1 1 8 0v3',
  check:'M4 12l5 5L20 6',alert:'M12 3 2 21h20ZM12 10v4m0 3h.1',
  ready:'M20 12a8 8 0 1 0-16 0 8 8 0 0 0 16 0M12 9v3l2 2'
};
function icon(name){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  svg.setAttribute('class','ico');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  const path=document.createElementNS(ns,'path');path.setAttribute('d',paths[name]);svg.append(path);return svg;
}
all('[data-icon]').forEach(el=>el.prepend(icon(el.dataset.icon)));
function el(tag,content,cls){
  const node=document.createElement(tag);
  if(content!==undefined)node.textContent=content;
  if(cls)node.className=cls;
  return node;
}
function accessible(node,name){node.setAttribute('aria-label',name);node.title=name}
const stages=['cap','send','receive','check'];
let seq=0,trace=null,busy=false,active=0,finalStep=0,tab='summary',selected=-1;
let custom=false,error=null,timer=null,serial=0,replaying=false;
function addRow(text='',role='user'){
  const row=el('div',undefined,'row'), head=el('div',undefined,'rowHead');
  const label=el('label'), select=el('select'), area=el('textarea',undefined,'message');
  const count=el('small'),remove=el('button',undefined,'remove link');
  for(const value of ['user','assistant']){
    const opt=el('option');opt.value=value;opt.dataset.i=value;select.add(opt);
  }
  select.value=role;area.value=text;area.rows=2;area.maxLength=4096;area.spellcheck=false;
  area.dir='auto';area.id='text-'+(++serial);label.htmlFor=area.id;
  const update=()=>{count.textContent=area.value.length+' / 4096'};
  area.oninput=update;update();
  remove.append(icon('remove'));
  remove.onclick=()=>{
    const next=row.nextElementSibling||row.previousElementSibling;
    if(!next)return;
    row.remove();rowLabels();edited();next.querySelector('textarea').focus();
  };
  head.append(label,select,count,remove);row.append(head,area);$('rows').append(row);
  rowLabels();return area;
}
function rowLabels(){
  const rows=all('.row');
  rows.forEach((row,i)=>{
    const suffix=' '+(i+1);
    row.querySelector('label').textContent=t('message')+suffix;
    accessible(row.querySelector('select'),t('role')+suffix);
    row.querySelectorAll('option').forEach(o=>o.textContent=t(o.value));
    const b=row.querySelector('button');accessible(b,t('remove')+suffix);b.hidden=rows.length===1;
  });
  $('add').disabled=rows.length>=8;
}
function input(){
  const a={messages:all('.row').map(row=>({
    role:row.querySelector('select').value,content:{type:'text',text:row.querySelector('textarea').value}
  })),maxTokens:$('tokens').valueAsNumber,timeoutMs:$('timeout').valueAsNumber,scenario:$('scenario').value};
  if(['matched','mismatch'].includes(a.scenario) && $('reply').value)a.reply=$('reply').value;
  return a;
}
function reset(){
  $('rows').replaceChildren();
  addRow('Confirm the sample ID for the coastal survey: BL-042.');
  $('scenario').value='matched';$('tokens').value='256';$('timeout').value='5000';
  $('reply').value='Sample BL-042 confirmed for the coastal survey.';
  edited(false);
}
function edited(changed=true){
  custom=changed;trace=null;selected=-1;error=null;tab='summary';$('feedback').textContent='';
  render();
}
$('fields').oninput=()=>edited();
$('scenario').onchange=()=>edited();
$('add').onclick=()=>{
  if(all('.row').length>=8)return;
  const a=addRow('',all('.row select').at(-1).value==='user'?'assistant':'user');
  edited();a.focus();
};
function showTab(id){
  tab=id;selected=-1;render();
}
for(const id of ['summary','request','response'])$(id).onclick=()=>showTab(id);
function metrics(data){
  $('metrics').replaceChildren(...data.map(([label,value])=>{
    const cell=el('div');cell.append(el('span',t(label)),el('b',String(value)));return cell;
  }));
}
function steps(){
  const wrap=$('steps');
  if(!wrap.children.length)stages.forEach((s,i)=>{
    const btn=el('button');
    btn.onclick=()=>{selected=i;tab='summary';render()};
    wrap.append(btn);
  });
  [...wrap.children].forEach((btn,i)=>{
    const done=trace && (busy?i<active:i<=finalStep);
    const progress=busy && i===active;
    const warn=done && i===finalStep && trace.status!=='matched';
    const state=progress?'running':warn?trace.status:done?'done':trace&&!busy?'skipped':'pending';
    btn.className=progress?'active':warn?'warn':done?'complete':'';
    btn.disabled=busy || !done;
    btn.setAttribute('aria-pressed',String(i===selected));
    accessible(btn,t(stages[i])+' · '+t(state));
    const mark=el('span');
    if(done)mark.append(icon(warn?'alert':'check'));else mark.textContent=String(i+1);
    btn.replaceChildren(mark,el('span',t(stages[i])));
  });
}
function render(){
  const status=busy?'running':error?'invalid':trace?.status||'ready';
  $('state').dataset.status=status;
  $('state').replaceChildren(icon(status==='matched'?'check':busy||status==='ready'?'ready':'alert'),t(status));
  $('source').textContent=t(custom?'custom':'sample');
  $('fields').disabled=busy;$('run').hidden=busy;$('cancel').hidden=!busy;
  $('save').disabled=$('replay').disabled=!trace || busy;
  $('reset').disabled=busy;
  $('replyField').hidden=!['matched','mismatch'].includes($('scenario').value);
  $('stage').dataset.step=busy?String(active):'';
  const noSend=trace && !busy && !trace.request;
  const cancelling=trace?.cancellation && !busy;
  $('stage').dataset.route=noSend?'none':cancelling?'cancel':'roundtrip';
  $('returnLabel').textContent=t(noSend?'noRequest':cancelling?'notice':'return');
  $('response').textContent=t(cancelling?'cancelJSON':'response');
  const incoming=trace?.response??trace?.cancellation;
  $('request').disabled=busy || !trace?.request;
  $('response').disabled=busy || !incoming;
  for(const id of ['summary','request','response'])$(id).setAttribute('aria-pressed',String(tab===id));
  $('info').hidden=tab!=='summary';$('copy').hidden=$('json').hidden=tab==='summary';
  $('json').textContent=tab==='summary'?'':JSON.stringify(tab==='request'?trace.request:incoming,null,2);
  const i=busy?active:selected;
  let title,note='',reply='';
  if(i>=0){
    title=t(stages[i]);note=t(stages[i]+'Note');
    if(!busy && i===finalStep && status!=='matched')note=t(status+'Note');
    if(!busy && i===2 && trace.response?.result)reply=trace.response.result.content.text;
  }else if(error){
    title=t('invalid');note=t(['tokens','timeoutMs'].includes(error)?error+'Note':'invalidNote');
  }else if(!trace){
    title=t('readyTitle');note=t('readyNote');
  }else if(status==='matched'){
    title=t('matchedTitle');reply=trace.response.result.content.text;
  }else{
    title=t(status);note=t(status+'Note');
  }
  $('outcome').textContent=title;$('note').textContent=note;$('note').hidden=!note;
  $('answer').textContent=reply;$('answer').hidden=!reply;
  if(trace && !busy){
    metrics([['reqId',trace.request?.id??'—'],['resId',trace.response?.id??'—'],['timeoutMs',trace.timeoutMs]]);
  }else metrics([['count',all('.row').length],['limit',$('tokens').value||'—'],['local',t('preview')]]);
  steps();
}
function finish(){
  clearTimeout(timer);busy=false;
  const restore=document.activeElement===$('cancel');
  render();if(restore)$(replaying?'replay':'run').focus();
}
function run(again){
  if(busy)return;
  const a=input();error=Lab.validate(a);
  tab='summary';selected=-1;$('feedback').textContent='';
  if(error){
    trace=null;render();
    (error==='tokens'?$('tokens'):error==='timeoutMs'?$('timeout'):
      all('.message').find(m=>!m.value.trim())||$('reply')).focus();
    return;
  }
  replaying=again;
  if(!again)trace={...Lab.simulate(a,'sim-'+String(++seq).padStart(3,'0')),timeoutMs:a.timeoutMs};
  finalStep=trace.status==='unsupported'?0:['timeout','cancelled','refused'].includes(trace.status)?2:3;
  active=0;busy=true;render();$('cancel').focus({preventScroll:true});
  function advance(){
    if(active===finalStep)return finish();
    active++;render();
    timer=setTimeout(advance,trace.status==='timeout'&&active===2?950:265);
  }
  timer=setTimeout(advance,265);
}
$('run').onclick=()=>run(false);
$('replay').onclick=()=>run(true);
$('cancel').onclick=()=>{
  if(!busy)return;
  if(!replaying){
    trace={...trace,status:'cancelled',response:null};
    if(active===0)trace.request=null;
    if(trace.request)trace.cancellation=Lab.cancel(trace.request.id);
    else delete trace.cancellation;
    finalStep=active;
  }
  finish();
};
$('save').onclick=()=>{
  if(!trace||busy)return;
  const a=el('a');a.download='sampling-trace.json';
  const url=URL.createObjectURL(new Blob([JSON.stringify(trace,null,2)+'\n'],{type:'application/json'}));
  a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
  $('feedback').textContent=t('saved');
};
$('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('json').textContent);$('feedback').textContent=t('copied')}
  catch{
    const range=document.createRange();range.selectNodeContents($('json'));
    const sel=getSelection();sel.removeAllRanges();sel.addRange(range);
    $('feedback').textContent=t('select');
  }
};
$('reset').onclick=()=>$('confirm').showModal();
$('keep').onclick=()=>$('confirm').close();
$('replace').onclick=()=>{$('confirm').close();reset();$('feedback').textContent=t('restored')};
$('help').onclick=()=>$('guide').showModal();
$('close').onclick=()=>$('guide').close();
function themeLabel(){accessible($('theme'),t(document.documentElement.dataset.theme==='dark'?'light':'dark'))}
$('theme').onclick=()=>{
  const root=document.documentElement;
  root.dataset.theme=root.dataset.theme==='dark'?'light':'dark';themeLabel();
};
function language(value,save){
  lang=value;document.documentElement.lang=lang;document.title=t('title')+' · LXSampleBunting';
  all('[data-i]').forEach(node=>node.textContent=t(node.dataset.i));
  $('reply').placeholder=t('placeholder');
  $('en').setAttribute('aria-pressed',String(lang==='en'));$('zh').setAttribute('aria-pressed',String(lang==='zh-CN'));
  $('feedback').textContent='';
  if(save)try{localStorage.setItem(key,lang)}catch{$('feedback').textContent=t('notSaved')}
  themeLabel();rowLabels();render();
}
$('en').onclick=()=>language('en',true);$('zh').onclick=()=>language('zh-CN',true);
window.addEventListener('storage',e=>{if(e.key===key||e.key===null)language(e.newValue==='zh-CN'?'zh-CN':'en',false)});
function choices(){
  const q=$('query').value.trim().toLowerCase();
  const actions=all('.message').map((m,i)=>[m,t('message')+' '+(i+1)]);
  for(const id of ['run','add','tokens','scenario','reply','summary','request','response','save','replay','reset','help','cancel'])
    actions.push([$(id),id==='response'?$(id).textContent:t(id)]);
  actions.push([$('timeout'),t('timeoutMs')]);
  const buttons=[];
  for(const [target,name] of actions){
    if(!name.toLowerCase().includes(q) || target.matches(':disabled') || !target.getClientRects().length)continue;
    const b=el('button',name);
    b.onclick=()=>{$('palette').close();target.focus()};
    buttons.push(b);
  }
  $('choices').replaceChildren(...(buttons.length?buttons:[el('p',t('nothing'))]));
}
$('find').onclick=()=>{$('query').value='';choices();$('palette').showModal();$('query').focus()};
$('query').oninput=choices;
$('query').onkeydown=e=>{
  if(e.key==='Enter'){e.preventDefault();$('choices').querySelector('button')?.click()}
  if(e.key==='Escape'){e.preventDefault();$('palette').close()}
};
$('back').onclick=()=>$('palette').close();
document.addEventListener('keydown',e=>{
  if(e.altKey && (e.code==='Slash'||e.key==='/') && !document.querySelector('dialog[open]')){
    e.preventDefault();$('find').click();
  }
});
reset();language(lang,false);
