'use strict';
const K=Kyanite, $=id=>document.getElementById(id);
const src=$('source'), target=$('expected');
const key='LXEscapeKyanite.language';
let lang='en';
try{if(localStorage.getItem(key)==='zh-CN') lang='zh-CN';}catch{}
const tr=(name,params={})=>messages[lang][name].replace(/\{(\w+)\}/g,(_,k)=>params[k]);
const put=(id,text)=>$(id).textContent=text;
const show=(id,yes)=>$(id).hidden=!yes;
const element=(tag,cls='',text='')=>{
  const el=document.createElement(tag);
  el.className=cls; el.textContent=text;
  return el;
};
const strokes={
 lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3 M12 17v.2',
 box:'M12 2l9 5v10l-9 5-9-5V7z M3 7l9 5 9-5 M12 12v10 M8 4.5l9 5',
 down:'m6 9 6 6 6-6',undo:'M9 5 3 11l6 6 M4 11h11a5 5 0 0 1 5 5v2',
 save:'M12 3v12 M7 10l5 5 5-5 M4 15v5h16v-5',
 braces:'M9 3H7c-3 0 1 9-5 9 6 0 2 9 5 9h2 M15 3h2c3 0-1 9 5 9-6 0-2 9-5 9h-2',
 clear:'m3 14 11-11 7 7-10 10H9z M7 10l7 7 M11 20h10',
 tree:'M3 3h6v5H3z M6 8v10h7 M6 12h7 M13 10h7v4h-7z M13 16h7v5h-7z',
 layers:'m3 7 9-5 9 5-9 5z M3 12l9 5 9-5 M3 17l9 5 9-5',
 ruler:'M3 6h18v12H3z M7 6v5 M12 6v3 M17 6v5',
 left:'m15 6-6 6 6 6',right:'m9 6 6 6-6 6',arrow:'M3 12h18 M15 6l6 6-6 6',
 locate:'M12 2v5 M12 17v5 M2 12h5 M17 12h5 M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
 wand:'m3 18 12-12 3 3L6 21z M11 10l3 3 M6 3v5 M3.5 5.5h5 M19 14v6 M16 17h6 M18 2h.1',
 type:'M5 7V4h14v3 M12 4v16 M8 20h8'
};
function icon(name){
  const el=element('i');
  el.setAttribute('aria-hidden','true');
  el.innerHTML='<svg viewBox="0 0 24 24"><path d="'+strokes[name]+'"/></svg>';
  return el;
}
document.querySelectorAll('[data-i]').forEach(el=>el.replaceWith(icon(el.dataset.i)));

const samples={
  line:[String.raw`{
  "message": "Hello\\n世界 🌏",
  "locale": "zh-CN",
  "labels": [
    "\uC548\uB155",
    "\u4F60\u597D"
  ],
  "folder": "C:\\notes\\today",
  "status": "Ready \u2713"
}`,'Hello\n世界 🌏'],
  unicode:[String.raw`{
  "label": "海岸 · \\u84DD色",
  "theme": "ocean",
  "layers": [
    "水面 \uD83C\uDF0A",
    "深度 12 m"
  ],
  "note": "Keep \\n literal"
}`,'海岸 · 蓝色'],
  hangul:[String.raw`{
  "title": "\uBCC4\uBE5B \uC9C0\uB3C5 ✦",
  "language": "ko",
  "legend": {
    "east": "동쪽",
    "west": "서쪽"
  },
  "symbol": "\uD83C\uDF19"
}`,'별빛 지도 ✦'],
  path:[String.raw`{
  "path": "C:\\notes\\today",
  "labels": ["path", "literal"],
  "quote": "Say \"hello\"",
  "icon": "\uD83D\uDE80"
}`,'C:\\notes\\today'],
  invalid:[String.raw`{
  "message": "Signal \u26`]
};
let example, nodes=[],index=0, problem=null, focus=0, comparison, comparing=false;
let options=[],choice=0,reviewing=false,notice='',timer,resetAction;
let targets=new Map(),history=[];
const node=()=>nodes[index];
const row=()=>comparison?.rows[focus];
const current=()=>options[choice];
const mapping={'\n':'LF','\t':'TAB','\r':'CR',' ':'SP','\b':'BS','\f':'FF','\0':'NUL','\u200b':'ZW','\u00a0':'NBSP'};
const glyph=c=>mapping[c]??(/[\p{Cc}\p{Cf}\p{Z}]/u.test(c)?K.code(c):c);
const pointer=n=>n.path?JSON.stringify(n.path).slice(1,-1):tr('root');
const abbreviate=text=>text.length>46?text.slice(0,45)+'…':text;
const at=(l,c)=>tr('at',{l,c});
function message(id=''){
  notice=id;
  put('status',tr(id||(example?'demo':'units')));
}
function load(name){
  example=name;
  const [s,expected]=samples[name]??[''];
  src.value=s;src.scrollTop=src.scrollLeft=0;
  targets=new Map();
  if(expected!==undefined) targets.set(0,expected);
  index=0;history=[];notice='';
  readSource();
  if(!name) src.focus();
}
function protect(name){
  if(history.length||(!example&&(src.value||targets.size))){
    resetAction=()=>load(name);
    $('protect').showModal();
  }else load(name);
}
$('keep').onclick=()=>$('protect').close();
$('discard').onclick=()=>{$('protect').close();resetAction();};
$('clear').onclick=()=>protect('');
$('examples').onchange=e=>{const name=e.target.value;e.target.value='';protect(name);};
$('guide').onclick=()=>$('help').showModal();
$('close').onclick=()=>$('help').close();

function paint(){
  const s=src.value;
  $('paint').replaceChildren();
  if(s.length>K.limit){
    $('gutter').textContent='';
    src.style.color='var(--ink)';
    return;
  }
  src.style.color='';
  const lines=s.split('\n').length;
  put('gutter',Array.from({length:lines},(_,i)=>i+1).join('\n')+'\n ');
  const p=$('paint'), selected=node(), r=row();
  const from=problem?.offset??r?.start, to=problem?from+1:r?.end;
  function part(parent,start,end){
    if(from>=start&&from<end){
      parent.append(s.slice(start,from),element('mark','',s.slice(from,to)),s.slice(to,end));
    }else parent.append(s.slice(start,end));
  }
  let pos=0;
  for(const m of s.matchAll(/"(?:\\.|[^"\\])*"/g)){
    const start=m.index,end=start+m[0].length;
    part(p,pos,start);
    const cls=start===selected?.start?'text picked':/^\s*:/.test(s.slice(end))?'key':'text';
    const el=element('span',cls);
    part(el,start,end);
    p.append(el);
    pos=end;
  }
  part(p,pos,s.length);
  if(problem?.offset===s.length)p.append(element('mark','',' '));
  p.append('\n ');
  sync();
}
function sync(){
  $('paint').scrollTop=$('gutter').scrollTop=src.scrollTop;
  $('paint').scrollLeft=src.scrollLeft;
}
src.onscroll=sync;
function locate(start,end){
  src.focus();
  src.setSelectionRange(start,end);
  const p=K.location(src.value,start);
  src.scrollTop=Math.max(0,(p.line-3)*parseFloat(getComputedStyle(src).lineHeight));
  if(src.scrollWidth>src.clientWidth){
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    const font=getComputedStyle(src);
    ctx.font=font.fontSize+' '+font.fontFamily;
    const line=src.value.slice(0,start).split('\n').at(-1);
    src.scrollLeft=Math.max(0,ctx.measureText(line).width-src.clientWidth*.45);
  }
  sync();
}
$('locate').onclick=()=>{const r=row();if(r)locate(r.start,r.end);};
function renderTree(){
  put('total',nodes.length);
  const tree=$('tree'),scroll=tree.scrollTop;
  tree.replaceChildren();
  for(const n of nodes){
    const b=element('button','node');
    const path=pointer(n),preview=JSON.stringify(n.value).slice(1,-1)||tr('emptyString');
    b.append(icon('type'),element('span','',path),element('span','',abbreviate(preview)));
    b.title=path;
    b.setAttribute('aria-pressed',n===node());
    b.onclick=()=>{
      index=n.index;
      selectString();
      tree.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
      src.scrollTop=Math.max(0,(K.location(src.value,n.start).line-4)*parseFloat(getComputedStyle(src).lineHeight));
      sync();
    };
    tree.append(b);
  }
  tree.scrollTop=scroll;
}
function sourceStatus(){
  const empty=!src.value.trim();
  show('sample',!!example);
  put('valid',tr(empty?'idle':problem?'bad':'ready'));
  $('valid').className=problem&&!empty?'bad':'';
  put('length',tr('chars',{n:src.value.length}));
  $('save').disabled=!!problem;
  $('undo').disabled=!history.length;
  show('error',problem&&!empty);
  $('error').replaceChildren();
  if(problem&&!empty){
    const btn=element('button','small',tr('show'));
    btn.onclick=()=>locate(problem.offset,problem.offset+1);
    $('error').append(element('p','',at(problem.line,problem.column)+' · '+errors[lang][problem.reason]),btn);
  }
  show('empty',!node());show('results',!!node());show('path',!!node());
  put('empty',tr(empty?'empty':problem?'err':'none'));
  put('path',node()?pointer(node()):'');
  message(notice);
}
function readSource(){
  try{nodes=K.parse(src.value);problem=null;}
  catch(e){nodes=[];problem=e;}
  if(index>=nodes.length)index=0;
  selectString();
}
function selectString(){
  comparison=null;
  target.value=targets.get(index)??'';
  options=node()?K.options(node()):[];
  reviewing=false;choice=0;
  const menu=$('options');
  menu.replaceChildren();
  if(options.length>1){
    const fragment=document.createDocumentFragment();
    options.forEach((v,i)=>fragment.append(new Option((v.index+1)+' · '+v.before,String(i))));
    menu.append(fragment);
  }
  renderTree();sourceStatus();sizeExpected();
  if(node()) compare();
  else paint();
}
function compare(keep=false){
  reviewing=false;
  comparing=targets.has(index);
  show('expectError',false);
  try{comparison=K.diff(node(),comparing?target.value:node().value);}
  catch(e){
    put('expectError',errors[lang][e.reason]);show('expectError',true);
    comparing=false;comparison=K.diff(node(),node().value);
  }
  focus=keep?Math.min(focus,Math.max(0,comparison.rows.length-1)):comparison.changes[0]??0;
  const pick=options.findIndex(x=>x.start<=row()?.start&&x.end>row()?.start);
  choice=Math.max(0,pick);
  draw();
}
function reading(id,text,start,end){
  const el=$(id);
  el.replaceChildren();
  if(start!==undefined&&end>start){
    el.append(text.slice(0,start),element('mark','',text.slice(start,end)),text.slice(end));
    const mark=el.querySelector('mark');
    el.scrollTop+=mark.getBoundingClientRect().top-el.getBoundingClientRect().top-18;
  }else el.textContent=text||tr('emptyString');
}
function cellText(p){
  const s=p?glyph(p.char):'–';
  return element('span',s.length>4?'wide':s.length>1?'token':'',s);
}
function renderTrack(keyboard=false){
  const {rows,changes,count,mode}=comparison, r=row(),diffIndex=changes.indexOf(focus);
  put('counter',!comparing?tr('neutral'):!count?tr('checked'):diffIndex>=0?
    tr('difference',{n:diffIndex+1,all:count}):tr('count',{all:count}));
  $('counter').className=!comparing?'idle':!count?'equal':'';
  $('prev').disabled=$('next').disabled=!count;
  show('mode',mode==='position');
  const track=$('track');
  track.replaceChildren();
  // Recenter a bounded window when stepping through long strings.
  const start=Math.max(0,Math.min(rows.length-100,focus-48));
  for(let i=start;i<Math.min(start+100,rows.length);i++){
    const {actual:a,expected:b,changed}=rows[i];
    const button=element('button','cell'+(changed?' diff':''));
    button.tabIndex=i===focus?0:-1;
    button.setAttribute('aria-pressed',i===focus);
    const label=tr('char',{n:i+1})+' · '+tr('decoded')+' '+(a?.code??tr('miss'))+
      ' · '+tr('expected')+' '+(comparing?b?.code??tr('miss'):tr('neutral'));
    button.setAttribute('aria-label',label);
    button.title=label;
    button.append(element('b','',i+1),cellText(a),cellText(comparing?b:null));
    button.onclick=()=>move(i,true);
    track.append(button);
  }
  if(!rows.length)track.append(element('span','',tr('emptyString')));
  const active=track.querySelector('[aria-pressed=true]');
  if(active){
    track.scrollLeft=active.offsetLeft-(track.clientWidth-active.clientWidth)/2;
    if(keyboard)active.focus({preventScroll:true});
  }
  show('meta',!!r);
  if(!r)return;
  const raw=node().raw, decoded=node().value;
  reading('raw',raw,r.start-node().start,r.end-node().start);
  const off=decoded.length;
  const a=r.actual,b=r.expected;
  const decodedAt=a?node().points.slice(0,r.index).reduce((v,p)=>v+p.char.length,0):off;
  reading('decoded',decoded,decodedAt,decodedAt+(a?.char.length??0));
  const pair=element('span','pair');
  pair.append(element('code','',a?.code??tr('miss')));
  if(comparing)pair.append(icon('arrow'),element('code','',b?.code??tr('miss')));
  const pos=K.location(src.value,r.start);
  $('details').replaceChildren(element(r.changed?'strong':'span','',at(r.line,r.column)),pair,
    element('span','',tr('span')+' ['+r.start+', '+r.end+')'));
  put('position',tr('sourceAt',{l:pos.line,c:pos.column}));
  $('locate').title=tr('locate');
  paint();
}
function renderRepair(){
  const opt=current();
  put('hint',tr(opt?'extra':'noFix'));
  put('hintBody',opt?tr('ask',{seq:opt.before}):tr(comparison.count?'check':'safe'));
  show('options',options.length>1&&!reviewing);
  show('review',opt&&!reviewing);
  const menu=$('options');
  if(options.length>1&&!reviewing) menu.value=String(choice);
  show('proposal',reviewing);
  if(reviewing){
    const prior=node().raw;
    const changed=K.apply(src.value,opt);
    const start=opt.start-node().start;
    reading('before',prior,start,opt.end-node().start);
    reading('after',K.parse(changed)[index].raw,start,start+JSON.stringify(opt.after).length-2);
  }
}
function draw(keyboard=false){
  if(!row()){
    reading('raw',node().raw);
    reading('decoded',node().value);
    paint();
  }
  renderTrack(keyboard);
  renderRepair();
}
function move(i,keyboard){
  if(!comparison||!comparison.rows[i])return;
  focus=i;
  reviewing=false;
  const match=options.findIndex(x=>x.start<=row().start&&x.end>row().start);
  if(match>=0)choice=match;
  renderTrack(keyboard);
  renderRepair();
}
function jump(direction,keyboard){
  if(!comparison?.count)return;
  const changes=comparison.changes;
  const i=direction===0?changes[0]:direction>0?changes.find(n=>n>focus)??changes[0]:
    changes.findLast(n=>n<focus)??changes.at(-1);
  move(i,keyboard);
  if(keyboard)$('track').querySelector('[aria-pressed=true]').scrollIntoView({block:'nearest'});
}
$('prev').onclick=()=>jump(-1,false);
$('next').onclick=()=>jump(1,false);
document.addEventListener('keydown',event=>{
  if(document.querySelector('dialog[open]')||!comparison)return;
  const k=event.key;
  if(event.altKey&&['ArrowLeft','ArrowRight','Home'].includes(k)){
    event.preventDefault();
    jump(k==='Home'?0:k==='ArrowRight'?1:-1,true);
  }else if($('track').contains(event.target)&&['ArrowLeft','ArrowRight','Home','End'].includes(k)){
    event.preventDefault();
    move(k==='Home'?0:k==='End'?comparison.rows.length-1:focus+(k==='ArrowRight'?1:-1),true);
  }
});
$('options').onchange=e=>{
  choice=Number(e.target.value);
  move(comparison.rows.findIndex(r=>r.actual?.start===current().start),false);
};
$('review').onclick=()=>{
  reviewing=true;
  renderRepair();
  $('cancel').focus();
};
$('cancel').onclick=()=>{reviewing=false;renderRepair();$('review').focus();};
$('confirm').onclick=()=>{
  if(!reviewing||!current())return;
  const result=K.apply(src.value,current());
  history.push({text:src.value,index,example});
  if(history.length>64)history.shift();
  src.value=result;
  notice='applied';readSource();
  $('undo').focus({preventScroll:true});
};
$('undo').onclick=()=>{
  if(!history.length)return;
  const saved=history.pop();
  index=saved.index;example=saved.example;src.value=saved.text;
  notice='undone';readSource();
};
$('save').onclick=()=>{
  if(problem)return;
  const a=element('a');
  a.href=URL.createObjectURL(new Blob([src.value],{type:'application/json'}));
  a.download='arguments.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  message('saved');
};
function busy(state){
  document.querySelector('main').setAttribute('aria-busy',String(state));
}
function flush(){
  if(timer){clearTimeout(timer);timer=0;readSource();busy(false);}
}
src.oninput=()=>{
  example='';notice='';index=0;history=[];targets.clear();
  clearTimeout(timer);timer=0;
  if(src.value.length>4096){
    busy(true);problem={reason:'size'};comparison=null;
    show('results',false);$('save').disabled=$('undo').disabled=true;
    $('tree').replaceChildren();put('valid',tr('busy'));src.style.color='var(--ink)';put('paint','');
    timer=setTimeout(flush,60);
  }else{readSource();busy(false);}
};
src.onblur=flush;
function sizeExpected(){
  target.style.height='auto';
  target.style.height=Math.min(88,target.scrollHeight+2)+'px';
}
target.oninput=()=>{
  sizeExpected();
  example='';show('sample',false);message();
  targets.set(index,target.value);
  compare();
};
function translate(next,save=false){
  flush();
  lang=next;
  document.documentElement.lang=lang;
  document.title='LXEscapeKyanite · '+tr('title');
  $('en').setAttribute('aria-pressed',lang==='en');
  $('zh').setAttribute('aria-pressed',lang==='zh-CN');
  document.querySelectorAll('[data-t]').forEach(e=>e.textContent=tr(e.dataset.t));
  document.querySelectorAll('[data-label]').forEach(e=>e.setAttribute('aria-label',tr(e.dataset.label)));
  document.querySelectorAll('[data-placeholder]').forEach(e=>e.placeholder=tr(e.dataset.placeholder));
  sourceStatus();renderTree();
  if(node()){
    if(!$('expectError').hidden)put('expectError',errors[lang][target.value.length>K.limit?'size':'pair']);
    draw();
  }
  if(save)try{localStorage.setItem(key,lang);}catch{message('memory');}
}
$('en').onclick=()=>translate('en',true);
$('zh').onclick=()=>translate('zh-CN',true);
load('line');
translate(lang);
