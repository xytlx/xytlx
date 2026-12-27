'use strict';
const $=id=>document.getElementById(id);
const icons={
 lock:'M5 10h14v11H5z M8 10V7a4 4 0 1 1 8 0v3 M12 14v3',
 sample:'M9 3h6 M10 3v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3 M8 14h8',
 paste:'M9 5H5v16h14V5h-4 M9 3h6v4H9z M9 12h6 M9 16h4',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2.2Q12 12 12 14 M12 17v.2',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6',
 braces:'M9 3H7Q5 3 5 6v3q0 3-3 3 3 0 3 3v3q0 3 4 3 M15 3h2q2 0 2 3v3q0 3 3 3-3 0-3 3v3q0 3-4 3',
 branch:'M5 3v12q0 4 4 4h6 M5 4q0 4 5 4h5 M15 5h6v6h-6z M15 16h6v6h-6z',
 code:'m7 6-6 6 6 6 M17 6l6 6-6 6 M14 3l-4 18',
 target:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M2 12h3 M19 12h3 M12 2v3 M12 19v3',
 eye:'M2 12q10-16 20 0-10 16-20 0 M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 right:'m9 6 6 6-6 6',close:'M6 6l12 12M18 6 6 18',
 file:'M5 3h9l5 5v13H5z M13 3v6h6',
 down:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
 copy:'M8 8h12v13H8z M15 5V3H4v13h1',
 error:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M9 9l6 6 M15 9l-6 6',
 fold:'M6 3l6 6 6-6M6 21l6-6 6 6', plus:'M5 12h14M12 5v14', tick:'m4 13 5 5L20 6',
 tip:'M3 5h18v12H9l-5 4v-4H3z M7 9h10M7 13h6'
};
function icon(key) {
 const s=document.createElementNS('http://www.w3.org/2000/svg','svg');
 const p=document.createElementNS(s.namespaceURI,'path');
 s.setAttribute('viewBox','0 0 24 24'); s.setAttribute('aria-hidden','true');s.setAttribute('class','glyph '+(key==='search'?'magnifier':key));
 p.setAttribute('d',icons[key]);s.append(p);return s;
}
function el(tag,cls='',...parts) {
 const e=document.createElement(tag);e.className=cls;e.append(...parts);return e;
}
function button(cls,fn,...parts) {
 const b=el('button',cls,...parts);b.onclick=fn;return b;
}
const press=(b,x)=>b.setAttribute('aria-pressed',String(x));
const label=(b,t)=>{b.title=t;b.setAttribute('aria-label',t)};
const pref='LXDiagnosticCovelet.lang';
let language='en';
try {if(localStorage.getItem(pref)==='zh-CN')language='zh-CN';} catch {}
function t(k,values={}) {
 return messages[language][k].replace(/\{(\w+)\}/g,(_,key)=>String(values[key]));
}
document.querySelectorAll('[data-i]').forEach(e=>e.replaceWith(icon(e.dataset.i)));
const demoSource={file:'src/routes.ts',text:[
 'type Route = { id: string; miles: number };',
 'declare function register(route: Route): void;',
 'declare function register(id: string): void;',
 '',
 'const coast = {',
 '  id: "coast-07",',
 '  miles: "18.4"',
 '};',
 '',
 'register(coast);',
 '',
 'const total: number = coast.miles;',
 'register(summit);'
].join('\n')};
const example=[
 'src/routes.ts:10:10 - error TS2769: No overload matches this call.',
 "  Overload 1 of 2, '(route: Route): void', failed.",
 "    Argument of type '{ id: string; miles: string; }' cannot be used as a 'Route'.",
 "      Property 'miles' has an incompatible type.",
 "        Expected 'number', received 'string'.",
 "  Overload 2 of 2, '(id: string): void', failed.",
 "    The supplied object is not a 'string' identifier.",
 '',
 '10 register(coast);',
 '            ~~~~~',
 '',
 '  src/routes.ts:2:27',
 '    The Route overload is declared here.',
 '  src/routes.ts:1:28',
 "    This field requires a distance in miles.",
 "src/routes.ts(12,7): error TS2322: Cannot assign a string to a number.",
 "src/routes.ts(13,10): error TS2304: Cannot find name 'summit'.",
 "src/map.ts(25,3): error TS2345: The argument is incompatible with 'Pin'.",
 "  Property 'latitude' is missing.",
 "src/map.ts(37,9): error TS2339: Property 'zoom' is missing on 'Layer'.",
 "src/labels.ts(8,12): error TS2304: Cannot find name 'altitude'.",
 "src/labels.ts(8,12): error TS2304: Cannot find name 'altitude'."
].join('\n');
let report,source,isExample,root,current,by='file',tab='source',folded=new Set(),closed=new Set();
let lastError='',draftRaw,draftSource,editing=false;
const code=n=>n.code===undefined?'':'TS'+n.code;
function place(n) {
 if (n.line) return n.line+(n.column?':'+n.column:'');
 if (n.start!==undefined) return t('offset')+' '+n.start;
 return '';
}
function site(n){return [n.file,place(n)].filter(Boolean).join(':');}
const nodes=n=>[n,...n.children.flatMap(nodes)];
const selected=()=>Cove.focus(report,current.id,4);
function showText(e,s,mode=false) {
 if(s.length>4096){e.append(Cove.clean(s));return}
 const re=mode?/("[^"\n]*"|'[^'\n]*'|\b(?:const|let|type|declare|function|return|void|number|string)\b|\b[a-zA-Z_$]\w*(?=\())/g:/('[^'\n]+'|"[^"\n]+")/g;
 Cove.clean(s).split(re).forEach((part,i)=>{
  if(i%2===0)e.append(part);
  else e.append(el('span',mode?(/['"]/.test(part[0])?'literal':/^(const|let|type|declare|function|return|void|number|string)$/.test(part)?'keyword':'func'):'inline',part));
 });
}
function setLanguage(lang,save=false) {
 language=lang;document.documentElement.lang=lang;
 document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));
 document.querySelectorAll('[data-hint]').forEach(e=>e.placeholder=t(e.dataset.hint));
 document.querySelectorAll('[data-label]').forEach(e=>label(e,t(e.dataset.label)));
 for(const id of ['en','zh','dialogEn','dialogZh'])press($(id),id.toLowerCase().endsWith('en')===(lang==='en'));
 $('error').textContent=lastError?t(lastError):'';
 if (report) render();
 if(save) try {localStorage.setItem(pref,lang)}catch{$('status').textContent=t('session')}
}
for(const id of ['en','zh','dialogEn','dialogZh'])$(id).onclick=()=>setLanguage(id.toLowerCase().endsWith('en')?'en':'zh-CN',true);
window.addEventListener('storage',e=>{
 if(e.key===pref) {
  setLanguage(e.newValue==='zh-CN'?'zh-CN':'en');
  if($('export').open)output();
 }
});
function choose(n,target=n) {
 root=n;current=target;folded.clear();tab='source';render();
}
function loadReport(r,src,demo) {
 report=r;source=src;isExample=demo;closed.clear();$('search').value='';by='file';
 $('include').checked=true;const n=r.roots.find(x=>!x.unknown)||r.roots[0];
 let next=n;
 while(next.children.length)next=next.children[0];
 choose(n,next);$('list').scrollTop=0;
}
function showList() {
 const query=$('search').value.trim().toLowerCase();
 const groups=Cove.group(report.roots,by,query);
 const list=$('list'),scroll=list.scrollTop;list.replaceChildren();
 const count=groups.reduce((n,g)=>n+g.items.length,0);
 $('count').textContent=count;
 $('sample').hidden=!isExample;
 press($('byFile'),by==='file');press($('byCode'),by==='code');
 $('status').textContent=query?t('match',{n:count}):report.roots.length===1?t('oneReport'):
 t('ready',{n:report.roots.length,f:new Set(report.roots.map(n=>n.file).filter(Boolean)).size});
 if(!count) {
  const empty=el('div','empty',t('noResults'),button('',()=>{$('search').value='';showList();$('search').focus()},t('clear')));
  empty.id='noResults';list.append(empty);
 }
 for (const {key,items} of groups) {
  const heading=button('folder',()=>{
   if (closed.has(key))closed.delete(key);else closed.add(key);
   heading.setAttribute('aria-expanded',String(!closed.has(key)));box.hidden=closed.has(key);
  },icon('right'),icon(by==='file'?'file':'braces'),el('span','',key||t(by==='file'?'noFile':'noCode')),el('small','',String(items.length)));
  heading.setAttribute('aria-expanded',String(!closed.has(key)));
  const box=el('div','entries');box.hidden=closed.has(key);
  for(const {root:n,count:times} of items) {
   const head=el('span','rowTop',icon(n.unknown?'tip':'error'),el('b','',by==='file'?(code(n)||t('noCode')):(n.file||t('noFile'))));
   if(times>1)head.append(el('small','repeat','×'+times));
   head.append(el('small','loc',place(n)));
   const b=button('entry',()=>{
    let match=nodes(n).find(e=>[e.message,code(e)].join(' ').toLowerCase().includes(query))||n;
    while(match.children.length && (!query||match===n)) match=match.children[0];
    choose(n,match);$('headline').focus();
   },head,el('span','summary',n.message));
   b.title=n.message;press(b,n===root);box.append(b);
  }
  list.append(heading,box);
 }
 list.scrollTop=scroll;
}
function showTree(refocus) {
 const branch=nodes(root).slice(1).filter(n=>n.children.length);
 const shrink=branch.some(n=>!folded.has(n.id));
 $('foldAll').hidden=!branch.length;
 $('foldAll').replaceChildren(icon('fold'),t(shrink?'shrink':'expand'));
 $('foldAll').onclick=()=>{folded=shrink?new Set(branch.map(x=>x.id)):new Set();showTree()};
 function branchList(parent) {
  const ul=el('ul','branches');
  for(const n of parent.children) {
   const on=n===current||current.id.startsWith(n.id+'.');
   const li=el('li',on?'active':'');
   const line=el('div','cause');
   if(n.children.length) {
    const b=button('twist',()=>{
     if(folded.has(n.id))folded.delete(n.id);else folded.add(n.id);showTree(b.dataset.fold);
    },icon('right'));
    b.dataset.fold=n.id;
    b.setAttribute('aria-expanded',String(!folded.has(n.id)));label(b,t('toggle')+' '+n.id);line.append(b);
   }else line.append(el('span','dot'));
   const content=el('span','');showText(content,n.message);
   if (code(n)) content.append(el('small','tag',code(n)));
   const item=button('node',()=>{current=n;showTree();showSide();document.querySelector('[data-node="'+n.id+'"]').focus({preventScroll:true})},content);
   item.dataset.node=n.id;press(item,n===current);
   if(n===current)item.append(icon('tick'));
   line.append(item);li.append(line);
   if(n.children.length&&!folded.has(n.id))li.append(branchList(n));
   ul.append(li);
  }
  return ul;
 }
 const b=button('origin',()=>{current=root;showTree();showSide();$('tree').firstElementChild.focus({preventScroll:true})},icon('error'),code(root)||t('root'));
 press(b,current===root);
 $('tree').replaceChildren(b,branchList(root));
 if(refocus)document.querySelector('[data-fold="'+refocus+'"]').focus({preventScroll:true});
 $('treeHint').textContent=t(root.unknown?'plain':root.children.length?'hint':'single');
}
function showSide() {
 const {path}=selected();
 const anchor=path.filter(e=>e.file).at(-1)||root;
 const refs=nodes(root).flatMap(n=>n.related);
 $('refs').textContent=refs.length;
 press($('relatedTab'),tab==='refs');press($('sourceTab'),tab==='source');
 const viewer=$('viewer');viewer.replaceChildren();
 if(tab==='source') {
  const edit=button('plain',()=>editInput(true),icon('paste'));
  label(edit,t(source?'update':'attach'));
  viewer.append(el('div','filename',icon('file'),el('span','',anchor.file||t('noFile')),edit));
  const rows=Cove.focus(report,current.id,5).excerpt;
  if(rows.length) {
   const block=el('div','sourceLines');block.id='code';block.tabIndex=0;
   for(const line of rows) {
    const active=line.line>=anchor.line && line.line<=(anchor.endLine??anchor.line);
    const cell=el('code','');
    if(active&&anchor.column) {
     const start=line.line===anchor.line?anchor.column-1:0;
     const len=anchor.endLine>line.line?line.text.length:
       Math.max(1,anchor.endColumn?anchor.endColumn-1-start:anchor.length||1);
     showText(cell,line.text.slice(0,start),true);
     cell.append(el('mark','',line.text.slice(start,start+len)||' '));
     showText(cell,line.text.slice(start+len),true);
    } else showText(cell,line.text,true);
    block.append(el('div','codeRow'+(active?' at':''),el('span','',String(line.line)),cell));
   }
   viewer.append(block);
   if(anchor.column) viewer.append(el('div','position',t('line',{l:anchor.line,c:anchor.column})));
   const m=block.querySelector('mark');
   if(m && m.offsetLeft>block.clientWidth-60)block.scrollLeft=m.offsetLeft-90;
  } else viewer.append(el('div','empty',t(source?'mismatch':'noSource'),button('',()=>editInput(true),t(source?'update':'attach'))));
 } else {
  if(!refs.length)viewer.append(el('p','empty',t('noRefs')));
  refs.forEach(n=>viewer.append(el('div','ref',el('b','',site(n)||t('missing')),el('p','',code(n)+' '+n.message))));
 }
 $('steps').textContent=path.length===1?t('singleStep'):t('steps',{n:path.length});
 const trail=$('trail');trail.replaceChildren();
 path.forEach((n,i)=>{
  const b=button('step',()=>{
   current=nodes(root).find(x=>x.id===n.id);folded.clear();showTree();showSide();$('trail').children[i].focus();
  },String(i+1));
  label(b,n.message);press(b,i===path.length-1);trail.append(b);
 });
 $('selected').replaceChildren();showText($('selected'),current.message);
}
function render(){
 showList();
 $('where').replaceChildren(el('span','tag',code(root)||t('unknown')),el('span','',site(root)||t('missing')));
 $('headline').textContent=root.message||code(root)||t('unknown');
 showTree();showSide();
}
$('search').oninput=()=>{closed.clear();showList()};
$('byFile').onclick=()=>{by='file';closed.clear();showList()};
$('byCode').onclick=()=>{by='code';closed.clear();showList()};
$('sourceTab').onclick=()=>{tab='source';showSide()};
$('relatedTab').onclick=()=>{tab='refs';showSide()};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('help').onclick=()=>$('guide').showModal();
$('rawButton').onclick=()=>{$('rawText').value=report.raw;$('raw').showModal()};
$('example').onclick=()=>{
 if((!isExample || source?.text!==demoSource.text || source?.file!==demoSource.file)&&!confirm(t('replace')))return;
 loadReport(Cove.parse(example,demoSource),demoSource,true);
};
function editInput(reuse=false) {
 editing=reuse;lastError='';$('error').textContent='';
 if(reuse) {
  if(dirty && !confirm(t('draft')))return;
  dirty=false;
  draftRaw=report.raw;$('input').value=draftRaw;
  draftSource=source?.text;$('sourceText').value=draftSource||'';$('fileName').value=source?.file||root.file||'';
  $('sourceBox').open=true;
 }else if(!dirty){
  draftRaw=undefined;draftSource=undefined;
  for(const id of ['input','sourceText','fileName'])$(id).value='';
  $('sourceBox').open=false;
 }
 $('editor').showModal();
 if(reuse)$('sourceText').focus();
}
let dirty=false;
$('paste').onclick=()=>editInput();
$('edit').onclick=()=>{$('raw').close();editInput(true)};
$('input').oninput=()=>{draftRaw=undefined;dirty=true};
$('sourceText').oninput=()=>{draftSource=undefined;dirty=true};
$('fileName').oninput=()=>{dirty=true};
$('chooseSource').onclick=()=>{
 if(!$('sourceText').value||confirm(t('draft')))$('sourceFile').click();
};
$('choose').onclick=()=>{
 if(!$('input').value||confirm(t('draft')))$('logFile').click();
};
function problem(k) {
 lastError=Object.hasOwn(messages.en,k)?k:'invalid';
 $('error').textContent=t(lastError);
}
function busy(flag) {
 $('read').disabled=$('choose').disabled=$('chooseSource').disabled=flag;
 $('read').textContent=t(flag?'busy':'read');
 $('editor').setAttribute('aria-busy',String(flag));
}
for (const pick of [$('logFile'),$('sourceFile')]) pick.onchange=async()=>{
 const f=pick.files[0];if(!f)return;
 const codeFile=pick===$('sourceFile');
 const target=codeFile?$('sourceText'):$('input');
 pick.value='';busy(true);
 try {
  if(f.size>2097152)return problem('limit');
  const raw=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
  if(raw.length>(codeFile?524288:262144))return problem('limit');
  if(!$('editor').open)return;
  target.value=raw;target.dispatchEvent(new Event('input'));
  if(codeFile){
   draftSource=raw;
   if(!$('fileName').value)$('fileName').value=f.name;
  }else draftRaw=raw;
  lastError='';$('error').textContent='';
 } catch{problem('badFile')}finally{busy(false)}
};
$('read').onclick=async()=>{
 const text=draftSource??$('sourceText').value,file=$('fileName').value;
 if(text&&!file.trim())return problem('sourceError');
 if(!text&&file&&!editing)return problem('sourceError');
 const input=draftRaw??$('input').value;
 const src=text?{file,text}:undefined;
 lastError='';$('error').textContent='';busy(true);
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 try {
  if(!$('editor').open)return;
  const r=Cove.parse(input,src);
  if((!isExample||source?.text!==demoSource.text||source?.file!==demoSource.file) && (report.raw!==r.raw||source?.text!==src?.text||source?.file!==src?.file)&&!confirm(t('replace')))return;
  const keep=editing&&report.raw===r.raw?current.id:null;
  loadReport(r,src,input===example);
  if(keep) {
   const n=r.roots[Number(keep.split('.')[0])-1];
   choose(n,nodes(n).find(x=>x.id===keep)||n);
  }
  dirty=false;$('editor').close();$('headline').focus();
 }catch(e){problem(e.message==='source'?'sourceError':e.message)}finally{busy(false)}
};
function output(){
 const {path,excerpt}=selected();
 const lines=[t('path')+' · '+(site(root)||t('missing')),''];
 path.forEach((n,i)=>lines.push((i+1)+'. '+[code(n),i?site(n):'',n.message].filter(Boolean).join(' ')));
 $('include').parentElement.hidden=!excerpt.length;
 if(excerpt.length && $('include').checked){
  lines.push('',t('around')+' · '+site(path.filter(n=>n.file).at(-1)));
  const pad=String(excerpt.at(-1).line).length;
  excerpt.forEach(n=>lines.push(String(n.line).padStart(pad)+' | '+n.text));
 }
 $('output').rows=Math.min(18,Math.max(8,lines.length+1));$('output').value=lines.join('\n');$('copyStatus').textContent='';
}
$('preview').onclick=()=>{output();$('export').showModal()};
$('include').onchange=output;
$('copy').onclick=async()=>{
 const area=$('output');
 try {await navigator.clipboard.writeText(area.value);$('copyStatus').textContent=t('copied')}
 catch{area.focus();area.select();$('copyStatus').textContent=t('manual')}
};
function save(text,name){
 const a=el('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
$('save').onclick=()=>save($('output').value,'diagnostic-'+current.id+'.txt');
$('saveRaw').onclick=()=>save(report.raw,'original.txt');
setLanguage(language);
loadReport(Cove.parse(example,demoSource),demoSource,true);
