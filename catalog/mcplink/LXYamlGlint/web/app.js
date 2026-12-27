const $=id=>document.getElementById(id);
const source=$('source'), result=$('result');
const example='agent: Willow\nmodel: "2.0"\nenabled: true\nretries: 3\ntools:\n  - name: search\n    limit: 10\n  - name: notes\n    limit: null';
const storage='LXYamlGlint.language';
let lang='en';
try{if(localStorage.getItem(storage)==='zh-CN')lang='zh-CN';}catch{}
let from='yaml',origin='sampleLabel',filename='',backup,report,problem,task,notice,noticeTimer,view='types',count=60;
const t=(key,args={})=>words[lang][key].replace(/\{(\w+)\}/g,(_,k)=>args[k]);
const target=()=>from==='yaml'?'json':'yaml';
const loss=()=>report?.warnings.some(w=>w.code==='comment');
function toast(key) {
  clearTimeout(noticeTimer);
  notice=key;
  $('toast').textContent=t(key);
  $('toast').hidden=false;
  noticeTimer=setTimeout(()=>{notice='';$('toast').hidden=true;},3800);
}
function format() {
  document.documentElement.lang=lang;
  document.title='LXYamlGlint · '+from.toUpperCase()+' '+t('to')+' '+target().toUpperCase();
  $('en').setAttribute('aria-pressed',lang==='en');
  $('zh').setAttribute('aria-pressed',lang==='zh-CN');
  document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));
  document.querySelectorAll('[data-label]').forEach(e=>{
    e.setAttribute('aria-label',t(e.dataset.label));
    if(e.tagName==='BUTTON')e.title=t(e.dataset.label);
  });
  $('format').value=from;
  $('start').textContent=$('inFormat').textContent=from.toUpperCase();
  $('end').textContent=$('outFormat').textContent=target().toUpperCase();
  for(const [id,f] of [['inIcon',from],['outIcon',target()]]){
    $(id).className='format '+f;
    $(id).innerHTML=marks[f]; // fixed build-time vector paths
  }
  $('filter').placeholder=t('filter');
  source.placeholder=t('paste',{fmt:from.toUpperCase()});
  result.placeholder=t('output',{fmt:target().toUpperCase()});
  if(notice)$('toast').textContent=t(notice);
}
function language(next,save) {
  lang=next==='zh-CN'?'zh-CN':'en';
  if(save)try{localStorage.setItem(storage,lang);}catch{toast('noStore');}
  format();
  status(document.body.dataset.state);
  inspect();
  if(pending)dialogText();
}
$('en').onclick=()=>language('en',true);
$('zh').onclick=()=>language('zh-CN',true);
window.addEventListener('storage',e=>{if(e.key===storage||e.key===null)language(e.newValue,false);});
$('help').onclick=()=>$('guide').showModal();
$('close').onclick=()=>$('guide').close();

function sync(area){
  const ink=area.parentNode.querySelector('.ink');
  ink.scrollTop=area.scrollTop;
  ink.scrollLeft=area.scrollLeft;
  area.parentNode.querySelector('.nums').scrollTop=area.scrollTop;
}
function piece(container,token,style){
  if(!style){container.append(token);return;}
  const span=document.createElement('span');
  span.className=style;span.textContent=token;container.append(span);
}
function paint(area,fmt){
  const parent=area.parentNode, ink=parent.querySelector('.ink'), lines=area.value.split('\n');
  const gutter=parent.querySelector('.nums');
  parent.style.setProperty('--gutter',lines.length>999?'67px':'');
  gutter.textContent=lines.map((_,i)=>i+1).join('\n')+'\n ';
  const fragment=document.createDocumentFragment();
  // Syntax tinting is decorative only. The actual value stays in a native textarea.
  if(area.value.length>18000)fragment.append(area.value);
  else for(const line of lines){
    const matcher=/"(?:\\.|[^"\\])*"|'(?:''|[^'])*'|#[^\n]*|[^\s,:{}\[\]"'#]+/g;
    let end=0;
    for(const m of line.matchAll(matcher)) {
      const token=m[0];
      const stop=m.index+token.length;
      const style=token[0]==='#'?'c':line[stop]===':'?'k':/^(true|false|null)$/.test(token)?'v':
        /^-?\d/.test(token)?'n':token==='-'?'':'s';
      fragment.append(line.slice(end,m.index));piece(fragment,token,style);
      end=stop;
    }
    fragment.append(line.slice(end)+'\n');
  }
  fragment.append(' ');
  ink.replaceChildren(fragment);
  sync(area);
}
for(const area of [source,result])area.addEventListener('scroll',()=>sync(area));
function stats(value){
  if(!value)return '';
  const l=value.split('\n').length;
  return t(l===1?'one':'stats',{l,n:[...value].length});
}
function status(state){
  document.body.dataset.state=state;
  $('undo').hidden=!backup;
  $('sourceInfo').querySelector('svg').style.display=origin==='sampleLabel'?'':'none';
  $('fileName').textContent=filename||t(origin);
  $('inputStats').textContent=stats(source.value);
  $('outputStats').textContent=stats(result.value);
  $('clear').disabled=!source.value;
  $('copy').disabled=$('save').disabled=state!=='ok';
  $('checkText').textContent=t(({ok:loss()?'lost':'verified',error:'err',empty:'idle',busy:'busy'})[state]);
  $('check').classList.toggle('loss',!!loss());
  $('problem').hidden=!problem;
  source.setAttribute('aria-invalid',!!problem);
  if(problem){
    $('where').textContent=t('where',{l:problem.line,c:problem.column});
    $('detail').textContent=Glint.describe(problem.code,lang);
    source.setAttribute('aria-describedby','problem');
  }else source.removeAttribute('aria-describedby');
}
function locate(pos){
  const lines=source.value.split('\n');
  let n=0;
  for(let i=0;i<pos.line-1;i++)n+=lines[i].length+1;
  source.focus();
  source.setSelectionRange(n+pos.column-1,n+lines[pos.line-1].length);
  source.scrollTop=Math.max(0,(pos.line-3)*parseFloat(getComputedStyle(source).lineHeight));
  sync(source);
}
$('jump').onclick=()=>{if(problem)locate(problem);};
function inspect(){
  const types=report?.types||[], notes=report?.warnings||[];
  $('typeCount').textContent=types.length;
  $('noteCount').textContent=notes.length;
  $('notes').dataset.count=notes.length;
  $('notes').dataset.loss=!!loss();
  for(const id of ['types','notes'])$(id).setAttribute('aria-pressed',view===id);
  $('kind').textContent=t(view==='types'?'kind':'issue');
  const rows=$('rows'),needle=$('filter').value.trim().toLowerCase();
  rows.replaceChildren();
  const items=view==='types'?[...types.slice(1),...types.slice(0,1)]:notes;
  const list=items.filter(item=>item.path.toLowerCase().includes(needle));
  const hints=new Map(notes.filter(w=>w.code!=='comment').map(w=>[w.path,w.code]));
  if(!list.length){
    const p=document.createElement('p');
    p.textContent=t(!report?'noData':items.length?'noMatch':'none');
    rows.append(p);
  }
  for(const item of list.slice(0,count)){
    const row=document.createElement('button');
    row.className='row';
    const tag=item.type||item.code,hint=item.code||hints.get(item.path);
    const meaning=hint?Glint.describe(hint,lang):t('why'+tag);
    for(const [i,content] of [item.line,item.path,t(tag),meaning].entries()){
      const e=document.createElement(['span','code','b','span'][i]);
      if(i===2)e.className=tag;
      e.textContent=content;row.append(e);
    }
    row.title=t('where',{l:item.line,c:item.column});
    row.setAttribute('aria-label',[row.title,item.path,t(tag),meaning].join(' · '));
    row.onclick=()=>locate(item);
    rows.append(row);
  }
  $('more').hidden=count>=list.length;
}
function show(id){
  view=id;count=60;inspect();
}
$('types').onclick=()=>show('types');
$('notes').onclick=()=>show('notes');
$('filter').oninput=()=>show(view);
$('more').onclick=()=>{count+=60;inspect();};
function convert(defer=false){
  clearTimeout(task);
  report=problem=null;
  result.value='';
  status('busy');
  function finish(){
    try{
      if(source.value.trim()){
        report=Glint.convert(from,source.value);
        result.value=report.output;
      }
    }catch(e){problem=e;}
    paint(source,from);paint(result,target());
    status(problem?'error':report?'ok':'empty');
    if(loss())view='notes';
    else if(!report?.warnings.length)view='types';
    inspect();
  }
  if(defer){
    // Never expose the preceding output while waiting for the next edit.
    for(const area of [source,result]) {
      const p=area.parentNode;
      p.querySelector('.ink').textContent=area.value;
      p.querySelector('.nums').textContent='';
      sync(area);
    }
    inspect();
    task=setTimeout(finish,110);
  }else finish();
}
let pending;
function dialogText(){
  $('question').textContent=t(pending.warn?'loss':'replace');
  $('reason').textContent=[pending.warn?t('lossText'):'',pending.replace?t('protect'):''].filter(Boolean).join(' ');
}
function confirmAction(action,replace=false,warn=false){
  if(!replace&&!warn){action();return;}
  pending={action,replace,warn};
  dialogText();
  $('confirm').showModal();
}
$('cancel').onclick=()=>{$('confirm').close();pending=null;};
$('confirm').oncancel=()=>{pending=null;};
$('accept').onclick=()=>{
  const run=pending.action;
  pending=null;
  $('confirm').close();
  run();
};
function current(){
  return {text:source.value,from,origin,filename};
}
function setInput(next){
  source.value=next.text;
  source.scrollTop=source.scrollLeft=0;
  from=next.from;origin=next.origin;filename=next.filename||'';
  $('filter').value='';
  count=60;view='types';
  format();convert();
}
const dirty=()=>source.value!==''&&origin!=='sampleLabel';
function replace(next,warn=false){
  confirmAction(()=>{
    backup=dirty()?current():undefined;
    setInput(next);
    if(!next.text)source.focus();
  },dirty(),warn);
}
source.oninput=()=>{
  backup=null;origin='pasted';filename='';
  $('filter').value='';
  count=60;view='types';
  convert(true);
};
$('clear').onclick=()=>replace({text:'',from,origin:'pasted'});
$('sample').onclick=()=>replace({text:from==='yaml'?example:Glint.convert('yaml',example).output,from,origin:'sampleLabel'});
$('undo').onclick=()=>{
  const previous=backup;
  backup=null;setInput(previous);
};
$('format').onchange=()=>{
  from=$('format').value;
  format();convert();
};
$('swap').onclick=()=>{
  if(!report){
    from=target();format();convert();return;
  }
  replace({text:result.value,from:target(),origin:origin==='sampleLabel'?'sampleLabel':'reverse'},loss());
};
$('open').onclick=()=>$('file').click();
$('file').onchange=async()=>{
  const file=$('file').files[0];
  $('file').value='';
  if(!file)return;
  try{
    if(file.size>4*Glint.MAX)throw Error();
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    if(text.length>Glint.MAX)throw Error();
    const fmt=/\.json$/i.test(file.name)?'json':/\.ya?ml$/i.test(file.name)?'yaml':from;
    replace({text,from:fmt,origin:'pasted',filename:file.name});
  }catch{toast('badFile');}
};
$('copy').onclick=()=>confirmAction(async()=>{
  try {await navigator.clipboard.writeText(result.value);toast('copyOk');}
  catch{result.focus();result.select();toast('copyFail');}
},false,loss());
$('save').onclick=()=>confirmAction(()=>{
  const link=document.createElement('a');
  link.download='converted.'+target();
  link.href=URL.createObjectURL(new Blob([result.value],{type:'text/plain;charset=utf-8'}));
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  toast('saved');
},false,loss());
setInput({text:example,from:'yaml',origin:'sampleLabel'});
