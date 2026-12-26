const $ = selector=>document.querySelector(selector);
const $$ = selector=>[...document.querySelectorAll(selector)];
const id = key=>document.getElementById(key);
const icons = {
  shield:'M12 3 4 6v6q1 6 8 9 7-3 8-9V6z M8 12l3 3 5-6',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  flask:'M9 3h6 M10 3v7l-6 9q-1 2 2 2h12q3 0 2-2l-6-9V3 M7 15h10',
  down:'M12 3v12 M7 10l5 5 5-5 M4 15v5h16v-5',
  folder:'M3 17V5h7l2 3h8v3 M3 19l3-8h16l-3 8z',
  clear:'M4 6h16 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',
  swap:'M3 8h17l-4-4 M21 16H4l4 4',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6',
  inspect:'M9 3H4v5 M15 3h5v5 M9 21H4v-5 M15 21h5v-5 M8 12h8 M12 8v8',
  left:'M15 6l-6 6 6 6', right:'M9 6l6 6-6 6',
  up:'M6 15l6-6 6 6',chev:'M6 9l6 6 6-6',
  lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
  x:'M6 6l12 12M6 18 18 6',
  added:'M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18 M12 8v8 M8 12h8',
  removed:'M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18 M8 12h8',
  changed:'M12 3 21 12 12 21 3 12z M9.5 12h5',
  same:'M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18 M8 10h8 M8 14h8',
  single:'M4 4h16v16H4z M8 9h8 M8 14h5',
  info:'M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18 M12 11v5 M12 8v.1',
  asc:'M12 4v16 M6 10l6-6 6 6', desc:'M12 4v16 M6 14l6 6 6-6',
  sort:'M8 9l4-4 4 4 M8 15l4 4 4-4'
};
function icon(k) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" class="ico"><path d="'+icons[k]+'"/></svg>';
}
for(const i of $$('[data-icon]')) i.innerHTML=icon(i.dataset.icon);

const storeKey='LXVarTeasel.lang';
let lang='en';
try { if(localStorage.getItem(storeKey)==='zh-CN') lang='zh-CN'; } catch {}
const t = (key,params={})=>messages[lang][key].replace(/\{(\w+)\}/g,(_,k)=>params[k]);
const number = n=>n==null?'—':n.toLocaleString(lang);
const size = n=>{
  if(n==null) return '—';
  let i=0;
  while(n>=1024 && i<5){n/=1024;i++;}
  return (i?n.toFixed(2):n)+' '+['B','KiB','MiB','GiB','TiB','PiB'][i];
};
const change = n=>n==null?'—':(n>0?'+':n<0?'−':'')+size(Math.abs(n));
const badge = state=>'<span class="status '+state+'">'+icon(state)+t(state)+'</span>';
const states=['','changed','added','removed','same'];
const pageSize=50;
let files={}, demo=false, data=[], shown=[], selected='', page=0, max=1, message='';
let sort='bytes', desc=true, state='', busy=false;
const pair=()=>files.A && files.B;

function say(key=''){
  message=key;
  id('notice').textContent=key?t(key):'';
  id('notice').className=['invalid','limit'].includes(key)?'error':'';
}

function localize(){
  document.documentElement.lang=lang;
  document.title='LXVarTeasel · '+t('title');
  for(const el of $$('[data-i]')) el.textContent=t(el.dataset.i);
  id('en').setAttribute('aria-pressed',lang==='en');
  id('zh').setAttribute('aria-pressed',lang==='zh-CN');
  for(const k of ['swap','previous','next','prevPage','nextPage','close','types','search']){
    const label=t(k==='types'?'filter':k);
    id(k).title=label;
    id(k).setAttribute('aria-label',label);
  }
  id('open').title=t('order');
  id('demo').title=t('sampleHint');
  id('search').placeholder=t('search');
  $('.index').setAttribute('aria-label',t('number'));
  say(message);
}

function updateSources(){
  for(const side of ['A','B']){
    const slot=id('slot'+side), file=files[side];
    const name=slot.querySelector('.filename');
    name.textContent=file?file.name:t('blank'+side);
    const info=document.createElement('small');
    info.textContent=file?t('summary',{count:number(file.snap.variables.length),skip:number(file.snap.skipped)}):t('slot'+side);
    name.append(info);
    slot.title=t('slot'+side)+(file?' · '+file.name:'');
    slot.setAttribute('aria-label',slot.title+' · '+info.textContent);
    slot.disabled=busy;
  }
  id('sample').hidden=demo;
  id('demo').hidden=!demo;
  id('swap').disabled=!pair() || busy;
  id('clear').disabled=(!files.A&&!files.B)||busy;
  id('export').disabled=!pair()||busy;
  id('export').title=t(pair()?'expHelp':'choose');
  id('open').disabled=id('sample').disabled=busy;
  id('skipped').hidden=!(files.A?.snap.skipped || files.B?.snap.skipped);
  $('main').setAttribute('aria-busy',String(busy));
}

function setupTypes(){
  const prev=id('types').value;
  const all=new Set(data.flatMap(r=>[r.before?.type,r.after?.type]).filter(Boolean));
  id('types').replaceChildren(new Option(t('types'),''));
  for(const k of [...all].sort()) id('types').add(new Option(k,k));
  id('types').value=all.has(prev)?prev:'';
}
function clearFilters(){
  state=''; id('search').value=''; id('types').value=''; page=0;
}
function setFiles(next,isDemo=false){
  files=next;
  demo=isDemo;
  selected='';
  sort='bytes'; desc=true;
  clearFilters();
  data=core.rows(files.A?.snap,files.B?.snap);
  max=data.reduce((m,r)=>Math.max(m,(r.after||r.before).bytes),1);
  say(!demo && (files.A||files.B) && !pair()?'only':'');
  updateSources();
  setupTypes();
  refresh();
}
function sampleView(){
  setFiles({A:{name:'training_01.json',snap:sample[0]},B:{name:'training_02.json',snap:sample[1]}},true);
}

for(const s of states){
  const button=document.createElement('button');
  button.dataset.state=s;
  button.onclick=()=>{state=s;page=0;refresh()};
  $('.tabs').append(button);
}
for(const b of $$('[data-sort]')){
  b.onclick=()=>{
    const k=b.dataset.sort;
    desc=sort===k?!desc:['length','bytes','delta'].includes(k);
    sort=k;page=0;refresh();
  };
}
function refresh(){
  const opts={query:id('search').value,type:id('types').value,sort,desc};
  const pool=core.select(data,opts);
  shown=state?pool.filter(r=>r.state===state):pool;
  for(const b of $$('[data-state]')){
    const key=b.dataset.state;
    const n=key?pool.filter(r=>r.state===key).length:pool.length;
    b.innerHTML=t(key||'all')+' <span>'+n+'</span>';
    b.hidden=!!key&&!pair();
    b.setAttribute('aria-pressed',key===state);
  }
  for(const b of $$('[data-sort]')){
    const k=b.dataset.sort, active=sort===k;
    b.innerHTML=t(k)+icon(active?(desc?'desc':'asc'):'sort');
    b.parentElement.setAttribute('aria-sort',active?(desc?'descending':'ascending'):'none');
  }
  page=Math.max(0,Math.min(page,Math.ceil(shown.length/pageSize)-1));
  const start=page*pageSize, batch=shown.slice(start,start+pageSize);
  if(!batch.some(r=>r.name===selected)) selected=batch[0]?.name || '';
  // Names and types have already passed the closed identifier and type checks.
  $('tbody').innerHTML=batch.map((r,i)=>{
    const v=r.after||r.before;
    return '<tr><td class="index">'+String(start+i+1).padStart(2,'0')+'</td>'+
      '<td><button class="var">'+r.name+'</button></td>'+
      '<td class="kind">'+v.type+'</td><td class="num" title="'+number(v.length)+'">'+number(v.length)+'</td>'+
      '<td class="num"><div class="meter"><span><b style="width:'+(v.bytes*100/max)+'%"></b></span>'+size(v.bytes)+'</div></td>'+
      '<td title="'+change(r.delta)+'" class="num '+(r.delta>0?'gain':r.delta<0?'loss':'neutral')+'">'+change(r.delta)+'</td>'+
      '<td>'+badge(r.state)+'</td></tr>';
  }).join('');
  for(const [i,tr] of $$('tbody tr').entries()){
    tr.onclick=()=>pick(start+i,true);
    tr.querySelector('button').onkeydown=e=>{
      if(['ArrowDown','ArrowUp'].includes(e.key)){
        e.preventDefault();
        pick(start+i+(e.key==='ArrowDown'?1:-1),true);
      }
    };
  }
  id('empty').hidden=!!batch.length;
  $('#empty p').textContent=t(data.length?'none':files.A||files.B?'emptyFile':'empty');
  id('reset').hidden=!data.length;
  id('range').textContent=t('show',{first:batch.length?start+1:0,last:start+batch.length,total:shown.length});
  id('prevPage').hidden=id('nextPage').hidden=shown.length<=pageSize;
  id('prevPage').disabled=!page;
  id('nextPage').disabled=start+pageSize>=shown.length;
  $('.view').hidden=!pair();
  highlight();
}

function pick(i,focus=false){
  if(i<0 || i>=shown.length)return;
  selected=shown[i].name;
  const nextPage=Math.floor(i/pageSize);
  if(nextPage!==page){page=nextPage;refresh()}else highlight();
  if(focus) $('.chosen button').focus({preventScroll:true});
  if(focus) $('.chosen').scrollIntoView({block:'nearest',inline:'nearest'});
}
function highlight(){
  const index=shown.findIndex(r=>r.name===selected);
  for(const [i,tr] of $$('tbody tr').entries()){
    const active=index===page*pageSize+i;
    tr.classList.toggle('chosen',active);
    tr.querySelector('button').setAttribute('aria-pressed',active);
  }
  id('previous').disabled=index<=0;
  id('next').disabled=index<0 || index===shown.length-1;
  const row=shown[index];
  if(!row){
    id('detail').innerHTML='<p class="placeholder">'+t(data.length?'none':'empty')+'</p>';
    return;
  }
  const {before:a,after:b,delta:d}=row;
  const cell=(v,k)=>{
    if(!v || v[k]===null)return '—';
    if(k==='type')return v[k];
    if(k==='shape')return v.shape.length?v.shape.map(number).join(' × '):'()';
    return number(v[k]);
  };
  const high=Math.max(a?.bytes||0,b?.bytes||0,1);
  const column=(v,side)=>'<div class="column '+side.toLowerCase()+'"><div class="shaft">'+
    '<div style="height:'+((v?.bytes||0)*100/high)+'%"><span>'+size(v?.bytes)+'</span></div></div>'+
    '<strong>'+side+'</strong></div>';
  const field=k=>'<div class="field '+(row.fields.includes(k)?'different':'')+'"><span>'+
    t(k==='bytes'?'exact':k)+'</span><div>'+cell(a,k)+'</div><div>'+cell(b,k)+'</div></div>';
  id('detail').innerHTML='<div class="selected"><h3>'+row.name+'</h3>'+badge(row.state)+'</div>'+
    '<div class="sizes"><span>'+t('bytes')+'</span><strong class="'+(d>0?'gain':d<0?'loss':'neutral')+'">'+change(d)+'</strong></div>'+
    '<div class="plot" aria-hidden="true">'+column(a,'A')+column(b,'B')+'</div>'+
    '<div class="fields"><div class="field labels"><span>'+t('field')+'</span><div class="a">A</div><div class="b">B</div></div>'+
    ['type','length','shape','bytes'].map(field).join('')+'</div>'+
    '<div class="explain">'+icon('info')+'<span>'+t('note')+'</span></div>';
}

function language(next){
  lang=next;
  try {localStorage.setItem(storeKey,lang)} catch {}
  localize();updateSources();setupTypes();refresh();
}
async function importFiles(side,input){
  const chosen=[...input.files];
  input.value='';
  if(!chosen.length||busy)return;
  busy=true;updateSources();say('loading');
  try{
    if(chosen.length>(side==='Pair'?2:1) || chosen.some(f=>f.size>core.limit)) throw Error('limit');
    const records=await Promise.all(chosen.map(async f=>{
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
      return {name:f.name,snap:core.parse(text)};
    }));
    const next=side==='Pair'?{A:records[0],B:records[1]}:{...(demo?{}:files),[side]:records[0]};
    setFiles(next);
  } catch(e){say(e.message==='limit'?'limit':'invalid')}
  finally{busy=false;updateSources()}
}
for(const k of ['A','B','Pair']){
  const input=id('file'+k);
  id(k==='Pair'?'open':'slot'+k).onclick=()=>input.click();
  input.onchange=()=>importFiles(k,input);
}
id('en').onclick=()=>language('en');
id('zh').onclick=()=>language('zh-CN');
id('search').oninput=id('types').onchange=()=>{page=0;refresh()};
id('next').onclick=()=>pick(shown.findIndex(r=>r.name===selected)+1);
id('previous').onclick=()=>pick(shown.findIndex(r=>r.name===selected)-1);
id('prevPage').onclick=()=>pick((page-1)*pageSize);
id('nextPage').onclick=()=>pick((page+1)*pageSize);
id('guide').onclick=()=>$('dialog').showModal();
id('close').onclick=()=>$('dialog').close();
id('sample').onclick=sampleView;
id('swap').onclick=()=>setFiles({A:files.B,B:files.A},demo);
id('clear').onclick=()=>setFiles({});
id('reset').onclick=()=>{clearFilters();refresh();id('search').focus()};
id('export').onclick=()=>{
  if(!pair())return;
  const result=core.compare(files.A.snap,files.B.snap);
  const url=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)+'\n'],{type:'application/json'}));
  const link=document.createElement('a');
  link.download='LXVarTeasel-diff.json';link.href=url;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
  say('done');
};
localize();
sampleView();
