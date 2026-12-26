'use strict';
(()=>{
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const key='LXEntityThimble.language';
let lang='en';
try{if(localStorage.getItem(key)==='zh-CN')lang='zh-CN'}catch{}
const L=k=>labels[k][lang==='en'?0:1], e=Model.esc;
const icons={
  plus:'M12 4v16M4 12h16',minus:'M4 12h16',close:'m6 6 12 12M6 18 18 6',
  arrow:'M4 12h16m-6-6 6 6-6 6',down:'m6 9 6 6 6-6',right:'m9 6 6 6-6 6',
  box:'M4 4h16v16H4zM4 9h16M10 9v11M4 14.5h16',
  add:'M3 5h18v14H3zM3 10h18M10 10v9',
  connect:'M8 7h6a4 4 0 0 1 4 4v3M4 4h5v5H4zm11 11h5v5h-5z',
  undo:'M9 5 3 11l6 6M4 11h10a6 6 0 0 1 6 6v2',
  redo:'m15 5 6 6-6 6m5-6H10a6 6 0 0 0-6 6v2',
  arrange:'M3 4h7v6H3zm12 0h6v6h-6zM3 15h7v5H3zm12 0h6v5h-6z',
  fit:'M3 9V4h5M16 4h5v5m0 6v5h-5m-8 0H3v-5M8 9h8v6H8z',
  open:'M3 14v5a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-5M12 4v11m-5-6 5-5 5 5',
  export:'M3 15v4a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-4M12 3v12m-5-5 5 5 5-5',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 3h.01',
  edit:'m15 5 4 4M4 20l4-1L21 6l-3-3L5 16z',
  trash:'M3 6h18M9 6V3h6v3M6 7l1 14h10l1-14M10 10v7m4-7v7',
  key:'M13 8a5 5 0 1 1 3 4L7 21H3v-4l10-9Zm4 0h.01',
  fk:'m7 9-2 2a5 5 0 1 0 7 7l2-2m-4-8 2-2a5 5 0 0 1 7 7l-2 2M9 15l6-6',
  check:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM8 12l3 3 5-6',
  warn:'M12 3 2 21h20L12 3Zm0 6v5m0 3h.01',
  sample:'M4 6c0-4 16-4 16 0s-16 4-16 0v12c0 4 16 4 16 0V6M4 12c0 4 16 4 16 0',
  new:'M5 3h10l4 4v14H5zM12 10v7m-3.5-3.5h7',
  focus:'M3 12h4m10 0h4m-9-9v4m0 10v4M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0Z',
  panel:'M3 4h18v16H3zM15 4v16',
  trace:'M7 5h9a4 4 0 0 1 0 8H8a3 3 0 0 0 0 6h9M7 5a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM21 19a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  link:'M5 5h2a4 4 0 0 1 4 4v6a4 4 0 0 0 4 4h5m-4-4 4 4-4 4M7 5a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 4v3'
};
const I=k=>k?`<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[k]}"/></svg>`:'';
const btn=(id,label,icon='',cls='',off=false)=>`<button type="button" id="${id}" class="${cls}" title="${L(label)}" aria-label="${L(label)}" ${off?'disabled':''}>${I(icon)}${cls.includes('square')?'':'<span>'+L(label)+'</span>'}</button>`;
const opts=(list,v)=>list.map(n=>`<option ${v===n?'selected':''} value="${e(n)}">${e(n)}</option>`).join('');
let m=Model.sample(),tab='links',selected=[],start='customers',end='returns',collapsed=false;
let scale=1,ox=0,oy=0,fitMode=true,prev=[],next=[],issues=[],timer;
const dialog=$('dialog'),view=$('#view'),world=$('#world'),panel=$('#panel');
const example='table teams\nkey id int\n\ntable members\nkey id int\nfield team_id int\n\nlink members(team_id) -> teams(id)';
const names=()=>m.tables.map(t=>t.name);
const active=i=>selected.includes(i);
const cp=v=>structuredClone(v);
const color=['#75baff','#b7a1ff','#66d4be','#f1a576','#74c4ff','#f093b2'];
function notice(msg){
  clearTimeout(timer);$('#toast').textContent=msg;
  timer=setTimeout(()=>$('#toast').textContent='',2400);
}
function language(code){
  lang=code;
  let denied=false;
  try{localStorage.setItem(key,lang)}catch{denied=true}
  clearTimeout(timer);$('#toast').textContent='';
  render();
  if(dialog.open){drawDialog();$('#swap').focus()}
  else $(lang==='en'?'#en':'#zh').focus();
  if(denied)notice(L('storage'));
}
function top(){
  document.documentElement.lang=lang;
  document.title='LXEntityThimble · '+L('schema');
  view.ariaLabel=L('view');
  $('#project').innerHTML=btn('new','fresh','new')+btn('sample','sample','sample');
  $('#tools').innerHTML=`<div class="languages"><button lang="en" id="en" aria-pressed="${lang==='en'}">English</button><button lang="zh-CN" id="zh" aria-pressed="${lang!=='en'}">简体中文</button></div>`+
    btn('help','help','help','square')+'<b class="divider"></b>'+btn('import','open','open')+btn('export','export','export','outline',!m.tables.length);
  $('#toolbar').innerHTML=btn('add','add','plus','primary')+btn('connect','connect','connect','',!m.tables.length)+'<b class="divider"></b>'+
    btn('undo','undo','undo','square',!prev.length)+btn('redo','redo','redo','square',!next.length)+'<b class="divider"></b>'+btn('arrange','arrange','arrange','',!m.tables.length);
  $('#toolbar').ariaLabel=L('schema');
  $('#zoom').innerHTML=btn('out','out','minus','square')+`<button id="normal" aria-label="${L('normal')}" title="${L('normal')}"></button>`+btn('in','in','plus','square')+'<b class="divider"></b>'+btn('fit','fit','fit','square');
  $('footer').innerHTML=`<button id="diagnose" class="${issues.length?'warn':'green'}">${I(issues.length?'warn':'check')}${issues.length?issues.length+' '+L('issues'):L('checksOk')}</button>
    <b class="divider"></b><span>${m.tables.length} ${L('tables')} · ${m.tables.reduce((n,t)=>n+t.fields.length,0)} ${L('fields')} · ${m.links.length} ${L('relationships')}</span>
    <span class="spacer"></span><span class="legend gold">${I('key')}${L('pk')}</span><span class="legend blue">${I('fk')}${L('fk')}</span>
    <b class="divider legend"></b><span>${I('lock')}${L('offline')}</span>`;
}
function path(){
  if(!names().includes(start))start=names()[0]||'';
  if(!names().includes(end))end=names().at(-1)||'';
  const result=Model.trace(m,start,end);
  selected=result||[];
  return result;
}
function linkItem(i,step){
  const l=m.links[i],bad=issues.some(x=>x.link===i);
  const fields=side=>l.pairs.map(p=>p[side]).join(', ');
  const line=(name,k)=>`<span>${e(name)}<strong>.${e(fields(k))}</strong></span>`;
  return `<div class="relation ${active(i)?'current':''}">
    <button data-rel="${i}" aria-pressed="${active(i)}">
      <span class="branch ${bad?'warn':''}">${bad?I('warn'):step||I('link')}</span>
      <span class="pair">${line(l.from,0)}${line(l.to,1)}</span>
    </button><button aria-label="${L('update')} ${i+1}" title="${L('update')}" class="square" data-edit="${i}">${I('edit')}</button></div>`;
}
function side(){
  panel.classList.toggle('small',collapsed);
  let body='';
  if(tab==='trace'){
    const found=path();
    body=`<div class="traceForm">
      <label>${L('start')}<select id="start">${opts(names(),start)}</select></label>
      <label>${L('end')}<select id="end">${opts(names(),end)}</select></label>
      <p>${L('traceHint')}</p></div>
      <div class="sub">${found?.length?L('route')+' · '+found.length:found?L('same'):L('none')}</div>`+
      selected.map((i,j)=>linkItem(i,j+1)).join('');
  }else if(tab==='checks'){
    body=issues.length?'<p class="intro">'+L('inspect')+'</p>'+issues.map((v,i)=>`<button class="issue" data-issue="${i}">${I('warn')}<span>${L(v.code)}<small>${e(v.detail)}</small></span></button>`).join(''):
      `<div class="empty">${I('check')}<h3>${L('checksOk')}</h3><p>${L('okHint')}</p></div>`;
  }else{
    body=m.links.length?m.links.map((l,i)=>linkItem(i)).join(''):
      `<div class="empty"><h3>${L('noLinks')}</h3><p>${L(m.tables.length?'guide':'first')}</p></div>`;
  }
  panel.innerHTML=collapsed?btn('expand','expand','panel','square'):
    `<div class="panelTop">${I('connect')}<h2>${L('all')}</h2><span class="count">${m.links.length}</span>${btn('collapse','collapse','panel','square')}</div>
    <div class="tabs">${['links','trace','checks'].map(k=>`<button id="${k}" aria-pressed="${tab===k}">${L(k)}${k==='checks'&&issues.length?' ('+issues.length+')':''}</button>`).join('')}</div>
    <div class="scroll">${body}</div>
    <div class="panelFoot">${tab==='links'?btn('linkAdd','connect','plus','outline',!m.tables.length):btn('showAll','fit','fit','outline',!m.tables.length)}</div>`;
}
function row(t,j){return 'r'+m.tables.indexOf(t)+'-'+j}
function wires(){
  $('#lines').innerHTML=Model.routes(m).sort((a,b)=>Number(active(a.i))-Number(active(b.i))).map(r=>{
    const l=m.links[r.i];
    const ends=[l.from,l.to].map((n,k)=>{
      const t=Model.table(m,n),j=t.fields.findIndex(f=>f.name===l.pairs[r.j][k]);
      return `<circle data-row="${row(t,j)}" class="dot ${k?'hollow':''}" cx="${r['x'+(k+1)]}" cy="${r['y'+(k+1)]}" r="${active(r.i)?5:4}"/>`;
    });
    return `<g data-wire="${r.i}" class="${selected.length&&!active(r.i)?'muted':''}"><path class="bridge" d="${r.d}"/><path class="hit" d="${r.d}"/><path class="wire ${active(r.i)?'on':''}" d="${r.d}"/>${ends.join('')}</g>`;
  }).join('');
}
function cards(){
  $('#zero').innerHTML=m.tables.length?'':`<h2>${L('zero')}</h2><p>${L('zeroHint')}</p>${btn('create','add','plus','primary')}`;
  const hot=selected.map(i=>m.links[i]).filter(Boolean);
  $('#tables').innerHTML=m.tables.map((t,i)=>{
    const lit=hot.some(l=>[l.from,l.to].includes(t.name));
    return `<section class="card ${lit?'lit':''}" style="left:${t.x}px;top:${t.y}px;--hue:${color[i%6]}" data-t="${i}">
      <button class="title" aria-label="${L('edit')} ${e(t.name)}" title="${e(t.name)} · ${L('moveHint')}" data-table="${i}">${I('box')}<span>${e(t.name)}</span>${I('edit')}</button>
      ${t.fields.map((f,j)=>{
        const fk=Model.fk(m,t,f),lit=hot.some(l=>l.pairs.some(([a,b])=>(l.from===t.name&&a===f.name)||(l.to===t.name&&b===f.name)));
        const role=[f.pk?'PK':'',fk?'FK':''].filter(Boolean).join('/');
        return `<button data-table="${i}" data-field="${j}" id="${row(t,j)}" class="field ${lit?'glow':''}" title="${e(t.name+'.'+f.name+' · '+f.type+' '+role)}">
          <span class="symbol ${f.pk?'gold':fk?'blue':''}">${f.pk?I('key'):fk?I('fk'):'<i></i>'}</span>
          <span class="fnameText">${e(f.name)}</span>${role?`<b class="tag ${f.pk?'gold':'blue'}">${role}</b>`:''}<span class="typeText">${e(f.type)}</span></button>`;
      }).join('')}</section>`;
  }).join('');
  wires();
}
function position(){
  world.style.transform=`translate(${ox}px,${oy}px) scale(${scale})`;
  view.style.backgroundPosition=`${ox}px ${oy}px`;
  $('#normal').textContent=Math.round(scale*100)+'%';
}
function area(){
  const pad=$('#toolbar').offsetHeight+24;
  const bottom=$('#zoom').offsetHeight+22;
  return {w:view.clientWidth-(collapsed?0:panel.offsetWidth+20),h:Math.max(140,view.clientHeight-pad-bottom),pad};
}
function fit(tables=m.tables){
  fitMode=tables===m.tables;
  const {x,y,w,h}=Model.bounds({tables}),a=area();
  scale=Math.max(.004,Math.min(1.15,a.w/w,a.h/h));
  ox=(a.w-w*scale)/2-x*scale;oy=a.pad+(a.h-h*scale)/2-y*scale;
  position();
}
function zoom(value){
  const {w,h,pad}=area(),x=w/2,y=pad+h/2;
  const z=Math.max(.004,Math.min(3,value));
  ox=x-(x-ox)*z/scale;oy=y-(y-oy)*z/scale;
  scale=z;fitMode=false;position();
}
function render(reframe=false){
  issues=Model.check(m);
  top();side();cards();
  if(reframe||fitMode)fit();else position();
}
function updateSide(id){
  const scroll=$('.scroll')?.scrollTop||0;
  side();cards();
  if($('.scroll'))$('.scroll').scrollTop=scroll;
  if(id)$(id)?.focus({preventScroll:true});
}
function apply(doc,reframe=false,msg='saved',keepSelection=false){
  Model.validate(doc);
  prev.push(m);if(prev.length>60)prev.shift();
  next=[];m=doc;
  if(!keepSelection){selected=[];tab='links'}
  if(dialog.open)dialog.close();
  render(reframe);
  if(issues.length&&!keepSelection){tab='checks';collapsed=false;updateSide();if(fitMode)fit()}
  notice(L(msg));
}
function history(redo){
  const a=redo?next:prev,b=redo?prev:next;
  if(!a.length)return;
  b.push(m);m=a.pop();selected=[];tab='links';render(true);notice(L(redo?'redo':'undo'));
}

let draft;
const emptyField=()=>({name:'',type:'int',pk:false});
const options=(side,v)=>{
  const cols=Model.table(m,side)?.fields.map(f=>f.name)||[];
  return opts(cols.includes(v)||!v?cols:[v,...cols],v);
};
function defaultPair(l){
  const first=(name,pk)=>Model.table(m,name)?.fields.find(f=>!pk||f.pk)?.name||Model.table(m,name)?.fields[0].name||'';
  return [first(l.from,false),first(l.to,true)];
}
function open(kind,index=-1,focus=-1){
  const d=draft={kind,index,raw:'',error:null};
  if(kind==='table'){
    const last=m.tables.at(-1);
    const w=Model.bounds(m);
    d.t=index>=0?cp(m.tables[index]):{name:'',x:last?Math.min(60000,last.x):64,y:last?Math.min(60000,w.y+w.h+42):60,fields:[{name:'id',type:'uuid',pk:true}]};
    d.origins=d.t.fields.map((_,i)=>index<0?-1:i);
  }
  if(kind==='link'){
    d.l=index>=0?cp(m.links[index]):{from:names()[0],to:names()[1]||names()[0],pairs:[]};
    if(index<0)d.l.pairs.push(defaultPair(d.l));
  }
  drawDialog();dialog.showModal();
  $('#form').scrollTop=0;
  const target=kind==='table'?(focus>=0?$$('.fname')[focus]:$('#tableName')):kind==='link'?$('#from'):kind==='import'?$('#raw'):$('#close');
  target?.focus();
}
function errorText(){
  const v=draft.error;
  $('#error').textContent=v?L(labels[v.code]?v.code:'format')+(v.line?' '+v.line:''):'';
}
function drawDialog(){
  const {kind:k,index,t,l}=draft;
  const heading=k==='table'?index<0?'add':'edit':k==='link'?index<0?'connect':'update':k==='import'?'open':k==='erase'?'erase':k;
  $('#heading').textContent=L(heading);
  $('#dialogTools').innerHTML=`<button id="swap" lang="${lang==='en'?'zh-CN':'en'}">${lang==='en'?'简体中文':'English'}</button>`+btn('close','close','close','square');
  let form='';
  if(k==='table'){
    form=`<div class="tableMeta"><label>${L('nameTable')}<input id="tableName" autocomplete="off" value="${e(t.name)}"></label>
    ${['x','y'].map(a=>`<label>${L(a==='x'?'posX':'posY')}<input id="${a}" type="number" min="0" max="60000" value="${e(t[a])}"></label>`).join('')}</div>
    <p>${L('tableHint')}</p>
    <div class="fieldEdit fieldHeader"><span>${L('fname')}</span><span>${L('ftype')}</span><span>PK</span></div>
    ${t.fields.map((f,i)=>`<div class="fieldEdit">
      <input aria-label="${L('fname')} ${i+1}" class="fname" autocomplete="off" value="${e(f.name)}">
      <input aria-label="${L('ftype')} ${i+1}" class="ftype" list="types" autocomplete="off" value="${e(f.type)}">
      <input type="checkbox" class="pk" aria-label="${L('pk')} ${i+1}" ${f.pk?'checked':''}>
      ${btn('drop'+i,'drop','trash','square',t.fields.length===1)}</div>`).join('')}
    <datalist id="types">${opts(['int','bigint','uuid','varchar','text','date','timestamp','decimal','boolean','char'])}</datalist>
    ${btn('fieldAdd','newField','plus','text',t.fields.length>=32)}`;
  }else if(k==='link'){
    form=`<div class="two">${['from','to'].map(a=>`<label>${L(a)}<select id="${a}">${opts(names().includes(l[a])?names():[l[a],...names()],l[a])}</select></label>`).join('')}</div>
    <p>${L('keysHint')}</p>
    <div class="pairEdit fieldHeader"><span>${L('src')}</span><span></span><span>${L('dest')}</span></div>
    ${l.pairs.map(([u,v],j)=>`<div class="pairEdit">
      <select aria-label="${L('src')} ${j+1}" class="src">${options(l.from,u)}</select>${I('arrow')}
      <select aria-label="${L('dest')} ${j+1}" class="dest">${options(l.to,v)}</select>${btn('minus'+j,'minusPair','trash','square',l.pairs.length===1)}</div>`).join('')}
    ${btn('pairAdd','plusPair','plus','text',l.pairs.length>=8)}`;
  }else if(k==='import'){
    form=`<p>${L('importHint')}</p><div class="fileBar">${btn('choose','local','open','outline',draft.busy)}${btn('example','example','','text',draft.busy)}</div>
      <input type="file" hidden id="file" accept=".json,.txt,text/plain,application/json">
      <label>${L('paste')}<textarea rows="9" spellcheck="false" id="raw" ${draft.busy?'disabled':''} placeholder="${e(example)}">${e(draft.raw)}</textarea></label>
      <span role="status">${draft.busy?L('loading'):''}</span>`;
  }else if(k==='export'){
    form=['json','txt','svg'].map(f=>`<button id="${f}" class="fileChoice">${I(f==='svg'?'box':'export')}<span>${L(f+'Label')}<small>${L(f+'Help')}</small></span></button>`).join('')+`<p>${L('exportHint')}</p>`;
  }else if(k==='help'){
    form=`<h3>${L('basics')}</h3><p>${L('manual')}</p><p>${L('nav')}</p><h3>${L('definitions')}</h3>
      <p>${L('grammar')}</p><pre>${e(example)}</pre><h3>${L('policy')}</h3><p>${L('explain')}</p><p>${L('privacy')}</p>`;
  }else if(k==='erase')form=`<p>${e(t.name)} · ${L('restore')}</p>`;
  $('#form').innerHTML=form;
  const canSave=['table','link','import','erase'].includes(k);
  $('#actions').innerHTML=(index>=0&&k!=='erase'?btn('delete','remove','trash','danger'):'')+'<span class="spacer"></span>'+
    btn('cancel',canSave?'cancel':'close')+(canSave?btn('save',k==='import'?'open':k==='erase'?'yes':'save','',k==='erase'?'red':'primary',draft.busy):'');
  errorText();
}
function readDraft(){
  const d=draft;
  if(d.kind==='table'){
    const t=d.t;
    t.name=$('#tableName').value;
    t.x=$('#x').value;t.y=$('#y').value;
    const types=$$('.ftype'),pks=$$('.pk');
    t.fields=$$('.fname').map((f,i)=>({name:f.value,type:types[i].value,pk:pks[i].checked}));
  }else if(d.kind==='link'){
    const dest=$$('.dest');
    d.l.pairs=$$('.src').map((s,i)=>[s.value,dest[i].value]);
  }else if(d.kind==='import'&&!d.busy)d.raw=$('#raw').value;
}
function save(){
  readDraft();
  const d=draft,doc=cp(m);
  try{
    if(d.kind==='import')return apply(Model.parse(d.raw),true,'imported');
    if(d.kind==='table'){
      const t=cp(d.t);
      for(const a of ['x','y'])t[a]=t[a]===''?NaN:Number(t[a]);
      if(d.index<0)doc.tables.push(t);
      else Model.replace(doc,d.index,t,d.origins);
    }else if(d.kind==='erase'){
      doc.tables.splice(d.index,1);
      doc.links=doc.links.filter(l=>l.from!==d.t.name&&l.to!==d.t.name);
    }else if(d.kind==='link'){
      if(d.index<0)doc.links.push(d.l);else doc.links[d.index]=d.l;
    }
    apply(doc,true);
  }catch(err){if(!err.code)throw err;d.error=err;errorText()}
}
function download(format){
  const text=format==='json'?JSON.stringify(m,null,2):format==='txt'?Model.define(m):Model.svg(m,selected);
  const mime={svg:'image/svg+xml',json:'application/json',txt:'text/plain'}[format];
  const url=URL.createObjectURL(new Blob([text],{type:mime+';charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='LXEntityThimble.'+format;
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
  dialog.close();notice(L('done'));
}
dialog.addEventListener('change',async ev=>{
  const el=ev.target,d=draft;
  if(el.id==='file'&&el.files.length){
    const file=el.files[0];
    d.busy=true;d.error=null;drawDialog();
    try{
      if(file.size>Model.max)d.error={code:'size'};
      else d.raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    }catch{d.error={code:'fileError'}}
    d.busy=false;
    if(draft===d&&dialog.open){drawDialog();$('#raw').focus()}
  }else if(el.id==='from'||el.id==='to'){
    readDraft();d.l[el.id]=el.value;
    const k=el.id==='from'?0:1;
    const fields=Model.table(m,el.value)?.fields||[];
    const preferred=k?fields.filter(f=>f.pk):fields;
    d.l.pairs.forEach((p,i)=>p[k]=preferred[i]?.name||fields[0]?.name||p[k]);
    drawDialog();$('#'+el.id).focus();
  }
});
dialog.addEventListener('click',ev=>{
  const id=ev.target.closest('button')?.id;
  if(!id)return;
  if(id==='close'||id==='cancel')return dialog.close();
  if(id==='save')return save();
  if(['json','txt','svg'].includes(id))return download(id);
  if(id==='choose')return $('#file').click();
  readDraft();const d=draft;
  if(id==='swap')return language(lang==='en'?'zh-CN':'en');
  d.error=null;
  if(id==='fieldAdd'){d.t.fields.push(emptyField());d.origins.push(-1)}
  if(id.startsWith('drop')){const i=Number(id.slice(4));d.t.fields.splice(i,1);d.origins.splice(i,1)}
  if(id==='pairAdd'){
    const values=defaultPair(d.l);
    ['from','to'].forEach((a,k)=>{
      const options=Model.table(m,d.l[a])?.fields||[];
      const best=options.find(f=>(!k||f.pk)&&!d.l.pairs.some(p=>p[k]===f.name));
      if(best)values[k]=best.name;
    });
    d.l.pairs.push(values);
  }
  if(id.startsWith('minus'))d.l.pairs.splice(Number(id.slice(5)),1);
  if(id==='example')d.raw=example;
  if(id==='delete'){
    if(d.kind==='link'){
      const doc=cp(m);doc.links.splice(d.index,1);apply(doc);return;
    }
    d.t=m.tables[d.index];d.kind='erase';
  }
  drawDialog();
  (id==='fieldAdd'?$$('.fname').at(-1):id==='pairAdd'?$$('.src').at(-1):id==='example'?$('#raw'):$('#cancel')).focus();
});

function choose(i){
  const keep=active(i)&&tab==='links';
  tab='links';selected=keep?[]:[i];collapsed=false;
  updateSide('[data-rel="'+i+'"]');
  const el=$('[data-rel="'+i+'"]');
  el?.scrollIntoView({block:'nearest'});
  if(fitMode)fit();
  if(!keep&&!fitMode){
    const l=m.links[i],t=m.tables.filter(t=>[l.from,l.to].includes(t.name));
    if(t.length)fit(t);
  }
}
const actions={
  en:()=>language('en'),zh:()=>language('zh-CN'),add:()=>open('table'),create:()=>open('table'),
  connect:()=>open('link'),linkAdd:()=>open('link'),import:()=>open('import'),export:()=>open('export'),help:()=>open('help'),
  new:()=>apply(Model.blank(),true,'clean'),sample:()=>apply(Model.sample(),true),
  undo:()=>history(false),redo:()=>history(true),arrange:()=>apply(Model.arrange(cp(m)),true,'saved',true),
  in:()=>zoom(scale*1.2),out:()=>zoom(scale/1.2),normal:()=>zoom(1),fit:()=>fit(),showAll:()=>fit()
};
let ignoreClick=false;
document.addEventListener('click',ev=>{
  if(dialog.contains(ev.target))return;
  if(ignoreClick){ignoreClick=false;return}
  const el=ev.target.closest('button,[data-wire]');
  if(!el){
    if(view.contains(ev.target)&&tab==='links'&&selected.length){selected=[];updateSide()}
    return;
  }
  const {id,dataset:data}=el;
  if(Object.hasOwn(actions,id))return actions[id]();
  if('table'in data)return open('table',+data.table,+(data.field??-1));
  if('wire'in data||'rel'in data)return choose(+(data.wire??data.rel));
  if('edit'in data)return open('link',+data.edit);
  if('issue'in data){
    const v=issues[+data.issue];
    return 'link'in v?open('link',v.link):open('table',v.table);
  }
  if(['links','trace','checks','diagnose'].includes(id)){
    tab=id==='diagnose'?'checks':id;collapsed=false;selected=[];
    updateSide('#'+tab);if(fitMode)fit();
  }
  if(id==='expand'||id==='collapse'){
    collapsed=id==='collapse';side();if(fitMode)fit();$(collapsed?'#expand':'#collapse').focus();
  }
});
panel.addEventListener('change',ev=>{
  if(ev.target.id==='start')start=ev.target.value;
  else if(ev.target.id==='end')end=ev.target.value;
  else return;
  updateSide('#'+ev.target.id);
});
const clamp=x=>Math.max(0,Math.min(60000,Math.round(x)));
let drag=null;
view.addEventListener('pointerdown',ev=>{
  if(ev.button!==0)return;
  const title=ev.target.closest('.title');
  if(!title&&ev.target.closest('button,[data-wire]'))return;
  const index=title?+title.dataset.table:-1;
  drag={index,x:ev.clientX,y:ev.clientY,ox,oy,old:cp(m),id:ev.pointerId,fitMode};
});
view.addEventListener('pointermove',ev=>{
  if(!drag||ev.pointerId!==drag.id)return;
  const dx=ev.clientX-drag.x,dy=ev.clientY-drag.y;
  if(!drag.moved&&Math.abs(dx)+Math.abs(dy)<4)return;
  if(!drag.moved)view.setPointerCapture(ev.pointerId);
  drag.moved=true;fitMode=false;
  if(drag.index<0){ox=drag.ox+dx;oy=drag.oy+dy;position();return}
  const i=drag.index,t=m.tables[i],old=drag.old.tables[i];
  t.x=clamp(old.x+dx/scale);t.y=clamp(old.y+dy/scale);
  const el=$('[data-t="'+i+'"]');
  el.style.left=t.x+'px';el.style.top=t.y+'px';el.style.zIndex='3';
  wires();
});
function stop(cancel){
  const d=drag;drag=null;
  if(!d?.moved)return;
  ignoreClick=true;setTimeout(()=>ignoreClick=false,0);
  const doc=m;m=d.old;
  if(cancel){ox=d.ox;oy=d.oy;fitMode=d.fitMode;render();return}
  if(d.index>=0)apply(doc,false,'moved',true);
}
window.addEventListener('pointerup',()=>stop(false));
window.addEventListener('pointercancel',()=>stop(true));
window.addEventListener('blur',()=>stop(true));
view.addEventListener('wheel',ev=>{
  if(ev.ctrlKey||ev.metaKey)return;
  ev.preventDefault();
  ox-=ev.deltaX;oy-=ev.deltaY;fitMode=false;position();
},{passive:false});
document.addEventListener('keydown',ev=>{
  if(dialog.open)return;
  if(ev.key==='Escape'){stop(true);tab='links';selected=[];updateSide();view.focus();return}
  if(drag)return;
  if((ev.ctrlKey||ev.metaKey)&&['z','y'].includes(ev.key.toLowerCase())){
    ev.preventDefault();history(ev.shiftKey||ev.key.toLowerCase()==='y');return;
  }
  const step={ArrowLeft:[-16,0],ArrowRight:[16,0],ArrowUp:[0,-16],ArrowDown:[0,16]}[ev.key];
  if(!step)return;
  const [dx,dy]=step;
  if(ev.target===view){
    ev.preventDefault();ox-=dx*2;oy-=dy*2;fitMode=false;position();
  }else if(ev.target.matches('.title')){
    ev.preventDefault();
    const i=+ev.target.dataset.table,doc=cp(m),t=doc.tables[i];
    t.x=clamp(t.x+dx);t.y=clamp(t.y+dy);fitMode=false;
    apply(doc,false,'moved',true);$$('.title')[i].focus({preventScroll:true});
  }
});
view.addEventListener('focusin',ev=>{
  const card=ev.target.closest('.card');
  if(!card||ev.target.matches(':focus-visible')===false||drag)return;
  const t=m.tables[+card.dataset.t],a=area(),rect=ev.target.getBoundingClientRect(),vr=view.getBoundingClientRect();
  if(rect.left<0||rect.right>a.w||rect.top<vr.top+a.pad||rect.bottom>vr.top+a.pad+a.h){
    const j=Number(ev.target.dataset.field??-1);
    ox=a.w/2-(t.x+Model.W/2)*scale;oy=a.pad+a.h/2-(t.y+Model.H+Model.R*(j+.5))*scale;
    fitMode=false;position();
  }
});
function resize(){
  if(view.clientWidth<850&&!collapsed){collapsed=true;side()}
  if(fitMode)fit();
}
render(true);resize();
new ResizeObserver(resize).observe(view);
})();
