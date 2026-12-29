'use strict';
(() => {
const $ = selector => document.querySelector(selector);
const esc = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pref='LXReadlistCorylus.language';
const locale = code => code==='zh-CN' ? code : 'en';
let lang='en';
try {lang=locale(localStorage.getItem(pref))} catch {}
const t=(key,params={})=>messages[lang][key].replace(/\{(\w+)\}/g,(_,name)=>params[name]);
const extension = location.protocol==='chrome-extension:';
const api=extension && globalThis.chrome?.readingList;
const supported=!!(api?.query && api?.addEntry && api?.updateEntry);
const state={
  base:[],incoming:[],baseName:'',incomingName:'',demo:false,native:supported,loaded:false,
  rows:[],chosen:new Set(),failures:new Map(),filter:'all',query:'',status:'either',page:0,
  busy:false,notice:null
};
const glyphs={
  add:'M12 5v14M5 12h14', conflict:'M3 7h17l-4-4M21 17H4l4 4',
  keep:'M6 3h12v18l-6-4-6 4z',same:'m4 12 5 5 11-11',
  all:'M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1M3 19h1',
  file:'M14 3H5v18h14V8l-5-5v6h5M9 13h6m-6 4h4',
  open:'M2 6h7l2 3h10v10H2zM3 6V4h6l2 2h8v3M2 12h19',
  up:'M12 15V3m-5 5 5-5 5 5M4 14v6h16v-6',
  down:'M12 3v12m5-5-5 5-5-5M4 15v5h16v-5',
  read:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0m-13 0 3 3 5-6',
  unread:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 2.8q-1 .4-1 2M12 17v.2',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  safe:'M12 2 3 6v6q1 7 9 10 8-3 9-10V6zM8 12l3 3 5-6',
  refresh:'M4 11a8 8 0 1 1 2 7M4 5v6h6',
  arrow:'m9 5 7 7-7 7',back:'m15 5-7 7 7 7', close:'m6 6 12 12M6 18 18 6',
  theme:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 3v18M9 4v16M6 6v12',
  alert:'M12 3 2 21h20L12 3zm0 6v5m0 3v.4',
  screen:'M3 4h18v13H3zM3 8h18M12 17v4M8 21h8',
  layers:'M2 8 12 3l10 5-10 5zM2 13l10 5 10-5M2 17l10 5 10-5',
  key:'M2 5h20v14H2zM6 9h.1M10 9h.1M14 9h.1M18 9h.1M7 14h10'
};
const icon=name=>'<svg class="glyph" aria-hidden="true" viewBox="0 0 24 24"><path d="'+glyphs[name]+'"/></svg>';
const btn=(id,label,symbol='',cls='',disabled=false)=>'<button id="'+id+'" class="'+cls+'" '+(disabled?'disabled ':'')+'>'+(symbol?icon(symbol):'')+label+'</button>';
const tool=(id,key,symbol,disabled=false)=>'<button id="'+id+'" class="square" title="'+t(key)+'" aria-label="'+t(key)+'" '+(disabled?'disabled':'')+'>'+icon(symbol)+'</button>';
const covers=[
  '<circle cx="19" cy="14" r="6"/><path d="m3 34 12-17 6 8 5-5 7 14z"/>',
  '<path d="M9 37V18a9 9 0 0 1 18 0v19h-4V18a5 5 0 0 0-10 0v19z"/><circle cx="18" cy="28" r="3"/>',
  '<path d="M18 37Q16 15 30 9q3 17-12 19M18 34Q4 32 6 18q10 1 12 16"/>',
  '<path d="M4 16q5-6 13 0t15 0v4q-8 6-15 0T4 20zm0 10q5-6 13 0t15 0v4q-8 6-15 0T4 30z"/>',
  '<path d="M7 10h21v5H7zm0 8h14v5H7zm0 8h18v5H7z"/>',
  '<path d="m18 6 3 12 10 4-10 3-3 12-3-12-10-3 10-4z"/>'
];
function cover(key) {
  const n=[...new URL(key).hostname].reduce((a,c)=>a+c.charCodeAt(0),0)%6;
  return '<svg viewBox="0 0 36 44" aria-hidden="true" class="cover c'+n+'">'+covers[n]+'</svg>';
}
function forest(){
  const tree=(x,y,k)=>'<path transform="translate('+x+' '+y+') scale('+k+')" d="M0 0v-7h-12l8-12h-6l7-11h-5l8-18 8 18H3l7 11H4l8 12H1v7z"/>';
  return '<svg viewBox="0 0 280 189" aria-hidden="true" class="forest">'+
    '<circle cx="196" cy="62" r="36" fill="#a1edd1"/><path d="M19 60h58m-29-7h42m121 20h52M119 28h19m-13 5h22" stroke="#75cbbb"/>'+
    '<path fill="#278371" d="M0 96 41 75 62 82 118 52 150 66 166 61 201 81 230 65 280 93V189H0Z"/>'+
    '<path fill="#136051" d="M0 79 46 97 70 90 118 111 170 81 215 92 254 76 280 84V189H0Z"/>'+
    '<path fill="#6ecca8" d="M0 116Q84 102 160 111T280 105V189H0z"/>'+
    '<path stroke="#c4f8de" fill="none" d="M66 117h78m0 9h71m-143 9h30m7 7h80m-89 15h61m-10 7h55"/>'+
    '<g fill="#063f36">'+Array.from({length:32},(_,i)=>tree(i%2?i*3:280-i*3,119+i*1.7,(1-i/42)*(0.7+i%5*.26))).join('')+
    '<path d="M0 98Q42 138 88 141T197 172Q238 149 280 112V189H0z"/></g>'+
    '<g fill="#032e2b">'+[0,22,49,71,243,268,206,283].map((x,i)=>tree(x,182,2.1-i%4*.38)).join('')+'<path d="M0 139Q72 158 140 182Q212 175 280 143V189H0Z"/></g>'+
    '<path fill="none" stroke="#defeed" stroke-width="1.5" d="M60 32q7 0 10 5 4-7 11-7m5-12q5 1 7 4 4-5 8-4"/></svg>';
}
function samples(){
  const books=[
    ['field','A field guide to quiet forests','Understory notes',false,true],
    ['atlas','The lost art of drawing maps',null,null,false],
    ['imprint','A short history of the ampersand',null,true,true],
    ['swell','What the tides leave behind',null,false,null],
    ['orbit','Light from distant stars',null,null,true],
    ['edition','On making a book by hand',null,true,false],
    ['seed','The hidden life of a seed',null,false,false],
    ['stone','Reading landscapes in limestone',null,null,false],
    ['shelf','Designing a home library',null,true,null],
    ['ice','The colors of Antarctic ice',null,false,true],
    ['studio','Notes from the print workshop',null,true,true],
    ['trace','A walk along the old canal',null,null,false]
  ];
  state.base=[];state.incoming=[];
  for(const [host,title,old,a,b] of books){
    const url='https://'+host+'.example/'+title.toLowerCase().split(' ').slice(-2).join('-');
    if(a!==null)state.base.push({url,title:old||title,hasBeenRead:a});
    if(b!==null)state.incoming.push({url,title,hasBeenRead:b});
  }
  Object.assign(state,{demo:true,native:false,loaded:true,baseName:'Library.json',incomingName:'Travel.json'});
}
function reset(){
  Object.assign(state,{demo:false,native:false,loaded:false,baseName:'',incomingName:'',base:[],incoming:[],notice:null});
}
function reindex(){
  state.rows=Reading.compare(state.base,state.incoming);
  state.chosen.clear();state.failures.clear();
  Object.assign(state,{filter:'all',status:'either',query:'',page:0});
}
if(!extension)samples();
reindex();

function top(){
  $('#top').innerHTML='<div class="environment">'+icon(state.native?'screen':'layers')+t(state.native?'profile':extension?'files':'offline')+'</div>'+
    btn('find',t('actions')+' <kbd>Alt /</kbd>','key','plain')+
    tool('help','help','help')+tool('theme','theme','theme')+
    '<div class="langs" role="group" aria-label="'+t('language')+'"><button id="en" lang="en" aria-pressed="'+(lang==='en')+'">English</button><button id="zh" lang="zh-CN" aria-pressed="'+(lang==='zh-CN')+'">简体中文</button></div>';
  $('#heading').innerHTML='<div><div class="headline"><h1>'+t('title')+'</h1>'+(state.demo?'<span class="sample" title="'+t('sampleHint')+'">'+t('sample')+'</span>':'')+'</div><p>'+t('summary')+'</p></div>'+
    (state.demo?btn('start',t('start'),'open','primary'):state.native&&state.loaded?btn('backup',t('backup'),'down','secondary'):'');
  const unavailable=$('#unsupported');
  unavailable.hidden=!extension||supported;
  unavailable.innerHTML=icon('alert')+t('noapi');
}
function sources(){
  const input=(id,label,name,len,native=false)=>{
    const value=name?esc(name):t('upload');
    return '<button id="'+id+'" class="file" title="'+(native?t('refresh'):name?t('replace')+' · '+esc(name):t(label==='base'?'chooseFile':'selectIncoming'))+'" '+
      (state.native&&!state.loaded&&id==='incoming'?'disabled':'')+'><span class="fileLabel">'+t(label)+(name?'<b>'+len+'</b>':'')+'</span>'+
      '<span class="filename">'+icon(native?'screen':'file')+'<bdi>'+value+'</bdi>'+icon(native?'refresh':'up')+'</span></button>';
  };
  $('#sources').innerHTML='<h2>'+t('sources')+'</h2>'+
    (state.native?state.loaded?input('native','base',t('profile'),state.base.length,true):btn('native',t('native'),'screen','light'):input('base','base',state.baseName,state.base.length))+
    input('incoming','incoming',state.incomingName,state.incoming.length)+
    (supported?state.native?btn('files',t('useFiles'),'layers','rail'):btn('native',t('native'),'screen','rail'):'')+
    (!state.demo&&!state.loaded&&!state.incomingName?btn('example',t('example'),'keep','rail'):'');
  $('#scene').innerHTML=forest()+'<span>'+icon('safe')+t('local')+'</span>';
}
function filters(){
  const counts={all:state.rows.length,add:0,conflict:0,keep:0,same:0,failed:state.failures.size};
  for(const row of state.rows)counts[row.kind]++;
  $('#filters').innerHTML='<h2>'+t('groups')+'</h2>'+['all','add','conflict','same','keep','failed'].filter(k=>k!=='failed'||counts.failed)
    .map(k=>'<button data-filter="'+k+'" aria-pressed="'+(state.filter===k)+'">'+icon(k==='failed'?'alert':k)+t(k)+'<span>'+counts[k]+'</span></button>').join('')+
    (state.demo?'':btn('reset',t('reset'),'refresh','rail'));
}
function toolbar(){
  $('#tools').innerHTML='<label class="search">'+icon('search')+'<input type="search" id="search" placeholder="'+t('search')+'" aria-label="'+t('search')+'"></label>'+
    '<select id="status" aria-label="'+t('reading')+'">'+['either','read','unread'].map(k=>'<option value="'+k+'">'+t(k)+'</option>').join('')+'</select>'+
    btn('selectNew',t('newAll'),'add','plain',!state.rows.some(r=>r.kind==='add'));
  $('#search').value=state.query;
  $('#status').value=state.status;
}
function status(entry) {
  if(!entry)return '<span aria-label="'+t('notHere')+'" class="missing">—</span>';
  const k=entry.hasBeenRead?'read':'unread';
  return '<span class="status '+k+'">'+icon(k)+t(k)+'</span>';
}
const pill=kind=>'<span class="badge '+kind+'">'+icon(kind==='failed'?'alert':kind)+t(kind==='conflict'?'oneConflict':kind)+'</span>';
function rowHTML(row){
  const {before,after,key,kind,index}=row;
  const entry=after||before;
  const failed=state.failures.get(key);
  const selectable=Reading.actionable(row);
  const content='<bdi>'+esc(entry.title||t('untitled'))+'</bdi>';
  const url=esc(entry.url.replace(/^https?:\/\//i,''));
  return '<tr data-kind="'+kind+'" data-index="'+index+'" class="'+(state.chosen.has(key)?'on':'')+'">'+
    '<td>'+(selectable?'<input type="checkbox" aria-label="'+t('select')+' '+esc(entry.title||entry.url)+'" '+(state.chosen.has(key)?'checked':'')+'>':'')+'</td>'+
    '<td><button class="inspect" title="'+esc(entry.url)+'">'+cover(key)+'<span>'+content+'<small>'+url+'</small></span></button></td>'+
    '<td>'+status(before)+'</td><td>'+status(after)+'</td><td>'+pill(failed?'failed':kind)+'</td>'+
    '<td><button class="more square" aria-label="'+t('inspect')+' '+esc(entry.title||entry.url)+'">'+icon('arrow')+'</button></td></tr>';
}
function table(){
  const q=state.query.toLowerCase().trim();
  const visible=state.rows.reduce((rows,r,index)=>{
    if(state.filter==='failed'?!state.failures.has(r.key):state.filter!=='all'&&r.kind!==state.filter)return rows;
    const pair=[r.before,r.after].filter(Boolean);
    if(state.status!=='either'&&!pair.some(x=>x.hasBeenRead===(state.status==='read')))return rows;
    if(q&&!pair.some(x=>x.title.toLowerCase().includes(q)||x.url.toLowerCase().includes(q)))return rows;
    rows.push({...r,index});return rows;
  },[]);
  // Preview in incoming order so new articles are visible even for a large base.
  // Unmatched current articles stay at the end. The exported order is unaffected.
  if(state.incoming.length){
    const order=new Map(state.incoming.map((item,i)=>[new URL(item.url).href,i]));
    visible.sort((a,b)=>(order.get(a.key)??Infinity)-(order.get(b.key)??Infinity));
  }
  const pageSize=40;
  const n=visible.length;
  state.page=Math.min(state.page,Math.max(0,Math.ceil(n/pageSize)-1));
  const start=state.page*pageSize;
  const shown=visible.slice(start,start+pageSize);
  const empty=!state.rows.length;
  $('#list').innerHTML=n?'<table><colgroup><col class="tick"><col><col class="state"><col class="state"><col class="change"><col class="chevron"></colgroup>'+
    '<thead><tr><th aria-label="'+t('select')+'"></th>'+['article','current','other','change'].map(k=>'<th scope="col">'+t(k)+'</th>').join('')+
    '<th aria-label="'+t('inspect')+'"></th></tr></thead><tbody>'+shown.map(rowHTML).join('')+'</tbody></table>':
    '<div class="blank">'+icon(empty?'keep':'search')+'<h3>'+t(empty?'empty':'none')+'</h3>'+
    (empty?'<p>'+t(state.native&&!state.loaded?'readFirst':state.loaded?'emptyHelp':'begin')+'</p>'+
      (state.native&&!state.loaded?btn('loadList',t('native'),'screen','primary'):btn('choose',t(state.loaded?'selectIncoming':'chooseFile'),'open','secondary')):
      btn('clearFilter',t('clearFilter'),'refresh','secondary'))+'</div>';
  $('#pages').innerHTML=n>pageSize?tool('prev','previous','back',start===0)+t('range',{from:start+1,to:start+shown.length,n})+tool('next','next','arrow',start+shown.length>=n):'';
  footer();
}
function totals(set){
  let a=0,b=0;
  for(const r of state.rows)if(set.has(r.key)){if(r.kind==='add')a++;if(r.kind==='conflict')b++}
  return {a,b,c:state.base.length+a};
}
function footer(){
  const selected=state.chosen.size;
  const retry=[...state.chosen].some(k=>state.failures.has(k));
  $('#bar').innerHTML='<div class="counts" role="status"><strong>'+t('picked',{n:selected})+'</strong><small>'+t('tally',totals(state.chosen))+'</small></div>'+
    (selected?btn('clear',t('clear'),'','plain'):'')+
    (state.native?(state.failures.size?btn('retry',t('retry'),'refresh','secondary',!retry):'')+btn('apply',t('apply'),'arrow','primary',!selected):
      btn('export',t('export'),'down','primary',!state.loaded&&!state.incomingName));
}
function feedback(){
  const n=state.notice,el=$('#notice');
  el.hidden=!n;
  if(!n){el.innerHTML='';el.removeAttribute('role');delete el.dataset.code;return}
  el.dataset.code=n.key;
  el.setAttribute('role',n.error?'alert':'status');
  el.innerHTML=icon(n.error?'alert':state.busy?'refresh':'same')+'<span>'+t(n.key,n.params)+'</span>'+
    (!state.busy?tool('dismiss','close','close'):'');
}
function render(){
  document.documentElement.lang=lang;
  document.title=t('title')+' · LXReadlistCorylus';
  document.body.dataset.busy=String(state.busy);
  $('#work').inert=state.busy;
  top();sources();filters();toolbar();table();feedback();
}
function notify(key,params={},error=false){
  state.notice={key,params,error};feedback();
}
function errorMessage(e,fallback){
  const key=['format','fields','url','duplicate','limit'].includes(e.message)?e.message:fallback;
  notify(key,{i:e.line},true);
}
const modal=$('#modal');
let onConfirm,returnTo;
function dialog(title,content,actions='',handler){
  returnTo=document.activeElement;
  onConfirm=handler;
  modal.innerHTML='<div class="dialogHead"><h2 id="modalTitle">'+title+'</h2>'+tool('close','close','close')+'</div>'+
    '<div class="dialogBody">'+content+'</div>'+(actions?'<div class="dialogBar">'+btn('cancel',t('cancel'),'','plain')+actions+'</div>':'');
  modal.showModal();
}
function help(){
  dialog(t('guide'),['stepFiles','stepChoose','stepSave','stepNative','shortcut'].map(k=>'<p>'+t(k)+'</p>').join('')+
    '<h3>'+t('schema')+'</h3><p>'+t('formatHelp')+'</p><pre>[{"url":"https://example.org/","title":"Atlas","hasBeenRead":false}]</pre>');
}
function detail(row){
  const chosen=state.chosen.has(row.key);
  function version(key,entry){
    return '<section><h3>'+t(key)+'</h3>'+(entry?'<bdi>'+esc(entry.title||t('untitled'))+'</bdi>'+status(entry)+
      '<p class="linkText">'+esc(entry.url)+'</p>'+
      ['creationTime','lastUpdateTime'].map((field,i)=>entry[field]===undefined?'':'<small>'+t(i?'updated':'created')+' · '+new Date(entry[field]).toLocaleString(lang)+'</small>').join(''):'<p>'+t('notHere')+'</p>')+'</section>';
  }
  const reason=state.failures.get(row.key);
  const key=chosen?(row.before?'unpick':'skip'):'choose';
  dialog(t('preview'),pill(row.kind)+'<div class="versions">'+version('current',row.before)+version('other',row.after)+'</div>'+
    '<p>'+t(({same:'agree',keep:'keepNote',add:'addNote',conflict:'conflictNote'})[row.kind])+'</p>'+
    (reason?'<p class="warning">'+icon('alert')+t(reason)+'</p>':''),
    Reading.actionable(row)?btn('confirm',t(key),chosen?'close':'same','primary'):'',
    ()=>{if(chosen)state.chosen.delete(row.key);else state.chosen.add(row.key);table();focusRow(row.key)});
}
function focusRow(key){
  const index=state.rows.findIndex(r=>r.key===key);
  $('#list tr[data-index="'+index+'"] .inspect')?.focus({preventScroll:true});
}
function command(){
  const choices=[...document.querySelectorAll('#work button[id]:enabled,#search,#status')].filter(el=>el.id!=='find');
  const labels=choices.map(el=>el.getAttribute('aria-label')||el.innerText.trim().replace(/\s+/g,' '));
  dialog(t('actions'),'<input id="command" aria-label="'+t('actions')+'" placeholder="'+t('actions')+'" autofocus><div id="results"></div><p>'+t('shortcut')+'</p>');
  function match(){
    const q=$('#command').value.toLowerCase().trim();
    $('#results').innerHTML=labels.map((label,i)=>label.toLowerCase().includes(q)?'<button data-target="'+choices[i].id+'">'+esc(label)+icon('arrow')+'</button>':'').join('')||'<p>'+t('none')+'</p>';
  }
  match();$('#command').focus();
  $('#command').oninput=match;
  $('#command').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('#results button')?.click()}};
}
function confirmReset(callback){
  if(!state.chosen.size&&!state.incomingName&&!state.baseName)return callback();
  dialog(t('restart'),'<p>'+t('restartNote')+'</p>',btn('confirm',t('reset'),'refresh','primary'),callback);
}
function setBusy(busy){
  state.busy=busy;
  document.body.dataset.busy=String(busy);
  $('#work').inert=busy;
  $('#work').setAttribute('aria-busy',String(busy));
}
async function task(fn,fallback='file'){
  if(state.busy)return;
  setBusy(true);notify('starting');
  try{await fn()}catch(e){errorMessage(e,fallback)}
  finally{setBusy(false);feedback()}
}
function download(items,mode){
  const text=Reading.encode(items);
  const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));
  const a=document.createElement('a');
  a.href=url;a.download='Corylus-'+(state.demo?'sample-':'')+mode+'-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
  notify('download');
}
function readFile(el){
  const file=el.files[0];
  el.value='';
  const base=el.id==='baseFile';
  if(!file||state.busy)return;
  task(async()=>{
    if(file.size>Reading.maxBytes)throw Error('limit');
    const items=Reading.parse(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));
    if(state.demo||base&&state.native)reset();
    if(base){
      state.base=items;state.baseName=file.name;state.loaded=true;
    } else {
      state.incoming=items;state.incomingName=file.name;
    }
    reindex();notify('loaded');render();
  });
}
function readNative(){
  if(!supported)return;
  task(async()=>{
    const base=Reading.validate(await api.query({}));
    if(!state.native)reset();
    Object.assign(state,{base,loaded:true,native:true});
    reindex();notify('saved');render();
  },'api');
}
function writeNative(retry){
  if(!supported||!state.native||!state.loaded)return;
  const queue=new Set([...state.chosen].filter(key=>!retry||state.failures.has(key)));
  if(!queue.size)return;
  const changes=state.rows.filter(r=>queue.has(r.key)).map(row=>
    '<li>'+pill(row.kind)+'<div>'+(row.before?'<div class="old"><bdi>'+esc(row.before.title||t('untitled'))+'</bdi> '+status(row.before)+'</div>':'')+
    '<bdi>'+esc(row.after.title||t('untitled'))+'</bdi> '+status(row.after)+'<small>'+esc(row.after.url)+'</small></div></li>').join('');
  dialog(t('confirmTitle'),'<p>'+t('confirmBody',totals(queue))+'</p><ul class="changes">'+changes+'</ul>',
    btn('confirm',t('confirm'),'same','primary'),()=>task(async()=>{
      const result=await Reading.apply(api,state.rows,queue,(i,n)=>notify('writing',{i,n}));
      const done=new Set(result.done);
      for(const key of done){state.chosen.delete(key);state.failures.delete(key)}
      for(const {key,reason} of result.failed)state.failures.set(key,reason);
      // Keep the original preview for outstanding changes. A later external edit still needs fresh consent.
      state.base=Reading.merge(state.rows,done).map(x=>done.has(new URL(x.url).href)?
        {url:new URL(x.url).href,title:x.title,hasBeenRead:x.hasBeenRead}:x);
      state.rows=Reading.compare(state.base,state.incoming);
      Object.assign(state,{filter:result.failed.length?'failed':'all',query:'',status:'either',page:0});
      notify(result.failed.length?'partial':'finished',{n:done.size,f:result.failed.length},!!result.failed.length);
      render();
    },'api'));
}
function language(value,save){
  lang=locale(value);
  if(save)try{localStorage.setItem(pref,lang)}catch{}
  const scroll=$('main').scrollTop,win=window.scrollY;
  if(modal.open)modal.close();
  render();
  $('main').scrollTop=scroll;window.scrollTo(0,win);
  if(save)$(lang==='en'?'#en':'#zh').focus({preventScroll:true});
}
window.addEventListener('storage',e=>{if(e.key===pref||e.key===null)language(e.newValue,false)});
function scrollList(){ $('#tools').scrollIntoView({block:'nearest'}) }
const handlers={
  en:()=>language('en',true),zh:()=>language('zh-CN',true),
  theme:()=>{const html=document.documentElement;html.dataset.theme=getComputedStyle(html).colorScheme==='dark'?'light':'dark'},
  find:command,help,close:()=>modal.close(),cancel:()=>modal.close(),
  confirm:()=>{modal.close();onConfirm?.()},
  start:()=>$('#baseFile').click(),base:()=>$('#baseFile').click(),incoming:()=>$('#incomingFile').click(),
  choose:()=>$(state.loaded?'#incomingFile':'#baseFile').click(),
  loadList:readNative,native:()=>!state.native&&!state.demo?confirmReset(readNative):readNative(),
  backup:()=>task(async()=>download(Reading.validate(await api.query({})),'backup'),'api'),
  example:()=>{samples();reindex();state.notice=null;render()},
  files:()=>confirmReset(()=>{reset();reindex();render()}),
  reset:()=>confirmReset(()=>{reset();reindex();render()}),
  clearFilter:()=>{Object.assign(state,{filter:'all',status:'either',query:'',page:0});filters();toolbar();table()},
  dismiss:()=>{state.notice=null;feedback()},
  selectNew:()=>{for(const r of state.rows)if(r.kind==='add')state.chosen.add(r.key);table()},
  clear:()=>{state.chosen.clear();table()},
  prev:()=>{state.page--;table();$('#tools').scrollIntoView()},
  next:()=>{state.page++;table();$('#tools').scrollIntoView()},
  export:()=>{try{download(Reading.merge(state.rows,state.chosen),'merged')}catch(e){errorMessage(e,'file')}},
  apply:()=>writeNative(false),retry:()=>writeNative(true)
};
document.addEventListener('click',e=>{
  if(state.busy)return;
  const button=e.target.closest('button');
  if(button?.dataset.target){modal.close();$('#'+button.dataset.target)?.focus();return}
  if(button?.dataset.filter){
    state.filter=button.dataset.filter;state.page=0;filters();table();
    $('button[data-filter="'+state.filter+'"]').focus({preventScroll:true});scrollList();return;
  }
  if(button?.id&&Object.hasOwn(handlers,button.id)){handlers[button.id]();return}
  const tr=e.target.closest('tr[data-index]');
  if(tr&&!e.target.closest('input')&&e.target.closest('td')?.cellIndex!==0)detail(state.rows[tr.dataset.index]);
});
document.addEventListener('input',e=>{
  if(e.target.id==='search'){state.query=e.target.value;state.page=0;table()}
});
document.addEventListener('change',e=>{
  const el=e.target;
  if(el.type==='file')readFile(el);
  if(el.id==='status'){state.status=el.value;state.page=0;table()}
  if(el.type==='checkbox'){
    const tr=el.closest('tr'), row=state.rows[tr.dataset.index];
    if(el.checked)state.chosen.add(row.key);else state.chosen.delete(row.key);
    tr.classList.toggle('on',el.checked);footer();
  }
});
document.addEventListener('keydown',e=>{
  if(e.altKey&&(e.code==='Slash'||e.key==='/')&&!modal.open&&!state.busy){
    e.preventDefault();command();
  }
});
modal.addEventListener('cancel',()=>{const el=returnTo;requestAnimationFrame(()=>el?.focus({preventScroll:true}))});
render();
})();
