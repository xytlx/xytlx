'use strict';
const $=s=>document.querySelector(s);
const all=s=>[...document.querySelectorAll(s)];
const {normalize,parse,branch,pathTo,ancestors,diff}=DraftTree;
const icons={
 help:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M9.5 9a2.6 2.6 0 1 1 4 2.2C12.2 12 12 12.6 12 14M12 17h.01',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',fit:'M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5',
 reset:'M4 10a8.3 8.3 0 1 1 .5 6M4 4v6h6',
 folder:'M3 18V6q0-1 1-1h6l2 2h7q1 0 1 1v2M3 18l2-8h17l-2 8q0 1-2 1H5q-2 0-2-1',
 save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 branch:'M5 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5M19 3a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5M19 16a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5M7.5 12c6 0 3-6.5 9-6.5M7.5 12c6 0 3 6.5 9 6.5',
 swap:'M3 8h17l-4-4m5 12H4l4 4',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
 user:'M12 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8M4 21a8 7 0 0 1 16 0',
 assistant:'M10 3c0 6-3 9-8 9 5 0 8 3 8 9 0-6 3-9 8-9-5 0-8-3-8-9M19 2v6m-3-3h6',
 pen:'M4 16 16 4q1-1 2 0l2 2q1 1 0 2L8 20l-5 1zM14 6l4 4'
};
const svg=(tag,attrs)=>{
  const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [name,value] of Object.entries(attrs)) el.setAttribute(name,value);
  return el;
};
function icon(name){
  const i=svg('svg',{viewBox:'0 0 24 24',class:'ico','aria-hidden':'true'});
  i.append(svg('path',{d:icons[name]||icons.branch}));return i;
}
function element(tag,cls='',text=''){
  const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;
}
const storageKey='LXDraftBranchlet.lang';
let lang='en';
try{if(localStorage.getItem(storageKey)==='zh-CN') lang='zh-CN'}catch{}
const t=(key,n,m)=>messages[lang][key].replace('{n}',n).replace('{m}',m);
const show=s=>$(s).showModal();
const hide=s=>$(s).close();
let timer;
function toast(key){
  clearTimeout(timer);
  $('#status').textContent=t(key);
  timer=setTimeout(()=>$('#status').textContent='',3000);
}
function report(s,error){
  const key=Object.hasOwn(messages.en,error.message)?error.message:'shape';
  $(s).dataset.t=key;$(s).textContent=t(key);
}
function clear(s){delete $(s).dataset.t;$(s).textContent=''}
function localize(){
  document.documentElement.lang=lang;
  document.title='LXDraftBranchlet · '+t('map');
  for(const b of all('[data-t], [data-i]')){
    b.replaceChildren();
    if(b.dataset.i) b.append(icon(b.dataset.i));
    if(b.dataset.t) b.append(t(b.dataset.t));
  }
  for(const e of all('[data-label]')) e.title=e.ariaLabel=t(e.dataset.label);
  for(const e of all('.en,.zh')) e.setAttribute('aria-pressed',String(e.lang===lang));
  $('#status').textContent='';
  if($('#editor').open) editorCopy();
  render();
}
for(const b of all('.en,.zh')) b.onclick=()=>{
  lang=b.lang;localize();
  try{localStorage.setItem(storageKey,lang)}catch{toast('storage')}
};
window.addEventListener('storage',e=>{
  if(e.key===storageKey || e.key===null){lang=e.newValue==='zh-CN'?'zh-CN':'en';localize()}
});
function example(){
  const chinese=lang==='zh-CN';
  const rows=chinese?[
    ['user','我想在京都过个周末。只有两天，希望一路步行。'],
    ['assistant','这次最想看什么？可以围绕庭院、美食或手工艺来安排行程。'],
    ['user','以清静的寺院和苔藓庭园为主，沿途尽量步行。'],
    ['assistant','从南禅寺出发，沿着水渠向北走。第二天上午留给岚山的庭院。'],
    ['user','周日在庭院附近加一站，找个地方喝茶。'],
    ['user','以本地集市和小咖啡馆为主，沿途尽量步行。'],
    ['assistant','从锦市场出发，向东走到鸭川。第二天上午留给出町柳的咖啡馆。'],
    ['user','周日在河边加一站，找个地方体验陶艺。']
  ]:[
    ['user','Plan a weekend in Kyoto. I have two days and want to explore on foot.'],
    ['assistant','What interests you most? We could build the weekend around the city’s gardens, food or crafts.'],
    ['user','Focus on quiet temples and moss gardens. Keep the route walkable.'],
    ['assistant','Start at Nanzen-ji, then walk north along the canal. Save the second morning for the gardens of Arashiyama.'],
    ['user','Add a tea break near the gardens on Sunday.'],
    ['user','Focus on local markets and small cafés. Keep the route walkable.'],
    ['assistant','Start at Nishiki Market, then walk east to the river. Save the second morning for the coffee shops of Demachiyanagi.'],
    ['user','Add a pottery stop near the river on Sunday.']
  ];
  return normalize({title:chinese?'京都的周末':'A weekend in Kyoto',sample:true,nodes:rows.map(([role,content],i)=>({
    id:'m'+(i+1),parent:i===0?null:'m'+(i===5?2:i),role,content
  }))});
}
let graph=example(),dirty=false,zoom=1,edit,mode,buffers;
const short=n=>n.content.replace(/\s+/g,' ').trim();
const who=n=>t(n.role)+(n.draft?' · '+t('draft'):'');
const label=(n,i)=>t('turn',i)+' · '+who(n);
function setEndpoint(side,id){
  graph[side]=id;
  $('#shared').checked=false;
  render();
  center(id);
}
function render(){
  const left=ancestors(graph,graph.left),right=ancestors(graph,graph.right);
  const n=graph.nodes.length, same=graph.left===graph.right;
  let common=0, changes=0;
  while(left[common] && left[common].id===right[common]?.id) common++;
  const total=Math.max(left.length,right.length);
  $('#title').textContent=graph.title||t('untitled');
  $('#badge').hidden=!graph.sample;
  $('#sharedLabel').textContent=t('show',common);
  $('.toggle').hidden=!common || same;
  const rows=$('#rows');rows.replaceChildren();
  for(let i=0;i<total;i++){
    if(!same && i<common && !$('#shared').checked) continue;
    const a=left[i],b=right[i],pair=element('div','pair turns');
    const different=a?.content!==b?.content || a?.role!==b?.role || a?.draft!==b?.draft;
    if(different) changes++;
    const parts=different && a && b?diff(a.content,b.content):null;
    for(const [k,node] of [a,b].entries()){
      const card=element('div','turn '+(k?'b':'a'));
      if(!node){card.append(element('span','empty',t('missing')))}
      else{
        const bar=element('div','meta');
        const role=element('span','person',who(node));
        role.prepend(icon(node.draft?'pen':node.role));
        const rewrite=element('button','bare rewrite',t('rewrite'));
        rewrite.prepend(icon('pen'));
        rewrite.setAttribute('aria-label',t('rewrite')+' '+(k?'B':'A')+' · '+label(node,i+1));
        rewrite.onclick=()=>openEditor(node.id,'rewrite',false,k?'right':'left');
        bar.append(element('span','number',String(i+1).padStart(2,'0')),role,rewrite);
        const content=element('div','content');
        if(parts) for(const token of parts[k]){
          content.append(token.changed?element('mark','',token.text):document.createTextNode(token.text));
        }
        else content.textContent=node.content;
        card.append(bar,content);
      }
      pair.append(card);
    }
    rows.append(pair);
  }
  $('#summary').textContent=same?t('same'):!changes?t('identical'):changes===1?t('single'):t('changes',changes);
  drawMap(new Set(left.map(v=>v.id)),new Set(right.map(v=>v.id)),n);
}
function drawMap(a,b,n){
  const children=new Map(), levels=new Map(), points=new Map();
  for(const v of graph.nodes){
    if(!children.has(v.parent)) children.set(v.parent,[]);
    children.get(v.parent).push(v);
  }
  // Iterative preorder then bottom-up placement, including alternative roots.
  const order=[],stack=[...children.get(null)].reverse();
  while(stack.length){
    const v=stack.pop();
    levels.set(v.id,(levels.get(v.parent)||0)+1);
    order.push(v);
    stack.push(...[...(children.get(v.id)||[])].reverse());
  }
  let leaves=0;
  for(const v of order) if(!children.has(v.id)) points.set(v.id,{row:leaves++});
  for(let i=order.length-1;i>=0;i--){
    const v=order[i],kids=children.get(v.id);
    if(kids) points.set(v.id,{row:(points.get(kids[0].id).row+points.get(kids.at(-1).id).row)/2});
  }
  for(const side of ['left','right']){
    const s=$('#'+side);
    s.replaceChildren();
    for(const v of order){
      const option=element('option','',String(levels.get(v.id)).padStart(2,'0')+'   '+short(v).slice(0,64)+'   ·  '+v.id);
      option.value=v.id;s.append(option);
    }
    s.value=graph[side];
    s.onchange=()=>setEndpoint(side,s.value);
  }
  $('#counts').textContent=t(n===1?'one':leaves===1?'countOne':'count',n,leaves);
  const view=$('#viewport'), scene=$('#scene'), plane=$('#plane');
  const columns=Math.max(...levels.values());
  const pitch=Math.max(185,Math.min(267,Math.floor((view.clientWidth-44)/columns)));
  const width=pitch*columns+32,height=leaves*98+24;
  const box=pitch-56;
  Object.assign(scene.style,{width:width+'px',height:height+'px',transform:'scale('+zoom+')'});
  Object.assign(plane.style,{width:Math.ceil(width*zoom)+'px',height:Math.ceil(height*zoom)+'px'});
  $('#percent').textContent=Math.round(zoom*100)+'%';
  $('#zoomIn').disabled=zoom>=1.6;$('#zoomOut').disabled=zoom<=0.6;
  scene.replaceChildren();
  for(const v of order){
    const pt=points.get(v.id);
    pt.x=44+(levels.get(v.id)-1)*pitch;
    pt.y=61+pt.row*98;
    const color=a.has(v.id)?(b.has(v.id)?'both':'a'):b.has(v.id)?'b':'other';
    if(v.parent!==null){
      const p=points.get(v.parent),x=p.x+box,y=Math.min(pt.y,p.y)-6,h=Math.abs(pt.y-p.y)+12;
      const wire=svg('svg',{class:'wire '+color,width:56,height:h,'aria-hidden':'true'});
      wire.style.left=x+'px';wire.style.top=y+'px';
      wire.append(svg('path',{d:'M0 '+(p.y-y)+' C32 '+(p.y-y)+' 24 '+(pt.y-y)+' 56 '+(pt.y-y)}));
      wire.append(svg('circle',{cx:0,cy:p.y-y,r:3}),svg('circle',{cx:56,cy:pt.y-y,r:3}));
      scene.append(wire);
    }
    const end=(v.id===graph.left?'A':'')+(v.id===graph.right?'B':'');
    const btn=element('button','node '+color+(end?' end':''));
    Object.assign(btn.style,{left:pt.x+'px',top:(pt.y-33)+'px',width:box+'px'});
    btn.dataset.node=v.id;
    const head=element('span','nodehead',who(v));
    head.prepend(icon(v.draft?'pen':v.role));
    head.append(element('span','index',String(levels.get(v.id)).padStart(2,'0')));
    btn.append(head,element('span','snippet',short(v)));
    if(end) btn.append(element('span','pin',end));
    btn.title=label(v,levels.get(v.id))+'\n'+v.content;
    btn.onclick=()=>openEditor(v.id,'rewrite',true,b.has(v.id)?'right':'left');
    scene.append(btn);
  }
}
function center(id){
  const target=all('.node').find(x=>x.dataset.node===id);
  if(!target) return;
  const view=$('#viewport');
  view.scrollLeft=(target.offsetLeft+target.offsetWidth/2)*zoom-view.clientWidth/2;
  view.scrollTop=(target.offsetTop+33)*zoom-view.clientHeight/2;
}
for(const [sel,d] of [['#zoomIn',1],['#zoomOut',-1],['#fit',0]]) $(sel).onclick=()=>{
  zoom=d?Math.min(1.6,Math.max(.6,Math.round((zoom+d*.2)*10)/10)):1;
  render();center(graph.right);
};
$('#shared').onchange=render;
$('#swap').onclick=()=>{[graph.left,graph.right]=[graph.right,graph.left];render()};
let width=0;
new ResizeObserver(()=>{
  if(width!==$('#viewport').clientWidth){width=$('#viewport').clientWidth;render()}
}).observe($('#viewport'));
function editorCopy(){
  const re=mode==='rewrite';
  $('#editTitle').textContent=label(edit.node,ancestors(graph,edit.node.id).length);
  $('#roleBox').hidden=re;
  $('#rewrite').setAttribute('aria-pressed',String(re));
  $('#extend').setAttribute('aria-pressed',String(!re));
  $('#draftLabel').textContent=t(re?'revision':'next');
  $('#apply').textContent=t(re?'fork':'add');
}
function openEditor(id,action,pick,side){
  const node=graph.nodes.find(v=>v.id===id);
  edit={node,side};mode=action;buffers={rewrite:node.content,continue:''};
  $('#pick').hidden=!pick;
  $('#role').value='user';
  $('#source').textContent=node.content;
  $('#draft').value=buffers[mode];
  clear('#editError');editorCopy();show('#editor');$('#draft').focus();
}
for(const [sel,to] of [['#rewrite','rewrite'],['#extend','continue']]) $(sel).onclick=()=>{
  buffers[mode]=$('#draft').value;mode=to;
  $('#draft').value=buffers[mode];clear('#editError');editorCopy();$('#draft').focus();
};
for(const [letter,side] of [['A','left'],['B','right']]){
  $('#append'+letter).onclick=()=>openEditor(graph[side],'continue',false,side);
  $('#set'+letter).onclick=()=>leave($('#editor'),()=>setEndpoint(side,edit.node.id));
}
$('#apply').onclick=()=>{
  try{
    const value=$('#draft').value;
    if(mode==='rewrite' && value===edit.node.content) throw Error('unchanged');
    const next=branch(graph,edit.node.id,value,mode,$('#role').value);
    // Retain the source route when rewriting. Continuing B keeps A in view.
    if(mode==='rewrite'){
      const prior=graph[edit.side];
      next.left=ancestors(graph,prior).some(v=>v.id===edit.node.id)?prior:edit.node.id;
     }else if(!ancestors(graph,graph.right).some(v=>v.id===edit.node.id) &&
        !ancestors(graph,graph.left).some(v=>v.id===edit.node.id)) next.left=edit.node.id;
    graph=next;dirty=true;hide('#editor');
    $('#shared').checked=mode==='continue' && ancestors(graph,graph.right).some(v=>v.id===graph.left);
    render();center(graph.right);toast(mode==='rewrite'?'created':'added');
    const depth=String(ancestors(graph,graph.right).length).padStart(2,'0');
    const pair=all('.turns').find(row=>row.querySelector('.b .number')?.textContent===depth);
    if(pair && pair.getBoundingClientRect().top>innerHeight-90) pair.scrollIntoView({block:'center'});
  }catch(err){report('#editError',err)}
};
function confirmLoss(action,draft){
  for(const [selector,key] of [['#lossTitle',draft?'loseDraft':'lossTitle'],
    ['#loss p',draft?'loseHint':'loss'],['#discard',draft?'discardDraft':'discard']]){
    $(selector).dataset.t=key;$(selector).textContent=t(key);
  }
  show('#loss');
  $('#discard').onclick=()=>{hide('#loss');action()};
}
function pending(dialog){
  if(dialog.id==='create') return Boolean($('#first').value || $('#name').value);
  if(dialog.id!=='editor') return false;
  buffers[mode]=$('#draft').value;
  return buffers.rewrite!==edit.node.content.replace(/\r\n?/g,'\n') || Boolean(buffers.continue);
}
function leave(dialog,after){
  function done(){dialog.close();if(after) after()}
  if(pending(dialog)) confirmLoss(done,true);
  else done();
}
for(const dialog of all('#create,#editor')) dialog.oncancel=e=>{e.preventDefault();leave(dialog)};
function replace(next,modified=false){
  function perform(){
    if($('dialog[open]')) $('dialog[open]').close();
    graph=next;dirty=modified;zoom=1;$('#shared').checked=false;
    render();center(graph.right);toast('loaded');
  }
  if(!dirty) return perform();
  confirmLoss(perform,false);
}
$('#sample').onclick=()=>replace(example());
$('#new').onclick=()=>{clear('#newError');$('#first').value=$('#name').value='';show('#create')};
$('#start').onclick=()=>{
  try{
    replace(normalize({title:$('#name').value,messages:[{role:'user',content:$('#first').value,draft:true}]}),true);
  }catch(e){report('#newError',e)}
};
$('#import').onclick=()=>{clear('#importError');$('#json').value='';show('#loader')};
$('#choose').onclick=()=>$('#file').click();
let attempt=0;
$('#loader').onclose=()=>{attempt++};
async function load(file){
  const token=++attempt;
  const controls=[$('#choose'),$('#load'),$('#json')];
  controls.forEach(e=>e.disabled=true);
  $('#importError').textContent=t('busy');
  try{
    if(file?.size>4194304) throw Error('limit');
    const raw=file?new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()):$('#json').value;
    if(attempt!==token) return;
    const next=normalize(parse(raw));
    clear('#importError');replace(next);
  }catch(e){
    if(attempt===token) report('#importError',e instanceof TypeError || e instanceof DOMException?Error('read'):e);
  }finally{controls.forEach(e=>e.disabled=false)}
}
$('#file').onchange=e=>{if(e.target.files[0]) load(e.target.files[0]);e.target.value=''};
$('#load').onclick=()=>load();
$('#export').onclick=()=>show('#save');
for(const [sel,side] of [['#whole',''],['#pathA','left'],['#pathB','right']]){
  $(sel).onclick=()=>{
    const data=side?pathTo(graph,graph[side]):graph;
    const link=element('a');
    link.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
    link.download='LXDraftBranchlet-'+(side?sel.slice(1):'tree')+'.json';
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    if(!side) dirty=false;
    hide('#save');toast('download');
  };
}
$('#help').onclick=()=>show('#guide');
for(const e of all('[data-close]')) e.onclick=()=>leave(e.closest('dialog'));
window.addEventListener('beforeunload',e=>{if(dirty || all('dialog[open]').some(pending)){e.preventDefault();e.returnValue=true}});
localize();
