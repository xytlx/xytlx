'use strict';
const $=s=>document.getElementById(s);
const icons={
 pairs:'M3 5h6v5H3zM15 5h6v5h-6zM3 14h6v5H3zM15 14h6v5h-6zM9 7.5h6M9 16.5h6',
 lines:'M5 4h14v16H5zM8.5 8h7M8.5 12h7M8.5 16h4',
 code:'M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 4.7 2.5Q12 12.5 12 14M12 17h.01',
 flask:'M9 3h6M10 3v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3M8 14h8',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 upload:'M12 15V3M7 8l5-5 5 5M4 15v5h16v-5',
 search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0M16 16l5 5',
 out:'M4 17v-5q0-5 5-5h11M15 2l5 5-5 5',
 in:'M20 7v5q0 5-5 5H4M9 12l-5 5 5 5',
 terminal:'M5 6l6 6-6 6m7 0h7',
 receipt:'M5 3h10l4 4v14H5zM14 3v5h5M9 12h6M9 16h4',
 check:'M5 12l4 4L19 6',warn:'M12 6v7m0 5h.01',
 alert:'M12 3L2 21h20zM12 9v5m0 3h.01',
 up:'M6 15l6-6 6 6',down:'M6 9l6 6 6-6',left:'M20 12H4m6-6-6 6 6 6',
 x:'M6 6l12 12M6 18L18 6',folder:'M3 6h7l2 2h9v12H3zM3 11h18',
 shield:'M12 2l8 3v7q0 6-8 10-8-4-8-10V5zM8 12l3 3 5-6',
 braces:'M9 3Q6 3 6 6v3q0 3-3 3 3 0 3 3v3q0 3 3 3M15 3q3 0 3 3v3q0 3 3 3-3 0-3 3v3q0 3-3 3',
 link:'M10 14a4 4 0 0 1 0-6l4-4a4 4 0 0 1 6 6l-2 2M14 10a4 4 0 0 1 0 6l-4 4a4 4 0 0 1-6-6l2-2'
};
function node(tag,cls='',text) {
  const el=document.createElement(tag);
  if(cls) el.className=cls;
  if(text!==undefined) el.textContent=text;
  return el;
}
function icon(key) {
  const el=node('i');
  el.setAttribute('aria-hidden','true');
  el.innerHTML='<svg viewBox="0 0 24 24"><path d="'+icons[key]+'"/></svg>';
  return el;
}
document.querySelectorAll('[data-i]').forEach(el=>el.replaceWith(icon(el.dataset.i)));
const key='LXLogDuplex.lang';
let lang='en';
try {if(localStorage.getItem(key)==='zh-CN') lang='zh-CN';} catch {}
const t=k=>words[lang][k];
const json=x=>JSON.stringify(x,null,2);
const sample=(()=>{
  const user=content=>({role:'user',content});
  const ask=(...items)=>({role:'assistant',content:null,tool_calls:items.map(([id,name,args])=>({
    id,type:'function',function:{name,arguments:JSON.stringify(args)}
  }))});
  const result=(tool_call_id,content)=>({role:'tool',tool_call_id,content});
  return {messages:[
    user('Plan a weekend in Lisbon.'),
    ask(['call_01A','get_weather',{city:'Lisbon',date:'2026-05-16',units:'metric'}],
        ['call_01B','search_flights',{from:'Paris',to:'Lisbon',date:'2026-05-16'}],
        ['call_01C','find_hotels',{city:'Lisbon',guests:2,filters:{stars:4}}]),
    {role:'assistant',content:'The forecast looks good. I found three flights.'},
    user('Check local transport and nearby museums.'),
    ask(['call_02A','get_directions',{from:'Airport',to:'Alfama'}],
        ['call_02B','find_museums',{city:'Lisbon',type:'art'}],
        ['call_02C','check_hours',{venue:'Tile Museum'}]),
    user('Save the itinerary and estimate the cost.'),
    ask(['call_03A','save_itinerary',{title:'Lisbon weekend'}],
        ['call_03B','estimate_cost',{currency:'EUR',guests:2}])
  ],events:[
    result('call_01B','3 direct flights found'),result('call_02B','5 museums nearby'),
    result('call_01A','Sunny, 23 °C'),result('call_02A','Metro · 35 min'),
    result('call_02C','Open 10:00–18:00'),result('call_03B','€540 for two'),
    result('call_03A','Saved as trip_128'),result('call_03A','Saved as trip_129'),
    result('call_04Z','Airport pickup confirmed')
  ]};
})();
let report, raw, label, isSample=true, dirty=false, rows=[], visible=[], selected;
let view='desk', filter='all', limit=100, error='', busy='', draftFile='', noticeTimer;
function resolve(ref) {
  const [index,sub]=ref.match(/\d+/g).map(Number);
  const v=(ref.startsWith('events')?report.source.events:report.source.messages)[index];
  return sub===undefined?v:v.tool_calls[sub];
}
function organize() {
  const order=new Map();
  const prompts=new Map();
  let turn=0, seq=0;
  report.source.messages.forEach((m,i)=>{
    if(m?.role==='user') prompts.set(++turn,typeof m.content==='string'?m.content:JSON.stringify(m.content));
    if(Array.isArray(m?.tool_calls)) m.tool_calls.forEach((_,j)=>order.set('messages['+i+'].tool_calls['+j+']',seq++));
  });
  rows=[...report.pairs,...report.unresolved].map(record=>{
    const refs=record.refs||[record.call,record.result];
    const evidence=refs.map(resolve);
    const call=evidence.find(v=>v?.function);
    const result=evidence.find(v=>v?.role==='tool'||v?.type==='tool_result');
    const prompt=prompts.get(record.turn)||'';
    return {...record,refs,evidence,tool:call?.function,reply:result,prompt,
      index:order.get(refs[0])??seq++,search:JSON.stringify(evidence).toLowerCase()};
  }).sort((a,b)=>(a.turn??Infinity)-(b.turn??Infinity)||a.index-b.index);
}
function turnText(turn) {
  if(turn===null) return t('unbound');
  if(turn===0) return t('prelude');
  return t('turn')+' '+String(turn).padStart(2,'0');
}
function displayName(r) {
  return typeof r.tool?.name==='string' && r.tool.name || (r.reply?t('noCall'):t(r.reason));
}
function preview(value) {
  if(typeof value==='string') return value;
  if(Array.isArray(value)) return value.map(x=>x.text).join(' ');
  return JSON.stringify(value);
}
function slot(cls,symbol,head,sub) {
  const el=node('span','slot '+cls);
  const box=node('span');
  box.append(node('strong','',head),node('small','',sub));
  el.append(icon(symbol),box);
  return el;
}
function renderRows() {
  const q=$('search').value.trim().toLowerCase();
  visible=rows.filter(r=>(filter==='all'||(filter==='review')===!!r.reason) &&
    (!q||r.search.includes(q)||r.prompt.toLowerCase().includes(q)||t(r.reason||'matched').toLowerCase().includes(q)));
  if(!visible.includes(selected)) selected=visible[0];
  const list=$('records');
  list.replaceChildren();
  let last;
  if(!visible.length) list.append(node('p','empty',t(rows.length?'noHits':'noData')));
  for(const [i,r] of visible.slice(0,limit).entries()){
    if(last!==r.turn){
      const section=node('div','turn');
      const prompt=node('span','',r.prompt);
      prompt.title=r.prompt;
      section.append(node('strong','',turnText(r.turn)),prompt);
      list.append(section);last=r.turn;
    }
    const row=node('button','pair');
    row.dataset.index=i;
    row.setAttribute('aria-pressed',r===selected);
    const flag=node('span','link'+(r.reason?' warn':''));
    flag.append(icon(r.reason?'warn':'check'));
    const left=slot(r.tool?'':'gap',r.tool?'terminal':'alert',displayName(r),r.id||t('noID'));
    const right=r.reason?slot('gap','alert',t(r.reason),r.refs.at(-1)):
      slot('reply','receipt',preview(r.reply.content),r.result);
    row.append(left,flag,right);
    row.onclick=()=>choose(i,true);
    list.append(row);
  }
  if(visible.length>limit){
    const more=node('button','outline',t('more'));
    more.onclick=()=>{const i=limit;limit+=100;renderRows();list.querySelector('[data-index="'+i+'"]').focus();};
    list.append(more);
  }
  for(const [k,n] of Object.entries({all:rows.length,matched:report.pairs.length,review:report.unresolved.length})){
    $(k).setAttribute('aria-pressed',filter===k);
    $(k).querySelector('b').textContent=n;
  }
  detail();
}
function choose(i,fromRow=false) {
  selected=visible[i];
  if(i>=limit){limit+=100;renderRows();}
  document.querySelectorAll('.pair').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.index)===i));
  detail();
  const pane=document.querySelector('aside');
  pane.scrollTop=0;
  if(innerWidth<=910 && fromRow) pane.scrollIntoView({block:'start'});
  if(innerWidth>910 && !fromRow) document.querySelector('.pair[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
}
function block(cls,symbol,title,value,ref) {
  const heading=node('div','blockHead '+cls);
  heading.append(icon(symbol),node('span','',title));
  const pre=node('pre',cls,value);
  pre.tabIndex=0;
  $('details').append(heading,pre,node('div','ref',ref));
}
function detail() {
  const r=selected, el=$('details'), pos=visible.indexOf(r);
  $('prev').disabled=pos<=0;
  $('next').disabled=!r || pos>=visible.length-1;
  el.replaceChildren();
  if(!r) {el.append(node('p','empty',t('pick')));return;}
  const name=node('div','identity');
  const badge=node('span','badge'+(r.reason?' warn':''));
  badge.append(icon(r.reason?'alert':'check'),node('span','',t(r.reason?'review':'matched')));
  name.append(node('h3','',displayName(r)),badge);
  const meta=node('div','detailMeta');
  const id=node('span','',r.id||t('noID'));id.id='detailId';
  meta.append(id,node('span','','·'),node('span','',turnText(r.turn)));
  el.append(name,meta);
  if(!r.reason){
    let args=r.tool.arguments;
    if(typeof args==='string') args=Duplex.parse(args);
    block('clay','braces',t('parameters'),json(args),r.call);
    const out=r.reply.content;
    block('teal','in',t('output'),typeof out==='string'?out:json(out),r.result);
  } else {
    const a=node('div','advice');
    const fix=({orphan_result:'orphan_result',missing_result:'missing_result',
      ambiguous_turn:'turn',cross_turn:'turn',invalid_turn:'turn',invalid_anchor:'anchor'})[r.reason]||
      (r.reason.startsWith('invalid')?'invalid':'conflict');
    a.append(node('strong','',t(r.reason)),node('p','',t('fix_'+fix)));
    el.append(a);
    const order=r.refs.map((_,i)=>i);
    const compareResults=['conflicting_results','duplicate_result'].includes(r.reason);
    if(compareResults) order.sort((i,j)=>Number(!!r.evidence[i]?.function)-Number(!!r.evidence[j]?.function));
    for(const i of order){
      const v=r.evidence[i];
      const type=v?.function?'call':(v?.role==='tool'||v?.type==='tool_result')?'result':'evidence';
      const body=compareResults && type==='result' && typeof v.content==='string' ? v.content : json(v);
      block(type==='call'?'clay':'teal',type==='call'?'out':'in',t(type),body,r.refs[i]);
    }
  }
  const original=node('button','outline');
  original.append(icon('code'),node('span','',t('view')));
  original.onclick=()=>show('source');
  el.append(original);
}

function show(next) {
  view=next;
  for(const v of ['source','desk','transcript']) $(v).setAttribute('aria-pressed',v===view);
  $('workspace').hidden=view!=='desk';
  $('reader').hidden=view==='desk';
  if(view!=='desk'){
    $('rawTitle').textContent=t(view);
    $('rawNote').textContent=t(view==='source'?'rawText':'newText');
    const text=view==='source'?raw:json(report.messages);
    if($('raw').textContent!==text) $('raw').textContent=text;
  }
}
function status() {
  $('error').hidden=!error;
  $('error').textContent=t(error)||'';
  $('fileStatus').textContent=busy?t(busy):draftFile;
  $('run').disabled=!!busy;
  for(const id of ['choose','chooseExtra','fill','input','extra']) $(id).disabled=!!busy;
}
function notice(k) {
  clearTimeout(noticeTimer);
  $('notice').textContent=t(k);
  noticeTimer=setTimeout(()=>$('notice').textContent='',3000);
}
function render() {
  document.documentElement.lang=lang;
  document.title='LXLogDuplex · '+t('title');
  document.querySelectorAll('[data-t]').forEach(el=>el.textContent=t(el.dataset.t));
  document.querySelectorAll('[data-aria]').forEach(el=>{el.setAttribute('aria-label',t(el.dataset.aria));});
  for(const id of ['en','dialogEn']) $(id).setAttribute('aria-pressed',lang==='en');
  for(const id of ['zh','dialogZh']) $(id).setAttribute('aria-pressed',lang==='zh-CN');
  $('search').placeholder=t('find');
  $('origin').textContent=t(isSample?'example':'local');
  $('filename').textContent=label||t('untitled');
  $('filename').title=$('filename').textContent;
  $('turns').textContent=t('turns')+' · '+report.summary.turns;
  $('notice').textContent='';
  status();renderRows();show(view);
}
function changeLanguage(value) {
  if(value===lang) return;
  lang=value;
  try {localStorage.setItem(key,lang);} catch {}
  const top=scrollY,side=document.querySelector('aside');
  const sy=side.scrollTop;
  render();side.scrollTop=sy;scrollTo(0,top);
}
function load(data,original,filename,sampleMode) {
  const next=Duplex.rebuild(data);
  report=next;raw=original;label=filename;isSample=sampleMode;dirty=!isSample;
  filter='all';view='desk';limit=100;selected=null;
  $('search').value='';
  organize();render();
  document.querySelector('aside').scrollTop=0;
}
function loadSample() {
  if(!dirty || confirm(t('guard'))) load(sample,json(sample),'lisbon-weekend.json',true);
}
for(const id of ['desk','source','transcript']) $(id).onclick=()=>show(id);
$('back').onclick=()=>show('desk');
for(const k of ['all','matched','review']) $(k).onclick=()=>{filter=k;limit=100;selected=null;renderRows();};
$('search').oninput=()=>{limit=100;selected=null;renderRows();};
$('prev').onclick=()=>choose(visible.indexOf(selected)-1);
$('next').onclick=()=>choose(visible.indexOf(selected)+1);
for(const k of ['en','dialogEn']) $(k).onclick=()=>changeLanguage('en');
for(const k of ['zh','dialogZh']) $(k).onclick=()=>changeLanguage('zh-CN');
$('sample').onclick=loadSample;
$('help').onclick=()=>$('guide').showModal();
$('close').onclick=()=>$('guide').close();
$('import').onclick=()=>{status();$('ingest').showModal();$('input').focus();};
$('edit').onclick=()=>{
  if(($('input').value.trim() || $('extra').value.trim()) && !confirm(t('replace'))) return;
  $('input').value=JSON.stringify(report.source);
  $('extra').value='';draftFile='';error='';
  $('import').click();
};
$('cancel').onclick=()=>$('ingest').close();
$('fill').onclick=()=>{
  if(($('input').value||$('extra').value)&&!confirm(t('replace'))) return;
  $('input').value=json(sample);$('extra').value='';draftFile='';error='';status();
};
for(const [button,id,target] of [['choose','file','input'],['chooseExtra','eventFile','extra']]){
  $(button).onclick=()=>$(id).click();
  $(id).onchange=async()=>{
    const file=$(id).files[0];
    if(!file) return;
    $(id).value='';
    if($(target).value.trim() && !confirm(t('replace'))) return;
    busy='reading';error='';status();
    try {
      if(file.size>Duplex.MAX) throw new Error('too_large');
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      $(target).value=text;
      if(target==='input') draftFile=file.name;
    } catch(e) {error=e.message==='too_large'?'too_large':'fileError';}
    finally {busy='';status();}
  };
  $(target).oninput=()=>{if(target==='input')draftFile='';error='';status();};
}
$('run').onclick=async()=>{
  if(dirty && !confirm(t('guard'))) return;
  busy='working';error='';status();
  await new Promise(requestAnimationFrame);
  try {
    const text=$('input').value, extra=$('extra').value;
    if(new TextEncoder().encode(text+extra).length>Duplex.MAX) throw new Error('too_large');
    const input=Duplex.parse(text);
    const data=Array.isArray(input)?{messages:input}:input;
    if(extra.trim()){
      if(!data || typeof data!=='object') throw new Error('bad_shape');
      if('events' in data) throw new Error('twoEvents');
      data.events=Duplex.parse(extra);
    }
    const example=JSON.stringify(data)===JSON.stringify(sample);
    load(data,extra.trim()?text+'\n\n'+extra:text,example?'lisbon-weekend.json':draftFile,example);
    $('ingest').close();
    $('input').value='';$('extra').value='';draftFile='';
    notice('done');
  } catch(e) {error=Object.hasOwn(words.en,e.message)?e.message:'bad_json';}
  finally {busy='';status();}
};
$('export').onclick=()=>{
  const url=URL.createObjectURL(new Blob([json(report)+'\n'],{type:'application/json'}));
  const link=node('a');
  link.href=url;link.download='LXLogDuplex-report.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
  dirty=false;notice('download');
};
window.addEventListener('beforeunload',e=>{
  if(dirty || $('input').value.trim() || $('extra').value.trim()){e.preventDefault();e.returnValue=true;}
});
loadSample();
