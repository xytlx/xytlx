'use strict';
const $=id=>document.getElementById(id);
const all=s=>[...document.querySelectorAll(s)];
const ns='http://www.w3.org/2000/svg';
const icons={
  import:'M12 16V3m-5 5 5-5 5 5M4 14v5q0 2 2 2h12q2 0 2-2v-5',
  export:'M12 3v13m-5-5 5 5 5-5M4 14v5q0 2 2 2h12q2 0 2-2v-5',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4.5 2.6Q12 12.5 12 14m0 3v.1',
  edit:'M14 5H5q-2 0-2 2v12q0 2 2 2h12q2 0 2-2v-7M16 5l3-3 3 3-11 11-4 1 1-4zM16 5l3 3',
  search:'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0m-2 5 5 6',
  up:'M12 20V4m-7 7 7-7 7 7',down:'M12 4v16m-7-7 7 7 7-7',left:'M20 12H4m7-7-7 7 7 7',
  scope:'M9 3H4v5m11-5h5v5M9 21H4v-5m11 5h5v-5M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  panel:'M3 4h18v16H3zM9 4v16',drop:'m6 9 6 6 6-6',right:'m9 6 6 6-6 6',
  lr:'M2 9h5v6H2zm15-6h5v5h-5zm0 13h5v5h-5zM7 12h5M17 5.5h-5v13h5',
  levels:'m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  spacing:'M3 4v16M21 4v16M7 12h10m-7-3-3 3 3 3m4-6 3 3-3 3',
  undo:'M4 10h10a6 6 0 0 1 0 12M9 5l-5 5 5 5',redo:'M20 10H10a6 6 0 0 0 0 12M15 5l5 5-5 5',
  minus:'M5 12h14',plus:'M5 12h14M12 5v14',close:'M6 6l12 12M18 6 6 18',
  fit:'M9 3H3v6m12-6h6v6M9 21H3v-6m12 6h6v-6',
  check:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M7.5 12l3 3 6-6',
  shield:'M12 2Q6 5 4 5v6q0 7 8 11 8-4 8-11V5q-2 0-8-3Zm-4 9 3 3 5-5',
  file:'M3 6h7l2 3h9v11H3zM3 10h18',
  picture:'M3 4h18v16H3zM3 17l6-6 5 5 2-2 5 5M17 9a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
  code:'m8 6-6 6 6 6m8-12 6 6-6 6m-3-15-2 18',
  leaf:'M5 17C1 3 14 7 21 3c0 10-3 19-15 15M3 21l12-11',
  sprout:'M12 21v-7C10 8 5 7 2 7q0 9 10 9M12 12Q12 3 22 3q0 10-10 10',
  tree:'M12 2 5 12h4l-6 6h18l-6-6h4zM12 18v4',
  house:'M2 21V10L12 3l10 7v11zM2 10h20M8 21V10l4-7 4 7v11',
  water:'M2 7q3-4 7 0t7 0 6 0M2 12q3-4 7 0t7 0 6 0M2 17q3-4 7 0t7 0 6 0',
  branch:'M5 4v13q0 2 2 2h9M5 9h11M16 6h5v5h-5zm0 10h5v5h-5z'
};
function svg(tag,attrs={},value) {
  const node=document.createElementNS(ns,tag);
  for(const [key,val] of Object.entries(attrs))node.setAttribute(key,val);
  if(value!==undefined)node.textContent=value;
  return node;
}
function icon(key,size=18,color='currentColor') {
  const node=svg('svg',{width:size,height:size,viewBox:'0 0 24 24',fill:'none',stroke:color,'stroke-width':1.8,
    'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'});
  node.append(svg('path',{d:icons[key]}));
  return node;
}
function element(tag,cls,text) {
  const node=document.createElement(tag);
  node.className=cls;
  if(text!==undefined)node.textContent=text;
  return node;
}
const languageKey='LXTreeLamella.language';
let lang='en';
try {if(localStorage.getItem(languageKey)==='zh-CN')lang='zh-CN'} catch {}
const t=(key,...args)=>words[key][lang==='en'?0:1].replace(/\{(\d+)\}/g,(_,n)=>args[n]);
const sampleMap=new Map(sampleData.map(row=>[row[0],row]));
const example=()=>sampleData.map(([id,parent,en,zh])=>({id,parent,label:lang==='en'?en:zh}));
let state={data:example(),sample:true,selected:'tropic',scope:'',levels:0,folded:new Set(),dir:'lr',spacing:1,highlight:true};
let graph,groups,lookup,zoom=1,auto=true,timer;
const past=[],future=[];
const canvas=$('canvas'),paper=$('paper');
function translate(){
  document.documentElement.lang=lang;
  document.title='LXTreeLamella · '+t('title');
  for(const b of all('.languages button'))b.setAttribute('aria-pressed',b.lang===lang);
  for(const el of all('[data-t]'))el.textContent=t(el.dataset.t);
  for(const el of all('[data-icon]')){
    const name=el.dataset.icon;
    el.replaceChildren(icon(name,name==='drop'?14:name==='help'?21:el.closest('footer')?16:18));
    if(el.dataset.t)el.append(document.createTextNode(t(el.dataset.t)));
  }
  for(const el of all('[data-tip]')){
    el.title=t(el.dataset.tip);
    el.setAttribute('aria-label',el.title);
  }
  for(const el of all('[data-label]'))el.setAttribute('aria-label',t(el.dataset.label));
  $('search').placeholder=t('find');
  $('search').setAttribute('aria-label',t('find'));
  $('notice').textContent='';
}
function notify(msg){
  clearTimeout(timer);$('notice').textContent=msg;
  timer=setTimeout(()=>$('notice').textContent='',3100);
}
function setLanguage(value) {
  lang=value;
  try{localStorage.setItem(languageKey,lang)}catch{}
  translate();render();
  if(editor.open){
    $('editorTitle').textContent=t(editor.dataset.heading);
    $('hint').textContent=t(hintKeys[format.value]);
    if(problem)showProblem(problem);
    if($('apply').disabled)busy(true);
  }
}
$('en').onclick=()=>setLanguage('en');
$('zh').onclick=()=>setLanguage('zh-CN');
function snapshot(){return {...state,folded:new Set(state.folded)}}
function change(fn,refit=true){
  past.push(snapshot());if(past.length>40)past.shift();
  future.length=0;fn();render(refit);
}
function restore(from,to){
  if(!from.length)return;
  to.push(snapshot());state=from.pop();$('search').value='';render(true);
}
$('undo').onclick=()=>restore(past,future);
$('redo').onclick=()=>restore(future,past);

const ctx=document.createElement('canvas').getContext('2d');
const family='"Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';
function measure(n,d,children){
  const font=d===0?18:d===1?16:15, weight=d<2?650:children?600:500;
  ctx.font=weight+' '+font+'px '+family;
  const lines=[];
  let line='';
  for(const char of n.label){
    const next=line+char;
    if(line && ctx.measureText(next).width>178){lines.push(line);line=char}
    else line=next;
  }
  lines.push(line);
  const text=Math.ceil(Math.max(...lines.map(line=>ctx.measureText(line).width)));
  const w=Math.max([188,166,148,136][Math.min(d,3)],text+(d===0?70:62));
  const h=[62,54,46,42][Math.min(d,3)]+(lines.length-1)*22;
  return {w,h,font,weight,lines};
}
function symbol(n){
  return state.sample?sampleMap.get(n.id)[4]:!n.d?'sprout':n.has?'branch':'leaf';
}
function port(n,out){
  const {x,y,w,h}=n;
  switch(state.dir){
    case 'lr':return [x+(out?w:0),y+h/2];
    case 'rl':return [x+(out?0:w),y+h/2];
    case 'tb':return [x+w/2,y+(out?h:0)];
    case 'bt':return [x+w/2,y+(out?0:h)];
  }
}
// Quarter turns keep each route in the gutter between adjacent ranks.
function connector(a,b){
  const h=['lr','rl'].includes(state.dir);
  const [x,y]=h?a:[a[1],a[0]], [u,v]=h?b:[b[1],b[0]];
  const pt=(x,y)=>h?x+' '+y:y+' '+x;
  const middle=(x+u)/2,r=Math.min(Math.abs(y-v)/2,14,Math.abs(x-u)/4);
  const dx=r*Math.sign(u-x),dy=r*Math.sign(v-y);
  return 'M'+pt(x,y)+' L'+pt(middle-dx,y)+' Q'+pt(middle,y)+' '+pt(middle,y+dy)+
    ' L'+pt(middle,v-dy)+' Q'+pt(middle,v)+' '+pt(middle+dx,v)+' L'+pt(u,v);
}
function draw(){
  paper.replaceChildren();
  paper.setAttribute('viewBox','0 0 '+graph.width+' '+graph.height);
  const highlighted=new Set(state.highlight?graph.path:[]);
  const edges=[],lit=[];
  for(const p of graph.nodes){
    for(const n of p.children){
      const hot=highlighted.has(n.id);
      (hot?lit:edges).push(svg('path',{d:connector(port(p,true),port(n,false)),fill:'none',
        stroke:hot?'#4478e2':'#407869','stroke-width':hot?3:1.9,'stroke-linejoin':'round'}));
    }
  }
  paper.append(...edges,...lit);
  for(const n of graph.nodes){
    const root=n.d===0,major=n.d===1,selected=n.id===state.selected,active=highlighted.has(n.id);
    const ink=root?'#fcfcfe':selected?'#1447ab':'#173f35';
    const fill=root?'#154f43':selected?'#cdf6fa':major?'#dfede3':'#fdfefe';
    const stroke=selected||active&&!root?'#4478e2':root?'#154f43':major?'#79a28b':'#a8bbac';
    const g=svg('g',{class:'node',transform:'translate('+n.x+' '+n.y+')','data-node':n.id});
    g.append(svg('title',{},n.label+' · '+n.id));
    g.append(svg('rect',{width:n.w,height:n.h,rx:root?13:10,fill,stroke,'stroke-width':selected?2.5:active?1.8:1.25}));
    const s=root?25:major?22:18;
    const pic=icon(symbol(n),s,root?'#c8d8fa':selected?'#195adc':major?'#1c5b47':'#477960');
    pic.setAttribute('x',root?17:15);pic.setAttribute('y',(n.h-s)/2);
    g.append(pic);
    n.lines.forEach((line,i)=>{
      const text=svg('text',{x:(root?17:15)+s+10,y:n.h/2+(i-(n.lines.length-1)/2)*22+n.font*.34,
        'font-family':family,'font-size':n.font,'font-weight':n.weight,fill:ink,'xml:space':'preserve'},line);
      g.append(text);
    });
    paper.append(g);
    if(n.has){
      const [x,y]=port(n,true);
      const handle=svg('g',{class:'toggle','data-toggle':n.id,transform:'translate('+x+' '+y+')'});
      handle.append(svg('title',{},t(n.closed?'expand':'collapse',n.label)),
        svg('circle',{r:13,fill:'transparent'}),
        svg('circle',{r:9,fill:'#fdfefe',stroke:active?'#2967e2':'#4b806e','stroke-width':1.5}),
        svg('path',{d:n.closed?'M-4 0h8M0-4v8':'M-4 0h8',stroke:active?'#185adf':'#255b49','stroke-width':1.7,'stroke-linecap':'round'}));
      paper.append(handle);
    }
  }
}
function sizeView(scale){
  if(!graph||!canvas.clientWidth)return;
  const fit=Math.min(1.28,canvas.clientWidth/graph.width,canvas.clientHeight/graph.height);
  const min=Math.min(.18,fit);
  zoom=auto?fit:Math.max(min,Math.min(3,scale??zoom));
  paper.style.width=Math.floor(graph.width*zoom)+'px';
  paper.style.height=Math.floor(graph.height*zoom)+'px';
  $('percent').textContent=Math.max(.1,Math.round(zoom*1000)/10).toFixed(zoom<.1?1:0)+'%';
  $('plus').disabled=zoom>=3;$('minus').disabled=zoom<=min;
}
function magnify(next){
  const cx=(canvas.scrollLeft+canvas.clientWidth/2)/$('stage').offsetWidth;
  const cy=(canvas.scrollTop+canvas.clientHeight/2)/$('stage').offsetHeight;
  auto=false;sizeView(next);
  canvas.scrollLeft=cx*$('stage').offsetWidth-canvas.clientWidth/2;
  canvas.scrollTop=cy*$('stage').offsetHeight-canvas.clientHeight/2;
}
$('fit').onclick=()=>{auto=true;sizeView()};
$('plus').onclick=()=>magnify(zoom*1.25);
$('minus').onclick=()=>magnify(zoom/1.25);
$('percent').onclick=()=>magnify(1);
new ResizeObserver(()=>sizeView()).observe(canvas);
let drag;
canvas.onpointerdown=e=>{
  if(e.button!==0||e.target.closest('.node,.toggle'))return;
  drag=[e.clientX+canvas.scrollLeft,e.clientY+canvas.scrollTop];
  canvas.setPointerCapture(e.pointerId);canvas.classList.add('dragging');
};
canvas.onpointermove=e=>{if(drag){canvas.scrollLeft=drag[0]-e.clientX;canvas.scrollTop=drag[1]-e.clientY}};
canvas.onlostpointercapture=()=>{drag=null;canvas.classList.remove('dragging')};
paper.onclick=e=>{
  const fold=e.target.closest('.toggle'),node=e.target.closest('.node');
  if(fold)toggle(fold.dataset.toggle);
  else if(node)select(node.dataset.node);
};

function locate(id,key='select'){
  return all('#list [data-'+key+']').find(b=>b.dataset[key]===id);
}
function centerSelection(){
  const n=graph.nodes.find(n=>n.id===state.selected);
  canvas.scrollLeft=(n.x+n.w/2)*zoom-canvas.clientWidth/2;
  canvas.scrollTop=(n.y+n.h/2)*zoom-canvas.clientHeight/2;
}
function select(id){
  const searching=$('search').value!=='';
  const target=lookup.get(id);
  if(!target)return;
  if(searching){
    $('search').value='';
    for(let node=target;node && node.id!==state.scope;node=lookup.get(node.parent))state.folded.delete(node.parent);
    state.levels=0;
  }
  state.selected=id;
  render(searching);
  const entry=locate(id);
  entry?.scrollIntoView({block:'nearest'});
  if(!auto)centerSelection();
}
function toggle(id){
  const n=graph.nodes.find(n=>n.id===id);
  if(!n?.has)return;
  change(()=>{
    if(n.closed){
      // Convert a depth limit into individual folds before opening only one branch.
      if(state.levels && n.d+1>=state.levels){
        for(const other of graph.nodes)if(other.closed)state.folded.add(other.id);
        state.levels=0;
      }
      state.folded.delete(id);
    }else state.folded.add(id);
  });
}
function outline(){
  const query=$('search').value.trim().toLowerCase();
  const list=$('list'),scroll=list.scrollTop;
  const rows=query?Tree.layout(state.data,{scope:state.scope}).nodes.filter(n=>
    n.label.toLowerCase().includes(query)||n.id.toLowerCase().includes(query)):graph.nodes;
  list.replaceChildren();
  if(!rows.length)list.append(element('p','',t('none')));
  for(const n of rows){
    const selected=n.id===state.selected;
    const row=element('div','entry'+(selected?' selected':'')+(!n.d?' root':'')+(n.has?' branch':''));
    row.style.setProperty('--depth',query?0:Math.min(n.d,6));
    if(n.has&&!query){
      const fold=element('button','fold');
      fold.dataset.fold=n.id;
      fold.title=t(n.closed?'expand':'collapse',n.label);
      fold.setAttribute('aria-label',fold.title);
      fold.setAttribute('aria-expanded',!n.closed);
      fold.append(icon(n.closed?'right':'drop',14));
      fold.onclick=()=>{toggle(n.id);locate(n.id,'fold')?.focus({preventScroll:true})};
      row.append(fold);
    }else if(!query)row.append(element('span','indent'));
    const btn=element('button','name');
    btn.dataset.select=n.id;
    btn.title=n.label+' · '+n.id;
    btn.setAttribute('aria-label',btn.title);
    btn.setAttribute('aria-pressed',selected);
    btn.append(icon(symbol(n),16),element('span','label',n.label));
    if(query||n.has)btn.append(element('span','number',query?n.id:groups.get(n.id).length));
    btn.onclick=()=>{select(n.id);locate(n.id)?.focus({preventScroll:true})};
    btn.onkeydown=e=>{
      const controls=all('#list .name'),i=controls.indexOf(btn);
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){
        e.preventDefault();controls[i+(e.key==='ArrowDown'?1:-1)]?.focus();
      }
      if(!query && n.has && e.key===(n.closed?'ArrowRight':'ArrowLeft')){
        e.preventDefault();toggle(n.id);locate(n.id)?.focus();
      }
    };
    row.append(btn);list.append(row);
  }
  list.scrollTop=scroll;
}
function render(refit=false){
  if(state.sample)state.data=state.data.map(n=>({...n,label:sampleMap.get(n.id)[lang==='en'?2:3]}));
  groups=Tree.index(state.data);
  lookup=new Map(state.data.map(n=>[n.id,n]));
  graph=Tree.layout(state.data,state,measure);
  if(!graph.path.length){
    const visible=new Set(graph.nodes.map(n=>n.id));
    let n=lookup.get(state.selected);
    while(n&&!visible.has(n.id))n=lookup.get(n.parent);
    state.selected=n?.id||graph.nodes[0].id;
    graph=Tree.layout(state.data,state,measure);
  }
  const chosen=lookup.get(state.selected),siblings=groups.get(chosen.parent);
  $('chosen').textContent=chosen.label;$('chosen').title=chosen.label;
  $('identifier').textContent='ID · '+chosen.id;$('identifier').title=chosen.id;
  $('up').disabled=chosen===siblings[0]||state.scope===chosen.id;
  $('down').disabled=chosen===siblings.at(-1)||state.scope===chosen.id;
  $('isolate').disabled=state.scope===chosen.id||(!chosen.parent&&groups.get('').length===1);
  $('scopeBar').hidden=!state.scope;
  $('scopeName').textContent=lookup.get(state.scope)?.label||'';
  $('sampleTag').hidden=!state.sample;
  $('title').textContent=state.sample?lookup.get('garden').label:groups.get('').length===1?groups.get('')[0].label:t('untitled');
  $('direction').value=state.dir;
  $('dirIcon').style.transform='rotate('+({lr:0,tb:90,rl:180,bt:-90})[state.dir]+'deg)';
  $('levels').replaceChildren(new Option(t('all'),'0'));
  for(let i=1;i<=graph.maxDepth;i++)$('levels').add(new Option(i===1?t('one'):t('level',i),String(i)));
  $('levels').value=String(state.levels);
  if(state.folded.size){
    const folded=new Option(t('custom'),'custom',false,true);
    folded.disabled=true;$('levels').add(folded);
  }
  $('spacing').value=String(state.spacing);
  $('highlight').setAttribute('aria-pressed',state.highlight);
  $('undo').disabled=!past.length;$('redo').disabled=!future.length;
  $('panel').setAttribute('aria-expanded',!$('sidebar').hidden);
  $('state').replaceChildren(icon('check',16),document.createTextNode(t('ready')));
  const total=state.data.length;
  $('stats').textContent=lang==='en'?
    [total+' '+t(total===1?'node':'nodes'),graph.nodes.length+' visible',graph.roots+' '+t(graph.roots===1?'root':'roots'),
     graph.maxDepth===1?t('one'):t('level',graph.maxDepth)].join('  ·  '):
    t('stats',total,graph.nodes.length,graph.roots,graph.maxDepth);
  $('trail').replaceChildren();
  $('trail').title=graph.path.map(id=>lookup.get(id).label).join(' / ');
  for(const id of graph.path.slice(-4)){
    if($('trail').children.length)$('trail').append(icon('right',13));
    $('trail').append(element('span','',lookup.get(id).label));
  }
  outline();draw();
  if(refit)auto=true;
  sizeView();
  if(refit && zoom<.30){
    auto=false;
    sizeView(.9);
    centerSelection();
  }
}
$('search').oninput=outline;
$('search').onkeydown=e=>{if(e.key==='Enter')document.querySelector('#list .name')?.click()};
$('panel').onclick=()=>{
  $('sidebar').hidden=!$('sidebar').hidden;
  $('panel').setAttribute('aria-expanded',!$('sidebar').hidden);
};
$('direction').onchange=e=>change(()=>state.dir=e.target.value);
$('spacing').onchange=e=>change(()=>state.spacing=Number(e.target.value));
$('levels').onchange=e=>change(()=>{state.levels=Number(e.target.value);state.folded.clear()});
$('highlight').onclick=()=>change(()=>state.highlight=!state.highlight,false);
for(const [id,step] of [['up',-1],['down',1]])$(id).onclick=()=>{
  change(()=>state.data=Tree.move(state.data,state.selected,step),false);
  locate(state.selected)?.scrollIntoView({block:'nearest'});
};
function focusBranch(id){
  change(()=>{
    $('search').value='';
    state.scope=id;state.levels=0;state.folded.clear();
  });
}
$('isolate').onclick=()=>focusBranch(state.selected);
$('back').onclick=()=>{focusBranch('');$('isolate').focus()};
const editor=$('editor'),source=$('source'),format=$('format'),issue=$('issue');
const languageButtons=document.querySelector('.languages');
const hintKeys={outline:'hintOutline',table:'hintTable',json:'hintJson'};
let problem=null;
function showProblem(error){
  problem=error;
  issue.textContent=error?t(format.value==='json'?'item':'line',error.line||1,t(error.code||'row',error.detail)):'';
  if(error?.code==='read')issue.textContent=t('read');
}
const placeholder={
  outline:'A\n  B\n  C\n    D',
  table:'id,parent,label\na,,A\nb,a,B',
  json:'[{"id":"a","parent":"","label":"A"}]'
};
function hint(){
  showProblem(null);
  $('hint').textContent=t(hintKeys[format.value]);
  source.placeholder=placeholder[format.value];
}
function prepare(mode){
  editor.dataset.origin=mode;
  editor.dataset.heading=mode==='edit'?'edit':'import';
  $('editorTitle').textContent=t(editor.dataset.heading);
  format.value=mode==='import'?'outline':'table';
  source.value=mode==='import'?'':Tree.table(mode==='edit'?state.data:example());
  hint();
  if(!editor.open){
    $('editorTitle').after(languageButtons);
    editor.showModal();
  }
  source.focus();source.scrollTop=0;source.setSelectionRange(0,0);
}
for(const el of all('.close'))el.onclick=()=>el.closest('dialog').close();
$('import').onclick=()=>prepare('import');
$('edit').onclick=()=>prepare('edit');
$('help').onclick=()=>$('guide').showModal();
$('sample').onclick=()=>prepare('sample');
$('example').onclick=()=>{$('guide').close();prepare('sample')};
format.onchange=hint;
source.oninput=()=>showProblem(null);
$('openFile').onclick=()=>$('file').click();
let readId=0;
function busy(loading){
  $('apply').disabled=loading;$('openFile').disabled=loading;$('sample').disabled=loading;
  source.readOnly=loading;format.disabled=loading;
  $('apply').textContent=t(loading?'reading':'apply');
}
editor.onclose=()=>{
  if(editor.open)return;
  readId++;busy(false);
  document.querySelector('.topActions').prepend(languageButtons);
};
$('file').onchange=async e=>{
  const file=e.target.files[0];
  if(!file)return;
  e.target.value='';
  const current=++readId;
  busy(true);showProblem(null);
  try{
    if(file.size>1048576)throw Error();
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    if(current!==readId)return;
    format.value=/\.json$/i.test(file.name)?'json':/\.[ct]sv$/i.test(file.name)?'table':'outline';
    editor.dataset.origin='file';source.value=text;hint();source.focus();
  }catch{
    if(current===readId)showProblem({code:'read'});
  }finally{if(current===readId)busy(false)}
};
$('apply').onclick=()=>{
  let data;
  try{data=Tree.parse(source.value,format.value)}
  catch(e){
    showProblem(e);
    source.focus();
    if(format.value!=='json'){
      const lines=source.value.split('\n');
      const start=lines.slice(0,e.line-1).reduce((sum,line)=>sum+line.length+1,0);
      source.setSelectionRange(start,start+(lines[e.line-1]?.length||0));
    }
    return;
  }
  const sample=editor.dataset.origin==='sample' && Tree.table(data)===Tree.table(example());
  editor.close();$('search').value='';
  change(()=>Object.assign(state,{data,sample,scope:'',selected:data[0].id,levels:0,folded:new Set()}));
  $('list').scrollTop=0;notify(t('applied'));
};
$('export').onclick=()=>{
  $('svgDesc').textContent=t('visible',graph.nodes.length);
  $('jsonDesc').textContent=t('full',state.data.length);
  $('downloads').showModal();
};
function download(type,content,mime){
  const link=element('a','');
  const url=URL.createObjectURL(new Blob([content],{type:mime+';charset=utf-8'}));
  link.href=url;link.download='LXTreeLamella.'+type;
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
  $('downloads').close();notify(t('downloaded'));
}
$('json').onclick=()=>download('json',Tree.serialize(state.data),'application/json');
$('svg').onclick=()=>{
  const copy=paper.cloneNode(true);
  copy.removeAttribute('id');copy.removeAttribute('style');copy.removeAttribute('aria-hidden');
  copy.setAttribute('width',graph.width);copy.setAttribute('height',graph.height);
  for(const el of copy.querySelectorAll('[data-node]'))el.removeAttribute('data-node');
  for(const el of copy.querySelectorAll('.toggle')){
    const n=graph.nodes.find(n=>n.id===el.dataset.toggle);
    if(!n.closed)el.remove();
    else {el.removeAttribute('data-toggle');el.querySelector('title').remove()}
  }
  copy.prepend(svg('title',{},state.scope?lookup.get(state.scope).label:$('title').textContent));
  download('svg',new XMLSerializer().serializeToString(copy),'image/svg+xml');
};
translate();
render(true);
