'use strict';
const $=id=>document.getElementById(id);
const all=selector=>document.querySelectorAll(selector);
const icons={
 shield:'M12 2 3 6v5c0 5 5 9 9 11 4-2 9-6 9-11V6L12 2Z M8 11l3 3 5-5',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM15 15l6 6',
 book:'M3 4h6l3 2 3-2h6v15h-6l-3 2-3-2H3ZM12 6v15',
 moon:'M21 14A9 9 0 0 1 10 3a9.5 9.5 0 1 0 11 11Z',
 sun:'M17 12a5 5 0 1 0-10 0 5 5 0 1 0 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
 file:'M5 2h9l5 5v15H5ZM13 2v6h6M9 12h6m-6 4h4',
 folder:'M2 18V5h8l2 3h8v3M2 19l4-8h16l-4 8Z',
 code:'M7 6l-5 6 5 6M17 6l5 6-5 6M14 3l-4 18',
 download:'M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5',
 report:'M4 2h15v10M4 2v20h7M8 7h7M8 11h3m6 3v8m-3-3 3 3 3-3',
 panel:'M3 4h18v16H3ZM15 4v16M6 9h6m-6 4h3',
 up:'M6 15l6-6 6 6',down:'M6 9l6 6 6-6',x:'M6 6l12 12M6 18 18 6',
 warning:'M12 2 2 20h20ZM12 9v4m0 3v.1',
 time:'M21 12a9 9 0 1 0-18 0 9 9 0 1 0 18 0ZM12 7v5l4 2',
 copy:'M9 9h12v12H9ZM4 15H3V3h12v2'
};
const svg=name=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[name]+'"/></svg>';
for(const el of all('[data-icon]')) el.innerHTML=svg(el.dataset.icon);
const escapeText=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const key='lxharcelandine.language';
let language='en';
try{if(localStorage.getItem(key)==='zh-CN') language='zh-CN'}catch{}
const t=k=>labels[language][k];
const num=x=>Number(x.toFixed(3)).toString();
const demo=[
  ['GET','/v1/store',200,0,136,26,14,30],
  ['GET','/v1/categories',200,88,224,12,16,31],
  ['GET','/v1/products',200,156,388,24,32,98],
  ['POST','/v1/cart/items',201,228,172,0,26,18],
  ['GET','/v1/reviews',200,314,286],
  ['GET','/v1/inventory',200,385,190,0,14,36],
  ['PATCH','/v1/cart',204,515,128,0,22,0],
  ['POST','/v1/coupons',404,623,243,32,34,24],
  ['GET','/v1/shipping',200,714,214],
  ['POST','/v1/checkout',201,862,338,28,42,65],
  ['GET','/v1/orders',200,null,148],
  ['GET','/v1/receipt',200,1100,null]
].map(([method,path,status,offset,length,setup,send,receive],i)=>({
  method,url:'https://shop.example'+path+(i===2?'?page=3&sort=price':''),
  ...(offset===null?{}:{startedDateTime:new Date(Date.UTC(2026,5,18,9,41,12,offset)).toISOString()}),
  ...(length===null?{}:{durationMs:length}),
  ...(setup===undefined?{}:{timings:{connect:setup,send,wait:length-setup-send-receive,receive}}),
  httpVersion:'HTTP/2',headers:{Accept:'application/json','X-Run':'sample'},
  ...(method!=='GET'?{body:'{"quantity":2}'}:{}),
  response:{status,headers:{'Content-Type':'application/json'},...(status===204?{}:{body:'{"sample":true}'})}
}));
const example=demo.map(r=>JSON.stringify(r)).join('\n');
$('snippet').textContent=JSON.stringify({method:'GET',url:'https://shop.example/v1/store',
  startedDateTime:'2026-06-18T09:41:12Z',durationMs:136,response:{status:200}},null,2);
let text=example,kind='sample',filename='',includeBodies=false,model,first,span;
let mode='all',selected=2,tab='detailsTab',shown=[],inputCode='',timer,draftIsSample=false;
const entry=r=>model.har.log.entries[r.entry];
function toast(k){
  clearTimeout(timer);
  $('toast').textContent=t(k); $('toast').hidden=false;
  if(k!=='busy') timer=setTimeout(()=>$('toast').hidden=true,3200);
}
function parse(value){
  return Celandine.convert(value,{language,includeBodies});
}
function renderLocale(){
  document.documentElement.lang=language;
  document.title=t('title')+' · LXHarCelandine';
  for(const el of all('[data-t]')) el.textContent=t(el.dataset.t);
  for(const el of all('[data-label]')){
    const label=t(el.dataset.label);
    el.setAttribute('aria-label',label);
    if(el.tagName==='INPUT') el.placeholder=label;
    else if(el.tagName==='BUTTON') el.title=label;
  }
  $('en').setAttribute('aria-pressed',language==='en');
  $('zh').setAttribute('aria-pressed',language==='zh-CN');
  $('editLang').textContent=language==='en'?'简体中文':'English';
  $('legend').innerHTML=['setup','send','wait','receive','total'].map(k=>'<span><b class="'+k+'"></b>'+t(k)+'</span>').join('');
  showError(inputCode);
}
function switchLang(l){
  language=l;
  try{localStorage.setItem(key,l)}catch{}
  const y=$('detail').scrollTop;
  $('toast').hidden=true;
  model=parse(text);renderLocale();render();$('detail').scrollTop=y;
}
$('en').onclick=()=>switchLang('en');
$('zh').onclick=()=>switchLang('zh-CN');
$('editLang').onclick=()=>switchLang(language==='en'?'zh-CN':'en');
$('theme').onclick=()=>{
  const dark=document.body.classList.toggle('dark');
  $('theme').innerHTML=svg(dark?'sun':'moon');
};
function phases(e){
  const x=e.timings;
  if(e._timingSource==='total') return [['total',e.time]];
  return [['setup',(x.blocked||0)+(x.dns||0)+(x.connect||0)],['send',x.send],['wait',x.wait],['receive',x.receive]];
}
function segments(e){
  return phases(e).map(([k,v])=>'<b class="'+k+'" style="width:'+(e.time?100*v/e.time:0)+'%" title="'+t(k)+' · '+num(v)+' ms"></b>').join('');
}
function render(){
  const {report,har:{log:{entries}}}=model;
  first=entries.length?Math.min(...entries.map(e=>Date.parse(e.startedDateTime))):0;
  span=Math.max(0,...entries.map(e=>Date.parse(e.startedDateTime)-first+e.time));
  $('duration').textContent=entries.length?'·  '+num(span)+' ms '+t('span'):'';
  $('filename').textContent=kind==='sample'?'storefront.jsonl':filename||t(kind);
  $('filename').title=$('filename').textContent;
  $('kind').textContent=t(kind==='sample'?'sample':'own');
  $('export').disabled=!entries.length;
  $('summary').textContent=t(includeBodies?'kept':'protected');
  $('summary').className=includeBodies?'alert':'';
  $('scale').innerHTML=!span?'ms':[0,1,2,3,4].map(i=>'<span>'+num(span*i/4)+(i===4?' ms':'')+'</span>').join('');
  for(const [k,count] of Object.entries({all:report.total,ready:report.exported,skipped:report.skipped})){
    $(k).innerHTML=t(k)+' <b>'+count+'</b>';
    $(k).setAttribute('aria-pressed',mode===k);
  }
  const needle=$('filter').value.toLowerCase().trim();
  shown=report.rows.filter(r=>{
    const e=entry(r);
    if((mode==='ready'&&!e)||(mode==='skipped'&&e)) return false;
    const value=e?[e.request.url,e.request.method,e.response.status]:r.messages;
    return [r.index,...value].join(' ').toLowerCase().includes(needle);
  });
  if(!shown.some(r=>r.index===selected)) selected=shown[0]?.index;
  $('list').innerHTML=shown.map(r=>{
    const e=entry(r);
    let cells;
    if(e){
      const url=new URL(e.request.url);
      const start=Date.parse(e.startedDateTime)-first;
      cells='<span class="method '+(e.request.method==='GET'?'get':e.request.method==='POST'?'post':'other')+'">'+escapeText(e.request.method)+'</span>'+
        '<span class="endpoint" title="'+escapeText(e.request.url)+'">'+escapeText(url.pathname==='/'?url.host:url.pathname)+'</span>'+
        '<span class="status '+(e.response.status>=400?'alert':'')+'">'+e.response.status+'</span>'+
        '<span class="track" aria-hidden="true"><span class="bar" style="left:'+(span?100*start/span:0)+'%;width:'+(span?100*e.time/span:0)+'%" title="+'+num(start)+' ms · '+num(e.time)+' ms">'+segments(e)+'</span></span>'+
        '<span class="elapsed">'+num(e.time)+' ms</span>';
    }else{
      const code=r.errors[0];
      const issue=({start:'missingStart',duration:'duration',json:'badJSON'})[code]||'invalid';
      cells='<span class="bad">'+svg('warning')+t(issue)+'</span><span class="omit">'+t('skipped')+'</span><span class="track gap"></span><span class="elapsed">—</span>';
    }
    return '<button class="grid record" data-index="'+r.index+'" aria-pressed="'+(selected===r.index)+'"><span>'+String(r.index).padStart(2,'0')+'</span>'+cells+'</button>';
  }).join('')||'<div class="empty">'+t('nothing')+'<button class="link" id="reset">'+t('reset')+'</button></div>';
  if($('reset')) $('reset').onclick=()=>{mode='all';$('filter').value='';render();$('filter').focus()};
  inspect();
}
function select(index,scroll=false){
  selected=index;
  for(const el of all('.record')){
    const active=Number(el.dataset.index)===index;
    el.setAttribute('aria-pressed',active);
    if(scroll&&active) el.scrollIntoView({block:'nearest'});
  }
  inspect();
}
$('list').onclick=ev=>{
  const row=ev.target.closest('.record');
  if(row) select(Number(row.dataset.index));
};
for(const k of ['all','ready','skipped']) $(k).onclick=()=>{mode=k;render()};
$('filter').oninput=render;
$('prev').onclick=()=>select(shown[shown.findIndex(r=>r.index===selected)-1].index,true);
$('next').onclick=()=>select(shown[shown.findIndex(r=>r.index===selected)+1].index,true);
for(const k of ['detailsTab','headersTab','harTab']) $(k).onclick=()=>{tab=k;inspect()};
function inspect(){
  const i=shown.findIndex(r=>r.index===selected),r=shown[i],e=r&&entry(r);
  $('prev').disabled=i<=0;
  $('next').disabled=i===-1||i===shown.length-1;
  $('number').textContent=r?'#'+String(r.index).padStart(2,'0'):'';
  for(const k of ['detailsTab','headersTab','harTab']){
    $(k).disabled=k!=='detailsTab'&&!e;
    $(k).setAttribute('aria-pressed',(e?tab:'detailsTab')===k);
  }
  let html='';
  if(!r) html='<p>'+t('blank')+'</p>';
  else if(!e){
    html='<h3 class="bad">'+svg('warning')+t('omit')+'</h3><strong>'+t(model.report.format==='jsonl'?'line':'item')+' '+r.index+'</strong>'+
      r.messages.map(m=>'<p>'+escapeText(m)+'</p>').join('')+'<p class="note">'+t('fix')+'</p>';
  }else if(tab==='harTab'){
    html='<button class="link" id="copy">'+svg('copy')+t('copy')+'</button><pre id="raw">'+escapeText(JSON.stringify(e,null,2))+'</pre>';
  }else if(tab==='headersTab'){
    for(const side of ['request','response']){
      html+='<h3>'+t(side)+'</h3>';
      html+=e[side].headers.map(h=>'<div class="pair"><code>'+escapeText(h.name)+'</code><span>'+t('redacted')+'</span></div>').join('')||'<p>'+t('noHeaders')+'</p>';
    }
  }else{
    const pair=(name,value)=>'<div class="pair"><span>'+name+'</span><strong>'+value+'</strong></div>';
    const v=r.removed;
    html='<div class="url"><b>'+escapeText(e.request.method)+'</b> '+escapeText(e.request.url)+'</div>'+
      pair(t('status'),'<span class="status '+(e.response.status>=400?'alert':'')+'">'+e.response.status+'</span>')+
      pair(t('start'),escapeText(e.startedDateTime))+pair(t('protocol'),e.request.httpVersion||t('unknown'))+
      '<div class="line"></div><h3>'+svg('time')+t('phase')+'<strong>'+num(e.time)+' ms</strong></h3>'+
      '<div class="bar big">'+segments(e)+'</div>'+
      phases(e).map(([k,v])=>pair('<b class="swatch '+k+'"></b>'+t(k),num(v)+' ms')).join('')+
      (r.timing==='total'?'<p class="note">'+escapeText(r.messages[0])+'</p>':'')+
      '<div class="line"></div><h3>'+svg('shield')+t('privacy')+'</h3>'+
      [['headerValues',v.headers],['queryValues',v.query],['bodyValues',v.bodies]].map(([k,x])=>pair(t(k),x+' '+t('hidden'))).join('')+
      (v.credentials||v.fragment?'<p>'+t('masked')+'</p>':'');
  }
  $('detail').innerHTML=html;
  $('detail').scrollTop=0;
  if($('copy')) $('copy').onclick=async()=>{
    try{await navigator.clipboard.writeText($('raw').textContent);toast('copied')}catch{toast('manual')}
  };
}
function showError(code){
  inputCode=code;
  $('inputError').textContent=code?Celandine.messages[code][language==='en'?0:1]:'';
}
$('edit').onclick=()=>{
  $('source').value=text;
  $('bodies').checked=includeBodies;
  draftIsSample=kind==='sample';
  showError('');$('editor').showModal();$('source').focus();$('source').select();
};
$('source').oninput=()=>{draftIsSample=false;$('bodies').checked=false;showError('')};
$('clear').onclick=()=>{$('source').value='';$('source').oninput();$('source').focus()};
$('example').onclick=()=>{$('source').value=example;draftIsSample=true;$('bodies').checked=false;showError('')};
$('guide').onclick=()=>$('help').showModal();
for(const el of all('.close')) el.onclick=()=>el.closest('dialog').close();
function replaceInput(value,type,name,bodies){
  const result=Celandine.convert(value,{language,includeBodies:bodies});
  text=value;kind=type;filename=name;includeBodies=bodies;model=result;
  selected=undefined;tab='detailsTab';mode='all';$('filter').value='';
  render();$('list').scrollTop=0;
}
async function check(fromFile,file){
  $('workspace').inert=true;
  for(const id of ['apply','import','edit','export']) $(id).disabled=true;
  toast('busy');
  try{
    if(fromFile&&file.size>Celandine.limit) throw Error();
    const value=fromFile?new TextDecoder('utf8',{fatal:true}).decode(await file.arrayBuffer()):$('source').value;
    await new Promise(resolve=>setTimeout(resolve,45));
    if(!fromFile&&!$('editor').open) return;
    replaceInput(value,fromFile?'own':draftIsSample?'sample':filename?'edited':'pasted',fromFile?file.name:'',!fromFile&&$('bodies').checked);
    if(!fromFile) $('editor').close();
    toast('applied');
  }catch(e){
    if(fromFile||!Celandine.messages[e.code]) toast('failed');
    else{$('toast').hidden=true;showError(e.code)}
  }finally{
    $('workspace').inert=false;
    for(const id of ['apply','import','edit']) $(id).disabled=false;
    $('export').disabled=!model.report.exported;
  }
}
$('apply').onclick=()=>check(false);
$('import').onclick=()=>$('file').click();
$('file').onchange=()=>{
  const file=$('file').files[0];
  $('file').value='';
  if(file) check(true,file);
};
function download(har){
  const a=document.createElement('a');
  const data=har?model.har:model.report;
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}));
  a.download='LXHarCelandine'+(har?'.har':'-omissions.json');
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  toast(har?'saved':'sent');
}
$('export').onclick=()=>download(true);
$('report').onclick=()=>download(false);
function matchActions(){
  const q=$('command').value.toLowerCase().trim();
  const ids=['import','edit','export','report','filter','guide','theme','ready','skipped'];
  $('choices').replaceChildren();
  for(const id of ids){
    if($(id).disabled||!t(id).toLowerCase().includes(q)) continue;
    const b=document.createElement('button');b.textContent=t(id);
    b.onclick=()=>{$('palette').close();$(id).focus()};
    $('choices').append(b);
  }
  if(!$('choices').childElementCount) $('choices').textContent=t('noAction');
}
$('find').onclick=()=>{
  $('command').value='';matchActions();$('palette').showModal();$('command').focus();
};
$('command').oninput=matchActions;
$('command').onkeydown=e=>{
  if(e.key==='Enter'){e.preventDefault();$('choices').firstElementChild?.click()}
};
document.addEventListener('keydown',e=>{
  if(e.altKey&&(e.key==='/'||e.code==='Slash')&&!document.querySelector('dialog[open]')){
    e.preventDefault();$('find').onclick();
  }
});
model=parse(text);
renderLocale();
render();
