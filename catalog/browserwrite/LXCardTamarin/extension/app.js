'use strict';
const $=id=>document.getElementById(id);
const live=location.protocol==='chrome-extension:';
const bridge=live?liveBridge():null;
const pref='LXCardTamarin.lang';
let lang='en',items=[],index=0,sample=true,loading=false,code='',occupied=false,serial=0;
let labels=[],origin='',targetIndex=-1,fields=['',''],pending='',sent='',phase='';
try {if(localStorage.getItem(pref)==='zh-CN')lang='zh-CN'} catch {}
const t=k=>words[k][lang==='en'?0:1];
const current=()=>items[index];
const icons={
 help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 5 2l-2 2v1m0 3h.01',
 stack:'M3 5h15v12H3zM6 20h15V8M5 14l4-4 3 3 2-2 2 2',
 plus:'M12 4v16M4 12h16', zoom:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6M7 10h6m-3-3v6',
 trash:'M4 6h16M6 6l1 15h10l1-15M10 3h4m-4 7v7m4-7v7',refresh:'M20 10a8 8 0 1 0-1 7M20 4v6h-6',
 copy:'M9 9h11v12H9zM5 15H3V3h11v2',arrow:'M3 12h17m-6-6 6 6-6 6',
 save:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
 close:'M5 5l14 14M19 5 5 19',undo:'M4 10h10a6 6 0 0 1 0 12M10 4l-6 6 6 6'
};
function icon(name){
  const ns='http://www.w3.org/2000/svg',s=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
  s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');p.setAttribute('d',icons[name]);s.append(p);return s;
}
function notice(k=''){
  code=k;$('notice').hidden=!k;$('notice').textContent=k?t(k):'';$('notice').dataset.code=k;
}
function translate(){
  document.documentElement.lang=lang;
  document.title='LXCardTamarin · '+t('title');
  $('en').setAttribute('aria-pressed',lang==='en');$('zh').setAttribute('aria-pressed',lang==='zh-CN');
  for(const e of document.querySelectorAll('[data-t]')) e.textContent=t(e.dataset.t);
  for(const e of document.querySelectorAll('[data-label]')){
    e.title=t(e.dataset.label);e.setAttribute('aria-label',e.title);
  }
  $('privacy').textContent=t(live?'livePrivacy':'privacy');
  for(const e of document.querySelectorAll('[data-icon]')) {
    e.querySelector('svg')?.remove();e.prepend(icon(e.dataset.icon));
  }
  $('introHelp').textContent=t(live?'start':'intro');
  $('steps').replaceChildren(...['stack','copy','arrow'].map((name,i)=>{
    const row=document.createElement('div');row.append(icon(name),t((live?'use':'install')+(i+1)));return row;
  }));
  $('draft').placeholder=t('placeholder');$('confirmTitle').textContent=t('clearTitle');
  $('refresh').hidden=!live;$('practice').hidden=live;
  notice(code);options();show();
}
for(const id of ['en','zh']) $(id).onclick=()=>{
  lang=id==='en'?'en':'zh-CN';try{localStorage.setItem(pref,lang)}catch{}
  translate();
};
function update(){
  const i=current(), ready=i?.approved&&!loading;
  $('review').checked=Boolean(i?.approved);$('review').disabled=loading||!i?.draft.trim();
  $('draft').disabled=!i||loading;
  $('count').textContent=(i?.draft.length||0)+' / 4096';
  $('status').textContent=i?t(i.approved?'checked':'unchecked'):'';
  $('status').dataset.ok=!!i?.approved;
  $('copy').disabled=!ready;
  $('preview').disabled=!ready||targetIndex<0||$('target').dataset.ready!=='yes';
  const n=Card.pairs(items).length;
  $('total').textContent=t('total').replace('{n}',n).replace('{all}',items.length);
  $('export').disabled=!n||loading;
  $('reset').disabled=!i||loading;
  $('open').disabled=$('samples').disabled=$('try').disabled=loading;
  $('zoom').disabled=!i||loading;
  $('source').disabled=loading||!i?.sources.length;
  for(const [k,b] of [...$('strip').children].entries()){
    b.disabled=loading;b.setAttribute('aria-pressed',index===k);
    b.lastChild.textContent=String(k+1).padStart(2,'0')+(items[k].approved?' ✓':'');
    b.title=items[k].name+' · '+t(items[k].approved?'checked':'unchecked');b.setAttribute('aria-label',b.title);
  }
}
function show(){
  const i=current();
  $('empty').hidden=!!i;$('photo').hidden=!i;
  if(i)$('photo').src=i.image;else $('photo').removeAttribute('src');
  $('photo').alt=i?.name||'';$('file').textContent=i?.name||'—';$('file').title=i?.name||'';
  $('type').textContent=t(sample?'type':'local');$('type').hidden=!i;
  $('frame').textContent=(i?index+1:0)+' / '+items.length;
  const opts=i?.sources.map((s,j)=>new Option(s.tag,String(j)))||[];
  $('source').replaceChildren(...(opts.length?opts:[new Option(t('none'))]));
  $('source').selectedIndex=i?.choice||0;
  $('original').textContent=i?(i.sources[i.choice]?.text||t('missing')):'—';
  if($('draft').value!==(i?.draft||''))$('draft').value=i?.draft||'';
  update();
}
function clearFeedback(){
  if(['copied','copyFail','exported'].includes(code))notice();
}
function strip(){
  $('strip').replaceChildren(...items.map((item,j)=>{
    const b=document.createElement('button'),image=new Image();
    image.src=item.image; image.alt='';b.append(image,document.createElement('span'));
    b.onclick=()=>{index=j;clearFeedback();show();b.scrollIntoView({block:'nearest',inline:'nearest'})};return b;
  }));
}
function options(){
  const e=$('target');
  $('dest').textContent=live?t('live')+(origin?' · '+origin:''):t('practiceTarget');
  if(!live)labels=[t('photoField'),t('postField')];
  e.replaceChildren(new Option(t('choose'),''),...labels.map((s,j)=>new Option((j+1)+' · '+(s||t('plain')),String(j))));
  e.selectedIndex=targetIndex+1;e.disabled=!labels.length;
}
function unselect(){
  serial++;targetIndex=-1;$('target').selectedIndex=0;$('target').dataset.ready='no';update();
}
async function scan(){
  if(!live)return;
  unselect();labels=[];origin='';options();$('refresh').disabled=true;
  const result=await bridge('scan');$('refresh').disabled=false;
  if(result.error){notice(result.error);return}
  labels=result.labels;origin=result.origin;options();
  notice(labels.length?'':'noFields');
}
$('refresh').onclick=scan;
$('target').onchange=async()=>{
  const j=$('target').selectedIndex-1,seq=++serial;
  targetIndex=j;$('target').dataset.ready='no';update();if(j<0)return;
  const res=live?await bridge('select',j):{occupied:!!fields[j]};
  if(seq!==serial)return;
  if(res.error){unselect();return notice(res.error)}
  occupied=res.occupied;$('target').dataset.ready='yes';notice();update();
};
async function acceptReset(){
  if(!items.length || (sample&&!items.some(i=>i.edited)))return true;
  return new Promise(resolve=>{
    $('confirm').returnValue='';
    $('confirm').onclose=()=>resolve($('confirm').returnValue==='discard');
    $('confirm').showModal();
  });
}
$('keep').onclick=()=>$('confirm').close();
$('discard').onclick=()=>$('confirm').close('discard');
$('reset').onclick=async()=>{
  if(!await acceptReset())return;
  items=[];sample=false;index=0;strip();unselect();show();notice();$('open').focus();
};
async function readPhoto(file){
  if(file.size>32*1024*1024)throw Error('invalid');
  const raw=new Uint8Array(await file.slice(0,Card.maxHeader).arrayBuffer());
  const {sources,spans,width,height}=Card.inspect(raw);
  if(!width||!height)throw Error('invalid');
  const pixels=new Blob(spans.map(([a,b])=>file.slice(a,b)),{type:'image/jpeg'});
  const scale=Math.min(1,1500/Math.max(width,height));
  const bmp=await createImageBitmap(pixels,{resizeWidth:Math.max(1,Math.round(width*scale)),resizeHeight:Math.max(1,Math.round(height*scale))});
  const canvas=document.createElement('canvas');
  canvas.width=bmp.width;canvas.height=bmp.height;canvas.getContext('2d').drawImage(bmp,0,0);bmp.close();
  return {name:file.name,image:canvas.toDataURL('image/jpeg',.91),sources,choice:0,draft:sources[0]?.text.replace(/\r\n?/g,'\n')||'',approved:false};
}
async function load(files,isSample=false){
  if(loading)return;
  const replace=sample||isSample;
  if((replace?0:items.length)+(isSample?4:files.length)>24)return notice('many');
  loading=true;notice('busy');update();
  const next=[];let failed=false;
  try{
    await new Promise(resolve=>setTimeout(resolve,0));
    for(let j=0;j<(isSample?4:files.length);j++){
      try{next.push(await readPhoto(isSample?printStudy(j):files[j]))}
      catch{failed=true}
    }
    if(next.length && (!replace||await acceptReset())){
      index=replace?0:items.length;items=replace?next:items.concat(next);
      sample=isSample;strip();unselect();
    }
  } finally {
    loading=false;show();notice(failed?'invalid':'');
    const thumb=$('strip').children[index];
    if(thumb) $('strip').scrollLeft+=thumb.getBoundingClientRect().left-$('strip').getBoundingClientRect().left-4;
  }
}
$('open').onclick=()=>$('files').click();
$('files').onchange=()=>{const list=Array.from($('files').files);$('files').value='';if(list.length)load(list)};
$('samples').onclick=$('try').onclick=()=>load([],true);
$('source').onchange=()=>{
  const i=current(),j=$('source').selectedIndex;
  if(i.edited&&i.draft!==i.sources[j].text&&!confirm(lang==='en'?'Replace your edited draft with this caption?':'用这条原文替换编辑过的草稿？')){
    $('source').selectedIndex=i.choice;return;
  }
  i.choice=j;i.draft=i.sources[j].text.replace(/\r\n?/g,'\n');i.edited=false;i.approved=false;clearFeedback();show();
};
$('draft').oninput=()=>{
  const i=current();i.draft=$('draft').value;i.edited=true;i.approved=false;clearFeedback();update();
};
$('review').onchange=()=>{current().approved=$('review').checked;update()};
$('copy').onclick=async()=>{
  if(!current()?.approved)return;
  try{await navigator.clipboard.writeText(current().draft);notice('copied')}catch{notice('copyFail');$('draft').select()}
};
$('export').onclick=()=>{
  const rows=Card.pairs(items);if(!rows.length)return;
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(rows,null,2)+'\n'],{type:'application/json'}));
  a.download='LXCardTamarin'+(sample?'-sample':'')+'-alt.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  notice('exported');
};
$('zoom').onclick=()=>{
  $('caption').textContent=current().name;$('full').src=current().image;$('full').alt=current().name;$('large').showModal();
};
$('guide').onclick=()=>$('help').showModal();
$('closeHelp').onclick=()=>$('help').close();
$('closeLarge').onclick=()=>$('large').close();
// Dismiss synchronously. A delayed close event could clear the next selection.
function leavePreview(event){
  event.preventDefault();
  if($('apply').disabled||$('undo').disabled)return;
  if(live)unselect();else fields[targetIndex]=$('field').value;
  $('transfer').close();
  if(live)$('target').focus();
}
$('closePreview').onclick=$('back').onclick=$('transfer').oncancel=leavePreview;
function result(k){
  phase=k;
  $('outcome').textContent=t(k);$('outcome').dataset.code=k;
  $('heading').textContent=t(k==='filled'?'success':k==='undone'?'done':live?'real':'dry');
  $('newLabel').textContent=t(k==='filled'?'inserted':'after');
  $('undo').hidden=k!=='filled';$('apply').hidden=!['replace','blank'].includes(k);
}
$('preview').onclick=()=>{
  if(!current().approved||targetIndex<0||$('target').dataset.ready!=='yes')return;
  sent=current().draft;
  $('location').textContent=(live?origin:t('practice'))+'  /  '+$('target').selectedOptions[0].text;
  if(!live){
    $('fieldLabel').textContent=labels[targetIndex];pending=fields[targetIndex];
    $('field').value=pending;occupied=!!pending;
  }
  $('after').textContent=sent;result(occupied?'replace':'blank');$('transfer').showModal();
};
async function transfer(undo){
  if(undo?phase!=='filled':!['replace','blank'].includes(phase)||!current()?.approved||sent!==current().draft)return;
  const btn=$(undo?'undo':'apply');btn.disabled=true;
  let err;
  if(live)err=(await bridge(undo?'undo':'fill',undo?null:sent)).error;
  else if($('field').value!==(undo?sent:pending))err='changed';
  else $('field').value=undo?pending:sent;
  btn.disabled=false;result(err||(undo?'undone':'filled'));
  $(err||undo?'back':'undo').focus();
}
$('apply').onclick=()=>transfer(false);$('undo').onclick=()=>transfer(true);
async function init(){
  translate();await load([],true);await scan();
}
init();
