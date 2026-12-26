'use strict';
const $=s=>document.querySelector(s);
const app=$('#app'), modal=$('dialog'), notice=$('#notice');
const key='LXScopeNacre.lang';
let lang='en';
try {if(localStorage.getItem(key)==='zh-CN') lang='zh-CN';}catch{}
const tr=k=>messages[lang][k];
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const num=n=>n.toLocaleString('en-US');
const paths={
 folder:'M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
 open:'M3 17V6a2 2 0 0 1 2-2h5l2 3h6a2 2 0 0 1 2 2M3 18l3-7h16l-3 8H4z',
 doc:'M5 3h9l5 5v13H5z M14 3v6h5M9 13h6M9 17h5',
 paths:'m8 6-6 6 6 6M16 6l6 6-6 6M14 3l-4 18',
 trace:'M3 7l9-5 9 5-9 5zM3 12l9 5 9-5M3 17l9 5 9-5',
 compare:'M3 4h7v16H3zM14 4h7v16h-7z',
 merged:'M4 5h16M4 10h13M4 15h16M4 20h9',
 export:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
 settings:'M3 6h6m4 0h8M3 12h11m4 0h3M3 18h3m4 0h11M9 4v4m5 2v4M6 16v4',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 4 3l-1 1v1m0 3h.01',
 lock:'M6 10h12a1 1 0 0 1 1 1v9H5v-9a1 1 0 0 1 1-1M8 10V7a4 4 0 0 1 8 0v3M12 14v2',
 restore:'M4 11a8 8 0 1 1 1 6M4 5v6h6',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',
 check:'M4 12l5 5L20 6', close:'M6 6l12 12M6 18 18 6',arrow:'M9 6l6 6-6 6',
 down:'M6 9l6 6 6-6',swap:'M3 7h17l-4-4M21 17H4l4 4',
 warn:'M12 3 2 20h20zM12 9v4m0 3h.01',
 eye:'M2 12Q12-3 22 12 12 27 2 12zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 expand:'M14 4h6v6M20 4l-7 7M10 20H4v-6m0 6 7-7',
 globe:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M2 12h20M12 2Q3 12 12 22 21 12 12 2',
 cross:'M3 12h18M12 3v18'
};
const icon=k=>`<svg aria-hidden="true" class="ico" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`;
const btn=(id,i=id,cls='')=>`<button id="${id}" class="${cls}">${i?icon(i):''}${tr(id)}</button>`;
const mini=(id,i=id,k=id)=>`<button class="mini" id="${id}" title="${tr(k)}" aria-label="${tr(k)}">${icon(i)}</button>`;
const option=(v,name,selected)=>`<option value="${esc(v)}" ${v===selected?'selected':''}>${esc(name)}</option>`;
const sample=[
  {path:'.git',text:''},
  {path:'AGENTS.md',text:'# Repository conventions\nKeep public APIs stable. Document any change in the release notes.\nRun the test suite before review.'},
  {path:'apps/AGENTS.md',text:'# Applications\nUse shared design tokens for spacing and color.\nKeep keyboard navigation intact.'},
  {path:'apps/web/AGENTS.md',text:'# Default web checks\nUse the shared test suite.'},
  {path:'apps/web/AGENTS.override.md',text:'# Web workspace\nTest the checkout flow in both themes.\nCheck the layout at 200% zoom.'},
  {path:'apps/docs/TEAM.md',text:'# Documentation\nKeep examples small and runnable.'},
  {path:'services/AGENTS.md',text:'# Services\nPrefer explicit timeouts. Keep logs free of personal data.'},
  {path:'services/api/AGENTS.md',text:'# API workspace\nValidate request bodies at the boundary.\nInclude a failing test for each fix.'},
  {path:'services/web/AGENTS.md',text:'Review service routes.'},
  {path:'services/web/AGENTS.override.md',text:''}
];
let snap, title, source, files, opt, a, b, mode, filter, focusSide, folded, diffOnly;
function reset(s,kind,name,extra=[],chosen=null) {
  snap=s;source=kind;title=name;files=chosen;
  mode='trace';filter='';focusSide='A';folded=new Set();diffOnly=false;
  opt={cap:32768,root:'auto',fallback:extra,global:null};
  a='.';b=Array.from(s.dirs).find(d=>d!=='.')||'.';
}
function demo(){
  reset(Rules.snapshot(sample),'sample','atlas-kit',['TEAM.md']);
  opt.global={override:'',base:'# Personal defaults\nKeep changes focused. Explain trade-offs in plain language.'};
  a='apps/web';b='apps/docs';folded.add('services/web');
}
function langButtons(prefix=''){
  return `<div class="languages"><button lang="en" id="${prefix}en" aria-pressed="${lang==='en'}">English</button><button lang="zh-CN" id="${prefix}zh" aria-pressed="${lang==='zh-CN'}">简体中文</button></div>`;
}
let toastTimer;
function toast(message){
  clearTimeout(toastTimer);notice.textContent=message;
  toastTimer=setTimeout(()=>notice.textContent='',3100);
}
function dirLabel(d){return d==='.'?title:title+'/'+d;}
function picker(dir,side) {
  const dirs=Array.from(snap.dirs).filter(d=>!opt.root.startsWith('fixed:')||Rules.below(d,opt.root.slice(6))).sort();
  const label=tr('working')+' '+side;
  return `<label class="picker"><span class="letter ${side}">${side}</span>
    <select aria-label="${label}" id="dir${side}" title="${esc(dirLabel(dir))}">${dirs.map(d=>option(d,dirLabel(d),dir)).join('')}</select></label>`;
}
function tree(){
  const groups=new Map(Array.from(snap.dirs,d=>[d,{folders:[],docs:[]}]));
  for(const d of snap.dirs) if(d!=='.')groups.get(Rules.parent(d)).folders.push(d);
  for(const p of snap.files.keys())groups.get(Rules.parent(p)).docs.push(p);
  const q=filter.trim().toLowerCase();
  const visible=new Set();
  if(q) for(let dir of snap.dirs)if(dirLabel(dir).toLowerCase().includes(q)){
    while(!visible.has(dir)){visible.add(dir);if(dir==='.')break;dir=Rules.parent(dir)}
  }
  function branch(dir,depth){
    if(q&&!visible.has(dir))return '';
    const {folders,docs}=groups.get(dir);
    const open=q||!folded.has(dir);
    const active=dir===a?'A':mode==='compare'&&dir===b?'B':'';
    const indent=Math.min(depth,6)*15;
    const label=esc(dirLabel(dir));
    const can=!(opt.root.startsWith('fixed:')&&!Rules.below(dir,opt.root.slice(6)));
    const toggle=folders.length+docs.length>0&&!q?
      `<button class="twist" data-fold="${esc(dir)}" aria-expanded="${!!open}" aria-label="${label}">${icon(open?'down':'arrow')}</button>`:'<span class="twist"></span>';
    return `<div class="folder ${active?'chosen '+active:''}" style="padding-left:${indent}px">${toggle}
      <button data-dir="${esc(dir)}" title="${label}" aria-label="${tr('working')} ${label}" ${can?'':'disabled'}>${icon(open?'open':'folder')}<span>${esc(dir==='.'?title:Rules.last(dir))}</span>${active?'<b>'+active+'</b>':''}</button></div>`+
      (!open?'':docs.sort().map(p=>`<button class="treeDoc" data-file="${esc(p)}" title="${esc(p)}" style="padding-left:${indent+39}px">${icon('doc')}<span>${esc(Rules.last(p))}</span></button>`).join('')+folders.sort().map(d=>branch(d,depth+1)).join(''));
  }
  return branch('.',0)||`<p>${tr('noFolders')}</p>`;
}
function sidebar(){
  return `<aside aria-label="${tr('project')}">
    <div class="brand">${emblem.replace('<svg ','<svg aria-hidden="true" ')}<div>LXScopeNacre<small>${tr('subtitle')}</small></div></div>
    <div class="entry">${btn('open','open','primary')}${btn('paths')}</div>
    <div class="treeHead"><h2>${tr('project')}</h2>${source==='sample'?'<span>'+tr('sample')+'</span>':''}</div>
    <label class="search">${icon('search')}<input type="search" id="find" placeholder="${tr('find')}" aria-label="${tr('find')}" value="${esc(filter)}"></label>
    ${mode==='compare'?`<div class="assign">${tr('target')} ${['A','B'].map(s=>`<button data-target="${s}" aria-pressed="${s===focusSide}">${s}</button>`).join('')}</div>`:''}
    <div class="tree">${tree()}</div>
    <div class="foot">${btn('restore')}<div>${icon('lock')}${tr('offline')}<span>v0.1.0</span></div></div>
  </aside>`;
}
function header(){
  return `<header><nav aria-label="${tr('subtitle')}">${['trace','compare','merged'].map(k=>`<button id="${k}" aria-pressed="${mode===k}">${icon(k)}${tr(k)}</button>`).join('')}</nav>
    <div class="right">${mini('help')}${langButtons()}<button id="export" title="${tr('exportTip')}">${icon('export')}${tr('export')}</button></div>
  </header>`;
}
function status(t){
  return `<span class="state ${t.status}">${icon(t.status==='included'?'check':t.status==='cut'||t.status==='limit'?'warn':'merged')}${tr(t.status)}</span>`;
}
function warning(t){
  const cut=t.taken<t.size&&t.status!=='limit';
  return [cut?tr('cutAt')+' '+num(t.taken)+' / '+num(t.size)+' B.':'',t.split?tr('split'):'',
    ({empty:tr('whyEmpty'),missing:tr('reason'),limit:tr('whyLimit')})[t.status]||''].filter(Boolean).join(' ');
}
function sourceLabel(t){return t.global?'CODEX_HOME/'+Rules.last((t.path||'').replace('global:','')):t.path||t.dir;}
function tag(t,r){
  if(t.global)return tr('global');
  if(t.path&&Rules.last(t.path)==='AGENTS.override.md')return tr('over');
  if(t.path&&opt.fallback.includes(Rules.last(t.path)))return tr('fallback');
  return tr(t.dir===r.root?'root':'directory');
}
function budget(r){
  const pct=r.cap?r.used/r.cap*100:0;
  return `<section class="budget"><div><strong>${tr('budget')}</strong><span>${num(r.used)} / ${num(r.cap)} B</span></div>
    <div class="track"><i style="width:${pct}%"></i></div>
    <small>${tr('budgetHint')}</small></section>`;
}
function timeline(r){
  return `<section class="timeline"><h2>${tr('layers')}<span class="count">${r.active.length} / ${r.steps.length}</span></h2>
    <ol>${r.steps.map((t,i)=>`<li class="${t.status}">
      <span class="step">${i+1}</span>
      <div class="decision"><strong>${t.global?tr('global'):esc(dirLabel(t.dir))}</strong>${status(t)}</div>
      <div class="fileLine">${t.path?icon('doc')+esc(Rules.last(t.path.replace('global:',''))):''}
      ${t.path?`<span>${num(t.taken)} B</span>`:''}</div>
      ${warning(t)?`<div class="warning">${warning(t)}</div>`:''}
      ${t.skipped?`<small>${tr('skipped')}</small>`:''}
      ${t.masked.map(p=>`<div class="mask">${icon('eye')}${tr('masked')} · <s>${esc(Rules.last(p.replace('global:','')))}</s></div>`).join('')}
    </li>`).join('')}</ol>${budget(r)}</section>`;
}
function blank(){return `<div class="blank">${icon('doc')}<h2>${tr('blank')}</h2><p>${tr('blankHelp')}</p></div>`;}
function preview(r){
  return `<section class="paper"><div class="paperTop"><h2>${icon('doc')}${tr('preview')}</h2>${mini('full','expand','showMerged')}</div>
    <div class="paperBody">${r.active.map(t=>`<article><div class="meta"><span class="stamp">${r.steps.indexOf(t)+1}</span><b>${esc(sourceLabel(t))}</b><span>${tag(t,r)}</span></div>
    <pre dir="auto"><span>${esc(t.text)}</span></pre>${warning(t)?'<div class="warning">'+warning(t)+'</div>':''}</article>`).join('')||blank()}</div></section>`;
}

function detail(r){
  return `<section class="paper merged"><div class="paperTop"><h2>${tr('merged')}</h2><span>${tr('budget')} · ${num(r.used)} / ${num(r.cap)} B</span></div>
  <div class="sources">${r.active.map(t=>`<span>${esc(sourceLabel(t))} · ${num(t.taken)} B</span>`).join('')}</div>
  ${r.steps.filter(t=>warning(t)&&t.path).map(t=>`<div class="warning">${esc(t.path)} · ${warning(t)}</div>`).join('')}
  ${r.text?`<pre dir="auto"><span>${esc(r.text)}</span></pre>`:blank()}</section>`;
}
function diffView(x,y){
  const {common,onlyA,onlyB}=Rules.compare(x,y);
  const row=(t,side)=>`<article class="${side}"><div class="meta"><span class="letter ${side}">${side||'='}</span><b>${esc(sourceLabel(t))}</b><span>${num(t.taken)} B</span></div><pre dir="auto"><span>${esc(t.text)}</span></pre>
    ${warning(t)?`<div class="warning">${warning(t)}</div>`:''}</article>`;
  function side(r,id){
    const content=r.active.map(t=>common.includes(t.path)?(diffOnly?'':row(t,'')):row(t,id)).join('');
    return `<section class="paper side"><div class="paperTop"><h2><span class="letter ${id}">${id}</span>${esc(r.cwd)}</h2><span>${num(r.used)} / ${num(r.cap)} B</span></div>
      <div class="sub">${tr('rootTitle')} · ${esc(dirLabel(r.root))}</div>
      ${r.steps.filter(s=>!s.text&&s.path).map(t=>`<div class="warning">${esc(t.path)} · ${warning(t)}</div>`).join('')}
      ${content||(!r.active.length?blank():`<p>${tr('noDiff')}</p>`)}</section>`;
  }
  return `<div class="diffbar" title="${tr('diff')}"><strong>${tr(x.text===y.text?'same':'different')}</strong>
    <span>${tr('both')} ${common.length}</span><span>A ${tr('only')} ${onlyA.length}</span><span>B ${tr('only')} ${onlyB.length}</span>
    <label><input type="checkbox" id="onlyDiff" ${diffOnly?'checked':''}>${tr('onlyDiff')}</label></div>
    <div class="pair">${side(x,'A')}${side(y,'B')}</div>`;
}
const result=d=>Rules.trace(snap,d,opt);
function render(keep=false){
  const x=result(a),y=result(b);
  const scrolls=['.tree','main'].map(k=>$(k)?.scrollTop||0);
  const prev=document.activeElement;
  const id=prev?.id;
  const data=['dir','fold','target'].find(k=>prev?.dataset[k]);
  document.documentElement.lang=lang;
  document.title='LXScopeNacre · '+tr('subtitle');
  app.innerHTML=sidebar()+`<div class="workspace">${header()}<main>
    <div class="top"><div><h1>${tr(mode==='compare'?'compare':'working')}</h1>
    <p>${mode==='compare'?tr('compareHint'):tr('rootTitle')+' · '+esc(dirLabel(x.root))}</p></div>
    ${btn('settings','settings','outline')}</div>
    <div class="selectors">${picker(a,'A')}${mode==='compare'?mini('swap')+picker(b,'B'):''}</div>
    ${x.noMarker||(mode==='compare'&&y.noMarker)?`<div class="warning">${[x.noMarker?'A':'',mode==='compare'&&y.noMarker?'B':''].filter(Boolean).join(' / ')} · ${tr('rootOnly')}</div>`:''}
    ${mode==='compare'?diffView(x,y):mode==='merged'?detail(x):`<div class="split">${timeline(x)}${preview(x)}</div>`}
    </main></div>`;
  if(id)document.getElementById(id)?.focus({preventScroll:true});
  if(data)Array.from(document.querySelectorAll('[data-'+data+']')).find(n=>n.dataset[data]===prev.dataset[data])?.focus({preventScroll:true});
  $('.tree').scrollTop=scrolls[0];if(keep)$('main').scrollTop=scrolls[1];
}
let lastError=null,rawPath;
function form(id,body,action){
  modal.dataset.form=id;lastError=null;
  modal.innerHTML=`<div class="modalHead"><h2 id="dialogTitle">${tr(id)}</h2>${langButtons('dialog-')}${mini('close')}</div>
    <div class="fields">${body}<div role="alert"></div></div>
    ${action?`<div class="modalFoot">${btn('cancel',null)}${btn(action,null,'solid')}</div>`:''}`;
  if(!modal.open)modal.showModal();
}
const extraField=names=>`<label>${tr('fallbacks')}<input id="${names===null?'importNames':'names'}" value="${esc((names||[]).join(', '))}" placeholder="TEAM.md, GUIDE.md"></label><small>${tr('nameHint')}</small>`;
const makeRows=()=>[...Array.from(snap.markers,d=>({path:Rules.join(d,'.git'),text:''})),
  ...Array.from(snap.files,([path,text])=>({path,text})),
  ...Array.from(snap.dirs).filter(d=>d!=='.').map(d=>({path:d+'/',text:''}))];
function showSettings(){
  const g=opt.global;
  form('settings',`<label>${tr('rootTitle')}<select id="root">
    ${option('auto',tr('automatic'),opt.root)}${option('cwd',tr('current'),opt.root)}
    ${Array.from(snap.dirs).sort().map(d=>option('fixed:'+d,tr('explicit')+' · '+dirLabel(d),opt.root)).join('')}</select></label>
    <label>${tr('config')}<input id="cap" inputmode="numeric" value="${opt.cap}"></label><small>${tr('capHint')}</small>
    ${extraField(opt.fallback)}${files?'<small>'+tr('reread')+'</small>':''}
    <label class="check"><input type="checkbox" id="useGlobal" ${g?'checked':''}>${tr('useGlobal')}</label><small>${tr('globalHint')}</small>
    <div id="globals" ${g?'':'hidden'}><label>AGENTS.override.md<textarea id="overrideGlobal" rows="2"></textarea></label>
    <label>AGENTS.md<textarea id="baseGlobal" rows="3"></textarea></label></div>`,'apply');
  $('#overrideGlobal').value=g?.override||'';
  $('#baseGlobal').value=g?.base||'';
}
function showPaths(){
  form('paths',`<div class="pairActions">${btn('addRow','cross','outline')}${btn('new',null,'outline')}</div>
    <div id="editor" hidden>
      <label>${tr('draft')}<select id="entry"></select></label>
      <label>${tr('filePath')}<input id="filePath" placeholder="apps/web/AGENTS.md"></label>
      <label>${tr('fileText')}<textarea id="fileText" spellcheck="false" rows="4"></textarea></label>
      <div class="pairActions">${btn('putRow',null,'solid')}${btn('removeRow',null)}${btn('skipRow',null)}</div>
    </div>
    <div id="listView"><p>${tr('rowHelp')}</p><label>${tr('flat')}<textarea spellcheck="false" id="rows" rows="12">${esc(JSON.stringify(makeRows(),null,2))}</textarea></label></div>
    ${extraField(opt.fallback)}<small>${tr('newHint')}</small>`,'loadRows');
}
function editing(active){
  $('#editor').hidden=!active;$('#listView').hidden=active;
  for(const id of ['new','addRow','loadRows'])$('#'+id).disabled=active;
  $('dialog [role=alert]').textContent='';lastError=null;
  if(active){
    const rows=parseRows();
    $('#entry').innerHTML=option('',tr('create'),'')+rows.map((r,i)=>option(String(i),r.path,'')).join('');
    fillEntry();$('#filePath').focus();
  }else $('#rows').focus();
}
function fillEntry(){
  const idx=$('#entry').value;
  const row=idx===''?null:parseRows()[Number(idx)];
  $('#filePath').value=row?.path||'';$('#fileText').value=row?.text||'';
  $('#removeRow').disabled=!row;
}
function putEntry(remove){
  const rows=parseRows(), idx=$('#entry').value;
  const row={path:$('#filePath').value,text:$('#fileText').value};
  if(remove)rows.splice(Number(idx),1);
  else if(idx==='')rows.push(row);
  else {
    // A textarea displays LF even if the original source contained CRLF.
    if(rows[idx].text.replace(/\\r\\n?/g,'\\n')===row.text)row.text=rows[idx].text;
    rows[idx]=row;
  }
  Rules.snapshot(rows);
  $('#rows').value=JSON.stringify(rows,null,2);editing(false);
}
function openRaw(file){
  rawPath=file;
  form('raw',`<strong>${esc(file)}</strong><pre><span>${esc(snap.files.get(file))||tr('zero')}</span></pre>`);
}
function changeDialogLanguage(next){
  const kind=modal.dataset.form, top=modal.scrollTop, err=lastError;
  const fields=Array.from(modal.querySelectorAll('input:not([type=file]),textarea,select'),n=>[n.id,n.value,n.checked,n.scrollTop]);
  const active=kind==='paths'&&!$('#editor').hidden;
  setLanguage(next);
  if(kind==='raw')openRaw(rawPath);else document.getElementById(kind).click();
  if(active){$('#rows').value=fields.find(f=>f[0]==='rows')[1];editing(true)}
  for(const [id,value,checked,scroll] of fields){
    const el=document.getElementById(id);el.value=value;el.scrollTop=scroll;
    if(el.type==='checkbox')el.checked=checked;
  }
  if(active)$('#removeRow').disabled=$('#entry').value==='';
  if(kind==='settings')$('#globals').hidden=!$('#useGlobal').checked;
  if(err)showError(err);
  modal.scrollTop=top;$('#dialog-'+next).focus({preventScroll:true});
}
function setLanguage(id){
  lang=id==='zh'?'zh-CN':'en';notice.textContent='';render(true);
  try{localStorage.setItem(key,lang)}catch{toast(tr('storage'))}
}
const extra=id=>Rules.names($(id).value.split(',').map(s=>s.trim()).filter(Boolean)).slice(2);
function showError(e){
  lastError=e;
  const k=e.message==='directory'?'directoryError':e.message;
  const n=$('dialog [role=alert]');
  n.textContent=(tr(k)||tr('format'))+(e.path?' · '+e.path:'');
  n.scrollIntoView({block:'nearest'});
}
let busy=false;
async function work(fn){
  if(busy)return;
  busy=true;
  const alert=$('dialog [role=alert]');
  alert.textContent=tr('busy');
  modal.setAttribute('aria-busy','true');
  try {
    await fn();
    modal.close();render();toast(tr('loaded'));
  }catch(e){showError(e)}
  finally{busy=false;modal.removeAttribute('aria-busy');}
}
function parseRows(){
  try {const rows=JSON.parse($('#rows').value);if(Array.isArray(rows))return rows;}catch{}
  throw Error('format');
}
function save(){
  const output=mode==='compare'?'A\n'+Rules.report(result(a),lang)+'\n\nB\n'+Rules.report(result(b),lang):Rules.report(result(a),lang);
  const link=document.createElement('a');
  const url=URL.createObjectURL(new Blob([output],{type:'text/plain;charset=utf-8'}));
  link.href=url;link.download='LXScopeNacre-'+mode+'.txt';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
  toast(tr('exported'));
}
function choose(d,side){
  if(side==='B')b=d;else a=d;
  focusSide=side;
  while(d!=='.'){d=Rules.parent(d);folded.delete(d)}
  render();
}
modal.addEventListener('close',()=>{
  const id=modal.dataset.form;
  if(document.activeElement===document.body)document.getElementById(id)?.focus({preventScroll:true});
  if(!modal.open)modal.replaceChildren();
});
modal.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
document.addEventListener('input',e=>{
  if(e.target.id==='find'){filter=e.target.value;$('.tree').innerHTML=tree();}
});
document.addEventListener('change',e=>{
  const el=e.target;
  switch(el.id){
    case 'entry':fillEntry();break;
    case 'useGlobal':$('#globals').hidden=!el.checked;break;
    case 'dirA':case 'dirB':choose(el.value,el.id.at(-1));break;
    case 'onlyDiff':diffOnly=el.checked;render(true);break;
    case 'files':
      if(el.files.length)work(async()=>{
        const list=Array.from(el.files),fallback=extra('#importNames');
        const next=await Rules.fromFiles(list,fallback);
        reset(next,'folder',list[0].webkitRelativePath.split('/')[0],fallback,list);
      });
  }
});
document.addEventListener('click',e=>{
  const el=e.target.closest('button');
  if(!el||busy)return;
  const {dir,fold,file,target}=el.dataset;
  if(dir)return choose(dir,mode==='compare'?focusSide:'A');
  if(fold){if(folded.has(fold))folded.delete(fold);else folded.add(fold);return render(true)}
  if(target){focusSide=target;return render(true)}
  if(file)return openRaw(file);
  const id=el.id;
  switch(id){
    case 'en':case 'zh':setLanguage(id);break;
    case 'dialog-en':case 'dialog-zh':changeDialogLanguage(id.slice(7));break;
    case 'trace':case 'compare':case 'merged':case 'full':
      mode=id==='full'?'merged':id;focusSide=mode==='compare'?'B':'A';render();if(id==='full')$('#merged').focus();break;
    case 'swap':[a,b]=[b,a];render();break;
    case 'settings':showSettings();break;
    case 'export':save();break;
    case 'paths':showPaths();break;
    case 'new':$('#rows').value='[]';$('dialog [role=alert]').textContent='';lastError=null;$('#names').value='';$('#rows').focus();break;
    case 'addRow':
      try{Rules.snapshot(parseRows());editing(true)}catch(err){showError(err)}break;
    case 'skipRow':editing(false);break;
    case 'putRow':case 'removeRow':
      try{putEntry(id==='removeRow')}catch(err){showError(err)}break;
    case 'loadRows':work(()=>{
      const rows=parseRows(),fallback=extra('#names');
      reset(Rules.snapshot(rows),'flat','project',fallback);
    });break;
    case 'open':form('open',`<p>${tr('folderHint')}</p>${extraField(null)}<p>${tr('folderLimit')}</p>
      <small>${tr('newHint')}</small><input hidden id="files" type="file" webkitdirectory multiple>`,'pick');break;
    case 'pick':try{extra('#importNames');$('#files').value='';$('#files').click()}catch(err){showError(err)}break;
    case 'apply':work(async()=>{
      const raw=$('#cap').value.trim(),cap=Number(raw);
      if(!/^\d+$/.test(raw)||!Number.isSafeInteger(cap))throw Error('cap');
      const fallback=extra('#names'),root=$('#root').value;
      const global=$('#useGlobal').checked?{base:$('#baseGlobal').value,override:$('#overrideGlobal').value}:null;
      const next=files&&JSON.stringify(fallback)!==JSON.stringify(opt.fallback)?await Rules.fromFiles(files,fallback):snap;
      if(root.startsWith('fixed:')){
        const fixed=root.slice(6);
        if(!Rules.below(a,fixed))a=fixed;
        if(!Rules.below(b,fixed))b=fixed;
      }
      snap=next;opt={cap,root,global,fallback};
    });break;
    case 'restore':form('restore','<p>'+tr('restoreAsk')+'</p>','sample');break;
    case 'sample':demo();modal.close();render();break;
    case 'help':form('help',[1,2,3,4].map(i=>'<p>'+tr('help'+i)+'</p>').join('')+'<p>'+tr('exportTip')+'</p>');break;
    case 'close':case 'cancel':modal.close();break;
  }
});
demo();
render();
