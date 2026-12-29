'use strict';
(() => {
const C=IndexCore, $=id=>document.getElementById(id);
const icons={
 stack:'M2 7 12 2 22 7 12 12Z M2 12 12 17 22 12 M2 17 12 22 22 17',
 stars:'M11 3Q12 11 21 12Q12 13 11 21Q10 13 2 12Q10 11 11 3 M19 2V7 M16.5 4.5H21.5',
 empty:'M5 2H19V22L12 17L5 22Z', lock:'M5 10H19V21H5Z M8 10V7A4 4 0 0 1 16 7V10 M12 14V17',
 grid:'M3 3H10V10H3Z M14 3H21V10H14Z M3 14H10V21H3Z M14 14H21V21H14Z',
 help:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12 M9 9A3 3 0 1 1 13 12Q12 12 12 14 M12 17V17.3',
 command:'M9 9H6A3 3 0 1 1 9 6V18A3 3 0 1 1 6 15H18A3 3 0 1 1 15 18V6A3 3 0 1 1 18 9Z',
 download:'M12 3V15 M7 10 12 15 17 10 M4 15V20H20V15',plus:'M5 12H19M12 5V19',
 scan:'M3 8V3H8M16 3H21V8M3 16V21H8M16 21H21V16M3 12H21',
 search:'M17 10A7 7 0 1 1 3 10A7 7 0 1 1 17 10M15 15L21 21',sort:'M6 3V21L2 17M6 21L10 17 M12 5H22M12 10H19M12 15H16',
 reset:'M3 4V10H9 M3 10A9 9 0 1 1 5 18',tag:'M3 3H12L22 13L13 22L3 12Z M7 7H8V8H7Z',
 close:'M6 6 18 18M6 18 18 6',left:'M15 5 8 12 15 19',right:'M9 5 16 12 9 19',check:'M4 12 10 18 20 6',
 file:'M5 3H14L19 8V21H5Z M14 3V8H19 M9 12H15M9 16H15',go:'M5 19 19 5 M6 5H19V18'
};
function el(name,cls='',text=''){
 const node=document.createElement(name);node.className=cls;node.textContent=text;return node;
}
function icon(name){
 const i=el('i');i.setAttribute('aria-hidden','true');
 i.innerHTML='<svg viewBox="0 0 24 24"><path d="'+icons[name]+'"/></svg>';return i;
}
function label(node,s){node.title=s;node.setAttribute('aria-label',s);return node}
function button(cls,s,fn){const btn=el('button',cls,s);btn.onclick=fn;return btn}
function pressed(node,active){node.setAttribute('aria-pressed',String(active))}
function checked(box,n,total){
 box.disabled=!total;box.checked=n>0 && n===total;box.indeterminate=n>0 && n<total;
}
function paintAtlas(){
 let seed=38;
 function rnd(){seed=(seed*16807)%2147483647;return seed/2147483647}
 let sky='<svg viewBox="0 0 290 142" fill="none" aria-hidden="true">';
 sky+='<g stroke="#76beff" stroke-width=".6" opacity=".28" transform="rotate(-23 151 85)">';
 for(let n=0;n<5;n++)sky+='<ellipse cx="150" cy="86" rx="'+(95+28*n)+'" ry="'+(25+n*18)+'"/>';
 sky+='<path d="M-20 86H310M150 -25V184M76 -30L225 200M228 -40L76 190" stroke-dasharray="2 4"/></g>';
 for(let i=0;i<117;i++)sky+='<circle fill="#c0dfff" opacity="'+(.25+rnd()*.68)+'" cx="'+rnd()*290+'" cy="'+rnd()*142+'" r="'+(.3+rnd()*.87)+'"/>';
 sky+='<path d="M21 102 64 66 106 80 139 35 185 56 230 24 271 45 M106 80 174 111 185 56 223 89 271 45" stroke="#77e2c7" opacity=".72"/>';
 for(const [x,y,d] of [[21,102,2],[64,66,5],[106,80,3],[139,35,2],[185,56,8],[230,24,3],[271,45,2],[174,111,2],[223,89,3]]){
   sky+='<g transform="translate('+x+' '+y+')"><circle r="'+d*2.8+'" stroke="#91fcde" opacity=".23"/><circle r="'+d*1.65+'" fill="#77f4d0" opacity=".15"/><path transform="scale('+d+')" d="M0 -2Q.16 -.19 1.5 0 Q.14 .18 0 2Q-.16 .15 -1.5 0Q-.14 -.18 0 -2" fill="#c1ffee"/></g>';
 }
 $('atlas').innerHTML=sky+'</svg>';
}
function samples(){
 return [
 ['northpine','atlas-kit','Research','Python','Maps'],
 ['luma-labs','prism-ui','Design','TypeScript'],
 ['tidefield','coastline','Maps','Data','Research'],
 ['blueoak','branch-cli','Tools','Python'],
 ['orbitdesk','night-sky','Research','Data','Python'],
 ['mossframe','sprout-icons','Design','Tools'],
 ['lakehouse','signal-flow','Data','TypeScript','Research'],
 ['inkstone','field-notes'],
 ['northpine','trail-marker','Maps','TypeScript'],
 ['blueoak','drift-log','Python','Data'],
 ['lakehouse','ripple-db','Data','Tools'],
 ['inkstone','quartz']
 ].map(([o,r,...tags])=>({url:'https://github.com/'+o+'/'+r,tags}));
}
const extension=location.protocol==='chrome-extension:';
const langKey='phacelia.language', dataKey='phacelia.library.v1';
let lang='en', warning='', lastSaved=null, personal=[], example=samples();
try {
 lang=localStorage.getItem(langKey)==='zh-CN'?'zh-CN':'en';
 lastSaved=localStorage.getItem(dataKey);
 if(lastSaved!==null){
   try{if(!lastSaved.trim().startsWith('{'))throw Error();personal=C.parse(lastSaved).items}
   catch{warning='damaged'}
 }
} catch{warning='memory'}
let demo=lastSaved===null, active=[], mode='all', untagged=false, page=0;
let selection=new Set(), undo=null, note=null, filtered=[], slice=[], tagMap=new Map();
let candidates=null, issue='', editError='', targets=new Set(), loadId=0;
let originFocus, choices=[], choice=0;
const t=(key,...args)=>words[lang][key].replace(/\{(\d+)\}/g,(_,i)=>args[i]);
const source=()=>demo?example:personal;
const short=url=>url.slice('https://github.com/'.length);
const byName=(a,b)=>a.localeCompare(b,'en',{numeric:true});
function persist(){
 if(warning)return;
 try{
   if(localStorage.getItem(dataKey)!==lastSaved){warning='conflict';return}
   const raw=C.encode(personal);localStorage.setItem(dataKey,raw);lastSaved=raw;
 }catch{warning='memory'}
}
function markWarning(){
 $('warning').hidden=!warning;
 $('warning').textContent=warning?'!  '+t(warning):'';
}
function hideNotice(){note=null;$('notice').hidden=true}
function report(key,...params){
 note=[key,...params];$('notice').hidden=false;$('message').textContent=t(...note);
 $('undo').hidden=!undo || undo.sample!==demo;
}
function reset(){
 active=[];untagged=false;mode='all';page=0;selection.clear();
 $('query').value='';$('tagFind').value='';$('sort').value='index';
}
function switchView(sample){
 demo=sample;reset();undo=null;hideNotice();render();
}
function commit(next,isMerge=false){
 const base=isMerge?personal:source();
 const known=new Map(base.map(r=>[r.url,r.tags]));
 const changes=next.filter(r=>known.has(r.url)&&JSON.stringify(known.get(r.url))!==JSON.stringify(r.tags)).length;
 const delta=next.length-base.length;
 if(isMerge){
   // An unchanged import can still switch libraries. Never carry sample history across.
   if(demo)undo=null;
   demo=false;reset();
 }
 if(!changes&&!delta){render();report('unchanged');return}
 undo={sample:demo,items:base};
 if(demo)example=next;else{personal=next;persist()}
 selection.clear();render();
 if(isMerge)report('merged',delta,changes);else report('changed',changes+Math.abs(delta));
}
function toggleTag(tag){
 untagged=false;active=active.includes(tag)?active.filter(v=>v!==tag):[...active,tag];
 refilter();
}
function refilter(){selection.clear();page=0;render()}
function countTags(){
 tagMap=new Map();
 source().forEach(r=>r.tags.forEach(tag=>tagMap.set(tag,1+(tagMap.get(tag)||0))));
 active=active.filter(tag=>tagMap.has(tag));
}
function tagsSorted(){
 return [...tagMap.keys()].sort((a,b)=>tagMap.get(b)-tagMap.get(a)||byName(a,b));
}
function tone(s){return 'tone'+([...s].reduce((x,c)=>(x*31+c.codePointAt(0))%65521,0)%5)}
function drawFacets(){
 const root=$('facets'), focused=document.activeElement?.dataset.tag;
 root.replaceChildren();
 const tags=tagsSorted().filter(k=>k.toLowerCase().includes($('tagFind').value.toLowerCase()));
 for(const tag of tags.slice(0,150)){
   const btn=button('facet','',()=>toggleTag(tag));btn.dataset.tag=tag;
   btn.append(icon(active.includes(tag)?'check':'tag'),el('span','',tag),el('b','',tagMap.get(tag)));
   pressed(btn,active.includes(tag));root.append(btn);
   if(focused===tag)btn.focus({preventScroll:true});
 }
 if(!tags.length)root.append(el('p','',t(tagMap.size?'noMatches':'tagEmpty')));
 if(tags.length>150)root.append(el('p','',t('findTags')));
}
function drawSelection(){
 $('context').hidden=!active.length&&!untagged&&!selection.size;
 $('selection').hidden=!selection.size;
 $('selected').textContent=t('selected',selection.size);
 $('filters').replaceChildren();
 function chip(tag,fn){
   const b=button('chip',tag,fn);b.append(icon('close'));label(b,t('removeFilter',tag));$('filters').append(b);
 }
 if(untagged)chip(t('untagged'),()=>{untagged=false;refilter()});
 active.forEach(tag=>chip(tag,()=>toggleTag(tag)));
 const boxes=[...$('rows').querySelectorAll('input')];
 for(const box of boxes){
  box.checked=selection.has(box.value);box.parentNode.classList.toggle('chosen',box.checked);
 }
 checked($('selectPage'),boxes.filter(b=>b.checked).length,boxes.length);
}
function drawList(){
 filtered=C.filter(source(),active,mode,$('query').value,untagged);
 const sort=$('sort').value;
 if(sort==='name')filtered.sort((a,b)=>byName(a.url.split('/').pop(),b.url.split('/').pop()));
 if(sort==='count')filtered.sort((a,b)=>b.tags.length-a.tags.length);
 const pages=Math.max(1,Math.ceil(filtered.length/9));
 page=Math.min(page,pages-1);const start=page*9;
 slice=filtered.slice(start,start+9);
 $('rows').replaceChildren();
 for(const {url,tags} of slice){
   const name=short(url),[owner,project]=name.split('/');
   const row=el('div','repo');
   const box=label(el('input'),t('select',name));box.type='checkbox';box.value=url;
   box.onchange=()=>{if(box.checked)selection.add(url);else selection.delete(url);drawSelection()};
   const title=el('div','name');
   const emblem=el('span','emblem '+tone(owner),owner[0].toUpperCase());emblem.setAttribute('aria-hidden','true');
   const link=el(demo?'span':'a','path');
   link.append(el('span','',owner),el('span','slash','/'),el('strong','',project));
   if(!demo){link.href=url;link.target='_blank';link.rel='noopener noreferrer';label(link,t('open',name));link.append(icon('go'))}
   title.append(emblem,link);
   const holder=el('div','labels');
   if(!tags.length)holder.append(el('span','muted',t('untagged')));
   for(const tag of tags){
     const tagBtn=button('pill '+tone(tag),tag,()=>toggleTag(tag));pressed(tagBtn,active.includes(tag));holder.append(tagBtn);
   }
   const edit=label(button('edit','',()=>openEditor([url])),t('editRow',name));edit.append(icon('tag'));
   row.append(box,title,holder,edit);$('rows').append(row);
 }
 const empty=!source().length;
 $('blank').hidden=!!filtered.length;
 $('blankTitle').textContent=t(empty?'blankTitle':'noMatches');
 $('blankHint').textContent=t(empty?'blankHint':'refine');
 $('restart').textContent=t(empty?(demo?'resetSample':'add'):'clear');
 $('results').textContent=t('results',filtered.length?start+1:0,start+slice.length,filtered.length);
 $('page').textContent=(page+1)+' / '+pages;
 $('next').disabled=page>=pages-1;$('prev').disabled=!page;
 $('export').disabled=empty;
 drawSelection();
}
function render(){
 markWarning();countTags();
 $('where').textContent=t(demo?'demo':'mine');
 $('hint').textContent=t(demo?'demoHint':'mineHint');
 $('demoCount').textContent=example.length;$('mineCount').textContent=personal.length;
 $('emptyCount').textContent=source().filter(r=>!r.tags.length).length;
 pressed($('mine'),!demo);pressed($('demo'),demo);pressed($('emptyTags'),untagged);
 pressed($('all'),mode==='all');pressed($('any'),mode==='any');
 $('tagCount').textContent=tagMap.size;
 $('tagFind').hidden=tagMap.size<=10;
 if($('tagFind').hidden)$('tagFind').value='';
 drawFacets();drawList();
 if(note)report(...note);
}

// Runs in the isolated world of the explicitly granted tab, without a network request.
function visibleLinks(){
 if(!/^https?:$/.test(location.protocol))return null;
 const results=new Set();
 const root=location.hostname==='github.com'?(document.querySelector('main')||document):document;
 const stars=location.hostname==='github.com' && (/^\/stars(?:\/|$)/.test(location.pathname)||new URLSearchParams(location.search).get('tab')==='stars');
 const headers=stars?root.querySelectorAll('h3 a[href],h2 a[href],[itemprop="name codeRepository"] a[href]'):[];
 const pattern=/^https:\/\/github\.com\/[a-z0-9-]{1,39}\/[\w.-]{1,104}\/?$/i;
 function read(links){
   for(const link of links){
     if(results.size>2000)break;
     const url=link.href;
     if(typeof url!=='string')continue;
     const path=url.split(/[?#]/,1)[0];
     if(!pattern.test(path)||link.closest('[hidden],[inert],[aria-hidden="true"],nav,footer'))continue;
     if(!link.checkVisibility({opacityProperty:true,visibilityProperty:true,checkOpacity:true,checkVisibilityCSS:true}))continue;
     const rect=link.getBoundingClientRect();
     if(rect.width<1||rect.height<1||rect.right<=0||rect.bottom+scrollY<=0)continue;
     results.add(path);
   }
 }
 read(headers);
 if(!results.size)read(root.querySelectorAll('a[href]'));
 return [...results];
}
function drawReview(){
 $('problem').textContent=issue?t(issue):'';
 $('review').hidden=!candidates;
 const list=candidates?.items||[],n=list.filter(x=>x.picked).length;
 $('commit').disabled=!n;$('commit').textContent=t('commit',n);
 $('choose').disabled=$('preview').disabled=issue==='reading';
 checked($('pickAll'),n,list.length);
 if(!candidates)return;
 const bad=candidates.bad;
 $('summary').textContent=t('review',list.length,candidates.duplicates,list.filter(x=>x.saved).length)+
   (bad.length?' · '+t('skipped',bad.slice(0,12).join(', ')+(bad.length>12?'…':'')):'');
}
function review(){
 $('candidates').replaceChildren();
 if(candidates)for(const item of candidates.items){
   const row=el('label','checkline'),box=el('input');box.type='checkbox';box.checked=item.picked;
   box.onchange=()=>{item.picked=box.checked;drawReview()};
   row.append(box,el('span','',short(item.url)));
   if(item.tags.length)row.append(el('small','',item.tags.join(' · ')));
   if(item.saved)row.append(el('b','',t('saved')));
   $('candidates').append(row);
 }
 drawReview();
}
function reviewInput(pageRead=false){
 candidates=null;issue='';
 try{
   const parsed=C.parse($('input').value);
   if(!parsed.items.length)issue=pageRead?'noPage':'empty';
   else{
     const saved=new Set(personal.map(r=>r.url.toLowerCase()));
     for(const item of parsed.items){item.picked=true;item.saved=saved.has(item.url.toLowerCase())}
     candidates=parsed;
   }
 }catch(err){issue=err.message}
 review();
}
function openImporter(){
 ++loadId;candidates=null;issue='';$('input').value='';$('file').value='';
 review();$('importer').showModal();$('input').focus();
}
async function loadText(fromPage,file){
 const id=++loadId;
 candidates=null;issue='reading';review();
 try{
   let text;
   if(fromPage){
     const from=new URLSearchParams(location.search).get('from');
     if(!from||!/^\d+$/.test(from))throw Error();
     const [result]=await chrome.scripting.executeScript({target:{tabId:Number(from)},func:visibleLinks});
     if(!Array.isArray(result?.result))throw Error();
     text=result.result.filter(x=>C.clean(x)).join('\n');
   }else{
     if(file.size>C.MAX)throw Error('tooLarge');
     text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
   }
   if(id!==loadId)return;
   $('input').value=text;reviewInput(fromPage);
 }catch(err){
   if(id!==loadId)return;
   issue=fromPage?'restricted':err.message==='tooLarge'?'tooLarge':'fileError';review();
 }
}
function exportInfo(){
 $('exportHint').textContent=t(demo?'sampleBackup':'backup');
 const opts=$('scope').options;
 [source(),filtered,[...selection]].forEach((arr,i)=>{
   opts[i].textContent=t(['full','filtered','picked'][i],arr.length);opts[i].disabled=!arr.length;
 });
}
function download(){
 const rows=$('scope').value==='all'?source():$('scope').value==='filtered'?filtered:source().filter(r=>selection.has(r.url));
 const json=$('format').value==='json';
 const data=json?C.encode(rows):rows.map(r=>r.url).join('\n')+'\n';
 const url=URL.createObjectURL(new Blob([data],{type:json?'application/json':'text/plain;charset=utf-8'}));
 const a=el('a');a.href=url;a.download='LXStarPhacelia'+(demo?'-sample':'')+(json?'.json':'.txt');
 a.click();setTimeout(()=>URL.revokeObjectURL(url),20000);$('downloader').close();
}
function tagInput(){return $('tags').value.split(/[,，]/).map(v=>v.trim()).filter(Boolean)}
function editInfo(){
 const op=$('operation').value;
 $('editCount').textContent=t(demo?'sampleEdit':'mineEdit',targets.size)+(targets.size===1?' · '+short([...targets][0]):'');
 $('tagFields').hidden=op==='delete';$('confirm').hidden=op!=='delete';
 $('editProblem').textContent=editError?t(editError):'';
 $('apply').textContent=t(op==='delete'?'delete':'apply');
 const suggestions=$('suggestions');suggestions.replaceChildren();
 const picked=new Set(source().filter(r=>targets.has(r.url)).flatMap(r=>r.tags));
 const ordered=[...picked].sort(byName);
 if(op==='add')ordered.push(...tagsSorted().filter(s=>!picked.has(s)));
 for(const tag of ordered.slice(0,150)){
   const b=button('pill '+tone(tag),tag,()=>{
    const arr=tagInput();
    $('tags').value=(arr.includes(tag)?arr.filter(v=>v!==tag):[...arr,tag]).join(', ');
    pressed(b,tagInput().includes(tag));$('tags').focus();
   });
   pressed(b,tagInput().includes(tag));suggestions.append(b);
 }
}
function openEditor(items){
 targets=new Set(items);editError='';$('tags').value='';$('operation').value='add';
 editInfo();$('editor').showModal();$('tags').focus();
}
function apply(){
 try{
  const result=C.change(source(),targets,$('operation').value,$('operation').value==='delete'?[]:tagInput());
  $('editor').close();commit(result);
 }catch(err){editError=err.message;editInfo()}
}
function setLang(value,save=false){
 lang=value==='zh-CN'?'zh-CN':'en';
 if(save){try{localStorage.setItem(langKey,lang)}catch{warning=warning||'memory'}}
 document.documentElement.lang=lang;
 for(const n of document.querySelectorAll('[data-t]'))n.textContent=t(n.dataset.t);
 for(const n of document.querySelectorAll('[data-label]'))label(n,t(n.dataset.label));
 for(const n of document.querySelectorAll('[data-ph]'))n.placeholder=t(n.dataset.ph);
 for(const n of document.querySelectorAll('[data-lang]'))pressed(n,lang===n.dataset.lang);
 render();review();exportInfo();editInfo();if($('palette').open)match();
}
function match(){
 const q=$('command').value.trim().toLowerCase();
 const options={query:'search',add:'add',scan:'scan',export:'export',mine:'mine',demo:'demo',all:'all',any:'any',emptyTags:'untagged',batch:'batch',clear:'clear',help:'help'};
 choices=Object.entries(options).filter(([id,key])=>!$(id).disabled&&$(id).getClientRects().length&&t(key).toLowerCase().includes(q));
 choice=0;$('matches').replaceChildren();
 for(const [id,key] of choices){
   const btn=button('',t(key),()=>jump(id));$('matches').append(btn);
 }
 if(!choices.length)$('matches').append(el('p','',t('noMatches')));
 highlight();
}
function highlight(){
 [...$('matches').children].forEach((n,i)=>n.classList.toggle('highlight',i===choice));
 $('matches').children[choice]?.scrollIntoView({block:'nearest'});
}
function jump(id){$('palette').close();$(id).focus()}
function palette(){
 originFocus=document.activeElement;$('command').value='';$('palette').showModal();match();$('command').focus();
}
for(const i of document.querySelectorAll('[data-i]'))i.replaceWith(icon(i.dataset.i));
for(const cap of document.querySelectorAll('.cap'))cap.append(document.querySelector('.language').cloneNode(true));
document.querySelectorAll('.cap [id]').forEach(n=>n.removeAttribute('id'));
for(const b of document.querySelectorAll('[data-lang]'))b.onclick=()=>setLang(b.dataset.lang,true);
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close();
$('scan').hidden=!extension;$('extensionHelp').hidden=!extension;
if(extension)$('add').classList.remove('primary');
$('mine').onclick=()=>switchView(false);$('demo').onclick=()=>switchView(true);
$('emptyTags').onclick=()=>{untagged=!untagged;active=[];refilter()};
for(const m of ['all','any'])$(m).onclick=()=>{mode=m;refilter()};
$('query').oninput=refilter;$('tagFind').oninput=drawFacets;
$('sort').onchange=()=>{page=0;drawList()};
$('clear').onclick=()=>{reset();render()};
$('restart').onclick=()=>{
 if(source().length)$('clear').click();
 else if(!demo)openImporter();
 else{example=samples();switchView(true)}
};
$('selectPage').onchange=()=>{
 for(const row of slice){if($('selectPage').checked)selection.add(row.url);else selection.delete(row.url)}
 drawSelection();
};
$('deselect').onclick=()=>{selection.clear();drawSelection()};
$('batch').onclick=()=>openEditor(selection);
$('operation').onchange=()=>{editError='';$('tags').value='';editInfo()};
$('tags').oninput=()=>{editError='';editInfo()};
$('tags').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)apply()};
$('apply').onclick=apply;
$('undo').onclick=()=>{
 if(!undo || undo.sample!==demo)return;
 if(demo)example=undo.items;else{personal=undo.items;persist()}
 undo=null;reset();render();report('restored');
};
$('dismiss').onclick=hideNotice;
$('next').onclick=()=>{page++;drawList()};$('prev').onclick=()=>{page--;drawList()};
$('add').onclick=openImporter;$('scan').onclick=()=>{openImporter();loadText(true)};
$('choose').onclick=()=>$('file').click();
$('file').onchange=()=>{const f=$('file').files[0];if(f)loadText(false,f);$('file').value=''};
$('input').oninput=()=>{loadId++;candidates=null;issue='';review()};
$('importer').onclose=()=>{loadId++};
$('preview').onclick=()=>reviewInput();
$('pickAll').onchange=()=>{for(const item of candidates.items)item.picked=$('pickAll').checked;review()};
$('commit').onclick=()=>{
 try{
   const next=C.merge(personal,candidates.items.filter(x=>x.picked));
   $('importer').close();commit(next,true);
 }catch(err){issue=err.message;drawReview()}
};
$('export').onclick=()=>{exportInfo();$('scope').value='all';$('format').value='json';$('downloader').showModal()};
$('download').onclick=download;$('help').onclick=()=>$('guide').showModal();
$('commands').onclick=palette;$('command').oninput=match;
$('command').onkeydown=e=>{
 if(!choices.length||e.isComposing)return;
 if(e.key==='Enter'){e.preventDefault();jump(choices[choice][0])}
 if(['ArrowDown','ArrowUp'].includes(e.key)){
   e.preventDefault();choice=(choice+(e.key==='ArrowDown'?1:-1)+choices.length)%choices.length;highlight();
 }
};
$('palette').oncancel=e=>{e.preventDefault();$('palette').close();originFocus?.focus()};
document.addEventListener('keydown',e=>{
 if(e.altKey&&e.code==='Slash'&&!document.querySelector('dialog[open]')){e.preventDefault();palette()}
});
window.addEventListener('storage',e=>{
 if(e.key===langKey)setLang(e.newValue);
 if(e.key===dataKey && e.newValue!==lastSaved){warning='conflict';markWarning()}
});
paintAtlas();setLang(lang);
})();
