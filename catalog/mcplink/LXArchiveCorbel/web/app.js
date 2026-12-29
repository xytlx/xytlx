'use strict';
const $=id=>document.getElementById(id);
const icons={
  lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2"/>',
  shield:'<path d="m12 3 8 3v6q0 5-8 9-8-4-8-9V6zM8 12l3 3 5-6"/>',
  open:'<path d="M3 18V5h7l3 3h7v3M3 19h16l3-8H6z"/>',
  folder:'<path fill="currentColor" stroke="none" d="M2 6q0-2 2-2h6l3 3h7q2 0 2 2v9q0 2-2 2H4q-2 0-2-2z"/><path d="M4 9h16" stroke="#2e4c86" stroke-width="1"/>',
  copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 5V3H4v12h1"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 5 2.3q-2 1-2 2.7m0 2.7v.2"/>',
  search:'<circle cx="10" cy="10" r="6.8"/><path d="m15 15 6 6"/>',
  reload:'<path d="M4 11a8 8 0 1 1 2 7M4 5v6h6"/>',
  wrap:'<path d="M3 6h18M3 11h14a3.5 3.5 0 0 1 0 7h-4m2-3-3 3 3 3M3 17h4"/>',
  left:'<path d="m15 6-6 6 6 6"/>',right:'<path d="m9 6 6 6-6 6"/>',
  down:'<path d="m6 9 6 6 6-6"/>',fold:'<path d="m7 4 5 5 5-5M7 20l5-5 5 5"/>',
  json:'<path d="M9 4H7q-2 0-2 3v2q0 3-3 3 3 0 3 3v2q0 3 2 3h2M15 4h2q2 0 2 3v2q0 3 3 3-3 0-3 3v2q0 3-2 3h-2"/>',
  js:'<path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16"/>',
  csv:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M10 10v10"/>',
  md:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 15V9l3 4 3-4v6m5-6v6m-2-2 2 2 2-2"/>',
  file:'<path d="M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h5"/>',
  zip:'<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v11h14V9m-9 4h4"/>'
};
function draw(i,key) {
  i.setAttribute('aria-hidden','true');
  i.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(Object.hasOwn(icons,key)?icons[key]:icons.file)+'</svg>';
}
function node(tag,cls,text) {
  const e=document.createElement(tag);
  if(cls) e.className=cls;
  if(text!==undefined) e.textContent=text;
  return e;
}
function icon(key,cls) {const i=node('i',cls);draw(i,key);return i;}
for(const i of document.querySelectorAll('[data-i]')) draw(i,i.dataset.i);
const preference='LXArchiveCorbel.lang';
let language='en';
try {if(localStorage.getItem(preference)==='zh-CN') language='zh-CN';} catch {}
function t(key,values={}) {
  return messages[language][key].replace(/\{(\w+)\}/g,(_,k)=>values[k]);
}
let archive,source='',sample=false,entry,doc,selection,issue,warning,anchor,folders;
let expanded=new Set(), busy=false, copied=false, wrap=false;
function size(n) {
  return n<1024 ? n+' B' : n<1048576 ? (n/1024).toFixed(1)+' KiB' : (n/1048576).toFixed(1)+' MiB';
}
function type(name) {
  const ext=name.split('.').pop().toLowerCase();
  return ['js','json','md','csv'].includes(ext)?ext:'file';
}
function label(el,key) { el.title=t(key); el.setAttribute('aria-label',t(key)); }
function warn(key) {
  warning=key;
  $('warning').hidden=!key;
  $('warning').querySelector('span').textContent=key?t(key):'';
}
function status() {
  $('summary').classList.toggle('done',copied);
  $('summary').textContent=busy?t('loading'):selection?
    (copied?t('copied')+' · ':'')+t('span',{a:selection.start,b:selection.end,n:selection.totalLines})+
    '  ·  '+t(selection.clipped?'clipped':selection.truncated?'partial':'full'):'';
}
function translate() {
  document.documentElement.lang=language;
  document.title='LXArchiveCorbel — '+t('readonly');
  for(const el of document.querySelectorAll('[data-t]')) el.textContent=t(el.dataset.t);
  for(const id of ['query','reader','crumbs','prev','next']) label($(id),id);
  $('en').setAttribute('aria-pressed',language==='en');
  $('zh').setAttribute('aria-pressed',language==='zh-CN');
  $('query').placeholder=t('query');
  warn(warning);
  if(archive) {
    const top=$('tree').scrollTop;
    renderTree();
    renderHead();
    $('tree').scrollTop=top;
    for(const b of $('lines').querySelectorAll('button')) b.title=b.ariaLabel=t('line',{n:b.textContent});
  }
  status();
}
for(const id of ['en','zh']) $(id).onclick=()=>{
  language=id==='zh'?'zh-CN':'en';
  try{localStorage.setItem(preference,language);}catch{}
  translate();
};
function setBusy(state) {
  busy=state;
  document.body.setAttribute('aria-busy',String(state));
  $('open').disabled=$('sample').disabled=state;
  $('tree').inert=state;
  $('range').inert=state;
  controls();
  status();
}
function controls() {
  $('copy').disabled=!selection||busy;
  $('prev').disabled=!selection||selection.start<=1||busy;
  $('next').disabled=!selection||selection.end>=selection.totalLines||busy;
  for(const id of ['start','end','apply','wrap']) $(id).disabled=!selection||busy;
  $('wrap').setAttribute('aria-pressed',String(wrap));
}
function indexTree() {
  folders=new Map([['',new Map()]]);
  for(const item of archive.entries) {
    const parts=item.name.split('/');
    if(item.dir) parts.pop();
    let prefix='';
    parts.forEach((part,i)=>{
      const dir=i<parts.length-1||item.dir;
      const path=prefix+part+(dir?'/':'');
      if(dir&&!folders.has(path)) folders.set(path,new Map());
      folders.get(prefix).set(path,{path,dir,part,size:item.size});
      prefix=path;
    });
  }
}
function reveal(path) {
  for(let i=path.indexOf('/');i>=0;i=path.indexOf('/',i+1)) expanded.add(path.slice(0,i+1));
}
function renderTree() {
  const tree=$('tree'),q=$('query').value.toLowerCase();
  const fragment=document.createDocumentFragment();
  $('fold').hidden=!!q||folders.size<2;
  $('fold').querySelector('span').textContent=t(expanded.size?'collapse':'expand');
  function row({path,dir,part,size:bytes},depth) {
    const button=node('button','row'+(dir?' folder':'')+(q?' hit':''));
    button.title=path;
    button.style.setProperty('--indent',Math.min(depth,5));
    if(dir) {
      const visible=expanded.has(path);
      button.setAttribute('aria-expanded',String(visible));
      button.append(icon(visible?'down':'right','arrow'),icon('folder','folderIcon'));
      button.onclick=()=>{
        if(visible) expanded.delete(path);else expanded.add(path);
        const index=Array.from(tree.children).indexOf(button);
        renderTree();
        tree.children[index]?.focus({preventScroll:true});
      };
    } else {
      const glyph=icon(type(path));
      glyph.dataset.type=type(path);
      if(!q) button.append(node('i','arrow'));
      button.append(glyph);
      if(entry?.name===path) button.setAttribute('aria-current','true');
      button.onclick=()=>choose(path);
    }
    const name=node('span','name',q?path:part);
    name.dir='auto';
    button.append(name);
    if(!dir) button.append(node('small','',size(bytes)));
    fragment.append(button);
  }
  function branch(path,depth) {
    const children=[...folders.get(path).values()].sort((a,b)=>Number(b.dir)-Number(a.dir));
    for(const item of children) {
      row(item,depth);
      if(item.dir && expanded.has(item.path)) branch(item.path,depth+1);
    }
  }
  if(q) {
    for(const e of archive.entries) {
      const s=e.name.toLowerCase();
      if(!e.dir && (q.startsWith('.')?s.endsWith(q):s.includes(q))) row({path:e.name,size:e.size},0);
    }
  } else branch('',0);
  if(!fragment.childElementCount) fragment.append(node('p','',t(q?'noMatch':'empty')));
  tree.replaceChildren(fragment);
}
function crumbs() {
  const nav=$('crumbs');
  nav.replaceChildren(icon('zip'));
  function link(text,path) {
    const b=node('button','',text);
    b.title=path||source;
    b.onclick=()=>{
      $('query').value='';
      expanded.clear();
      if(path) reveal(path);
      renderTree();
      const target=Array.from($('tree').children).find(x=>x.title===path)||$('tree').firstElementChild;
      target?.focus();
    };
    nav.append(b);
  }
  link(source,'');
  if(!entry) return;
  let path='';
  const parts=entry.name.split('/');
  const leaf=parts.pop();
  for(const part of parts) {
    path+=part+'/';
    nav.append(icon('right'));
    link(part,path);
  }
  const current=node('span','current',leaf);
  current.title=entry.name;
  nav.append(icon('right'),current);
}
function renderHead() {
  $('archiveName').textContent=$('archiveName').title=source;
  $('counts').textContent=t('files',{n:archive.entries.filter(e=>!e.dir).length})+'  ·  '+size(archive.total);
  $('sample').querySelector('span').textContent=t(sample?'example':'sample');
  $('sample').title=t('sample');
  $('filename').textContent=entry?entry.name.split('/').pop():t('choose');
  $('filename').title=entry?.name||'';
  draw($('format'),entry?type(entry.name):'folder');
  $('verified').hidden=!doc;
  $('metadata').textContent=entry?[...(doc?[t('lines',{n:doc.totalLines}),'UTF-8']:[]),size(entry.size),
    entry.method?'Deflate':t('store')].join('   ·   '):'';
  $('problem').hidden=!issue;
  $('problem').textContent=issue?t(issue):'';
  crumbs();
}
function color(code,s,format) {
  if(format!=='json'&&format!=='js' || s.length>1200) {code.textContent=s;return;}
  const pattern=/\/\/.*|"(?:[^"\\]|\\.)*"|\b(?:true|false|null|return|const|function|export|if|let|var)\b|-?\b\d+(?:\.\d+)?/g;
  let at=0;
  for (const m of s.matchAll(pattern)) {
    code.append(s.slice(at,m.index));
    const val=m[0];
    at=m.index+val.length;
    const cls=val[0]==='/'?'comment':val[0]==='"'?(/^\s*:/.test(s.slice(at))?'key':'str'):
      /^[-0-9]/.test(val)?'num':'kw';
    code.append(node('span',cls,val));
  }
  code.append(s.slice(at));
}
function selectRange(a,b,scroll=true) {
  if(!doc?.totalLines) return;
  let piece;
  try {
    if(b>doc.totalLines) throw new Error();
    piece=doc.excerpt(a,b);
  } catch {warn('range');return;}
  warn();
  copied=false;
  selection=piece;
  $('start').value=a;
  $('end').value=piece.end;
  $('output').value='';
  const box=$('lines'),f=document.createDocumentFragment();
  // Include context only where it fits. Never present a clipped context line as selected.
  const from=Math.max(1,a-12);
  const to=Math.min(doc.totalLines,piece.end+24);
  function append(n,text,selected) {
    const line=node('div',selected?'line selected':'line');
    const button=node('button','',n);
    button.tabIndex=n===a?0:-1;
    button.onkeydown=e=>{
      if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key)) return;
      e.preventDefault();
      const target=e.key==='Home'?box.firstElementChild:e.key==='End'?box.lastElementChild:
        e.key==='ArrowDown'?line.nextElementSibling:line.previousElementSibling;
      if(target) {
        button.tabIndex=-1;
        target.firstElementChild.tabIndex=0;
        target.firstElementChild.focus();
      }
    };
    button.title=button.ariaLabel=t('line',{n});
    button.setAttribute('aria-pressed',String(selected));
    button.onclick=e=>{
      if(busy) return;
      if(!e.shiftKey) anchor=n;
      selectRange(Math.min(anchor,n),Math.max(anchor,n),false);
      const hit=Array.from(box.querySelectorAll('button')).find(x=>+x.textContent===n);
      if(hit) {
        box.querySelector('button[tabindex="0"]').tabIndex=-1;
        hit.tabIndex=0;
      }
      (hit||$('start')).focus({preventScroll:true});
    };
    const code=node('code');
    color(code,text,type(entry.name));
    line.append(button,code);
    f.append(line);
  }
  function context(n) {
    const row=doc.excerpt(n,n);
    append(n,row.text.slice(0,500)+(row.text.length>500?' …':''),false);
  }
  for(let n=from;n<a;n++) context(n);
  piece.text.split(/\r\n?|\n/).forEach((row,i)=>append(a+i,row,true));
  for(let n=piece.end+1;n<=to;n++) context(n);
  box.replaceChildren(f);
  const pane=$('reader');
  if(scroll) {
    const first=box.querySelector('.selected');
    pane.scrollTop=pane.scrollLeft=0;
    const y=first.getBoundingClientRect().top-pane.getBoundingClientRect().top;
    if(y>pane.clientHeight*0.52) pane.scrollTop=y-65;
  }
  controls(); status();
}
async function showEntry(path,initial=false) {
  entry=archive.entries.find(e=>e.name===path && !e.dir);
  doc=selection=null;
  copied=false;
  issue=entry?null:archive.entries.length?'choose':'empty';
  $('start').value=$('end').value=$('output').value='';
  $('lines').replaceChildren();
  warn();
  if(entry) {
    reveal(path);
    try {
      doc=await archive.load(path);
      if(!doc.totalLines) issue='noText';
    } catch(e) {issue=Object.hasOwn(messages.en,e.message)?e.message:'invalid';}
  }
  renderTree(); renderHead();
  if(doc?.totalLines) {
    anchor=initial&&sample?5:1;
    selectRange(anchor,initial&&sample?9:Math.min(doc.totalLines,20));
  }
}
async function choose(path) {
  if(busy) return;
  const focus=$('tree').contains(document.activeElement);
  setBusy(true);
  try {await showEntry(path);}
  finally {
    setBusy(false);
    if(focus) $('tree').querySelector('[aria-current]')?.focus({preventScroll:true});
  }
}
async function openZip(file) {
  if(busy) return;
  setBusy(true);
  try {
    if(file && !/\.zip$/i.test(file.name)) throw new Error('nameOnly');
    if(file && file.size>Archive.limits.input) throw new Error('limit');
    const bytes=file?new Uint8Array(await file.arrayBuffer()):Uint8Array.from(atob(sampleData),c=>c.charCodeAt(0));
    const next=Archive.open(bytes);
    archive=next;
    source=file?file.name:'Meridian.zip';
    sample=!file;
    indexTree();
    $('query').value='';
    expanded=new Set(sample?['data/']:[]);
    $('tree').scrollTop=0;
    await showEntry(archive.entries.find(x=>!x.dir)?.name,true);
  } catch(e) {warn(Object.hasOwn(messages.en,e.message)?e.message:'invalid');}
  finally {setBusy(false);}
}
$('open').onclick=()=>$('file').click();
$('file').onchange=()=>{
  const file=$('file').files[0];
  $('file').value='';
  if(file) openZip(file);
};
$('sample').onclick=()=>{if(sample||confirm(t('confirm'))) openZip();};
$('help').onclick=()=>$('guide').showModal();
$('dismiss').onclick=()=>warn();
$('query').oninput=()=>{ renderTree();$('tree').scrollTop=0; };
$('fold').onclick=()=>{
  if(expanded.size) expanded.clear();
  else expanded=new Set([...folders.keys()].filter(Boolean));
  renderTree();
};
$('wrap').onclick=()=>{$('lines').classList.toggle('wrap',wrap=!wrap);controls();};
$('range').onsubmit=e=>{
  e.preventDefault();
  selectRange($('start').valueAsNumber,$('end').valueAsNumber);
  if(!warning) anchor=selection.start;
};
$('next').onclick=()=>{
  anchor=selection.end+1;
  selectRange(anchor,Math.min(doc.totalLines,anchor+selection.end-selection.start));
};
$('prev').onclick=()=>{
  anchor=Math.max(1,selection.start-(selection.end-selection.start+1));
  selectRange(anchor,selection.start-1);
};
$('copy').onclick=async()=>{
  const a=$('start').valueAsNumber,b=$('end').valueAsNumber;
  if(a!==selection.start || b!==selection.end) {
    selectRange(a,b);
    if(warning) return;
    anchor=a;
  }
  const s=selection;
  const range=t('span',{a:s.start,b:s.end,n:s.totalLines});
  const state=t(s.clipped?'clipped':s.truncated?'partial':'full');
  const text=s.name+' · '+range+' · '+state+'\n'+s.text;
  $('output').value=text;
  try {
    await navigator.clipboard.writeText(text);
    if(selection===s) {copied=true;status();}
  } catch {
    if(selection===s) { $('manual').showModal();$('output').select(); }
  }
};
document.addEventListener('keydown',e=>{
  if(e.key==='/' && !e.ctrlKey && !e.metaKey && !e.altKey &&
    !document.querySelector('dialog[open]') && !e.target.matches('textarea,input')) {
    e.preventDefault();$('query').focus();
  }
});
translate();
openZip();
