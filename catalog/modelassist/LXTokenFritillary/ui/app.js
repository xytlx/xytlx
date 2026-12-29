'use strict';
const raw=$('raw'), threshold=$('threshold'), modal=$('modal'), content=$('body');
const sample=['type,ms,tokens','request,0,0','delta,342,2'];
let clock=342, count=2;
for(const [gap,added] of [[170,3],[155,4],[135,4],[160,4],[140,5],[155,6],[130,4],[140,5],[150,4],[156,3],
  [820,2],[128,3],[150,4],[138,5],[162,6],[124,5],[139,5],[138,4],[155,5],[145,4],[136,3],[123,3],
  [650,1],[155,3],[143,4],[150,5],[132,5],[150,6],[139,5],[140,4],[151,4],[136,4],[144,3]]){
  clock+=gap;count+=added;sample.push('delta,'+clock+','+count);
}
sample.push('end,'+(clock+86)+','+count);
const textSample=[{type:'request',ms:0},...[['A ',205],['blue ',342],['wave ',520],['crosses ',710],['the ',1300],['bay.',1480]]
  .map(([text,ms])=>({type:'delta',ms,text})),{type:'end',ms:1500}].map(x=>JSON.stringify(x)).join('\n');
let source='source',fileName='',state='ready',issue='',generation=0;
function setText(el,text){
  el.textContent=text;
  if(el.dataset.icon)el.prepend(icon(el.dataset.icon));
}
function feedback(){
  document.body.dataset.state=state;
  $('status').textContent=state==='error'?'':t(state)+(blocked?' · '+t('limited'):'');
  $('export').disabled=state!=='ready'||!report;
  $('error').hidden=state!=='error';
  if(state==='error'){
    $('error').replaceChildren(icon('warning'),document.createTextNode(issue));
    $('error').scrollIntoView({block:'nearest'});
  }
  $('run').disabled=['busy','loading'].includes(state);
  document.querySelector('.results').setAttribute('aria-busy',$('run').disabled);
}
function sourceInfo(){
  const text=raw.value;
  const lines=text?text.split('\n',10001).length:0;
  $('numbers').textContent=Array.from({length:Math.min(lines,10000)},(_,i)=>i+1).join('\n');
  $('numbers').scrollTop=raw.scrollTop;
  $('source').textContent=fileName||t(source);
  $('source').title=$('source').textContent;
  $('size').textContent=(lines>10000?'10000+':lines)+t('lines');
}
function show(){
  const r=report;
  function number(id,n,suffix=''){
    const node=$(id);
    node.textContent=n==null?'—':value(n);
    if(n!=null&&suffix){const small=document.createElement('small');small.textContent=suffix;node.append(small);}
  }
  setText($('firstTitle'),r?firstName():t('firstToken'));
  number('first',r?.firstMs,'ms');number('mean',r?.meanRate,rateUnit());
  number('total',r?.total,unit());number('stallNum',r?.stallCount);
  $('firstKey').textContent=firstName()+(r?' · '+r.firstMs+' ms':'');
  $('gapKey').textContent=t('stall')+(r?' ≥ '+r.stallMs+' ms':'');
  for(const [id,v] of [['duration',r?value(r.durationMs/1000,3)+' s':'—'],
    ['peak',r?.peakRate?value(r.peakRate)+' '+rateUnit():'—'],['tail',r?r.tailMs+' ms':'—']]){
    const el=$(id);el.textContent=t(id);
    const n=document.createElement('b');n.textContent=v;el.append(n);
  }
  view();table();feedback();
}
function translate(){
  document.documentElement.lang=language;
  document.title='LXTokenFritillary · '+t('title');
  for(const el of document.querySelectorAll('[data-t]'))setText(el,t(el.dataset.t));
  $('close').setAttribute('aria-label',t('close'));setText($('close'),'');
  raw.setAttribute('aria-label',t('input'));raw.placeholder=t('placeholder');
  document.querySelector('.scroller').setAttribute('aria-label',t('intervals'));
  $('en').setAttribute('aria-pressed',language==='en');$('zh').setAttribute('aria-pressed',language==='zh-CN');
  if(state==='error'){
    if(fault)issue=t(fault);
    else try{calculate();}catch(e){issue=e.message;}
  }
  sourceInfo();show();
}
function switchTo(lang){
  language=lang;try{localStorage.setItem(key,lang);blocked=false;}catch{blocked=true;}
  const box=document.querySelector('.scroller'),top=box.scrollTop;
  translate();box.scrollTop=top;
}
$('en').onclick=()=>switchTo('en');$('zh').onclick=()=>switchTo('zh-CN');
raw.onscroll=()=>{$('numbers').scrollTop=raw.scrollTop;};
let fault='',restoreThreshold=false;
function clearResult(){
  report=null;selected=-1;onlyStalls=false;generation++;fault='';
}
function edit(){
  clearResult();state=raw.value.trim()?'dirty':'start';show();
}
raw.oninput=()=>{
  source=raw.value?'edited':'empty';fileName='';restoreThreshold=true;sourceInfo();edit();
};
threshold.oninput=()=>{restoreThreshold=false;edit();};
function calculate(){
  const data=Fritillary.parse(raw.value,language);
  const limit=restoreThreshold&&data.stallMs!==undefined?data.stallMs:Number(threshold.value);
  return Fritillary.measure(data.events,limit,language);
}
async function run(){
  clearResult();const id=generation;
  state='busy';feedback();
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  if(id!==generation)return;
  try{
    report=calculate();threshold.value=report.stallMs;restoreThreshold=false;state='ready';
  }catch(e){state='error';issue=e.message;}
  show();document.querySelector('.scroller').scrollTop=0;
}
$('run').onclick=run;
function load(value,kind,name=''){
  raw.value=value;source=kind;fileName=name;restoreThreshold=true;
  raw.scrollTop=0;raw.scrollLeft=0;sourceInfo();cumulative=false;
  if(value)run();else{edit();raw.focus();}
}
function paragraph(text,tag='p'){
  const p=document.createElement(tag);p.textContent=text;content.append(p);return p;
}
function action(id,caption,handler,host=content){
  const b=document.createElement('button');
  b.id=id;b.textContent=caption;b.onclick=()=>{modal.close();handler();};host.append(b);return b;
}
function dialog(title){
  $('heading').textContent=t(title);content.replaceChildren();modal.showModal();
}
function replace(next){
  if(!raw.value||['source','example'].includes(source))return next();
  dialog('replacement');paragraph(t('warning'));
  action('cancel',t('cancel'),()=>{});action('confirm',t('replace'),next);
  $('cancel').focus();
}
$('close').onclick=()=>modal.close();
$('clear').onclick=()=>replace(()=>load('','empty'));
$('samples').onclick=()=>{
  dialog('samples');
  action('tokenExample',t('source'),()=>replace(()=>{threshold.value=500;load(sample.join('\n'),'source');}));
  action('textExample',t('example'),()=>replace(()=>{threshold.value=500;load(textSample,'example');}));
};
$('open').onclick=()=>$('file').click();
$('file').onchange=()=>{
  const file=$('file').files[0];$('file').value='';
  if(!file||!file.name)return;
  replace(async()=>{
    const id=++generation;state='loading';feedback();
    try{
      if(file.size>1048576)throw new Error();
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      if(id===generation)load(text,'file',file.name);
    }catch{
      if(id!==generation)return;
      state='error';fault=file.size>1048576?'large':'readError';issue=t(fault);feedback();
    }
  });
};
function guide(title){
  dialog(title);
  if(title==='help')paragraph(t('intro'));
  paragraph(t('rules'));
  paragraph('type,ms,tokens\nrequest,0,0\ndelta,200,1\ndelta,350,4\nend,360,4','pre');
  paragraph(t('textRule'));
  paragraph('{"type":"request","ms":0}\n{"type":"delta","ms":200,"text":"Hi"}\n{"type":"delta","ms":350,"text":"!"}\n{"type":"end","ms":360}','pre');
  paragraph(t('math'));paragraph(t('caution'));
}
$('format').onclick=()=>guide('format');$('help').onclick=()=>guide('help');
function save(kind){
  const data=kind==='json'?JSON.stringify(report):'\ufeff'+Fritillary.csv(report,language);
  const a=document.createElement('a');
  a.download='LXTokenFritillary-'+(kind==='json'?'report.json':'intervals.csv');
  a.href=URL.createObjectURL(new Blob([data],{type:kind==='json'?'application/json':'text/csv;charset=utf-8'}));
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
$('export').onclick=()=>{
  dialog('export');paragraph(t('saveNote'));
  action('json',t('json'),()=>save('json'));
  action('csv',t('csv'),()=>save('csv')).disabled=!report.segments.length;
};
function find(){
  if(modal.open)return;
  dialog('find');
  const query=document.createElement('input');query.id='query';query.placeholder=t('match');
  query.setAttribute('aria-label',t('match'));
  const results=document.createElement('div');results.id='matches';content.append(query,results);
  query.oninput=()=>{
    results.replaceChildren();
    for(const id of ['open','raw','samples','threshold','run','speed','cumulative','all','stalls','export','format','clear','help','en','zh']){
      const caption=id==='raw'?t('data'):id==='en'?'English':id==='zh'?'简体中文':t(id);
      if(!$(id).disabled&&caption.toLowerCase().includes(query.value.toLowerCase().trim()))
        action('go-'+id,caption,()=>$(id).focus(),results);
    }
    if(!results.childElementCount)results.textContent=t('noMatch');
  };
  query.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();results.querySelector('button')?.click();}};
  query.oninput();query.focus();
}
$('find').onclick=find;
document.addEventListener('keydown',e=>{
  if(e.altKey&&(e.code==='Slash'||e.key==='/')){e.preventDefault();find();}
});
band();load(sample.join('\n'),'source');translate();
