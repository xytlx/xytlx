const example = [
  'Morning light · 06:15 — شرق',
  'قرب النافذة (East) ثلاث زهرات.',
  'Blue ink + 植物手记 / 03',
  'פריחה חדשה ליד השער (B).',
  'Last leaf — 夕暮れ / 18:40'
].join('\n');
const source=$('source');
const format=(id,values)=>t(id).replace(/\{(\w+)\}/g,(_,key)=>values[key]);
let lines=[], modes=[], selected=1, marks=[], sample=true, problem, message='', pending;
function readInput(){
  const text=source.value;
  const next=studio.problem(text);
  if(!next){
    const updated=text.split('\n');
    modes=studio.reconcile(lines,modes,updated);
    lines=updated;
    marks=studio.scan(lines);
    selected=Math.min(selected,lines.length-1);
  }else if(next==='empty'){
    lines=[];modes=[];marks=[];selected=0;
  }
  problem=next;
  message='';
  render();
}
function showMarks(){
  const report=$('report');
  report.parentElement.parentElement.classList.toggle('warning',!problem && marks.length>0);
  report.textContent=problem?t('nothing'):marks.length?format('alert',{n:marks.length}):t('clean');
  if(!problem && marks.length){
    const locations=document.createElement('div');
    locations.textContent=marks.slice(0,12).map(m=>format('location',{n:m.line,c:m.col})+' · '+m.code).join(' / ');
    report.append(locations);
  }
}
function makeRow(i){
  const row=document.createElement('button');
  const num=document.createElement('span'), text=document.createElement('bdi'), mode=document.createElement('span');
  num.className='num';mode.className='mode';
  num.textContent=String(i+1).padStart(2,'0');
  row.append(num,text,mode);
  row.onclick=()=>{
    selected=i;
    message='';
    syncSelection();
  };
  return row;
}
function syncSelection(){
  for(const id of ['ltr','rtl','auto']){
    $(id).disabled=!!problem;
    $(id).ariaPressed=String(!problem && modes[selected]===id);
  }
  $('restore').disabled=!!problem || modes[selected]==='auto';
  $('all').disabled=!!problem || !modes.some(m=>m!=='auto');
  $('n').textContent=problem?'—':format('selection',{n:selected+1});
  const rows=$('rows').children;
  for(let i=0;i<rows.length;i++){
    const row=rows[i], label=row.lastElementChild, text=row.children[1];
    row.ariaPressed=String(i===selected);
    const actual=text.matches(':dir(rtl)')?'rtl':'ltr';
    row.dataset.flow=actual;
    label.textContent=actual.toUpperCase();
    label.title=modes[i]==='auto'?t('auto'):t('manual');
    label.classList.toggle('manual',modes[i]!=='auto');
    row.setAttribute('aria-label',[format('selection',{n:i+1}),lines[i]||t('blank'),t(modes[i]),label.textContent].join(' · '));
  }
  $('active').textContent=problem?'':rows[selected].dataset.flow.toUpperCase();
  $('message').textContent=message?t(message):'';
}
function render(){
  document.title=t('heading')+' · LXScriptKalmia';
  source.placeholder=t('paste');
  $('origin').textContent=source.value?t(sample?'sampleTag':'custom'):'';
  $('chars').textContent=format('chars',{n:[...source.value].length});
  $('lines').textContent=problem?'':lines.length===1?t('one'):format('lines',{n:lines.length});
  $('plain').disabled=$('html').disabled=!!problem;
  $('clear').disabled=!source.value;
  $('empty').hidden=!problem;
  $('empty').textContent=problem?t(problem):'';
  const list=$('rows');
  list.hidden=!!problem;
  const size=problem?0:lines.length;
  while(list.childElementCount>size)list.lastChild.remove();
  for(let i=0;i<size;i++){
    if(!list.children[i])list.append(makeRow(i));
    const text=list.children[i].children[1];
    text.dir=modes[i];
    text.textContent=lines[i]||t('blank');
    text.classList.toggle('blank',!lines[i]);
  }
  syncSelection();
  showMarks();
}
function setMode(id){
  if(problem)return;
  if(id==='all')modes.fill('auto');
  else modes[selected]=id==='restore'?'auto':id;
  message=id==='restore'?'restored':id==='all'?'allDone':'';
  render();
  if(!message)$('message').textContent=format('picked',{n:selected+1,mode:t(id)});
}
function reset(id){
  lines=[];modes=[];
  sample=id==='sample';
  source.value=sample?example:'';
  selected=sample?1:0;
  source.scrollTop=0;
  readInput();
  if(!sample)source.focus();
}
for(const id of ['sample','clear'])$(id).onclick=()=>{
  if(source.value && (!sample || modes.some(m=>m!=='auto'))){
    pending=id;
    $('replace').showModal();
  }else reset(id);
};
$('cancel').onclick=()=>$('replace').close();
$('confirm').onclick=()=>{$('replace').close();reset(pending)};
$('setup').onclick=()=>$('manual').showModal();
$('close').onclick=()=>$('manual').close();
source.oninput=()=>{sample=false;readInput()};
for(const id of ['ltr','rtl','auto','restore','all'])$(id).onclick=()=>setMode(id);
for(const id of ['plain','html'])$(id).onclick=()=>{
  if(problem)return;
  const html=id==='html';
  $(id).disabled=true;
  $('message').textContent=t('busy');
  try {
    const content=html?studio.markup(lines,modes):source.value;
    const file=new Blob([content],{type:html?'text/html;charset=utf-8':'text/plain;charset=utf-8'});
    const url=URL.createObjectURL(file);
    const a=document.createElement('a');
    a.download=html?'paragraphs.html':'paragraphs.txt';
    a.href=url;
    a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
    message='download';
  }catch{message='failure'}
  finally{$(id).disabled=false;$('message').textContent=t(message)}
};
reset('sample');
startLanguage();
