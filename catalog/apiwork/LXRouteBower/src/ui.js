'use strict';
(()=>{
const $=s=>document.querySelector(s);
const C=Bower, key='LXRouteBower.lang';
let lang='en';
try{if(localStorage.getItem(key)==='zh-CN')lang='zh-CN'}catch{}
const t=k=>messages[k][lang==='en'?0:1];
const pad=n=>String(n).padStart(2,'0');
const id=n=>n.id;
const requests=n=>n.kids.filter(x=>!x.kids);
const count=n=>[...C.walk(n)].filter(x=>!x.kids).length;
const sizeText=n=>n+' '+t(n===1?'single':'requests');
// Only static templates and pre-escaped fragments may emit markup.
class Fragment{constructor(text){this.text=text}toString(){return this.text}}
function safe(x){
  if(x instanceof Fragment)return x.text;
  if(Array.isArray(x))return x.map(safe).join('');
  if(x==null)return '';
  return String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
const h=(parts,...args)=>new Fragment(parts.reduce((s,v,i)=>s+v+(i<args.length?safe(args[i]):''),''));
const icons={
  shield:'M12 2 3.8 5.6v5.1c0 5.4 3.5 8.5 8.2 11.3 4.7-2.8 8.2-5.9 8.2-11.3V5.6Z M8 12l2.5 2.5L16 9',
  guide:'M12 21a9 9 0 1 0 0-18 9 9 0 1 0 0 18M9.3 9a2.7 2.7 0 1 1 4.4 2.1C12.3 12 12 12.5 12 14m0 3h.01',
  file:'M5 3h8l6 6v12H5zM13 3v6h6M8 13h8m-8 4h5',
  plus:'M4 12h16M12 4v16',
  import:'M12 15V3m-5 5 5-5 5 5M4 14v5q0 2 2 2h12q2 0 2-2v-5',
  export:'M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
  undo:'M9 5 3 11l6 6M3 11h11q7 0 7 8',
  reset:'M3 10a9 9 0 1 1 2 8m-2-14v6h6',
  layers:'M2 7 12 2l10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5',
  folder:'M2 7V5q0-1 1-1h6l2 3h10q1 0 1 1v11q0 1-1 1H3q-1 0-1-1z',
  open:'M2 18V5q0-1 1-1h6l2 3h9v3M2 19l3-9h18l-3 10H3z',
  down:'m6 9 6 6 6-6',right:'m9 6 6 6-6 6',
  lock:'M7.5 10V7a4.5 4.5 0 0 1 9 0v3M5 10h14v11H5zm7 4v3',
  unlock:'M7.5 10V7a4.5 4.5 0 0 1 9 0M5 10h14v11H5zm7 4v3',
  eye:'M2 12Q12-3 22 12 12 27 2 12ZM9 12a3 3 0 1 1 6 0 3 3 0 1 1-6 0',
  hidden:'M3 3l18 18M9 5.4Q16 3 22 12q-1 2-3 3.8M5.3 7Q3 9 2 12q6 10 15.5 5.8M10 10a3 3 0 0 0 4 4',
  preview:'M4 5h4q2 0 3 3l2 8q1 3 3 3h4m-3-3 3 3-3 3M4 19h3q2 0 3-3m4-8q1-3 3-3h3m-3-3 3 3-3 3',
  asc:'M4 5h9M4 11h6M4 17h3M17 20V4m-4 4 4-4 4 4',
  desc:'M4 5h3M4 11h6M4 17h9M17 4v16m-4-4 4 4 4-4',
  copy:'M9 9h12v12H9ZM15 6V3H3v12h3',
  edit:'m3 21 5-1L21 7l-4-4L4 16Zm11-15 4 4',
  grip:'M9 5v.2m0 6.7v.2m0 6.7v.2M15 5v.2m0 6.7v.2m0 6.7v.2',
  code:'m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  warn:'M12 3 1.8 21h20.4ZM12 9v5m0 3v.2',
  close:'M6 6l12 12M6 18 18 6',check:'m4 12 5 5L20 6',
  arrow:'M3 12h17m-6-6 6 6-6 6',
  globe:'M3 12h18M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 3q-8 9 0 18 8-9 0-18'
};
const icon=(k,w=18)=>h`<svg aria-hidden="true" class="ic ${k}" width="${w}" height="${w}" viewBox="0 0 24 24" stroke-width="${k==='grip'?3.5:1.8}" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[k]}"/></svg>`;

let roots,folder,selected,history,closed,masked=true,sortBy='name',dir=1,working=false,warning='',timer,dragging;
let index,proposal,focusBefore,modalKind,moveSource,previewReason;
function samples(){
  const req=(name,method,path,flow=false)=>({name,request:{method,url:'{{baseUrl}}/v1/'+path},response:[],
    ...(flow?{event:[{listen:'test',script:{type:'text/javascript',exec:['// Synthetic sequence marker.']}}]}:{})});
  const group=(name,item)=>({name,item});
  const sample=(name,item)=>C.read(JSON.stringify({info:{name,schema:'https://schema.getpostman.com/json/collection/v2.1.0/collection.json'},item}),false);
  const simple=(name,path)=>group(name,[req('List '+path,'GET',path),req('Create record','POST',path),req('Find by ID','GET',path+'/:id')]);
  roots=[sample('Orchard API',[
    group('Authentication',[req('Start session','POST','sessions'),req('End session','DELETE','sessions/:id')]),
    group('Orders',[
      req('Start checkout','POST','checkout/session',true),
      req('Update delivery','PATCH','orders/:id/delivery'),
      req('List orders','GET','orders'),
      req('Remove item','DELETE','orders/:id/items/:sku'),
      req('Get order','GET','orders/:id'),
      req('Create order','POST','orders'),
      req('Add line item','POST','orders/:id/items'),
      req('Confirm order','PUT','orders/:id/confirm')
    ]),
    simple('Customers','customers'),
    group('Catalog',[simple('Products','products'),simple('Categories','categories')]),
    simple('Shipping','shipments')
  ]),sample('Release checks',[group('Smoke tests',[req('Check service','GET','health')]),group('Regression',[])])];
  folder=roots[0].kids[1];
  folder.kids[0].locked=folder.kids[7].locked=true;
  roots[0].kids[0].locked=true;
  selected=new Set();history=[];closed=new Set();masked=true;sortBy='name';dir=1;warning='';
}
const hidden=n=>masked&&n.privateData;
const name=n=>hidden(n)?t(!n.parent?'root':n.kids?'folder':'request')+' '+pad(n.id):C.label(n);
const path=n=>hidden(n)?'/••••/••••':C.path(n);
const chain=n=>n.parent?[...chain(n.parent),n]:[n];
const where=n=>chain(n).map(x=>{
  const s=name(x);
  return s.length>120?s.slice(0,60)+'…'+s.slice(-42):s;
}).join(' / ');
function method(n){
  const m=C.method(n);
  const common=['GET','PUT','PATCH','POST','DELETE','HEAD','OPTIONS'];
  return h`<span class="method ${common.includes(m)?m:''}">${common.includes(m)?m:hidden(n)?'•••':m.slice(0,12)}</span>`;
}
function notify(msg){
  const status=$('.status');clearTimeout(timer);status.textContent=msg;
  timer=setTimeout(()=>status.textContent='',3200);
}
function tree(n,depth=0){
  const nested=n.kids.filter(x=>x.kids);
  const expanded=!closed.has(n);
  const active=folder===n;
  return h`<div class="branch">
    <div class="node ${!depth?'root':''} ${active?'current':''}">
      ${nested.length?h`<button class="toggle" data-expand="${id(n)}" aria-label="${t(expanded?'collapse':'expand')} ${name(n)}" aria-expanded="${expanded}">${icon(expanded?'down':'right',15)}</button>`:h`<span class="stub"></span>`}
      <button class="pick" data-open="${id(n)}" title="${name(n)}" ${active?h`aria-current="true"`:''}>
        ${icon(!depth?'layers':active?'open':'folder',depth?17:19)}<bdi>${name(n)}</bdi>
        ${C.frozen(n)?icon('lock',14):''}<span class="count">${count(n)}</span>
      </button>
    </div>
    ${expanded&&nested.length?h`<div class="subtree">${nested.map(f=>tree(f,depth+1))}</div>`:''}
  </div>`;
}
function row(n,i){
  const fixed=C.frozen(n);
  const number=h`<span class="number">${pad(i+1)}</span>`;
  if(n.kids)return h`<tr class="folderRow"><td></td><td></td><td>${number}</td><td colspan="4"><button class="folderOpen flat" data-open="${n.id}">${icon('folder')}<bdi>${name(n)}</bdi>${fixed?icon('lock',15):''}${icon('right',15)}</button></td></tr>`;
  const risk=C.risk(n),lock=t(n.locked?'unlock':'lock'),pick=selected.has(n);
  return h`<tr data-row="${n.id}" class="${pick?'selected':''}">
    <td><input type="checkbox" aria-label="${t('select')} ${name(n)}" data-pick="${n.id}" ${pick?'checked':''}></td>
    <td>${fixed?h`<span class="dash"></span>`:h`<button class="grip flat" draggable="true" data-move="${n.id}" aria-label="${t('drag')} · ${name(n)}" title="${t('drag')}">${icon('grip',19)}</button>`}</td>
    <td>${number}</td><td>${method(n)}</td>
    <td><div class="namecell"><bdi class="reqname" title="${name(n)}">${name(n)}</bdi>${risk.scripts?h`<span class="script" title="${t(risk.sequence?'sequence':'script')}">${icon('code',16)}${t('script')}</span>`:''}</div>
    ${n.alias?h`<small class="alias" title="${n.alias}">${t('alias')} · ${n.alias}</small>`:''}</td>
    <td><code title="${path(n)}">${path(n)}</code></td>
    <td><div class="actions">
      <button class="flat edit" data-edit="${n.id}" title="${t('edit')}" aria-label="${t('edit')} · ${name(n)}" ${C.frozen(folder)?'disabled':''}>${icon('edit',16)}</button>
      <button class="flat pin ${fixed?'fixed':''}" data-pin="${n.id}" title="${lock}" aria-label="${lock} · ${name(n)}" ${C.frozen(folder)?'disabled':''}>${icon(fixed?'lock':'unlock',17)}</button>
    </div></td></tr>`;
}
function alertLine(msg){
  return h`<div class="caution">${icon('warn',18)}<span>${msg}</span></div>`;
}
function riskLine(nodes){
  const risks=nodes.map(C.risk);
  return risks.some(r=>r.scripts)?alertLine(t(risks.some(r=>r.sequence)?'seqWarn':'warn')):'';
}
function render(){
  const prior=document.activeElement;
  const focus=prior?.id?'#'+prior.id:prior?.dataset?Object.keys(prior.dataset).map(k=>'[data-'+k+'="'+prior.dataset[k]+'"]')[0]:null;
  const left=$('#tree').scrollTop,top=$('.sheet')?.scrollTop||0,horizontal=$('.sheet')?.scrollLeft||0;
  index=new Map(roots.flatMap(r=>[...C.walk(r)].map(n=>[id(n),n])));
  document.documentElement.lang=lang;document.title='LXRouteBower · '+t('app');
  $('#tools').innerHTML=h`<span class="offline">${icon('shield',17)}${t('offline')}</span>
    <button id="help" class="flat">${icon('guide',17)}${t('help')}</button>
    <div class="languages" role="group" aria-label="${t('language')}">
      <button id="en" lang="en" aria-pressed="${lang==='en'}">English</button>
      <button id="zh" lang="zh-CN" aria-pressed="${lang==='zh-CN'}">简体中文</button>
    </div>`;
  $('#library').innerHTML=h`<div class="libtitle"><h2>${t('collections')}</h2><span>${roots.length}</span></div>
    <button id="import" class="primary" ${working?'disabled':''}>${icon('import')}${t(working?'loading':'import')}</button>
    <div class="hint">${t('synthetic')} · v2.1</div>`;
  $('#tree').setAttribute('aria-label',t('collections'));
  $('#tree').innerHTML=h`${roots.map(r=>tree(r))}`;
  $('#asideEnd').innerHTML=h`<button class="flat" id="reset">${icon('reset',16)}${t('reset')}</button>`;
  const list=requests(folder),protectedFolder=C.frozen(folder),inherited=C.frozen(folder.parent);
  const disabled=protectedFolder||list.filter(n=>!n.locked).length<2;
  const locks=list.filter(C.frozen).length;
  const all=selected.size===list.length&&list.length;
  const root=C.root(folder);
  $('#main').innerHTML=h`
   ${warning?h`<div class="error" role="alert">${icon('warn')}<span>${t('failed')} ${t(warning)}</span><button class="flat" id="dismiss" aria-label="${t('close')}">${icon('close')}</button></div>`:''}
   <div class="headrow">
    <div class="crumbs">${icon('layers',16)}${chain(folder).map((v,i)=>h`${i?icon('right',13):''}<button class="flat" title="${name(v)}" data-open="${id(v)}"><bdi>${name(v)}</bdi></button>`)}
    ${root.privateData?'':h`<span class="sample">${t('demo')}</span>`}</div>
    <button id="mask" class="flat" aria-pressed="${masked}" title="${t(masked?'reveal':'hide')}">${icon(masked?'hidden':'eye',17)}${t(masked?'masked':'visible')}</button>
   </div>
   <div class="titleline"><div class="title">
     <h1 title="${name(folder)}">${name(folder)}</h1>
     <button class="flat ${protectedFolder?'fixed':''}" id="folderLock" aria-label="${t(protectedFolder?'folderUnlock':'folderLock')}" title="${t(inherited?'inherited':protectedFolder?'folderUnlock':'folderLock')}" ${inherited?'disabled':''}>${icon(protectedFolder?'lock':'unlock',20)}</button>
     <span class="stats">${sizeText(list.length)} ${locks?' · '+locks+' '+t('locked'):''}</span>
    </div>
    <div class="commands"><button id="undo" ${!history.length?'disabled':''}>${icon('undo')}${t('undo')}</button><button id="export">${icon('export')}${t('export')}</button></div>
   </div>
   ${protectedFolder?alertLine(t(inherited?'inherited':'protected')):''}
   <div class="toolbar"><span>${t('by')}</span>
    <div class="segment" role="group" aria-label="${t('by')}">${['name','path','method','alias'].map(k=>h`<button data-sort="${k}" aria-pressed="${sortBy===k}">${t(k)}</button>`)}</div>
    <button id="direction" aria-label="${t(dir===1?'asc':'desc')}" title="${t(dir===1?'asc':'desc')}">${icon(dir===1?'asc':'desc')}${dir===1?'A–Z':'Z–A'}</button>
    <button class="primary" id="preview" ${disabled?'disabled':''}>${icon('preview')}${t('preview')}</button>
    <button id="copy" title="${t(selected.size?'copy':'pick')}" ${!selected.size?'disabled':''}>${icon('copy',17)}${t('copy')}${selected.size?' ('+selected.size+')':''}</button>
   </div>
   ${folder.kids.length?h`<div class="sheet" tabindex="0" role="region" aria-label="${name(folder)}">
    <table id="requests" aria-label="${name(folder)}">
    <colgroup><col class="choose"><col class="handle"><col class="num"><col class="verb"><col class="label"><col><col class="end"></colgroup>
    <thead><tr><th><input id="all" type="checkbox" aria-label="${t('selectAll')}" ${all?'checked':''} ${!list.length?'disabled':''}></th><th><span class="sr">${t('drag')}</span>${icon('grip',16)}</th>
    <th aria-label="${t('order')}">#</th><th>${t('method')}</th><th>${t('request')}</th><th>${t('path')}</th><th>${t('actions')}</th></tr></thead>
    <tbody>${folder.kids.map(row)}</tbody></table></div>`:h`<div id="empty">${icon('open',36)}<h2>${t('empty')}</h2><p>${t('emptyHelp')}</p></div>`}
   <div class="bottom">${riskLine([folder,...list])}<span class="dragtip">${icon('grip',16)}${t('tip')}</span></div>`;
  if($('#all'))$('#all').indeterminate=selected.size>0&&!all;
  $('#tree').scrollTop=left;
  $('.sheet')?.scrollTo(horizontal,top);
  if(focus)$(focus)?.focus({preventScroll:true});
}

const dialog=$('dialog');
const close=()=>{
  dialog.close();dialog.innerHTML='';
  focusBefore?.focus({preventScroll:true});
  focusBefore=modalKind=moveSource=editing=proposal=null;
};
function modal(title,body,ok,button,wide=false){
  if(!dialog.open)focusBefore=document.activeElement;
  modalKind=title;
  dialog.className=wide?'wide':'';
  dialog.innerHTML=h`<div class="modalhead"><h2 id="modalTitle">${t(title)}</h2><button class="flat" id="close" aria-label="${t('close')}">${icon('close',21)}</button></div>
    <div class="modalbody">${body}</div>
    <div class="modalfoot"><button class="flat" id="modalLanguage" lang="${lang==='en'?'zh-CN':'en'}">${icon('globe',16)}${lang==='en'?'简体中文':'English'}</button>${ok?h`<button id="cancel">${t('cancel')}</button><button class="primary" id="${ok}">${t(button)}</button>`:h`<button id="cancel">${t('close')}</button>`}</div>`;
  if(!dialog.open)dialog.showModal();
  $('.modalbody').scrollTop=0;
}
function preview(p,reason){
  proposal=p;previewReason=reason;
  const positions=new Map(p.before.map((n,i)=>[n,i]));
  const changed=p.after.filter((n,i)=>positions.get(n)!==i).length;
  if(p.added){
    modal('reviewCopy',h`<p class="trail">${where(p.folder)}</p>
      <p>${p.added.length} ${t('added')}</p>
      <div class="additions">${p.added.map((n,i)=>h`<div>${icon('plus',15)} ${pad(p.before.length+i+1)} ${method(n)} <bdi>${name(n)}</bdi><code>${path(n)}</code></div>`)}</div>
      <p>${t('copyHint')}</p>${p.duplicate?alertLine(t('duplicate')):''}${riskLine([...p.added,...selected])}`,'apply','copyApply');
    return;
  }
  const item=(n,i,after)=>{
    const moved=p.after[i]!==p.before[i];
    return h`<div tabindex="0" data-pair="${n.id}" class="pair ${moved?'shift':''} ${after?'new':''}">
      <span class="pos">${pad(i+1)}</span>
      ${n.kids?icon('folder',17):method(n)}
      <bdi title="${name(n)}">${reason==='path'&&!n.kids?path(n):reason==='alias'&&n.alias?n.alias:name(n)}</bdi>${n.locked?icon('lock',15):''}
    </div>`;
  };
  const height=p.after.length*48;
  modal('comparison',h`<div class="meta"><span>${name(folder)} · ${reason==='movement'?t(reason):t(reason)+' '+(dir===1?'A–Z':'Z–A')}</span><strong>${changed} ${t('moved')}</strong></div>
    <div class="diffnames"><span>${t('before')}</span>${icon('arrow',17)}<span>${t('after')}</span></div>
    <div class="compare"><div>${p.before.map((n,i)=>item(n,i,false))}</div>
      <svg aria-hidden="true" viewBox="0 0 160 ${height}" preserveAspectRatio="none" width="100%" height="${height}">
      ${p.after.map((n,j)=>{
        const i=positions.get(n),a=i*48+24,b=j*48+24;
        return h`<g data-pair="${n.id}" class="route ${i===j?'straight':''}"><path d="M4 ${a} C84 ${a} 76 ${b} 156 ${b}"/><circle cx="4" cy="${a}" r="3"/><circle cx="156" cy="${b}" r="3"/></g>`;
      })}</svg>
      <div>${p.after.map((n,i)=>item(n,i,true))}</div>
    </div>
    <p class="scope">${changed?t('scope'):t('same')}</p>${riskLine([folder,...p.after])}`,changed?'apply':'','apply',true);
}
function highlight(target){
  const value=target?.closest('[data-pair]')?.dataset.pair;
  dialog.querySelectorAll('.lit').forEach(e=>e.classList.remove('lit'));
  if(value)dialog.querySelectorAll('[data-pair="'+value+'"]').forEach(e=>e.classList.add('lit'));
}
dialog.addEventListener('mouseover',e=>highlight(e.target));
dialog.addEventListener('focusin',e=>highlight(e.target));
dialog.addEventListener('mouseleave',()=>highlight(null));
dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
function activate(n){
  folder=n;selected.clear();chain(n).forEach(f=>closed.delete(f));
  render();$('.sheet')?.scrollTo(0,0);
  $('#tree .current')?.scrollIntoView({block:'nearest'});
}
function remember(change){
  history.push(change);
  if(history.length>60)history.shift();
}
function change(n,field,value){
  remember({node:n,field,old:n[field],folder});
  n[field]=value;render();
}
function reverse(){
  const p=history.at(-1);
  if(!p)return;
  if(p.node)p.node[p.field]=p.old;else C.undo(p);
  history.pop();activate(p.folder);notify(t('undone'));
}
function snapshot(){
  const targets=[...index.values()].filter(n=>n.kids&&C.root(n)!==C.root(folder)&&!C.frozen(n));
  modal('snapshot',h`<p class="trail">${where(folder)} · ${sizeText(selected.size)}</p>
    ${targets.length?h`<label for="target">${t('destination')}</label>
    <select id="target">${targets.map(n=>h`<option value="${n.id}">${where(n)} · #${n.id}</option>`)}</select><p>${t('copyHint')}</p>`:alertLine(t('noTargets'))}`,
    targets.length?'reviewCopy':'','reviewCopy');
}
function download(){
  const url=URL.createObjectURL(new Blob([C.write(C.root(folder))+'\n'],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='collection-'+C.root(folder).id+'.postman_collection.json';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  close();notify(t('downloading'));
}
function errorKey(e){
  return ({version:'versionError',size:'size',depth:'depth',format:'format',json:'json',locked:'blocked'})[e.message]||'retry';
}
$('#files').addEventListener('change',async e=>{
  const files=[...e.target.files];e.target.value='';
  if(!files.length||working)return;
  working=true;warning='';render();
  document.querySelector('.shell').inert=true;
  try{
    if(roots.length+files.length>8||files.some(f=>f.size>C.maxBytes))throw Error('size');
    const batch=[];
    for(const f of files){
      let text;
      try{text=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer())}catch{throw Error('json')}
      batch.push(C.read(text));
    }
    roots.push(...batch);
    masked=true;activate(batch[0]);notify(t('imported')+' · '+batch.length);
  }catch(err){warning=errorKey(err)}
  finally{
    working=false;document.querySelector('.shell').inert=false;render();
    if(warning)$('#dismiss').focus();else $('#mask').focus();
  }
});
let editing;
function chooseLanguage(value){
  lang=value;
  try{localStorage.setItem(key,lang)}catch{}
  document.querySelector('.status').textContent='';render();
}
function editAlias(n){
  editing=n;
  modal('edit',h`<p class="trail">${name(n)}</p><label for="alias">${t('alias')}</label>
    <input id="alias" maxlength="100" autocomplete="off" spellcheck="false" value="${n.alias}"><p>${t('aliasHint')}</p>`,'saveAlias','save');
  $('#alias').focus();
}
function chooseSlot(n){
  moveSource=n;
  const slots=folder.kids.map((x,i)=>({x,i})).filter(({x})=>!x.kids&&!C.frozen(x)&&x!==n);
  modal('movement',h`<p class="trail">${name(n)}</p>
    ${slots.length?h`<label for="slot">${t('moveTo')}</label>
      <select id="slot">${slots.map(({x,i})=>h`<option value="${x.id}">${pad(i+1)} · ${name(x)}</option>`)}</select>`:''}
    <p>${t('scope')}</p>`,slots.length?'reviewMove':'','reviewMove');
}
function modalLanguage(){
  const value=$('dialog input,dialog select')?.value;
  const top=$('.modalbody').scrollTop;
  chooseLanguage(lang==='en'?'zh-CN':'en');
  const refresh={
    movement:()=>chooseSlot(moveSource),edit:()=>editAlias(editing),
    comparison:()=>preview(proposal,previewReason),reviewCopy:()=>preview(proposal),
    snapshot,help:operations.help,exportTitle:operations.export,resetTitle:operations.reset
  };
  refresh[modalKind]();
  if(value!==undefined)$('dialog input,dialog select').value=value;
  $('.modalbody').scrollTop=top;$('#modalLanguage').focus({preventScroll:true});
}
const operations={
  modalLanguage,reviewMove:()=>preview(C.move(folder,moveSource,index.get(Number($('#slot').value))),'movement'),
  en:()=>chooseLanguage('en'),zh:()=>chooseLanguage('zh-CN'),
  import:()=>$('#files').click(),dismiss:()=>{warning='';render()},
  reset:()=>modal('resetTitle',h`<p>${t('resetHint')}</p>`,'confirmReset','reset'),
  confirmReset:()=>{close();samples();render();notify(t('restored'))},
  mask:()=>{masked=!masked;render()},
  folderLock:()=>change(folder,'locked',!folder.locked),
  direction:()=>{dir*=-1;render()},
  preview:()=>preview(C.sort(folder,sortBy,dir),sortBy),
  copy:snapshot,reviewCopy:()=>preview(C.copy(requests(folder).filter(x=>selected.has(x)),index.get(Number($('#target').value)))),
  apply:()=>{
    const p=proposal;
    C.apply(p);remember(p);close();activate(p.folder);
    if(p.added){$('.sheet')?.scrollTo(0,$('.sheet').scrollHeight)}
    notify(t(p.added?'copied':'applied'));
  },
  cancel:close,close,undo:reverse,
  saveAlias:()=>{const v=$('#alias').value.trim(),n=editing;close();if(v!==n.alias)change(n,'alias',v);notify(t('aliasSaved'))},
  export:()=>{
    const root=C.root(folder);
    modal('exportTitle',h`<p class="trail">${name(root)} · ${sizeText(count(root))}</p>${alertLine(t('privacy'))}
      <p>${t('exportHint')}</p>${riskLine([...C.walk(root)])}`,'download','download');
  },
  download,
  help:()=>modal('help',h`<p class="trail">${t('version')}</p><ol>${['help1','help2','help3'].map(k=>h`<li>${t(k)}</li>`)}</ol><p>${t('help4')}</p>${alertLine(t('privacy'))}`)
};
document.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b||b.disabled)return;
  const d=b.dataset, get=k=>index.get(Number(d[k]));
  try{
    if(b.id&&Object.hasOwn(operations,b.id))operations[b.id]();
    else if(d.open)activate(get('open'));
    else if(d.expand){
      const n=get('expand');
      if(closed.has(n))closed.delete(n);else closed.add(n);
      render();
    }else if(d.sort){sortBy=d.sort;render()}
    else if(d.pin){const n=get('pin');change(n,'locked',!n.locked)}
    else if(d.edit)editAlias(get('edit'));
    else if(d.move)chooseSlot(get('move'));
  }catch(err){if(dialog.open)close();notify(t(errorKey(err)))}
});
document.addEventListener('change',e=>{
  const b=e.target;
  if(b.id==='all')selected=new Set(b.checked?requests(folder):[]);
  else if(b.dataset.pick){
    const n=index.get(Number(b.dataset.pick));
    if(b.checked)selected.add(n);else selected.delete(n);
  }else return;
  render();
});
document.addEventListener('keydown',e=>{
  if(dialog.open){
    if(e.target.id==='alias'&&e.key==='Enter'&&!e.isComposing){e.preventDefault();operations.saveAlias()}
    return;
  }
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!working){e.preventDefault();reverse();return}
  if(!e.target.dataset.move||!['ArrowUp','ArrowDown'].includes(e.key))return;
  e.preventDefault();
  const from=index.get(Number(e.target.dataset.move));
  const slots=requests(folder).filter(n=>!C.frozen(n));
  const to=slots[slots.indexOf(from)+(e.key==='ArrowUp'?-1:1)];
  if(to)preview(C.move(folder,from,to),'movement');
});
document.addEventListener('dragstart',e=>{
  const g=e.target.closest('[data-move]');
  if(!g)return;
  dragging=index.get(Number(g.dataset.move));e.dataTransfer.effectAllowed='move';
  e.dataTransfer.setData('text/plain','reorder');
});
function dropTarget(e){
  const tr=e.target.closest('[data-row]');
  const n=tr&&index.get(Number(tr.dataset.row));
  return n&&!C.frozen(n)&&dragging&&dragging!==n?n:null;
}
function clearDrag(){document.querySelectorAll('.drop').forEach(e=>e.classList.remove('drop'))}
document.addEventListener('dragover',e=>{
  e.preventDefault();clearDrag();
  if(dropTarget(e)){e.target.closest('tr').classList.add('drop');e.dataTransfer.dropEffect='move'}
});
document.addEventListener('drop',e=>{
  e.preventDefault();clearDrag();
  const to=dropTarget(e);
  if(to)preview(C.move(folder,dragging,to),'movement');
  dragging=null;
});
document.addEventListener('dragend',()=>{dragging=null;clearDrag()});
$('#contours').innerHTML=h`${Array.from({length:22},(_,i)=>h`<path d="M-25 ${55+i*7} C45 ${80+i*6} 42 ${16+i*8} 100 ${66+i*6} S189 ${110+i*6} 222 ${52+i*8} 255 ${8+i*7} 330 ${28+i*8}"/>`)}`;
samples();render();
})();
