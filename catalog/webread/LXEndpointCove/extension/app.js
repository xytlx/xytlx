'use strict';
(() => {
const $=id=>document.getElementById(id);
const ext=location.protocol==='chrome-extension:';
const address=ext && /^#(\d+)\/([a-f0-9-]+)$/i.exec(location.hash);
const pref='lxEndpointCove.language';
const kinds={ops:'op',models:'schema',params:'param'};
let pageVersion='', zh=false, doc=null, visible=[], rows=[], current=null, kind='op', matches=[], sample=false;
let status='',error=false, importError='', busy=false, maximum=120;
const collapsed=new Set();
try{ zh=localStorage.getItem(pref)==='zh-CN'; }catch{}
const t=(id,n)=>Labels[id][zh?1:0].replace('{n}',()=>String(n));
const node=(tag,cls,...children)=>{
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  el.append(...children);
  return el;
};
const span=(cls,str)=>node('span',cls,str);
const set=(id,...children)=>$(id).replaceChildren(...children);
const paths={
 lock:'M6 10h12v11H6z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
 book:'M3 5q4-2 9 0 5-2 9 0v15q-4-2-9 0-5-2-9 0z M12 5v15',
 upload:'M12 16V3 M7 8l5-5 5 5 M4 15v5h16v-5',
 file:'M6 3h8l4 4v14H6z M14 3v5h4 M9 13h6 M9 17h4',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6',
 reset:'M4 4v6h6 M4 10a8 8 0 1 1 2 8',
 down:'M6 9l6 6 6-6',arrow:'M6 18L18 6 M7 6h11v11',
 pin:'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0 M14 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 copy:'M9 8h11v13H9z M5 16H4V3h11v1',
 link:'M9 15l6-6 M7 11l-2 2a4.2 4.2 0 0 0 6 6l2-2 M11 7l2-2a4.2 4.2 0 0 1 6 6l-2 2',
 box:'M12 2l9 5v10l-9 5-9-5V7z M3 7l9 5 9-5 M12 12v10',
 table:'M3 4h18v16H3z M3 10h18 M9 10v10 M3 15h18',
 flow:'M3 7h17l-4-4 M21 17H4l4 4',
 folder:'M3 5h7l2 3h9v12H3z',
 puzzle:'M3 5h6a3 3 0 1 1 6 0h4v6a3 3 0 1 1 0 6v4H3v-6a3 3 0 1 0 0-6z',
 info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 11v5 M12 7v.5',
 check:'M4 12l5 5L20 6',more:'M5 12h14 M12 5v14'
};
function icon(id){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',paths[id]);
  svg.append(path);
  return svg;
}
function button(cls,click,...children){
  const b=node('button',cls,...children);
  b.onclick=click;
  return b;
}
function notice(key='',isError=false){
  status=key; error=isError;
  $('message').dataset.error=String(error);
  set('message',...(status ? [icon(error?'info':status==='busy'?'search':'check'),t(status)] : []));
}
function fail(e){
  const id=Object.hasOwn(Labels,e.message) ? e.message : 'invalid';
  if($('importer').open){
    importError=id;
    set('error',t(id));
  }else notice(id,true);
}
function language(next,save){
  zh=next;
  if(save)try{localStorage.setItem(pref,zh?'zh-CN':'en');}catch{}
  document.documentElement.lang=zh?'zh-CN':'en';
  $('zh').setAttribute('aria-pressed',String(zh));
  $('en').setAttribute('aria-pressed',String(!zh));
  set('privacy',icon('lock'),t('private'));
  set('help',icon('book'),t(ext?'help':'install'));
  set('import',icon('upload'),t('import'));
  set('sample',icon('file'),t('sample'));
  set('refresh',icon('reset'),t('refresh'));
  set('reset',icon('reset'));
  set('lens',icon('search'));
  $('reset').title=t('reset');
  $('reset').setAttribute('aria-label',t('reset'));
  $('query').placeholder=t('search');
  $('query').setAttribute('aria-label',t('search'));
  $('results').setAttribute('aria-label',t('list'));
  $('results').setAttribute('role','region');
  for(const id of ['cancel','load','pasteLabel','importTitle','demoTitle','explain'])set(id,t(id));
  set('choose',icon('folder'),t('choose'));
  set('error',importError?t(importError):'');
  set('hint',t('fileHint')+(ext&&visible.length?' '+t('matchHint'):''));
  for(const b of ['closeDemo','closeGuide'])set(b,t('close'));
  set('helpTitle',t(ext?'how':'installTitle'));
  set('steps');
  if(!ext){
    const list=node('ol','steps');
    for(const [i,key] of ['unpack','extensions','folder','trigger'].entries()){
      list.append(node('li','',icon(['file','puzzle','folder','pin'][i]),t(key)));
    }
    $('steps').append(list,node('h3','',t('how')));
  }
  for(const id of ext?['tips','note','refreshHint']:['tips','note'])$('steps').append(node('p','',t(id)));
  notice(status,error);
  renderDoc(true);
}
function options(id,values){
  const el=$(id),prev=el.value;
  const opts=[...new Set(values)].filter(Boolean).sort();
  el.replaceChildren(new Option(t(id),''),...opts.map(x=>new Option(x,x)));
  if(opts.includes(prev))el.value=prev;
  el.setAttribute('aria-label',t(id));
}
function renderDoc(keep=false){
  const ops=rows.filter(r=>r.kind==='op').length, schemas=rows.filter(r=>r.kind==='schema').length;
  set('docTitle',doc?.title || t(doc?'untitled':'doc'));
  set('origin',t(sample?'example':!doc?'web':ext&&visible.length?'attached':'local'));
  const meta=[];
  if(doc?.oas)meta.push('OpenAPI '+doc.oas);
  if(doc?.version)meta.push((/^v/i.test(doc.version)?'':'v')+doc.version);
  meta.push(t('count',ops),t('schemas',schemas));
  if(ext && visible.length)meta.push(t('available',rows.filter(r=>r.page).length));
  if(!doc&&visible.length)meta.push(t('partial'));
  set('meta',...meta.map(x=>span('',x)));
  $('sample').hidden=ext||sample;
  $('refresh').hidden=!address;
  options('method',rows.map(r=>r.method));
  options('tag',rows.flatMap(r=>r.tags));
  filter(keep);
}
function method(r){
  if(!r.method)return icon(r.kind==='param'?'table':'box');
  const b=span('verb',r.method);
  b.dataset.method=r.method;
  return b;
}
function filter(keep=false){
  if(!keep){maximum=120;collapsed.clear();}
  matches=Cove.search(rows,$('query').value,$('method').value,$('tag').value);
  if(!matches.some(r=>r.kind===kind)&&matches.length)kind=matches[0].kind;
  if(!matches.includes(current)||current?.kind!==kind)current=matches.find(r=>r.kind===kind);
  for(const [id,k] of Object.entries(kinds)){
    const n=matches.filter(r=>r.kind===k).length;
    set(id,t(id),span('num',n));
    $(id).setAttribute('aria-pressed',String(kind===k));
    $(id).disabled=!n;
    $(id).hidden=k==='param'&&!rows.some(r=>r.kind===k);
  }
  renderList(keep);
  details(keep);
}
function renderList(keep){
  const list=$('results'), y=list.scrollTop;
  const groups=new Map(),found=matches.filter(r=>r.kind===kind);
  for(const row of found){
    const title=kind==='op'?row.tags[0]||t('other'):t(kind==='schema'?'models':'parameters');
    if(!groups.has(title))groups.set(title,[]);
    groups.get(title).push(row);
  }
  list.replaceChildren();
  let displayed=0, more=false;
  for(const [group,entries] of groups){
    if(displayed>=maximum){more=true;break;}
    const closed=collapsed.has(group);
    const head=button('group',()=>{
      if(closed)collapsed.delete(group);else collapsed.add(group);
      renderList(true);
      [...list.querySelectorAll('.group')].find(b=>b.dataset.group===group)?.focus({preventScroll:true});
    },icon('down'),span('',group),span('total',entries.length));
    head.dataset.group=group;
    head.setAttribute('aria-expanded',String(!closed));
    list.append(head);
    if(closed)continue;
    for(const r of entries){
      if(displayed++>=maximum){more=true;break;}
      const row=button('result',()=>{
        current=r;
        list.querySelector('[aria-current]')?.removeAttribute('aria-current');
        row.setAttribute('aria-current','true');
        notice();
        details(false);
        if(matchMedia('(max-width: 820px)').matches)$('detail').scrollIntoView({block:'start'});
      },method(r),node('code','',r.name));
      if(r===current)row.setAttribute('aria-current','true');
      if(r.page){
        const loc=span('loc',icon('pin'));
        loc.title=t(sample?'preview':'page');
        row.append(loc);
      }
      list.append(row);
    }
  }
  if(more)list.append(button('more',()=>{maximum+=120;renderList(true);},icon('more'),t('more')));
  if(!found.length)list.append(node('p','nothing',t('none')));
  list.scrollTop=keep?y:0;
}
function section(key,heads,data,open,previous){
  const box=node('details','');
  box.dataset.section=key;
  box.open=previous.has(key)?previous.get(key):open;
  box.append(node('summary','',icon(key==='responses'?'flow':key==='fields'?'box':'table'),
    t(key),span('num',data.length),icon('down')));
  const table=node('table','');
  table.append(node('thead','',node('tr','',...heads.map(h=>node('th','',t(h))))));
  const body=node('tbody','');
  for(const f of data){
    const cells=heads.map(h=>{
      const value=h==='code'?(f.name==='requestBody'?t('body'):f.name):h==='in'?f.place:f[h];
      const cell=node('td',h);
      if(h==='type' && f.model && current?.name!==f.model){
        const b=button('typeLink',()=>goSchema(value),value,icon('arrow'));
        b.setAttribute('aria-label',t('showSchema',value));
        cell.append(b);
      }else cell.append(h==='description'?value||'—':node('code','',value||'—'));
      if((h==='name'||h==='code')&&f.required)cell.append(span('required',t('required')));
      return cell;
    });
    body.append(node('tr','',...cells));
  }
  table.append(body); box.append(table);$('detail').append(box);
}
function goSchema(value){
  clear();
  kind='schema';
  current=rows.find(r=>r.kind==='schema'&&r.name===value);
  filter();
  $('detail').focus();
}
// Fine, offset depth lines trace the edge of the endpoint header.
function contours(){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 330 200');
  svg.setAttribute('preserveAspectRatio','xMaxYMid slice');
  svg.setAttribute('class','contours');
  svg.setAttribute('aria-hidden','true');
  for(let i=0;i<21;i++){
    const line=document.createElementNS(svg.namespaceURI,'path');
    const x=302-i*11, y=194-i*9;
    line.setAttribute('d',`M ${x} 250 C ${x+10} ${y+5} ${x-70} ${y+46} ${x-36} ${y+1}
      S ${x+68} ${y-14} ${x+57} ${y-88} S ${x+151} ${y-113} 384 ${y-195}`);
    svg.append(line);
  }
  return svg;
}
function details(keep=false){
  const el=$('detail'),y=el.scrollTop;
  const previous=new Map(keep?[...el.querySelectorAll('details')].map(b=>[b.dataset.section,b.open]):[]);
  el.replaceChildren();
  const r=current;
  if(!r){
    el.append(node('div','empty',icon('search'),node('h2','',t(rows.length?'none':'doc')),
      node('p','',t(rows.length?'retry':'fileHint'))));
    return;
  }
  const title=node('h2','path',method(r),node('code','',r.name));
  const hero=node('div','hero',contours(),title);
  const subtitle=[r.summary,r.description].filter(Boolean);
  if(subtitle.length)hero.append(node('p','intro',subtitle.join(' · ')));
  const meta=node('div','facts');
  for(const tag of r.tags)meta.append(span('tag',tag));
  if(r.id || r.type)meta.append(node('code','',r.id||r.type));
  if(r.deprecated)meta.append(span('tag',t('deprecated')));
  if(r.source&&r.source!=='paths')meta.append(span('tag',r.source));
  if(meta.childElementCount)hero.append(meta);
  const tools=node('div','rowTools');
  const state=r.ambiguous?'ambiguous':r.page?sample?'preview':'page':'only';
  tools.append(span('state'+(r.page?' active':''),node('span','dot')),span('availability',t(state)));
  if(r.page){
    const jump=button('primary',()=>jumpTo(r),icon('pin'),t(sample?'show':'jump'));
    jump.id='jump';tools.append(jump);
  }
  if(r.anchor){
    const copy=button('',async()=>{
      try{ await navigator.clipboard.writeText(r.anchor);notice('copied'); }
      catch{notice('manual',true);}
    },icon('copy'),t('copy'));
    copy.id='copy';tools.append(copy);
  }
  el.append(hero,tools);
  const pointer=node('div','pointer',icon('link'));
  if(r.anchor)pointer.append(span('',t(doc?'anchor':'htmlId')),node('code','',r.anchor));
  else pointer.append(t('noAnchor'));
  el.append(pointer);
  if(r.unresolved || doc?.warnings)el.append(node('p','warning',t('limited')));
  if(r.params.length)section('parameters',['name','in','type','description'],r.params,true,previous);
  if(r.fields.length)section('fields',['name','type','description'],r.fields,true,previous);
  if(r.responses.length)section('responses',['code','media','type','description'],r.responses,true,previous);
  if(!doc || (!r.params.length&&!r.fields.length&&!r.responses.length))el.append(node('p','nothing',t(doc?'unavailable':'incomplete')));
  el.scrollTop=keep?y:0;
}
function clear(){
  $('query').value='';$('method').value='';$('tag').value='';kind='op';current=null;
  notice();
}
function checkVersion(spec,targets){
  const norm=s=>s.trim().replace(/^v(?=[0-9])/i,'');
  if(targets.length&&pageVersion&&spec?.version && norm(pageVersion)!==norm(spec.version))throw Error('mismatch');
}
function activate(next,targets,example=false){
  checkVersion(next,targets);
  const indexed=next?.rows||targets;
  const merged=Cove.combine(indexed,targets,!!(next&&targets.length));
  doc=next; visible=targets; rows=merged;sample=example;
  clear();renderDoc();
}
function useSample(){
  const spec=Cove.parse(JSON.stringify(Tidewatch));
  const partial=spec.rows.filter((r,i)=>i<4 || r.name==='Station');
  const labels=partial.map(r=>{
    if(!r.method)return node('div','model-container',span('model-title__text',r.name));
    const head=node('div','opblock-summary',span('opblock-summary-method',r.method),
      span('opblock-summary-path',r.name),span('opblock-summary-description',r.summary));
    return node('div','opblock',head);
  });
  set('demoRows',node('div','models',...labels));
  activate(spec,partial,true);
}
async function pageAction(target=null){
  if(!address)throw Error('blocked');
  try{
    const [frame]=await chrome.scripting.executeScript({
      target:{tabId:Number(address[1]),documentIds:[address[2]]},
      func:readDocumentation,args:[target,false]
    });
    if(!frame || frame.documentId!==address[2] || frame.result==null)throw Error();
    return frame.result;
  }catch{throw Error('blocked');}
}
async function jumpTo(row){
  try{
    const target={name:row.target||row.name,method:row.method};
    if(sample){
      $('demo').showModal();
      if(!readDocumentation(target,true))throw Error('lost');
    }else{
      if(await pageAction(target)!==true)throw Error('lost');
      await chrome.tabs.update(Number(address[1]),{active:true});
      notice('found');
    }
  }catch(e){fail(e);}
}
async function scan(){
  $('refresh').disabled=$('import').disabled=true;
  notice('busy');
  try{
    const result=await pageAction();
    if(result.overflow)throw Error('complex');
    const updated=result.rows;
    pageVersion=result.version;
    checkVersion(doc,updated);
    if(doc&&updated.length)Cove.combine(doc.rows,updated,true);
    const prev=current;
    rows=Cove.combine(doc?.rows||updated,updated,false);
    visible=updated;
    current=prev&&rows.find(r=>Cove.key(r)===Cove.key(prev));
    renderDoc(true);
    if(!rows.length)notice('absent',true);
    else notice(prev?'scanned':'');
  }catch(e){
    visible=[];rows=Cove.combine(doc?.rows||[],[],false);
    renderDoc(true);fail(e);
  }finally{$('refresh').disabled=$('import').disabled=false;}
}
async function load(file){
  if(busy)return;
  busy=true; importError='';
  $('choose').disabled=$('load').disabled=$('cancel').disabled=true;
  set('error',t('busy'));
  try{
    if(file?.size>Cove.limit)throw Error('size');
    const input=file?new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()):$('paste').value;
    await new Promise(done=>setTimeout(done,25));
    const parsed=Cove.parse(input);
    activate(parsed,ext?visible:[]);
    $('paste').value='';
    $('importer').close();
    set('error');
    $('query').focus();
  }catch(e){fail(e);}
  finally{
    busy=false;$('file').value='';
    $('choose').disabled=$('load').disabled=$('cancel').disabled=false;
  }
}
$('en').onclick=()=>language(false,true);
$('zh').onclick=()=>language(true,true);
window.addEventListener('storage',e=>{if(e.key===pref||e.key===null)language(e.newValue==='zh-CN',false);});
$('query').oninput=()=>{notice();filter();};
$('method').onchange=$('tag').onchange=()=>{notice();filter();};
$('reset').onclick=()=>{clear();filter();$('query').focus();};
for(const [id,k] of Object.entries(kinds))$(id).onclick=()=>{kind=k;notice();filter();};
$('sample').onclick=useSample;
$('refresh').onclick=scan;
$('help').onclick=()=>$('guide').showModal();
$('closeGuide').onclick=()=>$('guide').close();
$('closeDemo').onclick=()=>$('demo').close();
$('import').onclick=()=>{
  importError='';set('error');
  set('hint',t('fileHint')+(ext&&visible.length?' '+t('matchHint'):''));
  $('importer').showModal();
};
$('importer').oncancel=e=>{if(busy)e.preventDefault();};
$('choose').onclick=()=>$('file').click();
$('file').onchange=()=>{if($('file').files[0])load($('file').files[0]);};
$('cancel').onclick=()=>$('importer').close();
$('load').onclick=()=>load();
document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key==='/'&&e.target!==$('query')){
    e.preventDefault();$('query').focus();$('query').select();
  }else if(e.key==='Escape')$('reset').click();
  else if(e.key==='Enter'&&e.target===$('query'))$('results').querySelector('.result')?.focus();
});
async function start(){
  language(zh,false);
  if(ext)await scan();else useSample();
  document.body.dataset.ready='true';
}
start();
})();
