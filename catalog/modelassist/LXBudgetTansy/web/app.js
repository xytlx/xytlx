const $=id=>document.getElementById(id);
const all=sel=>[...document.querySelectorAll(sel)];
const languageKey='LXBudgetTansy.lang';
let language='en';
try{ if(localStorage.getItem(languageKey)==='zh-CN') language='zh-CN'; }catch{}
const fmt=n=>n.toLocaleString('en-US');
const t=(key,params={})=>words[language][key].replace(/\{(\w+)\}/g,(_,k)=>params[k]);
const paths={
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  close:'M6 6l12 12M6 18L18 6',arrow:'M4 12h16m-6-6 6 6-6 6',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3c-1 .4-1 1-1 2m0 3h.01',
  upload:'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',
  edit:'M15 5l4 4M4 20l4-1L21 6l-4-4L4 15zM13 20h7',
  pin:'M15 2l7 7-3 1-5 5v5L4 10h5l5-5zM9 15l-6 6',
  undo:'M9 5L3 11l6 6M3 11h12q6 0 6 8',
  copy:'M9 9h12v12H9zM5 15H3V3h12v2',
  save:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  folder:'M2 6a2 2 0 0 1 2-2h5l3 3h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2zM2 10h20',
  system:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6zM8 12l3 3 5-6',
  check:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M7.5 12l3 3 6-6',
  minus:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M8 12h8',
  clip:'M17 8 9 16q-3 3-4-1-1-2 1-4l8-8q5-4 7 2 1 3-2 6L9 21Q2 24 2 16',
  tool:'M8 6l-6 6 6 6m8-12 6 6-6 6M14 3l-4 18',
  sliders:'M3 6h4m4 0h10M3 12h11m4 0h3M3 18h3m4 0h11M11 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M10 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 12v5m0-10v.5'
};
function node(tag,cls,text){
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(text!==undefined)el.textContent=text;
  return el;
}
function icon(id){
  const el=node('i');
  el.setAttribute('aria-hidden','true');
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const path=document.createElementNS(svg.namespaceURI,'path');
  svg.setAttribute('viewBox','0 0 24 24');
  path.setAttribute('d',paths[id]);
  svg.append(path);
  el.append(svg);
  return el;
}
all('[data-icon]').forEach(e=>e.replaceWith(icon(e.dataset.icon)));
const press=(el,on)=>el.setAttribute('aria-pressed',String(on));
function notice(el,text=''){
  el.hidden=!text;
  el.textContent=text;
}
function wire(data){
  return {...data,lang:language};
}
function normalize(raw){
  const a=Array.isArray(raw)?{messages:raw}:raw;
  if(!a || typeof a!=='object')throw Error(t('invalid'));
  const d={window:4096,reserve:1024,attachments:[],requiredTurns:[],...a};
  if(a.window!==undefined && !('reserve' in a))d.reserve=0;
  delete d.lang;
  const checked=Tansy.pack(wire(d));
  d.fixedSystems??=checked.groups.filter(g=>g.type==='system').map(g=>g.number);
  return d;
}
let data=normalize(sample),plan,filter='all',demo=true,previous=null,report=false;
function localize(){
  document.documentElement.lang=language;
  document.title=t('title')+' · LXBudgetTansy';
  all('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));
  all('[data-label]').forEach(e=>e.setAttribute('aria-label',t(e.dataset.label)));
  press($('en'),language==='en');
  press($('zh'),language==='zh-CN');
  $('query').placeholder=t('query');
  draw();
}
for(const [key,lang] of [['en','en'],['zh','zh-CN']]) $(key).onclick=()=>{
  language=lang;
  try{localStorage.setItem(languageKey,lang);}catch{}
  localize();
};
function values(){
  $('limit').value=data.window;
  $('reserve').value=data.reserve;
}
for(const id of ['limit','reserve']) $(id).oninput=()=>{
  if($('limit').validity.valid && $('reserve').validity.valid){
    data.window=$('limit').valueAsNumber;
    data.reserve=$('reserve').valueAsNumber;
  }
  draw();
};
const groupName=g=>t(g.type)+' '+String(g.number).padStart(2,'0');
const reason=g=>g.reason?t(g.reason,{n:fmt(g.shortfall||0)}):'';
const cost=g=>(g.estimated?'≈ ':'')+fmt(g.tokens);
function part(name,text){
  const span=node('span','tag');
  span.append(icon(name),node('span','',text));
  return span;
}
function row(g){
  const box=node('div','cols row'+(g.included?'':' out'));
  const key=node('span','key '+g.type);
  if(g.type==='system')key.append(icon('system'));
  else key.textContent=String(g.number).padStart(2,'0');
  const detail=node('button','rowName');
  const subject=data.messages[g.start].content || t('noContent');
  const title=node('span','subject',subject);
  const meta=node('span','meta');
  meta.append(node('span','',g.type==='system'?t('system'):g.length===1?t('single'):t('message',{n:g.length})));
  if(g.calls)meta.append(part('tool',g.calls===1?t('singleCall'):t('tool',{n:g.calls})));
  if(g.attachments.length)meta.append(part('clip',g.attachments.length===1?g.attachments[0].name:t('attach')+' × '+g.attachments.length));
  if(g.reason)meta.append(node('span','reason',reason(g)));
  const content=node('span');
  content.append(title,meta);
  detail.append(key,content);
  detail.title=t('inspect')+' · '+groupName(g);
  detail.onclick=()=>inspect(g);
  const status=node('span','stat');
  status.append(icon(g.included?'check':'minus'),t(g.included?'included':'omitted'));
  const pin=node('button','pin');
  pin.id='pin-'+g.type+'-'+g.number;
  press(pin,g.pinned);
  pin.append(icon('pin'));
  pin.title=t(g.pinned?'unpin':'pin')+' · '+groupName(g);
  pin.setAttribute('aria-label',pin.title);
  pin.onclick=()=>{
    const list=g.type==='system'?'fixedSystems':'requiredTurns';
    data[list]=g.pinned?data[list].filter(n=>n!==g.number):[...data[list],g.number];
    draw();
    ($(pin.id)||$(filter)).focus({preventScroll:true});
  };
  box.append(detail,node('span','rowCost',cost(g)),status,pin);
  return box;
}
const filters=['all','included','omitted'];
for(const id of filters)$(id).onclick=()=>{filter=id;drawRows(true)};
function drawRows(reset=false){
  const counts={all:plan.groups.length,omitted:plan.omitted.length,included:plan.groups.length-plan.omitted.length};
  for(const id of filters){
    press($(id),filter===id);
    $(id).replaceChildren(t(id),node('b','',counts[id]));
  }
  const list=$('rows');
  const pos=reset?0:list.scrollTop;
  const shown=plan.groups.filter(g=>filter==='all'||g.included===(filter==='included'));
  list.replaceChildren(...shown.map(row));
  list.scrollTop=pos;
  $('empty').hidden=shown.length!==0;
}
function drawMeter(){
  const {ok,window:limit,reserve,pinned,used,remaining,deficit,estimated}=plan;
  $('left').textContent=(estimated?'≈ ':'')+fmt(ok?remaining:deficit);
  $('unit').textContent=t(ok?'left':'over');
  $('bar').replaceChildren();
  $('legend').replaceChildren();
  const series=[['pinned',pinned,'#48d8b6'],['auto',Math.max(0,used-pinned),'#5daaff'],
    ['free',remaining,'#314869'],['reserveShort',reserve,'#bba7ff']];
  for(const [id,value,color] of series){
    const slice=node('div',id==='free'?'spare':'');
    slice.style.height=(100*value/(limit+deficit))+'%';
    const swatch=node('span','swatch '+slice.className);
    for(const el of [slice,swatch])el.style.setProperty('--plot',color);
    $('bar').append(slice);
    const line=node('div','legendLine');
    line.append(swatch,t(id),node('b','',fmt(value)));
    $('legend').prepend(line);
  }
  $('basis').replaceChildren(icon('info'),t(estimated?'approx':'basis'));
  $('basis').title=t(demo?'sampleHint':'calc');
  $('ready').textContent=plan.messages.length===1?t('oneReady'):t('ready',{n:fmt(plan.messages.length)});
  $('counts').textContent=t('counts',{n:plan.groups.length-plan.omitted.length,m:plan.omitted.length});
  const missing=plan.groups.at(-1)?.type==='turn' && !plan.groups.at(-1).included;
  notice($('notice'),!ok?t('deficit',{n:fmt(deficit)}):!plan.messages.length?t('noFit'):missing?t('missingLast'):'');
  $('review').disabled=!ok||!plan.messages.length;
}
function draw(){
  $('undo').hidden=!previous;
  $('origin').textContent=t(demo?'sample':'own');
  $('origin').className=demo?'':'mine';
  try{
    plan=Tansy.pack(wire(data));
    drawRows();
    drawMeter();
    if(!$('limit').validity.valid||!$('reserve').validity.valid){
      notice($('notice'),t('incomplete'));
      $('left').textContent='—';
      $('ready').textContent='';
      $('review').disabled=true;
    }
  } catch(e){
    notice($('notice'),e.message);
    $('review').disabled=true;
  }
}
all('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
function details(title,...items){
  $('detailTitle').textContent=title;
  $('body').replaceChildren(...items);
  $('info').showModal();
  $('info').scrollTop=0;
}
function inspect(g){
  const raw=data.messages.slice(g.start,g.start+g.length);
  const lines=[node('p','',cost(g)+' '+t('cost')+' · '+(reason(g)||t('included'))),
    node('h3','',t('entry')),node('pre','',JSON.stringify(raw,null,2))];
  if(g.attachments.length){
    lines.push(node('h3','',t('attach')));
    for(const a of g.attachments)lines.push(node('p','',a.name+' · '+cost(a)+' '+t('cost')+(a.reference?' · '+t('ref'):'')));
    lines.push(node('pre','',JSON.stringify(data.attachments.filter(a=>a.turn===g.number),null,2)));
  }
  details(groupName(g),...lines);
}
$('help').onclick=$('basis').onclick=()=>details(t('guide'),...[1,2,3,4,5,6].map(i=>node('p','',t('g'+i))));
let generation=0;
const exampleJSON=JSON.stringify(sample,null,2);
function openEditor(edit){
  generation++;
  $('editTitle').textContent=t(edit?'edit':'import');
  $('draft').value=edit?JSON.stringify(data,null,2):'';
  $('draft').placeholder='[{"role":"user","content":"...","tokens":8}]';
  notice($('issue'));
  $('file').value='';
  $('apply').disabled=false;
  $('editor').showModal();
  $('draft').focus();
}
$('edit').onclick=()=>openEditor(true);
$('import').onclick=()=>openEditor(false);
$('choose').onclick=()=>{ $('file').value=''; $('file').click(); };
$('draft').oninput=()=>{generation++;$('apply').disabled=false;notice($('issue'))};
$('example').onclick=()=>{$('draft').value=exampleJSON;$('draft').oninput();$('draft').focus()};
$('file').onchange=async()=>{
  const f=$('file').files[0];
  if(!f)return;
  const id=++generation;
  $('apply').disabled=true;
  notice($('issue'),t('busy'));
  try{
    if(f.size>2097152){notice($('issue'),t('large'));return}
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
    if(generation!==id)return;
    $('draft').value=text;
    notice($('issue'));
  }catch{if(generation===id)notice($('issue'),t('errfile'))}
  finally{if(generation===id)$('apply').disabled=false}
};
$('apply').onclick=()=>{
  try{
    const raw=$('draft').value;
    if(Tansy.bytes(raw)>2097152)throw Error(t('large'));
    const parsed=JSON.parse(raw);
    const next=normalize(parsed);
    previous={data,demo,filter};
    demo=JSON.stringify(parsed)===JSON.stringify(sample);
    data=next;
    filter='all';
    $('editor').close();
    values();draw();$('rows').scrollTop=0;
  }catch(e){
    notice($('issue'),e instanceof SyntaxError?t('invalid'):e.message);
  }
};
$('undo').onclick=()=>{
  ({data,demo,filter}=previous);
  previous=null;
  values();draw();$('import').focus();
};
function mode(full){
  report=full;
  press($('messages'),!full);
  press($('report'),full);
  $('feedback').textContent='';
  $('payload').value=JSON.stringify(full?plan:{messages:plan.messages},null,2);
  $('payload').scrollTop=0;
}
$('messages').onclick=()=>mode(false);
$('report').onclick=()=>mode(true);
$('review').onclick=()=>{
  $('outCount').textContent=$('ready').textContent+' · '+cost({tokens:plan.used,estimated:plan.estimated})+' '+t('cost');
  const alerts=[];
  if(plan.references)alerts.push(plan.references===1?t('oneRef'):t('refs',{n:plan.references}));
  if(plan.estimated)alerts.push(t('notes'));
  if(!$('notice').hidden)alerts.push($('notice').textContent);
  $('warnings').textContent=alerts.join(' ');
  mode(false);
  $('output').showModal();
};
$('save').onclick=()=>{
  const link=node('a');
  link.href=URL.createObjectURL(new Blob([$('payload').value+'\n'],{type:'application/json'}));
  link.download=report?'packing-report.json':'messages.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
};
$('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('payload').value);$('feedback').textContent=t('copied')}
  catch{$('payload').select();$('feedback').textContent=t('fallback')}
};
let match=[],selected=0;
function focusAction(id){$('search').close();$(id).focus()}
function search(){
  selected=0;
  const term=$('query').value.toLowerCase().trim();
  match=['import','edit','limit','reserve',...filters,'review','help','undo'].filter(id=>
    !$(id).disabled&&!$(id).hidden && (t(id)+' '+words.en[id]).toLowerCase().includes(term));
  const buttons=match.map((id,i)=>{
    const b=node('button',i===selected?'active':'',t(id));
    b.onclick=()=>focusAction(id);
    return b;
  });
  $('results').replaceChildren(...buttons);
  if(!match.length)$('results').textContent=t('none');
}
$('find').onclick=()=>{$('query').value='';search();$('search').showModal();$('query').focus()};
$('query').oninput=search;
$('query').onkeydown=e=>{
  if(!match.length)return;
  if(e.key==='Enter'){e.preventDefault();focusAction(match[selected])}
  if(['ArrowDown','ArrowUp'].includes(e.key)){
    e.preventDefault();
    selected=(selected+(e.key==='ArrowDown'?1:-1)+match.length)%match.length;
    all('#results button').forEach((b,i)=>b.classList.toggle('active',i===selected));
  }
};
document.addEventListener('keydown',e=>{
  if(e.altKey&&(e.code==='Slash'||e.key==='/')&&!document.querySelector('dialog[open]')){
    e.preventDefault();
    $('find').onclick();
  }
});
values();
localize();
