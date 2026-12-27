'use strict';
(() => {
const words=/*WORDS*/;
const $=id=>document.getElementById(id);
const input=$('input'), output=$('output'), trace=$('trace');
const sample='defaults: &base\n  region: us-west\n  timeout: 30\n  retries: 3\n  secure: true\n\npreview: &preview\n  timeout: 12\n  cache: false\n\nservice:\n  <<: [*preview, *base]\n  retries: 5\n  name: catalog';
const paths={
  help:'M9 9a3 3 0 1 1 5 2.2C12.5 12.4 12 13 12 14m0 3h.01M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0',
  open:'M3 19V5h7l2 3h8v3M3 19h16l3-8H6z',
  sample:'M9 3h6M10 3v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8',
  clear:'M3 14 14 3l7 7-11 11H9zM8 9l7 7m-6 5h12',
  expand:'M4 5h5v5M4 10l5-5m6 9v5h5m-5 0 5-5M4 19 19 4m-6 0h6v6',
  save:'M4 15v5h16v-5M12 3v12m-5-5 5 5 5-5',
  table:'M4 4h16v16H4zM4 10h16M4 15h16M10 10v10',
  copy:'M8 8h12v13H8zM15 5V3H4v13h1',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3',
  trace:'M5 3h14v18l-7-5-7 5zM9 8h6M9 11h4',
  arrow:'M3 12h17m-5-5 5 5-5 5',
  stack:'M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5'
};
function icon(id,size=18){
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg'), path=document.createElementNS(ns,'path');
  for(const [key,val] of Object.entries({width:size,height:size,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.8,'stroke-linejoin':'round','stroke-linecap':'round','aria-hidden':'true'})) svg.setAttribute(key,val);
  path.setAttribute('d',paths[id]); svg.append(path);return svg;
}
function make(tag,text='',cls=''){
  const el=document.createElement(tag);el.className=cls;el.textContent=text;return el;
}
const storageKey='LXRefSedum.lang';
let lang='en';
try{if(localStorage.getItem(storageKey)==='zh-CN') lang='zh-CN';}catch{}
const tr=(k,params={})=>words[lang][k].replace(/\{(\w+)\}/g,(_,n)=>params[n]);
const numbered=(n,key='line')=>tr(key,{n});
let result=null, selection=null, filter='all', mode='empty', dirty=false, fileName='', issue=null;
let revision=0, mark=0, detailOpen=false, rowElements=[], lineData=[], status='';
function notify(key){status=key;$('status').textContent=key?tr(key):'';}
function pressed(el,on){el.setAttribute('aria-pressed',String(on));}
function translate(){
  document.documentElement.lang=lang;
  document.title='LXRefSedum · '+tr('subtitle');
  document.querySelectorAll('[data-t]').forEach(el=>{
    el.textContent=tr(el.dataset.t);
    if(el.dataset.i) el.prepend(icon(el.dataset.i,el.closest('footer')?15:18));
  });
  pressed($('en'),lang==='en');pressed($('zh'),lang==='zh-CN');
  input.placeholder=tr('placeholder');
  notify(status);render();
}
function choose(value){
  lang=value;translate();
  try{localStorage.setItem(storageKey,lang);}catch{notify('restricted');}
}
$('en').onclick=()=>choose('en');$('zh').onclick=()=>choose('zh-CN');
addEventListener('storage',event=>{
  if(event.key===storageKey||event.key===null){lang=event.newValue==='zh-CN'?'zh-CN':'en';translate();}
});
function cursor(){
  const before=input.value.slice(0,input.selectionStart);
  $('cursor').textContent=tr('cursor',{l:before.split('\n').length,c:before.length-before.lastIndexOf('\n')});
}
function code(el,text,isSource=false){
  if(text.trimStart().startsWith('#')){el.textContent=text;el.className='comment';return;}
  const match=/^(\s*(?:- )?[^:]*:)(?= |$)/.exec(text);
  if(match){el.append(make('b',match[1]));text=text.slice(match[1].length);}
  if(isSource && /[&*]/.test(text)){
    for(const part of text.split(/([&*][\w.-]+)/)) el.append(/^[&*]/.test(part)?make('em',part):part);
  }else el.append(text);
}
function paint(){
  lineData=input.value.split('\n');
  const marks=document.createDocumentFragment(), nums=document.createDocumentFragment();
  // Keep oversized pasted text editable without creating one element per line.
  const plain=lineData.length>4100 || input.value.length>RefSedum.MAX;
  input.style.color=plain?'var(--ink)':'';
  if(!plain) lineData.forEach((s,i)=>{
    const el=make('div');code(el,s,true);marks.append(el);nums.append(make('div',String(i+1)));
  });
  $('marks').replaceChildren(marks);$('nums').replaceChildren(nums);
  sync();cursor();
}
function sync(){
  $('nums').style.transform='translateY('+(-input.scrollTop)+'px)';
  $('marks').style.transform='translate('+(-input.scrollLeft)+'px,'+(-input.scrollTop)+'px)';
  wire();
}
function wire(){
  const wire=$('wire'),row=output.querySelector('[aria-pressed=true]');
  const src=$('nums').children[mark-1];
  wire.style.visibility='hidden';
  if(!src||!row||!result) return;
  const box=wire.getBoundingClientRect(),left=input.getBoundingClientRect(),right=output.getBoundingClientRect();
  const a=src.getBoundingClientRect(),b=row.getBoundingClientRect();
  const x=left.right-box.left+1,y=(a.top+a.bottom)/2-box.top;
  const u=right.left-box.left-1,v=(b.top+b.bottom)/2-box.top;
  if(u<=x || a.top<left.top-1||a.bottom>left.bottom+1||b.top<right.top-1||b.bottom>right.bottom+1)return;
  const mid=(x+u)/2;
  wire.children[0].setAttribute('d','M'+x+' '+y+' C'+mid+' '+y+', '+mid+' '+v+', '+u+' '+v);
  [[x,y],[u,v]].forEach(([cx,cy],i)=>{
    wire.children[i+1].setAttribute('cx',cx);wire.children[i+1].setAttribute('cy',cy);
  });
  wire.style.visibility='visible';
}
function highlight(){
  for(const el of [$('nums'),$('marks')]){
    el.querySelectorAll('.ref,.sel,.bad').forEach(d=>d.classList.remove('ref','sel','bad'));
    if(result) selection?.via.forEach(h=>el.children[h.line-1]?.classList.add('ref'));
    if(mark) el.children[mark-1]?.classList.add(issue?'bad':'sel');
  }
}
function locate(n){
  mark=n;highlight();
  const top=14+26*(n-1);
  if(top<input.scrollTop || top+26>input.scrollTop+input.clientHeight)
    input.scrollTop=Math.max(0,top-input.clientHeight/2);
  sync();
}
function jump(n,text){
  const btn=make('button',text||numbered(n));
  btn.title=numbered(n,'goto');btn.onclick=()=>locate(n);
  return btn;
}
function inspect(){
  trace.replaceChildren();
  const r=selection;
  $('field').textContent=r?.path||'';
  $('adopted').textContent=r?.value??'';
  $('kind').textContent=r?tr(r.shadowed.length?'changed':r.via.length?'inherited':'direct'):'';
  if(!r){trace.textContent=tr('traceHint');return;}
  const route=make('div','','route');
  route.append(make('span',tr('definition')),jump(r.sourceLine));
  for(const h of [...r.via].reverse()){
    route.append(icon('arrow'),jump(h.line,tr(h.kind)+'  *'+h.anchor+'  ·  '+numbered(h.line,'short')));
  }
  route.append(icon('arrow'),make('span',tr('final')+'  '+numbered(r.outputLine,'short')));
  trace.append(route);
  if(r.shadowed.length){
    const details=make('details');
    details.open=detailOpen;
    details.ontoggle=()=>{if(details.isConnected) detailOpen=details.open;};
    details.append(make('summary',tr('hidden',{n:r.shadowed.length})));
    for(const s of r.shadowed){
      const e=make('div','','entry');
      if(s.path!==r.path) e.append(make('code',s.path));
      e.append(make('code',s.value??tr('container')),jump(s.sourceLine));
      for(const h of [...s.via].reverse()) e.append(jump(h.line,'*'+h.anchor+' · '+numbered(h.line,'short')));
      details.append(e);
    }
    trace.append(details);
  }
}
function select(r,focus=false){
  selection=r;detailOpen=false;
  rowElements.forEach(({btn,item})=>{
    pressed(btn,item===r);
    btn.tabIndex=item===r?0:-1;
    if(item===r && focus) btn.focus();
  });
  inspect();locate(r.sourceLine);
}
function rows(){
  const prev=[output.scrollTop,output.scrollLeft];
  const fragment=document.createDocumentFragment();
  rowElements=[];
  const lines=result?.yaml.split('\n');
  const visible=result?.rows.filter(r=>filter==='all'||(filter==='inherited'?r.via.length:r.shadowed.length))||[];
  if(!visible.includes(selection)){
    selection=visible.find(r=>r.shadowed.length && r.via.length)||visible.find(r=>r.via.length)||visible[0]||null;
    detailOpen=false;
    mark=selection?.sourceLine||issue?.line||0;
  }
  for(const item of visible){
    const btn=make('button','','row'),n=item.outputLine;
    btn.dataset.path=item.path;
    pressed(btn,item===selection);
    btn.tabIndex=item===selection?0:-1;
    btn.append(make('span',String(n),'number'));
    const span=make('span','','text');
    code(span,lines[n-1]);btn.append(span);
    if(item.via.length || item.shadowed.length){
      const tag=make('span',numbered(item.sourceLine,'short'),'tag');
      if(item.shadowed.length){tag.prepend(icon('stack',14));tag.classList.add('mask');}
      btn.append(tag);
    }
    btn.title=item.path+' · '+numbered(item.sourceLine,'savedLine');
    btn.setAttribute('aria-label',numbered(n)+' · '+btn.title+' · '+(item.value??tr('container'))+(item.shadowed.length?' · '+tr('changed'):''));
    btn.onclick=()=>select(item);
    const i=rowElements.length;
    btn.onkeydown=e=>{
      if(['ArrowDown','ArrowUp'].includes(e.key)){
        e.preventDefault();
        const next=visible[i+(e.key==='ArrowDown'?1:-1)];
        if(next) select(next,true);
      }
    };
    fragment.append(btn);rowElements.push({btn,item});
  }
  if(!visible.length) fragment.append(make('p',tr(result?'none':mode),'hint'));
  output.replaceChildren(fragment);
  output.scrollTop=prev[0];output.scrollLeft=prev[1];
  inspect();highlight();wire();
}
function render(){
  $('filename').textContent=fileName||(dirty?tr('custom'):input.value?tr('demo'):'');
  $('filename').hidden=!input.value;
  $('lines').textContent=numbered(input.value?lineData.length:0,'lines');
  $('resultCount').textContent=result?numbered(result.rows.length,'lines'):'';
  $('error').hidden=!issue;
  $('error').textContent=issue?(issue.line?tr('error',{n:issue.line,msg:RefSedum.diagnostic(issue,lang).message}):tr('invalid')):'';
  $('facts').textContent=result?tr('facts',{a:result.stats.anchors,b:result.stats.aliases,m:result.stats.merges}):tr('editing');
  for(const id of ['save','copy','report']) $(id).disabled=!result;
  $('expand').disabled=mode==='busy';
  output.setAttribute('aria-busy',String(mode==='busy'));
  for(const id of ['all','inherited','overrides']){
    const b=$(id);pressed(b,filter===id);
    b.textContent=tr(id)+(result?'  '+(id==='all'?result.rows.length:result.stats[id]):'');
    b.disabled=!result;
  }
  cursor();rows();
}
function reset(){
  revision++;result=null;selection=null;issue=null;detailOpen=false;mark=0;filter='all';
}
function expand(){
  reset();const current=revision;
  mode='busy';notify('busy');render();
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if(revision!==current) return;
    try{result=RefSedum.expand(input.value);mode='ready';}
    catch(e){issue=RefSedum.diagnostic(e,lang);mode='fix';}
    notify(mode);render();
    if(selection){
      const el=output.querySelector('[aria-pressed=true]');
      if(el && el.offsetTop+el.offsetHeight>output.clientHeight) output.scrollTop=el.offsetTop-output.clientHeight/2;
      locate(selection.sourceLine);
    }else if(issue) locate(issue.line);
  }));
}
function load(text,name='',own=false){
  reset();input.value=text;input.scrollTop=input.scrollLeft=0;dirty=own;fileName=name;
  paint();
  if(text) expand();
  else {mode='empty';notify('');render();}
}
const safe=()=>!input.value || !dirty || confirm(tr('confirm'));
$('clear').onclick=()=>{if(safe()){load('');input.focus();}};
$('sample').onclick=()=>{if(safe())load(sample);};
$('open').onclick=()=>$('file').click();
$('file').onchange=async event=>{
  const file=event.target.files[0];event.target.value='';
  if(!file) return;
  const current=revision;
  try{
    if(file.size>RefSedum.MAX) throw new Error();
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    if(revision===current && safe()) load(text,file.name,true);
  }catch{
    if(revision===current){issue={};render();}
  }
};
input.oninput=()=>{
  reset();dirty=true;fileName='';paint();
  mode=input.value?'edited':'empty';notify('');render();
};
input.onkeyup=input.onclick=input.onselect=cursor;
input.onscroll=sync;output.onscroll=wire;
new ResizeObserver(wire).observe(output);
$('expand').onclick=expand;
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&!document.querySelector('dialog').open){
    e.preventDefault();expand();
  }
});
for(const id of ['all','inherited','overrides']) $(id).onclick=()=>{
  filter=id;output.scrollTop=0;render();
  if(selection) locate(selection.sourceLine);
};
$('help').onclick=()=>document.querySelector('dialog').showModal();
$('copy').onclick=async()=>{
  const current=revision;
  try{await navigator.clipboard.writeText(result.yaml);if(current===revision)notify('copied');}
  catch{if(current===revision)notify('manual');}
};
function save(json){
  if(!result) return;
  const data=json?JSON.stringify({rows:result.rows,stats:result.stats},null,2)+'\n':result.yaml;
  const a=make('a');a.href=URL.createObjectURL(new Blob([data],{type:json?'application/json':'text/yaml'}));
  a.download=json?'origins.json':'expanded.yaml';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),10000);notify('download');
}
$('save').onclick=()=>save(false);$('report').onclick=()=>save(true);
translate();load(sample);
})();
