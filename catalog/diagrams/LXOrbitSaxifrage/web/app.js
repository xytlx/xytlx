const $=id=>document.getElementById(id);
const all=sel=>[...document.querySelectorAll(sel)];
const put=(id,text)=>{$(id).textContent=text};
const escapeText=Orbit.xml;
const key='LXOrbitSaxifrage.language';
let language='en';
try {if(localStorage.getItem(key)==='zh-CN') language='zh-CN'} catch {}
const t=k=>messages[language][k];
const sample='source,target,value\nReservoir,Treatment,85\nTreatment,Industry,54\nIndustry,Recovery,46\nRecovery,Farms,28\nFarms,Wetlands,33\nWetlands,Reservoir,38\nTreatment,Farms,26\nIndustry,Industry,12\nRecovery,Treatment,22\nReservoir,Treatment,14';
const unpack=result=>result.edges.map(({source,target,value})=>({source,target,value}));
let data={edges:unpack(Orbit.flow({text:sample})),sample:true};
let rotation=0,view,timer;
const historyStack=[];
function toast(message) {
  clearTimeout(timer);
  put('notice',message);$('notice').hidden=false;
  timer=setTimeout(()=>{$('notice').hidden=true},2400);
}
function translate() {
  document.documentElement.lang=language;
  document.title=t('title')+' · LXOrbitSaxifrage';
  for(const el of all('[data-t]')) el.textContent=t(el.dataset.t);
  for(const el of all('[data-a]')){
    el.title=t(el.dataset.a);el.setAttribute('aria-label',el.title);
  }
  $('en').setAttribute('aria-pressed',language==='en');
  $('zh').setAttribute('aria-pressed',language==='zh-CN');
  $('notice').hidden=true;
  draw();
}
for(const [id,lang] of [['en','en'],['zh','zh-CN']]) $(id).onclick=()=>{
  language=lang;translate();
  try{localStorage.setItem(key,language)} catch {toast(t('blocked'))}
};
function describe(e) {
  return [e.source+' → '+e.target,e.value,e.loop?t('loopOne'):'',e.feedback?t('feedback'):'',e.repeat?t('repeatOne'):''].filter(Boolean).join(' · ');
}
const dot=color=>'<i class="dot" style="background:'+color+'"></i>';
function row(e) {
  const desc=escapeText(describe(e));
  const marks=(e.loop?icons.reset:'')+(e.repeat?icons.repeat:'');
  return '<button class="flowGrid row" data-row="'+e.id+'" title="'+desc+'" aria-label="'+t('edit')+' '+e.id+' · '+desc+'">'+
    '<span class="idx">'+String(e.id).padStart(2,'0')+'</span><span>'+dot(e.color)+escapeText(e.source)+'</span>'+
    '<span>'+icons.arrow+'</span><span>'+escapeText(e.target)+'</span><span>'+e.value+'</span>'+
    '<span class="marks '+(marks?'':'pen')+'">'+(marks||icons.pen)+'</span></button>';
}
function balanceRow(n,i,max) {
  const width=Math.abs(n.net)*50/max;
  const name=escapeText(n.name),net=(n.net>0?'+':'')+n.exact[2];
  const hint=[name,t('inflow')+' '+n.exact[0],t('outflow')+' '+n.exact[1],n.status+' '+net].join(' · ');
  return '<button class="netGrid row" data-index="'+i+'" title="'+hint+'" aria-label="'+hint+'">'+
    '<span>'+dot(n.color)+name+'</span><span>'+n.exact[0]+'</span><span>'+n.exact[1]+'</span><span>'+net+'</span>'+
    '<span class="bar"><i class="'+(n.net<0?'out':'')+'" style="width:'+width+'%;'+(n.net<0?'right':'left')+':50%"></i></span></button>';
}
function draw(){
  const old=$('node').value, names=[...new Set(data.edges.flatMap(e=>[e.source,e.target]))];
  const scroll=[$('flows').scrollTop,$('balance').scrollTop];
  $('node').replaceChildren(new Option(t('node'),''),...names.map(n=>new Option(n,n)));
  $('names').replaceChildren(...names.map(n=>new Option(n,n)));
  if(names.includes(old)) $('node').value=old;
  const node=$('node').value||undefined,mode=$('mode').value;
  const raw=$('minimum').value.trim(),minimum=Number(raw);
  const invalid=raw!=='' && (!/^(?:\d+(\.\d{0,6})?|\.\d{1,6})$/.test(raw)||minimum>1e9);
  $('minimum').setAttribute('aria-invalid',invalid);
  view=data.edges.length&&!invalid ? Orbit.flow({edges:data.edges,node,mode,minimum,rotation,language}) : {nodes:[],edges:[],totalExact:'0',svg:''};
  const {edges,nodes}=view;
  const title=(data.sample?t('sample'):data.file||t('custom'))+(data.edited?' · '+t('changed'):'');
  put('origin',title);$('origin').title=title;
  put('nodeCount',nodes.length);put('edgeCount',edges.length);put('total',view.totalExact);
  $('total').title=view.totalExact;
  put('degrees',rotation+'°');put('readout',t('readout'));
  put('visible',edges.length+' / '+data.edges.length);
  $('chart').innerHTML=view.svg;
  $('empty').hidden=!!edges.length;
  const reason=invalid?t('minError'):t(data.edges.length?'noMatch':'noData');
  put('emptyTitle',reason);put('emptyHint',data.edges.length?'':t('noRows'));
  put('emptyAction',t(data.edges.length?'clear':'import'));
  $('undo').disabled=!historyStack.length;
  for(const id of ['csv','svg','rotate','back']) $(id).disabled=!edges.length;
  const placeholder='<p>'+reason+'</p>';
  $('flows').innerHTML=edges.map(row).join('')||placeholder;
  const max=Math.max(0.000001,...nodes.map(n=>Math.abs(n.net)));
  $('balance').innerHTML=nodes.map((n,i)=>balanceRow(n,i,max)).join('')||placeholder;
  const count=nodes.filter(n=>n.net!==0).length;
  $('flags').innerHTML=(count?icons.warn:'')+count+' '+t('nonzero');
  $('flags').title=t('balanceNote');
  $('flows').scrollTop=scroll[0];$('balance').scrollTop=scroll[1];
}
function highlight(id) {
  const edge=view.edges.find(e=>e.id===id);
  for(const p of all('[data-edge]')){
    p.classList.toggle('dim',!!edge&&+p.dataset.edge!==id);
    p.classList.toggle('hot',+p.dataset.edge===id);
  }
  for(const b of all('[data-row]')) b.classList.toggle('highlight',+b.dataset.row===id);
  put('readout',edge?describe(edge):t('readout'));
}
function focusNode(index) {
  const n=view.nodes[index].name;
  $('node').value=$('node').value===n?'':n;
  draw();$('node').focus({preventScroll:true});
}
$('chart').onclick=e=>{
  const edge=e.target.closest('[data-edge]'),node=e.target.closest('[data-node]');
  if(edge) edit(+edge.dataset.edge);
  if(node) focusNode(+node.dataset.node);
};
$('balance').onclick=e=>{const row=e.target.closest('[data-index]');if(row) focusNode(+row.dataset.index)};
$('flows').onclick=e=>{const row=e.target.closest('[data-row]');if(row) edit(+row.dataset.row)};
for(const id of ['chart','flows']) {
  $(id).onmouseover=e=>{
    const d=e.target.closest('[data-edge],[data-row]')?.dataset;
    highlight(d?+(d.edge||d.row):0);
  };
  $(id).onmouseleave=()=>highlight(0);
}
$('flows').onfocusin=e=>highlight(+e.target.dataset.row);
$('flows').onfocusout=()=>highlight(0);
function reset() {
  $('node').value='';$('mode').value='all';$('minimum').value='';
}
$('reset').onclick=()=>{reset();draw()};
$('node').onchange=$('mode').onchange=$('minimum').oninput=draw;
$('emptyAction').onclick=()=>$(data.edges.length?'reset':'import').click();
for(const [id,step] of [['rotate',15],['back',-15]]) $(id).onclick=()=>{
  rotation=(rotation+step+360)%360;draw();
};
$('expand').onclick=()=>{
  const wide=$('workspace').classList.toggle('wide');
  $('expand').dataset.a=wide?'restore':'full';
  $('expand').innerHTML=wide?icons.restore:icons.expand;
  translate();
};
$('info').onclick=$('help').onclick=()=>$('guide').showModal();
for(const b of all('[data-close]')) b.onclick=()=>b.closest('dialog').close();
function change(next,status,replace=false){
  historyStack.push({data,node:$('node').value,mode:$('mode').value,minimum:$('minimum').value,rotation});
  if(historyStack.length>50) historyStack.shift();
  data=next;
  if(replace){reset();rotation=0;$('flows').scrollTop=$('balance').scrollTop=0}
  draw();toast(t(status));
}
$('undo').onclick=()=>{
  const last=historyStack.pop();
  data=last.data;rotation=last.rotation;
  $('mode').value=last.mode;$('minimum').value=last.minimum;
  draw();$('node').value=last.node;draw();toast(t('undone'));
};
let editID;
function edit(id) {
  editID=id;
  const e=data.edges[id-1];
  $('source').value=e?.source||'';$('target').value=e?.target||'';$('amount').value=e?.value||'';
  put('editTitle',id?t('edit')+' #'+id:t('add'));
  $('remove').hidden=!id;put('editError','');
  $('editDialog').showModal();$('source').focus();
}
$('add').onclick=()=>edit(0);
$('editor').onsubmit=e=>{
  e.preventDefault();
  const edges=[...data.edges];
  try{
    const raw=$('amount').value.trim();
    const entry={source:$('source').value,target:$('target').value,value:/^\+?(?:\d+(?:\.\d{0,6})?|\.\d{1,6})$/.test(raw)?Number(raw):NaN};
    edges[editID?editID-1:edges.length]=entry;
    Orbit.flow({edges,language});
  }catch(err){put('editError',err.message);return}
  $('editDialog').close();
  change({...data,edges,edited:true},'updated');
  const id=editID||edges.length;
  const result=document.querySelector('[data-row="'+id+'"]');
  if(result && !editID) result.scrollIntoView({block:'nearest'});
  if(!result) toast(t('updated')+' · '+t('clear'));
};
$('remove').onclick=()=>{
  $('editDialog').close();
  change({...data,edges:data.edges.filter((_,i)=>i!==editID-1),edited:true},'removed');
};
function save(file,text,mime) {
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([text],{type:mime+';charset=utf-8'}));
  a.download=file;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  toast(t('done'));
}
$('svg').onclick=()=>save('flow.svg',view.svg,'image/svg+xml');
$('csv').onclick=()=>save('balance.csv','\uFEFF'+view.csv,'text/csv');
function table(edges,protect=false){
  const quote=s=>Orbit.cell(protect&&/^[\s\u200B-\u200F]*[=+\-@＝＋－＠]/u.test(s)?"'"+s:s);
  const head=[t('source'),t('target'),t('value')].join('\t');
  return [head,...edges.map(e=>[quote(e.source),quote(e.target),e.value].join('\t'))].join('\n');
}
let draft,readToken=0;
function busy(on) {
  for(const id of ['raw','useSample','apply','browse','saveTable']) $(id).disabled=on;
}
function openTable(current){
  draft=current?{...data}:{};
  put('importTitle',t(current?'editAll':'import'));
  put('filename',draft.file||'');put('importError','');
  $('file').value='';$('raw').value=current?table(data.edges):'';
  busy(false);
  $('importDialog').showModal();$('raw').focus();
}
$('import').onclick=()=>openTable(false);
$('editAll').onclick=()=>openTable(true);
$('useSample').onclick=()=>{
  draft={sample:true};$('raw').value=sample;put('filename',t('sample'));put('importError','');
};
$('raw').oninput=()=>{draft.edited=!!(draft.sample||draft.file);put('importError','')};
$('browse').onclick=()=>{$('file').value='';$('file').click()};
$('importDialog').onclose=()=>{readToken++};
$('file').onchange=async()=>{
  const f=$('file').files[0];if(!f)return;
  const token=++readToken;
  busy(true);put('importError',t('read'));
  try {
    if(f.size>262144) throw Error();
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
    if(token!==readToken)return;
    draft={file:f.name};$('raw').value=text;
    put('filename',f.name);put('importError','');
  }catch {if(token===readToken)put('importError',t('readError'))}
  finally{if(token===readToken)busy(false)}
};
function parseDraft(){
  try{return unpack(Orbit.flow({text:$('raw').value,language}))}
  catch(e){put('importError',e.message)}
}
$('apply').onclick=()=>{
  const edges=parseDraft();if(!edges)return;
  $('importDialog').close();change({...draft,edges},'ready',true);
};
$('saveTable').onclick=()=>{
  const edges=parseDraft();if(edges)save('flows.tsv','\uFEFF'+table(edges,true),'text/tab-separated-values');
};
let focusBack;
function matches(){
  const query=$('search').value.trim().toLowerCase();
  $('matches').replaceChildren();
  for(const id of ['import','svg','csv','editAll','add','undo','node','mode','minimum','reset','rotate','back','expand','help','zh','en']) {
    const el=$(id);
    const title=el.title||t(id)||el.textContent;
    if(el.disabled||!el.getClientRects().length||!title.toLowerCase().includes(query))continue;
    const b=document.createElement('button');
    b.textContent=title;
    if(!$('matches').children.length)b.className='chosen';
    b.onclick=()=>{focusBack=el;$('palette').close();el.focus()};
    $('matches').appendChild(b);
  }
  if(!$('matches').children.length)put('matches',t('none'));
}
$('find').onclick=()=>{
  focusBack=document.activeElement;$('search').value='';matches();
  $('palette').showModal();$('search').focus();
};
$('palette').onclose=()=>focusBack?.focus();
$('search').oninput=matches;
$('search').onkeydown=e=>{
  if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('matches').querySelector('button')?.click()}
};
document.addEventListener('keydown',e=>{
  if(e.altKey&&(e.code==='Slash'||e.key==='/')&&!document.querySelector('dialog[open]')){
    e.preventDefault();$('find').click();
  }
});
translate();
