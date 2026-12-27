'use strict';
const $=id=>document.getElementById(id);
const paths={
 shield:'M12 2 3.5 6v6c0 5 5 8.5 8.5 10 3.5-1.5 8.5-5 8.5-10V6L12 2ZM8.5 12l2.5 2.5 5-5',
 book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 erase:'M4 17 15 4l6 5-9 11H7l-4-3Zm4-5 6 5m-4 3h11',
 layers:'m2 7 10-5 10 5-10 5Zm0 5 10 5 10-5M2 17l10 5 10-5',
 doc:'M5 2h9l5 5v15H5ZM14 2v6h5M9 12h6m-6 4h5',
 braces:'M9 3H8Q6 3 6 6v3q0 3-3 3 3 0 3 3v3q0 3 3 3m6-18h1q2 0 2 3v3q0 3 3 3-3 0-3 3v3q0 3-3 3',
 open:'M2 18V5h7l2 3h9v3M2 19l3-8h17l-3 8H2Z',
 align:'M3 7h17l-4-4m5 14H4l4 4',arrow:'M3 12h17l-6-6m6 6-6 6',
 x:'M5 5l14 14M19 5 5 19',plus:'M5 12h14M12 5v14',check:'m4 12 5 5L20 6',
 undo:'M8 5 3 10l5 5m-5-5h12a6 6 0 0 1 0 12',link:'M9 15l6-6m-5-2 2-2a5 5 0 0 1 7 7l-2 2M7 10l-2 2a5 5 0 0 0 7 7l2-2',
 warn:'M12 3 2 21h20ZM12 10v4m0 3v.2',lock:'M5 10h14v11H5Zm3 0V7a4 4 0 0 1 8 0v3',
 download:'M12 2v13m-5-5 5 5 5-5M4 16v5h16v-5',copy:'M8 8h12v13H8ZM4 16V3h11',
 pin:'M6 3h12l-2 6 3 5H5l3-5Zm6 11v8',info:'M12 8v.2m0 3V16M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
 edit:'m4 16 12-12 4 4L8 20l-5 1Zm10-10 4 4'
};
function el(tag,cls='',text) {
  const node=document.createElement(tag);
  if(cls) node.className=cls;
  if(text!==undefined) node.textContent=text;
  return node;
}
function icon(name) {
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
  svg.setAttribute('viewBox','0 0 24 24'); svg.setAttribute('aria-hidden','true');
  p.setAttribute('d',paths[name]);svg.append(p);return svg;
}
function button(label,cls,fn,symbol,id) {
  const b=el('button',cls,label);if(id)b.id=id;
  if(symbol)b.prepend(icon(symbol));b.onclick=fn;return b;
}
function label(b,text) {b.title=text;b.setAttribute('aria-label',text);return b}
document.querySelectorAll('[data-icon]').forEach(i=>i.replaceWith(icon(i.dataset.icon)));
const sampleDoc='"""Find bird sightings in a field notebook.\n\nArgs:\n    species (str): Common or scientific name.\n    region (str): Two-letter country code.\n    radius (int): Search radius in kilometers.\n    limit (int): Maximum number of results.\n    since (str): Earliest observation date.\n\nReturns:\n    A list of matching bird sightings.\n"""';
const sampleTool=JSON.stringify({name:'find_sightings',description:'Search a field notebook.',inputSchema:{
  type:'object',properties:{
    species:{type:'string'},region:{type:'string'},
    radius:{type:'integer',description:'Search radius in meters.'},
    limit:{type:'integer',default:20,description:'Maximum number of results.'},
    observed_after:{type:'string',format:'date'}
  },required:['species']}},null,2);
const doc=$('doc'), json=$('json'), modal=$('modal'), body=$('body');
let locale='en', tab=doc, model, error='', dirty=false, example=true, active=0, comparing=false;
const picks=new Map();
try { if (localStorage.getItem('barbet.lang')==='zh-CN') locale='zh-CN'; } catch {}
function t(key,data={}) {
  return (messages[locale][key]||key).replace(/\{(\w+)\}/g,(_,k)=>data[k]);
}
const fmt={google:'Google',rest:'reStructuredText',numpy:'NumPy'};
const entry=line=>model?.entries.find(e=>e.line===line);
function changeLang(value,save=true) {
  locale=value==='zh-CN'?'zh-CN':'en';
  if(save) try {localStorage.setItem('barbet.lang',locale)} catch {}
  document.documentElement.lang=locale;
  document.title='LXToolBarbet · '+t('title');
  document.querySelectorAll('[data-t]').forEach(n=>n.textContent=t(n.dataset.t));
  $('zh').setAttribute('aria-pressed',locale==='zh-CN');
  $('en').setAttribute('aria-pressed',locale==='en');
  label($('filter'),t('params'));label($('close'),t('close'));
  doc.placeholder=t('docPlaceholder');json.placeholder=t('jsonPlaceholder');
  render();
}
$('en').onclick=()=>changeLang('en');
$('zh').onclick=()=>changeLang('zh-CN');
window.addEventListener('storage',e=>{if(e.key==='barbet.lang'&&!modal.open)changeLang(e.newValue,false)});
function modalView(title,cls='') {
  modal.className=cls;
  $('dialogTitle').textContent=title;
  body.replaceChildren();
  modal.showModal();
  body.scrollTop=0;
}
$('close').onclick=()=>modal.close();
function ask(fn,text='discardInfo') {
  modalView(t('discard'));
  const bar=el('div','bar end');
  bar.append(button(t('cancel'),'surface',()=>modal.close(),null,'cancel'),
    button(t('confirm'),'primary',()=>{modal.close();fn()},null,'confirm'));
  body.append(el('p','',t(text)),bar);$('cancel').focus();
}
function reset(useExample) {
  model=null;example=useExample;dirty=false;error='';picks.clear();active=0;
  $('filter').value='all';doc.value=useExample?sampleDoc:'';json.value=useExample?sampleTool:'';
  for(const field of [doc,json]) {field.scrollLeft=field.scrollTop=0}
  tab=doc;
  if(useExample) analyze();
  else {render();doc.focus()}
}
function protect(fn) {
  if(picks.size||(!example&&(doc.value||json.value||model)))ask(fn);
  else fn();
}
$('example').onclick=()=>protect(()=>reset(true));
$('clear').onclick=()=>protect(()=>reset(false));
function analyze() {
  try {
    if(!doc.value.trim()) throw new Error('doc');
    const tool=Barbet.parseJSON(json.value);
    const r=Barbet.align({tool,docstring:doc.value});
    model={...r,tool,doc:doc.value,json:json.value,example};
    if(dirty)picks.clear();
    error='';dirty=false;active=0;
    $('filter').value='all';$('rows').scrollTop=0;
  } catch(e) {
    error=e.message==='count'?'countError':e.message;
    if(!Object.hasOwn(messages.en,error)) error='json';
    dirty=true;
  }
  comparing=false;
  render();
}
function compare() {
  if(comparing)return;
  const start=()=>{
    comparing=true;render();
    requestAnimationFrame(()=>setTimeout(analyze,0));
  };
  if(picks.size&&dirty)ask(start,'rematch');else start();
}
$('compare').onclick=compare;
function changed() {
  example=false;active=0;error='';
  dirty=!model||model.doc!==doc.value||model.json!==json.value;
  if(!dirty)example=model.example;
  render();
}
function restore() {
  doc.value=model.doc;json.value=model.json;changed();
}
for(const input of [doc,json]) {
  input.addEventListener('input',changed);
  input.addEventListener('scroll',()=>{if(input===tab)syncScroll()});
  input.addEventListener('keydown',e=>{
    if ((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();compare()}
  });
}
$('open').onclick=()=>{
  $('upload').accept=tab===doc?'.txt,.py,.rst,.md':'.json,.txt';
  $('upload').click();
};
$('upload').onchange=async e=>{
  const file=e.target.files[0],field=tab;
  e.target.value='';
  if(!file) return;
  try {
    if(file.size>1048576)throw new Error('size');
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    const apply=()=>{field.value=text;changed()};
    if(field.value&&(!example||picks.size))ask(apply,'replace');else apply();
  } catch(ex){error=ex.message==='size'?'size':'read';render()}
};

function syncScroll() {
  $('highlight').scrollTop=tab.scrollTop;
  $('highlight').scrollLeft=tab.scrollLeft;
}
// The overlay is presentation only. All pasted characters become text nodes.
function paint() {
  const pane=$('highlight');
  pane.replaceChildren();
  const raw=tab.value;
  const rich=raw.length<=90000 && raw.split('\n',2201).length<=2200;
  tab.classList.toggle('plain',!rich);
  pane.hidden=!rich;
  if(!rich)return;
  const frag=document.createDocumentFragment();
  raw.split('\n').forEach((line,i)=>{
    const row=el('span','sourceLine'+(tab===doc&&i+1===active?' marked':''));
    row.dataset.line=i+1;
    const pattern=tab===doc ? /^(\s*)(\*{0,2}[\w]+)(\s*\([^)]+\))?(:)(.*)$/ :
      /^(\s*)("[^"]*")(\s*)(:)(.*)$/;
    const m=line.match(pattern);
    if(m)row.append(m[1],el('b','',m[2]),el('span','type',m[3]||''),m[4],m[5]);
    else row.append(line);
    frag.append(row);
  });
  pane.append(frag);syncScroll();
}
function showTab(field) {
  tab=field;
  doc.hidden=tab!==doc;json.hidden=tab!==json;
  $('docTab').setAttribute('aria-pressed',tab===doc);
  $('jsonTab').setAttribute('aria-pressed',tab===json);
  paint();
}
$('docTab').onclick=()=>showTab(doc);
$('jsonTab').onclick=()=>showTab(json);
function jump(n) {
  active=n;showTab(doc);doc.focus({preventScroll:true});
  const start=doc.value.split('\n').slice(0,n-1).reduce((l,s)=>l+s.length+1,0);
  doc.setSelectionRange(start,start);
  doc.scrollLeft=0;
  doc.scrollTop=Math.max(0,(n-1)*parseFloat(getComputedStyle(doc).lineHeight)-doc.clientHeight/3);
  syncScroll();
}
function anchor(n) {return label(button('L'+n,'anchor',()=>jump(n), 'link'),t('line',{n}))}
function choose(name,line,i) {
  if(line) picks.set(name,line);else picks.delete(name);
  renderRows();
  const target=$('row'+i)?.querySelector('.undo,.accept,.mapButton')||$('filter');
  target.focus({preventScroll:true});
}
function mapLine(row,i) {
  modalView(t('mapTo',{name:row.target}));
  const options=el('div');options.id='options';
  const apply=button(t('applyMap'),'primary',()=>{
    modal.close();choose(row.target,Number(options.querySelector(':checked').value),i);
  },'check','applyMap');
  apply.disabled=true;
  const used=new Set(picks.values());
  const entries=model.entries.filter(x=>x.text).sort((a,b)=>Number(b.name===row.target)-Number(a.name===row.target));
  for(const item of entries) {
    const option=el('label','option'),radio=el('input');
    radio.type='radio';radio.name='source';radio.value=item.line;
    radio.disabled=used.has(item.line);
    radio.onchange=()=>{apply.disabled=false};
    const desc=el('span');
    desc.append(el('strong','',item.name+' · L'+item.line+(radio.disabled?' · '+t('busy'):'')),el('span','',item.text));
    option.append(radio,desc);options.append(option);
  }
  const end=el('div','bar end');
  end.append(button(t('cancel'),'surface',()=>modal.close()),apply);
  body.append(el('p','',t(entries.some(x=>!used.has(x.line))?'choose':'held')),options,end);
}

function renderRows() {
  const rows=$('rows'), top=rows.scrollTop, filter=$('filter').value;
  const usable=model&&!dirty&&!comparing;
  rows.replaceChildren();
  $('filter').disabled=$('review').disabled=!usable;
  $('total').textContent=usable?model.suggestions.length:'';
  $('counter').replaceChildren(icon('check'),t(usable?'count':comparing?'working':dirty?'stale':'ready',{n:picks.size,total:model?.suggestions.length}));
  if(!usable) {
    const blank=el('div','empty');
    blank.append(icon('align'),el('p','',t(comparing?'working':dirty?'edit':'start')));
    if(model&&dirty)blank.append(button(t('revert'),'outline',restore,'undo','restore'));
    rows.append(blank);return;
  }
  const used=new Set(picks.values());
  const props=model.tool.inputSchema.properties;
  model.suggestions.forEach((r,i)=>{
    const name=r.target, picked=picks.get(name), line=picked||r.line, src=entry(line);
    const direct=r.status==='ready'&&!used.has(line);
    if(filter==='selected'&&!picked)return;
    if(filter==='attention'&&(picked||direct||['kept','same'].includes(r.status)))return;
    const row=el('div','param'+(picked?' chosen':''));
    row.id='row'+i;
    const info=el('div','details'),head=el('div','bar paramName');
    const type=props[name].type;
    head.append(el('strong','name',name));
    if(type)head.append(el('span','datatype',Array.isArray(type)?type.join(' | '):String(type)));
    if(Array.isArray(model.tool.inputSchema.required)&&model.tool.inputSchema.required.includes(name))
      head.append(el('span','required',t('required')));
    if(line)head.append(anchor(line));
    info.append(head);
    const actions=el('div','bar actions');
    const map=()=>mapLine(r,i);
    const mainText=(text,cls='')=>info.append(el('p',cls,text));
    if(picked) {
      mainText(src.text);
      if(src.name!==name)mainText(t('mapped',{name:src.name}),'mapped');
      actions.append(label(button(t('undo'),'undo',()=>choose(name,null,i),'undo'),t('undo')+' · '+name));
    } else if(r.locked) {
      const conflict=['conflict','duplicate'].includes(r.status);
      const state=el('span','bar status '+(conflict?'warning':''));
      state.append(icon(conflict?'warn':'lock'),t(conflict?'conflict':r.status));
      actions.append(state);
      mainText(r.current);
      if(conflict)mainText(src?t('proposed')+' · '+src.text:t('duplicateLocked'),'alternative');
    } else if(direct) {
      mainText(src.text);
      actions.append(label(button(t('accept'),'accept',()=>choose(name,line,i),'plus'),t('accept')+' · '+name),
        label(button('','mapIcon bare',map,'link'),t('mapTo',{name})));
    } else {
      mainText(t(r.status==='duplicate'?'duplicate':'missing'),'dim');
      actions.append(label(button(t('map'),'mapButton '+(r.status==='duplicate'?'mapDuplicate':'mapMissing'),map,'link'),t('mapTo',{name})));
    }
    row.append(info,actions);rows.append(row);
  });
  if(!rows.children.length)rows.append(el('p','empty',t(model.suggestions.length?'emptyFilter':'noProps')));
  rows.scrollTop=top;
  const note=$('note');
  note.replaceChildren();
  const orphans=model.entries.filter(x=>!used.has(x.line)&&!Object.hasOwn(props,x.name));
  note.classList.toggle('orphan',!!orphans.length);
  if(!model.entries.length)note.append(icon('info'),t('noLines'));
  else if(!orphans.length)note.append(icon('check'),t('allMatched'));
  else {
    note.append(icon('pin'),t('unknown'));
    for(const item of orphans) {
      note.append(label(button(item.name+' · L'+item.line,'orphanLink',()=>jump(item.line)),t('line',{n:item.line})+' · '+item.name));
    }
  }
}
$('filter').onchange=()=>{$('rows').scrollTop=0;renderRows()};
function render() {
  const valid=model&&!dirty;
  $('problem').hidden=!error;
  $('rows').setAttribute('aria-busy',comparing);
  $('clear').disabled=$('example').disabled=$('open').disabled=comparing;
  doc.readOnly=json.readOnly=comparing;
  $('problem').textContent=error?t(error):'';
  const labelKey=example?'sample':json.value===sampleTool?'sampleTool':doc.value===sampleDoc?'sampleDoc':'custom';
  $('sourceType').textContent=t(labelKey);
  $('sourceType').classList.toggle('example',labelKey!=='custom');
  $('toolName').textContent=valid?model.tool.name:'';
  $('toolName').title=$('toolName').textContent;
  const styles=valid?[...new Set(model.entries.map(x=>x.style))]:[];
  const style=styles.length===1?fmt[styles[0]]:t('format');
  $('parsed').textContent=styles.length?style+'  ·  '+t(model.entries.length===1?'entry':'entries',{n:model.entries.length}):t('formats');
  $('compare').disabled=comparing;
  $('compare').classList.toggle('primary',!!dirty);
  $('compare').querySelector('span').textContent=t(comparing?'working':'compare');
  $('note').replaceChildren();
  if(!valid)$('note').append(icon('info'),t('formats'));
  showTab(tab);renderRows();
}

function preview() {
  const accept=Array.from(picks,([target,line])=>({target,line}));
  const result=Barbet.align({docstring:model.doc,tool:model.tool,accept});
  const outputs={revision:result.tool||model.tool,changes:result.changes,issues:result.unresolved};
  modalView(t('reviewTitle'),'review');
  const grid=el('div','reviewGrid'), list=el('div','summary'), pane=el('div','output');
  const bar=el('div','bar exportTabs'), code=el('pre','code'), footer=el('div','bar end');
  code.tabIndex=0;
  const flash=el('span','feedback');flash.setAttribute('role','status');
  let key='revision';
  const save=button(t('download'),'primary',()=>{
    const blob=new Blob([code.textContent+'\n'],{type:'application/json'});
    const href=URL.createObjectURL(blob), a=el('a');
    a.href=href;a.download='LXToolBarbet-'+(key==='revision'?'tool':key)+'.json';
    a.click();setTimeout(()=>URL.revokeObjectURL(href),30000);
    flash.textContent=t('saved');
  },'download','save');
  const copy=button(t('copy'),'surface',async()=>{
    try {await navigator.clipboard.writeText(code.textContent);flash.textContent=t('copied')}
    catch {
      const r=document.createRange();r.selectNodeContents(code);
      getSelection().removeAllRanges();getSelection().addRange(r);flash.textContent=t('manual');
    }
  },'copy','copy');
  function select(k) {
    key=k;code.textContent=JSON.stringify(outputs[k],null,2);
    code.scrollTop=0;flash.textContent='';
    for(const b of bar.children)b.setAttribute('aria-pressed',b.id===k+'Tab');
    label(code,t(k));
  }
  for(const k of Object.keys(outputs))bar.append(button(t(k),'',()=>select(k),null,k+'Tab'));
  select(key);
  list.append(el('h3','',t('changes')+'  ·  '+accept.length));
  if(!accept.length)list.append(el('p','',t('original')));
  for(const change of result.changes) {
    const item=el('div','change'),line=el('p','');
    line.append(icon('plus'),change.after);
    item.append(el('strong','name',change.target),el('small','',change.source+' · L'+change.line),line);
    list.append(item);
  }
  list.append(el('h3','',t('issues')+'  ·  '+result.unresolved.length));
  if(!result.unresolved.length)list.append(el('p','',t('none')));
  for(const issue of result.unresolved) {
    const item=el('div','issue');
    item.append(el('strong','name',issue.name),el('span','',t('reason_'+issue.reason)+(issue.line?' · L'+issue.line:'')));
    list.append(item);
  }
  footer.append(flash,copy,save);pane.append(bar,code,footer);grid.append(list,pane);body.append(grid);
}
$('review').onclick=preview;
$('guide').onclick=()=>{
  modalView(t('guide'),'guide');
  for(const n of [1,2,3])body.append(el('h3','',t('step'+n)),el('p','',t('how'+n)));
  body.append(el('h3','',t('syntax')),el('p','',t('how4')),
    el('pre','code','Args:\n    name (str): Display name.\n\n:param str name: Display name.\n\nParameters\n----------\nname : str\n    Display name.'));
};
reset(true);
changeLang(locale,false);
