'use strict';
const $=s=>document.querySelector(s);
const all=s=>[...document.querySelectorAll(s)];
const native=document.body.classList.contains('native');
const query=$('#query'),editor=$('#editor'),guide=$('#guide');
const preference='LXTabCorsage.lang';
let lang='en';
try{if(localStorage.getItem(preference)==='zh-CN')lang='zh-CN'}catch{}
const tr=(k,x='')=>messages[lang][k].replace('{x}',()=>String(x));
const paths={
 search:'M16 16l5 5M18 10.5a7.5 7.5 0 1 0-15 0 7.5 7.5 0 1 0 15 0',
 up:'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',
 down:'M12 3v13m-5-5 5 5 5-5M4 15v5h16v-5',
 refresh:'M20 4v6h-6m6 0a8 8 0 1 0-1 7',
 reset:'M4 4v6h6m-6 0a8 8 0 1 1 1 7M12 8v5l3 1',
 undo:'M9 4 3 10l6 6M3 10h11a6 6 0 0 1 0 12',
 plus:'M5 12h14M12 5v14',x:'M5 5l14 14M5 19 19 5',
 tabs:'M7 7V4h14v12h-3M3 9h14v11H3zM3 12h14',
 help:'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0M9 9a3 3 0 1 1 5 2l-2 2v1m0 3h.01',
 extension:'M3 10V5h5a3 3 0 1 1 6 0h5v5a3 3 0 1 1 0 6v5h-6a3 3 0 1 0-6 0H3v-6a2.5 2.5 0 1 0 0-5Z',
 open:'M3 18V5h7l2 2h8v3M3 19l3-8h16l-3 8Z',
 folder:'M3 5h7l2 2h9v12H3zM3 10h18',
 edit:'M4 16 16 4a2.8 2.8 0 0 1 4 4L8 20l-5 1ZM14 6l4 4',
 fold:'m6 9 6 6 6-6',unfold:'m9 6 6 6-6 6',
 pin:'m14 3 7 7-3 1-5 5v4l-9-9h4l5-5zM8 16l-5 5',
 check:'m5 12 5 5 9-10',info:'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0M12 11v6m0-10h.01',
 keyboard:'M2 5h20v14H2zM6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M9 15.5h6',
 archive:'M3 6h18v13H3zM3 10h18M6 8h.1',file:'M5 3h9l5 5v13H5zM14 3v6h5M8 13h8M8 17h5'
};
function icon(k){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',paths[k]);svg.append(path);
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');return svg;
}
function el(tag,cls='',text=''){
  const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;
}
function label(e,text){e.title=text;e.setAttribute('aria-label',text)}
function button(cls,text,ico,action){
  const b=el('button',cls);label(b,text);b.append(icon(ico));b.onclick=action;return b;
}
function sample(){
  const groups=['Research','Design studio','Reading list','Travel','Archive'].map((title,i)=>({
    title,id:i+1,color:['purple','blue','green','orange','pink'][i],collapsed:i===2||i===4
  }));
  return {version:1,groups,tabs:[-1,-1,-1,1,1,2,2,3,4,5].map((group,i)=>({
    id:i+1,group,pinned:i===0,selected:i===1||i===2
  }))};
}
let state=native?{groups:[],tabs:[]}:sample(),w,prev,canUndo=false,busy=false;
let current=0,editing=null,notice=[native?'nativeStart':'start'],active=-1;
const results=()=>Core.filter(state,query.value);
const nameOf=g=>g.title||tr('unnamed',state.groups.indexOf(g)+1);
const quantity=n=>n===1?tr('one'):tr('count',n);
function show(k,x='',error=false){
  notice=[k,x,error];
  const node=$('#status');node.className=error?'error':k==='start'||k==='nativeStart'||k==='busy'?'':'success';
  node.replaceChildren(icon(node.className==='success'?'check':'info'),el('span','',tr(k,x)));
}
function counts(){
  const n=tr('selected',state.tabs.filter(t=>t.selected).length);
  $('#picked').textContent=n;$('#selection').textContent=n;
  $('#undo').disabled=!canUndo||busy;
}
function renderSamples(){
  if(native)return;
  const list=$('#samples');list.replaceChildren();
  for(const t of state.tabs){
    const g=state.groups.find(g=>g.id===t.group);
    const row=el('label','sample'+(t.selected?' checked':'')+(active===t.id?' active':''));
    const box=el('input');box.type='checkbox';box.checked=t.selected;box.disabled=t.pinned;
    box.onchange=()=>{t.selected=box.checked;row.classList.toggle('checked',t.selected);counts();show('start')};
    row.append(box,icon(t.pinned?'pin':'archive'),el('span','tabName',tr('tab',String(t.id).padStart(2,'0'))));
    const tag=el('span','tag '+(g?.color||'plain'),g?nameOf(g):tr(t.pinned?'pin':'ungrouped'));
    tag.title=tag.textContent;row.append(tag);list.append(row);
  }
}
function highlight(index,scroll){
  const rows=all('.row');
  current=Math.min(Math.max(0,index),Math.max(0,rows.length-1));
  rows.forEach((r,i)=>r.classList.toggle('chosen',i===current));
  if(scroll&&rows[current]){
    rows[current].scrollIntoView({block:'nearest'});
    $('#spoken').textContent=rows[current].querySelector('.jump').getAttribute('aria-label');
  }
  if(rows[current])query.setAttribute('aria-description',rows[current].querySelector('.title').textContent);
  else query.removeAttribute('aria-description');
}
function renderRows(){
  const out=$('#rows'),gs=results();
  $('#total').textContent=tr(query.value.trim()?'matches':'groups',gs.length);
  $('#clear').hidden=!query.value;$('#slash').hidden=!!query.value;
  out.replaceChildren();
  if(!gs.length)out.append(el('p','empty',tr(state.groups.length?'missing':'empty')));
  for(const [i,g] of gs.entries()){
    const name=nameOf(g),n=Core.members(state,g.id).length;
    const row=el('div','row '+g.color);
    const idx=state.groups.indexOf(g)+1;
    const fold=button('fold',tr(g.collapsed?'expand':'collapse',name),g.collapsed?'unfold':'fold',()=>act('fold',g,!g.collapsed));
    const jump=button('jump',tr('group',idx)+', '+tr('jump',name)+', '+quantity(n)+', '+tr(g.collapsed?'collapsed':'expanded')+', '+tr(g.color),g.collapsed?'folder':'open',()=>act('jump',g));
    const title=el('span','title',name);title.dir='auto';
    jump.append(title,el('span','count',quantity(n)));
    const band=el('span','band'+(g.collapsed?' closed':''));
    for(let j=0;j<Math.min(n,8);j++)band.append(el('i'));
    jump.append(band);
    const edit=button('edit',tr('editGroup',name),'edit',()=>form(g));
    const add=button('add',tr('addTo',name),'plus',()=>act('add',g));add.append(tr('add'));
    row.append(fold,jump,edit,add);
    row.onfocusin=()=>highlight(i,false);
    out.append(row);
  }
  highlight(current,false);counts();
}
function paint(){renderRows();renderSamples();show(...notice)}
function guideText(){
  const footer=$('#hint'),details=$('#instructions');
  const keys=[['↑ ↓','move'],['Enter','go'],['← →','toggle'],['F2','rename'],['Shift Enter','add'],['Alt N','newKey']];
  footer.replaceChildren();
  for(const [key,word] of keys){
    const item=el('span','keyItem');
    for(const part of key.split(' '))item.append(el('kbd','',part));
    item.append(tr(word));footer.append(item);
  }
  details.replaceChildren();
  if(!native){
    details.append(el('h3','',tr('setup')));
    ['archive','extension','open','keyboard'].forEach((ico,i)=>{
      const line=el('div','step');line.append(icon(ico),el('span','',tr('step'+(i+1))));details.append(line);
    });
  }else details.append(el('h3','',tr('shortcut')+' · Alt + Shift + G'));
  details.append(el('p','',tr('conflict')),el('p','',tr('rules')));
  const map=footer.cloneNode(true);map.removeAttribute('id');details.append(map);
  details.append(el('p','',tr(native?'privacy':'local')));
}
function translate(){
  document.documentElement.lang=lang;
  document.title='LXTabCorsage · '+tr('heading');
  for(const e of all('[data-t]'))e.textContent=tr(e.dataset.t);
  for(const e of all('[data-label]'))label(e,tr(e.dataset.label));
  for(const e of all('[data-icon]')){e.querySelector('svg')?.remove();e.prepend(icon(e.dataset.icon))}
  query.placeholder=tr('search');
  $('#en').setAttribute('aria-pressed',lang==='en');$('#zh').setAttribute('aria-pressed',lang==='zh-CN');
  for(const b of all('.flip')){
    b.textContent=lang==='en'?'简体中文':'English';b.lang=lang==='en'?'zh-CN':'en';
    b.onclick=()=>switchTo(b.lang);
  }
  if(editor.open){
    $('#editTitle').textContent=tr(editing?'edit':'new');
    $('#save').textContent=tr(editing?'save':'create');
    if($('#error').textContent)$('#error').textContent=tr('badName');
    for(const r of all('#swatches input')){label(r,tr(r.value));r.parentElement.title=tr(r.value)}
  }
  if(native)$('#new').append(el('kbd','','Alt N'));
  guideText();paint();
}
function switchTo(l){
  lang=l;try{localStorage.setItem(preference,l)}catch{}
  const y=$('#rows').scrollTop,z=$('#samples').scrollTop;
  translate();$('#rows').scrollTop=y;$('#samples').scrollTop=z;
}
function form(g){
  if(busy)return;
  if(!g&&!state.tabs.some(t=>t.selected)){show('pick','',true);return}
  if(!g&&state.tabs.some(t=>t.selected&&t.pinned)){show('pinned','',true);return}
  editing=g;
  $('#name').value=g?g.title:query.value.slice(0,80);
  $('#editTitle').textContent=tr(g?'edit':'new');
  $('#save').textContent=tr(g?'save':'create');
  $('#error').textContent='';
  const list=$('#swatches');list.replaceChildren();
  for(const color of Core.colors){
    const l=el('label','swatch '+color),radio=el('input');
    radio.type='radio';radio.name='color';radio.value=color;
    radio.checked=(g?.color||'purple')===color;label(radio,tr(color));
    l.title=tr(color);l.append(radio,icon('check'));list.append(l);
  }
  editor.showModal();$('#name').focus();$('#name').select();
}
function act(op,g,collapsed){return execute({op,id:g.id,collapsed})}
$('#editForm').onsubmit=e=>{
  e.preventDefault();
  const c={op:editing?'edit':'new',id:editing?.id,title:$('#name').value.trim(),color:$('#swatches :checked').value};
  if(!c.title||/[\x00-\x1f\x7f]/.test(c.title)){$('#error').textContent=tr('badName');$('#name').focus();return}
  editor.close();execute(c);
};
function replacePlan(f){prev=state;state=f;canUndo=true;active=-1}
async function execute(c){
  if(busy)return;
  busy=true;document.body.dataset.ready='busy';show('busy');
  try{
    let id=c.id,reordered=false;
    const op=c.op;
    if(native){
      if(!w)w=(await chrome.windows.getCurrent()).id;
      const r=await chrome.runtime.sendMessage({...c,w,expected:state});
      if(r.error)throw Error(r.error);
      state=r.state;canUndo=!!r.undo;id=r.id;reordered=r.reordered;
    }else if(op==='undo'){
      if(!prev)throw Error('stale');
      state=prev;prev=null;canUndo=false;active=-1;
    }else if(op==='import'||op==='reset')replacePlan(c.plan);
    else if(op!=='read'){
      const result=Core.change(state,c);
      if(op==='new')id=result.groups.at(-1).id;
      if(op==='jump'){state=result;active=Core.members(state,id)[0].id}
      else if(!Core.same(result,state,true)){prev=state;state=result;canUndo=true}
    }
    if(!['fold','jump'].includes(op)){query.value='';current=0}
    const g=state.groups.find(h=>h.id===id);
    if(g)current=results().indexOf(g);
    const msg={read:native?'nativeStart':'start',undo:reordered?'order':'undone',new:'created',edit:'updated',
      jump:'jumped',add:'added',fold:c.collapsed?'folded':'opened',import:'imported',reset:'resetDone'}[op];
    show(msg,g?nameOf(g):'');
  }catch(e){
    if(e.message==='stale'||e.message==='partial')canUndo=false;
    show(Object.hasOwn(messages.en,e.message)?e.message:'failed','',true);
  }finally{
    busy=false;paint();query.focus({preventScroll:true});highlight(current,true);
    if(c.op==='jump')$('.sample.active')?.scrollIntoView({block:'nearest'});
    document.body.dataset.ready='yes';
  }
}
$('#help').onclick=$('#install').onclick=()=>guide.showModal();
for(const b of all('[data-close]'))b.onclick=()=>b.closest('dialog').close();
$('#en').onclick=()=>switchTo('en');$('#zh').onclick=()=>switchTo('zh-CN');
$('#refresh').onclick=()=>execute({op:'read'});
$('#reset').onclick=()=>execute({op:'reset',plan:sample()});
$('#new').onclick=()=>form(null);
$('#undo').onclick=()=>execute({op:'undo'});
query.oninput=()=>{current=0;renderRows();$('#rows').scrollTop=0};
$('#clear').onclick=()=>{query.value='';query.oninput();query.focus()};
document.addEventListener('keydown',e=>{
  if(editor.open||guide.open||e.isComposing||busy||e.ctrlKey||e.metaKey)return;
  const k=e.key,g=results()[current];
  if(e.altKey&&e.code==='KeyN'){e.preventDefault();form(null);return}
  if((e.altKey&&e.shiftKey&&e.code==='KeyG')||(k==='/'&&e.target!==query)){
    e.preventDefault();query.focus();query.select();return;
  }
  if(e.target!==query||e.altKey)return;
  if(k==='Escape'&&query.value){e.preventDefault();$('#clear').click();return}
  if(!g)return;
  if(k==='ArrowUp'||k==='ArrowDown'){
    e.preventDefault();highlight(current+(k==='ArrowDown'?1:-1),true);
  }else if(k==='Enter'){e.preventDefault();act(e.shiftKey?'add':'jump',g)}
  else if(k==='F2'){e.preventDefault();form(g)}
  else if(!e.shiftKey&&query.selectionStart===query.selectionEnd&&
    ((k==='ArrowLeft'&&query.selectionStart===0)||(k==='ArrowRight'&&query.selectionEnd===query.value.length))){
    e.preventDefault();act('fold',g,k==='ArrowLeft');
  }
});
if(!native){
  $('#import').onclick=()=>$('#file').click();
  $('#file').onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    e.target.value='';
    try{
      if(file.size>100000)throw Error();
      await execute({op:'import',plan:Core.parse(await file.text())});
    }catch{show('invalid','',true)}
  };
  $('#export').onclick=()=>{
    const a=el('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));
    a.download='LXTabCorsage.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
    show('exported');
  };
}
translate();execute({op:'read'});
