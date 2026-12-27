'use strict';
const $=id=>document.getElementById(id);
const input=$('source'), output=$('result'), key=$('path'), field=$('replacement');
const storageKey='LXCommentLacuna.language';
const sample=[
  '{',
  '  // Defaults for the review assistant',
  '  "agent": {',
  '    "name": "Atlas",',
  '    "timeout": 30,  // seconds',
  '    "stream": true,',
  '  },',
  '  /* Ask before changing files */',
  '  "permissions": {',
  '    "read": "allow",',
  '    "write": "ask",',
  '  },',
  '  "tools": ["search", "notes"],',
  '  "model.id": "atlas-2",',
  '  "history": false,',
  '}'
].join('\n');
const paths={
  shield:'M12 3 4 6v6q0 5 8 9 8-4 8-9V6z M8.5 12l2.5 2.5 5-5',
  help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M9 9a3 3 0 1 1 4 3c-1 .4-1 1-1 2 M12 17v.1',
  doc:'M5 2h9l5 5v15H5z M14 2v6h5 M9 12h6 M9 16h4',
  sample:'M4 10a8 8 0 1 1 1 7 M4 4v6h6',
  clear:'M4 6h16 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',
  folder:'M3 18V5h7l2 3h8v3 M3 19h16l3-8H6z',
  tree:'M3 3h6v5H3z M14 10h7v4h-7z M14 18h7v4h-7z M6 8v12h8 M6 12h8',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6',
  target:'M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M12 2v5 M12 17v5 M2 12h5 M17 12h5',
  pen:'M4 20l1-5L17 3l4 4-12 12z M14 6l4 4 M4 21h16',
  down:'M12 3v12 M7 10l5 5 5-5 M4 15v5h16v-5',
  copy:'M8 8h12v13H8z M4 16V3h12',
  note:'M3 4h18v13H9l-5 4v-4H3z M7 9h10 M7 12h6',
  code:'M7 6l-5 6 5 6 M17 6l5 6-5 6 M14 4l-4 16',
  sliders:'M3 7h5 M12 7h9 M3 17h10 M17 17h4 M12 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  check:'M4 12l5 5L20 6',
  undo:'M4 11l5-5 M4 11l5 5 M4 11h10q6 0 6 7',
  ok:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M8 12l3 3 5-6',
  info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 11v5 M12 8v.1',
  arrow:'M5 12h14 M14 7l5 5-5 5',
  group:'M3 6h6l2 2h10v11H3z'
};
function icon(name){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  svg.setAttribute('class','i');
  const p=document.createElementNS(svg.namespaceURI,'path');
  p.setAttribute('d',paths[name]);
  svg.append(p);
  return svg;
}

let zh=false;
try { zh=localStorage.getItem(storageKey)==='zh-CN'; } catch {}
const t=(k,vars={})=>strings[zh?'zh-CN':'en'][k].replace(/\{(\w+)\}/g,(_,v)=>vars[v]);
const lf=s=>s.replace(/\r\n?/g,'\n');
let original='', fileName='', demo=false, dirty=false, busy=false, doc=null, error=null;
let leaf=null, back=null, pending=false, feedback=null, noticeVars={}, tone='';
const small=s=>s.length>55?s.slice(0,52)+'…':s;
function translate(){
  document.documentElement.lang=zh?'zh-CN':'en';
  document.title='LXCommentLacuna · '+t('descriptor');
  $('en').setAttribute('aria-pressed',!zh);
  $('zh').setAttribute('aria-pressed',zh);
  for(const el of document.querySelectorAll('[data-t]')) el.textContent=t(el.dataset.t);
  for(const el of document.querySelectorAll('[data-i]')) {
    if(!el.querySelector('svg')) el.prepend(icon(el.dataset.i));
  }
  for(const el of document.querySelectorAll('[data-label]')){
    el.title=t(el.dataset.label);
    el.setAttribute('aria-label',el.title);
  }
  $('filter').placeholder=t('filter');
  input.placeholder=t('empty');
  field.placeholder=zh?'"文本" / 42 / true':'"text" / 42 / true';
  render();
}
for(const id of ['en','zh']) $(id).onclick=()=>{
  zh=id==='zh';
  try { localStorage.setItem(storageKey,zh?'zh-CN':'en'); } catch {}
  translate();
};
function tell(message=null,kind='',vars={}) {
  feedback=message;
  tone=kind;
  noticeVars=vars;
  status();
}
function status(){
  const node=$('notice');
  const reason=feedback || (error && original ? error : null);
  const kind=typeof reason==='object' && reason ? 'error':tone;
  const msg=typeof reason==='object' && reason ? explain(reason,zh) :
    t(reason || (pending?'pending':!original?'blank':large()?'large':'neutral'),noticeVars);
  node.className=kind;
  node.replaceChildren(icon(kind==='success'?'ok':'info'),msg);
  $('locate').hidden=!(error && original && !feedback);
}
function large(){return original.length>60000 || (doc && doc.json.length>90000);}
function tag(){
  $('filename').textContent=fileName;
  $('filename').title=fileName;
  $('tag').textContent=[demo?t('demo'):'',dirty?t('draft'):''].filter(Boolean).join(' · ');
}
function buttons(){
  for(const id of ['saveJson','copyJson']) $(id).disabled=!doc || busy || pending;
  for(const id of ['saveSource','copySource']) $(id).disabled=!original || busy || pending;
  $('apply').disabled=!doc?.leaves.length || busy;
  $('undo').disabled=(!back && !pending) || busy;
  $('undo').replaceChildren(icon('undo'),t(pending?'discard':'undo'));
}
function render(){
  tag();
  buttons();
  for(const el of [field,key]) el.disabled=!doc || !doc.leaves.length || busy;
  $('filter').disabled=!doc || busy;
  const n=doc?.comments || 0;
  $('comments').replaceChildren(icon('note'),doc?t(n===1?'single':'comments',{n}):'—');
  const endings=new Set(original.match(/\r\n?|\n/g));
  $('eol').textContent='UTF-8'+(endings.size?' · '+(endings.size>1?t('mixed'):endings.has('\r\n')?'CRLF':endings.has('\r')?'CR':'LF'):'');
  $('valid').className=doc?'':'bad';
  $('valid').replaceChildren(icon(doc?'ok':'info'),t(doc?'valid':'wait'));
  $('size').textContent=doc?new Blob([doc.json]).size+' B':'';
  output.placeholder=original?t('repair'):t('blank');
  $('location').textContent=leaf?t('line',{n:lf(original.slice(0,leaf.start)).split('\n').length}):'';
  $('count').textContent=doc?.leaves.length ?? 0;
  list();
  highlight();
  status();
}

// Textareas normalize CR / CRLF. Keep the authoritative file separate from the view.
function rawIndex(at) {
  let raw=0;
  for(let i=0;i<at;i++){
    if(original[raw]==='\r' && original[raw+1]==='\n') raw++;
    raw++;
  }
  return raw;
}
function revise(view) {
  const old=lf(original);
  let a=0, b=0;
  while(a<old.length && old[a]===view[a]) a++;
  while(b<old.length-a && b<view.length-a && old[old.length-1-b]===view[view.length-1-b]) b++;
  const sep=original.match(/\r\n?|\n/)?.[0] || '\n';
  return original.slice(0,rawIndex(a))+view.slice(a,view.length-b).replace(/\n/g,sep)+original.slice(rawIndex(old.length-b));
}
function parseCurrent(prefer,manual=false){
  error=null;
  doc=null;
  feedback=null;
  tone='';
  try { doc=Lacuna.parse(original); } catch(e) { error=e; }
  if(!manual) input.value=lf(original);
  output.value=doc?.json || '';
  input.setAttribute('aria-invalid',Boolean(error && original));
  const chosen=doc?.leaves.find(l=>l.path===prefer) || doc?.leaves[0] || null;
  choose(chosen,false);
  render();
}
function choose(item,scroll=true){
  leaf=item;
  key.value=leaf?.path || '';
  field.value=leaf?.raw || '';
  pending=false;
  key.removeAttribute('aria-invalid');
  field.removeAttribute('aria-invalid');
  if(scroll) {
    tell('ready');
    render();
    reveal();
  }
}
function reveal(){
  if(!leaf) return;
  for (const [area,offset] of [[input,lf(original.slice(0,leaf.start)).length],[output,leaf.out]]) {
    const prefix=area.value.slice(0,offset);
    const row=prefix.split('\n').length-1;
    const y=row*parseFloat(getComputedStyle(area).lineHeight)+18;
    if(y<area.scrollTop || y+26>area.scrollTop+area.clientHeight) area.scrollTop=y-area.clientHeight/2;
    const x=(offset-prefix.lastIndexOf('\n'))*parseFloat(getComputedStyle(area).fontSize)*.55;
    area.scrollLeft=x>area.clientWidth-65?x-area.clientWidth/2:0;
  }
  $('paths').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
}
function span(value){
  const s=document.createElement('span');
  s.className='crop';
  s.textContent=value;
  return s;
}
function list(){
  const box=$('paths'), filter=$('filter').value.toLowerCase();
  const top=box.scrollTop;
  const frag=document.createDocumentFragment();
  let last='', total=0;
  for (const item of doc?.leaves || []) {
    const {raw,path}=item;
    if (filter && !path.toLowerCase().includes(filter) && !raw.toLowerCase().includes(filter)) continue;
    if (++total>200) break;
    const section=path.match(/^\$\.([\w$-]+)\./)?.[1] || '';
    if(section && section!==last){
      const h=document.createElement('div');
      h.className='group';
      h.append(icon('group'),span(section));
      frag.append(h);
    }
    last=section;
    const b=document.createElement('button'), type=document.createElement('b');
    b.title=path+'  =  '+small(raw);
    b.setAttribute('aria-label',b.title);
    b.setAttribute('aria-pressed',item===leaf);
    const label=path.replace(/^\$\.?/,'') || '$';
    type.textContent=raw[0]==='"'?'Aa':raw==='null'?'∅':/^[tf]/.test(raw)?'◐':'#';
    type.setAttribute('aria-hidden','true');
    b.append(type,span(section && !compact.matches?label.slice(section.length+1):label));
    if(section) b.className='child';
    if(item===leaf) b.append(icon('arrow'));
    b.onclick=()=>{
      if(!pending || item===leaf || confirm(t('repeat'))){
        if(!pending || item!==leaf) choose(item);
        field.focus();
        field.select();
      }
    };
    frag.append(b);
  }
  if (!total || total>200){
    const msg=document.createElement('p');
    msg.textContent=total>200?t('more'):!doc?t(original?'invalid':'blank'):t(filter?'none':'emptyList');
    frag.append(msg);
  }
  box.replaceChildren(frag);
  box.scrollTop=top;
}
const compact=matchMedia('(max-width:920px)');
compact.onchange=list;
$('filter').oninput=list;
function sync(area,tint,nums){
  tint.style.width=area.clientWidth+'px';
  tint.style.height=area.clientHeight+'px';
  tint.scrollTop=nums.scrollTop=area.scrollTop;
  tint.scrollLeft=area.scrollLeft;
}
const panes=[[input,$('tint'),$('nums')],[output,$('tintOut'),$('numsOut')]];
for(const pane of panes) {
  pane[0].onscroll=()=>sync(...pane);
  new ResizeObserver(()=>sync(...pane)).observe(pane[0]);
}
function highlight(){
  for(const pane of panes) {
    const [area,tint,nums]=pane, value=area.value;
    const focus=leaf?(area===input ? lf(original.slice(0,leaf.start)).length : leaf.out):-1;
    nums.textContent=Array.from({length:value.split('\n').length},(_,i)=>i+1).join('\n');
    tint.replaceChildren();
    const plain=Boolean(large() || error);
    area.classList.toggle('plain',plain);
    if(!plain) {
      // Tokenize only validated documents. Never interpolate user content into HTML.
      const pattern=/"(?:[^"\\]|\\.)*"|\/\/[^\n]*|\/\*[\s\S]*?\*\/|-?\d+(?:\.\d+)?(?:[Ee][+-]?\d+)?|true|false|null/g;
      const frag=document.createDocumentFragment();
      let cursor=0;
      for(const m of value.matchAll(pattern)){
        const raw=m[0], end=m.index+raw.length;
        frag.append(value.slice(cursor,m.index));
        const token=document.createElement('span');
        token.className=raw.startsWith('/')?'comment':raw.startsWith('"')?
          (/^\s*:/.test(value.slice(end))?'key':'str'):/^[-\d]/.test(raw)?'num':'bool';
        token.textContent=raw;
        if(m.index===focus) {
          const mark=document.createElement('mark');
          mark.append(token);
          frag.append(mark);
        } else frag.append(token);
        cursor=end;
      }
      frag.append(value.slice(cursor)+'\n');
      tint.append(frag);
    }
    sync(...pane);
  }
}

function canReplace(){return (!dirty && !pending) || confirm(t('confirm'));}
function load(text,name,isDemo=false){
  original=text; fileName=name; demo=isDemo; dirty=false; back=null;
  $('filter').value='';
  parseCurrent(isDemo?'$.agent.timeout':null);
  for(const area of [input,output,$('paths')]) area.scrollTop=area.scrollLeft=0;
}
input.onbeforeinput=e=>{
  if(pending && !confirm(t('repeat'))) e.preventDefault();
};
input.oninput=()=>{
  original=revise(input.value);
  dirty=true;
  back=null;
  parseCurrent(leaf?.path,true);
};
$('locate').onclick=()=>{
  input.focus();
  const i=lf(original.slice(0,error.offset)).length;
  input.setSelectionRange(i,i+1);
  input.scrollTop=(error.line-1)*parseFloat(getComputedStyle(input).lineHeight);
};
key.oninput=()=>{key.removeAttribute('aria-invalid');tell('usePath');};
function locate(){
  try {
    const next=Lacuna.find(doc,key.value);
    if(pending && (next===leaf || !confirm(t('repeat')))) {
      key.value=leaf.path;
      tell();
    } else choose(next);
    field.focus();
    field.select();
  } catch(e) { key.setAttribute('aria-invalid','true');tell(e); }
}
key.onkeydown=e=>{if(e.key==='Enter' && !e.isComposing) locate();};
key.onchange=()=>{if(key.value!==leaf?.path) locate();};
field.oninput=()=>{pending=field.value!==leaf?.raw;field.removeAttribute('aria-invalid');buttons();tell();};
field.onkeydown=e=>{if(e.key==='Enter' && !e.isComposing) $('apply').click();};
$('apply').onclick=()=>{
  if(key.value!==leaf?.path){locate();return;}
  if(!pending){tell('same');field.focus();field.select();return;}
  try {
    const {jsonc,change}=Lacuna.edit(original,key.value,field.value);
    back={original,dirty,path:leaf.path};
    original=jsonc;
    dirty=true;
    parseCurrent(change.path);
    reveal();
    tell('changed','success',{path:small(change.path),before:small(change.before),after:small(change.after)});
  } catch(e){field.setAttribute('aria-invalid','true');tell(e);}
};
$('undo').onclick=()=>{
  if(pending) {choose(leaf);return;}
  const prev=back; back=null;
  original=prev.original; dirty=prev.dirty;
  parseCurrent(prev.path);
  reveal();
  tell('undone','success');
};
$('sample').onclick=()=>{if(canReplace()) load(sample,'assistant.jsonc',true);};
$('clear').onclick=()=>{if(canReplace()){load('','untitled.jsonc');input.focus();}};
$('open').onclick=()=>$('file').click();
function reading(state){
  busy=state;
  input.readOnly=state;
  for(const id of ['open','clear','sample']) $(id).disabled=state;
  $('work').inert=state;
  $('work').setAttribute('aria-busy',state);
}
$('file').onchange=async()=>{
  const file=$('file').files[0];
  $('file').value='';
  if(!file || !canReplace()) return;
  reading(true);tell('reading');
  try {
    if(file.size>Lacuna.MAX*3) throw Error();
    const text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer());
    if(text.length>Lacuna.MAX) throw Error();
    load(text,file.name);
  } catch {tell('badFile','error');}
  finally {reading(false);render();}
};
function save(strict){
  const text=strict?doc.json:original;
  const name=fileName.replace(/\.(?:jsonc?|txt)$/i,'')+(strict?'.json':'.edited.jsonc');
  const link=document.createElement('a');
  link.download=name;
  link.href=URL.createObjectURL(new Blob([text],{type:strict?'application/json':'text/plain'}));
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  if(!strict) {dirty=false;tag();}
  tell('saved','success',{name});
}
$('saveJson').onclick=()=>save(true);
$('saveSource').onclick=()=>save(false);
async function copy(area){
  try {
    await navigator.clipboard.writeText(area===input?original:doc.json);
    tell('copied','success');
  } catch {area.focus();area.select();tell('manual');}
}
$('copySource').onclick=()=>copy(input);
$('copyJson').onclick=()=>copy(output);
$('help').onclick=()=>document.querySelector('dialog').showModal();
$('close').onclick=()=>document.querySelector('dialog').close();
const split=$('divider');
function divide(n) {
  const pct=Math.max(32,Math.min(68,Math.round(n)));
  split.setAttribute('aria-valuenow',pct);
  $('proof').style.setProperty('--division',pct+'%');
}
split.onpointerdown=e=>{split.setPointerCapture(e.pointerId);};
split.onpointermove=e=>{
  if(!split.hasPointerCapture(e.pointerId))return;
  const {left,width}=$('proof').getBoundingClientRect();
  divide((e.clientX-left)*100/width);
};
split.ondblclick=()=>divide(52);
split.onkeydown=e=>{
  const n=Number(split.getAttribute('aria-valuenow'));
  const sizes={ArrowLeft:n-3,ArrowRight:n+3,Home:32,End:68};
  if(Object.hasOwn(sizes,e.key)){e.preventDefault();divide(sizes[e.key]);}
};
window.onbeforeunload=e=>{
  if(dirty || pending){e.preventDefault();e.returnValue=true;}
};
load(sample,'assistant.jsonc',true);
translate();
