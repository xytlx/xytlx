'use strict';
(() => {
const $=id=>document.getElementById(id);
const box=(tag,cls='',text='')=>{
  const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;
};
const paths={
  shield:'M12 3 4 6v6q0 6 8 9 8-3 8-9V6Z M8 12l3 3 5-6',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 3q-1 .5-1 2M12 17h.1',
  plus:'M12 4v16M4 12h16',download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  edit:'m4 16 12-12q1-1 2 0l2 2q1 1 0 2L8 20l-5 1ZM14 6l4 4',
  split:'M8 3v14m-4-4 4 4 4-4M16 21V7m-4 4 4-4 4 4',
  up:'m6 15 6-6 6 6',down:'m6 9 6 6 6-6',filter:'M3 6h18M6 12h12M9 18h6',
  right:'M3 12h18m-6-6 6 6-6 6',code:'m7 6-5 6 5 6M17 6l5 6-5 6M14 4l-4 16',
  sample:'M5 3h10l4 4v14H5ZM14 3v5h5M8 12h8M8 16h5',
  move:'M4 5h3c5 0 5 14 10 14h3m-4-4 4 4-4 4M4 19h3c5 0 5-14 10-14h3m-4-4 4 4-4 4',
  space:'M3 8v7h18V8M9 5h6',delete:'M4 12h16',
  comment:'M3 4h18v13H9l-6 4ZM7 9h10M7 13h6',text:'M4 7V4h16v3M12 4v16M8 20h8'
};
function svg(tag,props) {
  const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [k,v] of Object.entries(props)) el.setAttribute(k,v);
  return el;
}
function icon(name,el=box('i')) {
  const img=svg('svg',{viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.8,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':true});
  img.append(svg('path',{d:paths[name]||paths.code}));el.append(img);return el;
}
document.querySelectorAll('[data-i]').forEach(e=>icon(e.dataset.i,e));
const shades={
  edit:['#86baff','#2154be','#dbe9ff'],move:['#49e6c7','#046c5d','#ccf7ee'],
  space:['#bfabff','#6441b1','#ece5ff'],comment:['#8fdffb','#096580','#d5f2ff'],
  insert:['#73f4b5','#036045','#d1f8ea'],delete:['#c8abff','#603da4','#ede4ff']
};
function paint(el,kind){
  const [h,fg,bg]=shades[kind]||shades.space;
  el.style.setProperty('--hue',h);el.style.setProperty('--fg',fg);el.style.setProperty('--bg',bg);
}
const intro=[
  '// Plan a morning flight',
  'const altitude = 120;',
  'const route = "coast";',
  '',
  'function depart(port) {',
  '  return port + " →";',
  '}',
  '',
  'function arrive(port) {',
  '  return "→ " + port;',
  '}',
  '',
  'function plan(start, end) {',
  '  const path = [start, end];',
  '  return path.join(" / ");',
  '}',
  '',
  'plan("Oslo", "Bergen");'
].join('\n');
const second=intro.replace('morning','sunrise').replace('120','180')
  .replace(/(function depart[^}]+})(\n\n)(function arrive[^}]+})/,'$3$2$1')
  .replace('path =','path  =').replace('" / "',' " → "'.trim()).replace('"Bergen"','"Tromsø"');
const demo={before:intro,after:second,syntax:'js'};
let source=demo, lang='en', report, view, current=0, filter='all', editing=false, busy=false, fresh=false;
const pref='LXDeltaStarling.locale';
try { if(localStorage.getItem(pref)==='zh-CN') lang='zh-CN'; } catch {}
const t=(k,n)=>messages[lang][k].replace('{n}',n);
const label=k=>t(k==='edit'?'editKind':k);
const visible=s=>s.replaceAll(' ','·').replaceAll('\t','⇥').replace(/\r\n|[\n\r\u2028\u2029]/g,'↵');
const excerpt=(r,kind)=>r.text===''?'∅':kind==='space'?visible(r.text):r.text.replace(/\r\n|[\n\r\u2028\u2029]/g,' ↵ ');
const all=()=>report.changes.map((_,i)=>i).filter(i=>filter==='all'||report.changes[i].kind===filter);
const pair=c=>'L'+c.before.line+' → L'+c.after.line;
const panes=[$('left'),$('right')];
const hidden=(id,value)=>{$(id).hidden=!!value;};
function status(k){$('status').textContent=t(k);}
function localize(){
  document.documentElement.lang=lang;
  document.title='LXDeltaStarling · '+t('title');
  document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));
  document.querySelectorAll('[data-a]').forEach(e=>{
    e.setAttribute('aria-label',t(e.dataset.a));
    if(e.tagName==='BUTTON') e.title=t(e.dataset.a);
  });
  $('before').placeholder=$('after').placeholder=t('placeholder');
  $('find').placeholder=t('find');
  $('en').setAttribute('aria-pressed',lang==='en');
  $('zh').setAttribute('aria-pressed',lang==='zh-CN');
  $('origin').textContent=editing?(fresh?t('nofile'):source===demo?t('example'):t('personal')):source===demo?t('example'):t('personal');
  for(const id of ['export','edit','scope']) hidden(id,editing);
  hidden('new',editing);hidden('sample',editing||source===demo);
  hidden('result',editing);hidden('form',!editing);hidden('warning',editing||!report.warnings.length);
  status(busy?'busy':editing?'ready':report.mode==='text'?'plain':'status');
  if(editing){
    if(!$('error').hidden) showError();
    return;
  }
  $('warning').textContent=report.warnings.join(' ');
  $('metaA').textContent=t('lines',split(source.before).length);
  $('metaB').textContent=t('lines',split(source.after).length);
  $('lang').textContent=(source.syntax==='js'?t('js'):'JSON')+' · '+t(report.mode==='text'?'plain':'mode');
  for(const [i,suffix] of ['A','B'].entries()){
    const stat=report.stats?.[i];
    $('facts'+suffix).textContent=stat?suffix+'   '+t('tokens',stat.tokens)+'  /  '+t('groups',stat.groups):'';
  }
  const kinds=[...new Set(report.changes.map(c=>c.kind))];
  $('filter').replaceChildren(new Option(t('all'),'all'),...kinds.map(k=>new Option(label(k)+'  ('+report.changes.filter(c=>c.kind===k).length+')',k)));
  $('filter').value=filter;$('filter').disabled=!kinds.length;
  $('total').textContent=report.changes.length;
  hidden('empty',report.changes.length);
  $('empty').textContent=t(source.before||source.after?'none':'empty');
  hidden('detail',!report.changes.length);
  list();
}
function setLang(code) {
  if(code===lang) {try{localStorage.setItem(pref,code);}catch{}return;}
  lang=code;try{localStorage.setItem(pref,lang);}catch{}
  const scroll=$('items').scrollTop;
  report=Starling.compare({...source,locale:lang});
  localize();$('items').scrollTop=scroll;
  draw();
}
function heading(c){
  const glyph=c.kind==='insert'?'plus':c.kind;
  const el=box('span','dtitle');
  el.append(icon(glyph),box('span','',label(c.kind)));paint(el,c.kind);
  return el;
}
function list() {
  const ids=all(), rail=$('items');
  rail.replaceChildren();
  $('prev').disabled=$('next').disabled=ids.length<2;
  for(const i of ids){
    const c=report.changes[i], b=box('button','item'),title=heading(c);
    const a=excerpt(c.before,c.kind),z=excerpt(c.after,c.kind);
    const description=c.kind==='move'?c.before.text.split(/[\n{]/)[0].trim()||a:a+' → '+z;
    title.append(box('small','',pair(c)));
    b.dataset.kind=c.kind;b.dataset.index=i;
    b.append(title,box('code','',description));b.title=description;
    b.onclick=()=>select(i);
    rail.append(b);
  }
  updateSelection();
}
function updateSelection() {
  const c=report.changes[current],panel=$('detail');
  if(!c) return;
  for(const b of $('items').children) b.setAttribute('aria-pressed',Number(b.dataset.index)===current);
  panel.replaceChildren();
  const tag=box('div'), ids=all();
  tag.append(heading(c),box('small','',t('pos',ids.indexOf(current)+1)+' '+t('of')+' '+ids.length));
  panel.append(tag);
  for(const [side,r] of [['A',c.before],['B',c.after]]){
    if(side==='B')panel.append(icon('right'));
    const d=box('div','detailpart'),where=box('small');
    where.append(box('span','side',side),t('line',r.line)+' · '+t('column',r.column));
    const content=box('code','detailcode',r.text?excerpt(r,c.kind):t('noRange'));
    content.title=r.text;content.tabIndex=0;d.append(where,content);panel.append(d);
  }
}
const split=s=>s.split(/\r\n|[\r\n\u2028\u2029]/);
function renderPane(el,side,tokens) {
  const s=source[side], lines=split(s);
  const entries=report.changes.map((c,i)=>({...c[side],i,kind:c.kind})).sort((a,b)=>a.start-b.start);
  let start=0,ti=0,ci=0;
  el.replaceChildren();
  for(const [index,line] of lines.entries()){
    const end=start+line.length, row=box('div','row');
    const num=box('span','num',index+1);num.setAttribute('aria-hidden','true');row.append(num);
    const cuts=new Set([start,end]), spans=[];
    while(ti<tokens.length && tokens[ti].end<=start) ti++;
    for(let k=ti;k<tokens.length && tokens[k].start<end;k++){
      cuts.add(Math.max(start,tokens[k].start));cuts.add(Math.min(end,tokens[k].end));
    }
    while(ci<entries.length && entries[ci].end<start) ci++;
    for(let k=ci;k<entries.length && entries[k].start<=end;k++){
      const r=entries[k];
      if(r.end===start && r.start!==start) continue;
      spans.push(r);cuts.add(Math.max(start,r.start));cuts.add(Math.min(end,r.end));
    }
    const indices=[...cuts].sort((a,b)=>a-b);
    const priority=rs=>rs.find(r=>r.i===current)||rs.find(r=>r.kind!=='move')||rs[0];
    function mark(node,r){
      node.dataset.index=r.i;paint(node,r.kind);
      if(r.i===current) node.classList.add('chosen');
    }
    if(spans.length) {
      const r=priority(spans);row.classList.add('hit');
      if(r.i===current) row.classList.add('selected');
      row.dataset.index=r.i;paint(row,r.kind);
    }
    for(const [j,at] of indices.entries()){
      while(ti<tokens.length && tokens[ti].end<=at) ti++;
      for(const r of spans) if(Math.max(start,r.start)===at && Math.min(end,r.end)===at) {
        const pin=box('span','mark pin');mark(pin,r);row.append(pin);
      }
      if(at===end) break;
      const type=tokens[ti]?.start<=at?tokens[ti].kind:'';
      const node=box('span',type,s.slice(at,indices[j+1]));
      const r=priority(spans.filter(a=>a.start<=at && at<a.end));
      if(r){node.classList.add('mark');mark(node,r);}
      row.append(node);
    }
    el.append(row);
    start=end+(s.startsWith('\r\n',end)?2:1);
  }
}
function render(){
  renderPane(panes[0],'before',view.tokens[0]);renderPane(panes[1],'after',view.tokens[1]);
  draw();
}
let pending;
function draw() {
  cancelAnimationFrame(pending);
  pending=requestAnimationFrame(()=>{
    if(editing)return;
    const bridge=$('links'), w=bridge.clientWidth, h=bridge.clientHeight;
    bridge.replaceChildren();
    const middle=(pane,n)=>{const row=pane.children[n-1];return row.offsetTop+row.offsetHeight/2-pane.scrollTop;};
    const chosenLines=new Set();
    for(const i of [current,...all()]){
      const c=report.changes[i];if(!c || chosenLines.has(pair(c)))continue;
      chosenLines.add(pair(c));
      const y=middle(panes[0],c.before.line),z=middle(panes[1],c.after.line);
      if(Math.max(y,z)<0 || Math.min(y,z)>h)continue;
      const color=(shades[c.kind]||shades.space)[0],on=i===current;
      const path='M 5 '+y+' C '+w*.6+' '+y+' '+w*.4+' '+z+' '+(w-5)+' '+z;
      const g=svg('g',{opacity:on?1:.69,stroke:color});
      g.append(svg('path',{d:path,fill:'none','stroke-width':on?2.6:1.6,'stroke-dasharray':c.kind==='space'?'3 4':'none'}));
      for(const [cx,cy] of [[5,y],[w-5,z]])g.append(svg('circle',{cx,cy,r:on?4:3,fill:on?color:'#0b172c','stroke-width':1.5}));
      bridge.prepend(g);
    }
  });
}
function select(i){
  if(!report.changes[i])return;
  current=i;
  if(!all().includes(i)){filter='all';$('filter').value=filter;list();}
  updateSelection();render();
  const rail=$('items'),b=rail.querySelector('[aria-pressed=true]');
  if(b){
    const y=b.getBoundingClientRect().top-rail.getBoundingClientRect().top;
    if(y<0 || y+b.offsetHeight>rail.clientHeight) rail.scrollTop+=y-rail.clientHeight/2+b.offsetHeight/2;
  }
  for(const pane of panes){
    const hit=pane.querySelector('.chosen');
    if(!hit)continue;
    const row=hit.closest('.row');
    if(row.offsetTop<pane.scrollTop+4 || row.offsetTop+row.offsetHeight>pane.scrollTop+pane.clientHeight)
      pane.scrollTop=row.offsetTop-pane.clientHeight*.37;
    if(hit.offsetLeft<pane.scrollLeft+45 || hit.offsetLeft+hit.offsetWidth>pane.scrollLeft+pane.clientWidth)
      pane.scrollLeft=hit.offsetLeft-pane.clientWidth*.3;
  }
  draw();
}

function show(input) {
  const nextView={}, result=Starling.compare({...input,locale:lang},nextView);
  source=input;view=nextView;report=result;filter='all';current=0;editing=false;
  localize();render();
  for(const el of [...panes,$('items')]){el.scrollTop=0;el.scrollLeft=0;}
}
function sizes(){
  $('sizeA').textContent=$('before').value.length+' / 32,000';
  $('sizeB').textContent=$('after').value.length+' / 32,000';
}
function edit(blank) {
  editing=true;fresh=blank;
  $('before').value=blank?'':source.before;
  $('after').value=blank?'':source.after;
  $('syntax').value=source.syntax;
  hidden('error',true);sizes();localize();$('before').focus();
}
let replacement;
function request(action){
  if(source===demo || !(source.before||source.after)) return action();
  replacement=action;$('replace').showModal();
}
$('accept').onclick=()=>{$('replace').close();replacement();};
$('cancelReplace').onclick=()=>$('replace').close();
$('new').onclick=()=>request(()=>edit(true));
$('sample').onclick=()=>request(()=>show(demo));
$('edit').onclick=()=>edit(false);
$('cancel').onclick=()=>{
  editing=false;localize();draw();$('edit').focus();
};
for(const id of ['before','after']) $(id).oninput=()=>{sizes();hidden('error',true);};
function showError(){
  hidden('error',false);
  $('error').textContent=$('before').value.length>Starling.LIMIT||$('after').value.length>Starling.LIMIT?t('limit'):t('failed');
  $('status').textContent=$('error').textContent;
}
$('compare').onclick=()=>{
  if(busy)return;
  busy=true;status('busy');
  const locks=['before','after','syntax','compare','cancel'];
  locks.forEach(k=>$(k).disabled=true);
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    busy=false;locks.forEach(k=>$(k).disabled=false);
    try{
      const input={before:$('before').value,after:$('after').value,syntax:$('syntax').value};
      show(input.before===demo.before && input.after===demo.after && input.syntax==='js'?demo:input);
      $('edit').focus({preventScroll:true});
    }catch{showError();}
  }));
};
$('export').onclick=()=>{
  const a=box('a'),url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
  a.download='LXDeltaStarling-diff.json';a.href=url;a.click();status('download');
  setTimeout(()=>URL.revokeObjectURL(url),10000);
};
$('filter').onchange=()=>{filter=$('filter').value;current=all()[0];list();select(current);};
function step(n){const ids=all();select(ids[(ids.indexOf(current)+n+ids.length)%ids.length]);}
$('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1);
for(const pane of panes){
  pane.addEventListener('scroll',draw);
  pane.onclick=e=>{
    if(!getSelection().isCollapsed)return;
    const hit=e.target.closest('[data-index]');
    if(hit)select(Number(hit.dataset.index));
  };
}
new ResizeObserver(draw).observe($('spread'));
$('zh').onclick=()=>setLang('zh-CN');$('en').onclick=()=>setLang('en');
$('help').onclick=()=>$('manual').showModal();
$('close').onclick=()=>$('manual').close();
const palette=$('palette');
function search(){
  const query=$('find').value.toLowerCase().trim();
  const matches=$('matches');matches.replaceChildren();
  for(const id of ['edit','new','sample','export','compare','cancel','before','after','filter','prev','next','help','en','zh']){
    const target=$(id);
    if(target.disabled || !target.getClientRects().length) continue;
    const text=target.getAttribute('aria-label')||target.textContent;
    if(!text.toLowerCase().includes(query)) continue;
    const button=box('button','',text);
    button.onclick=()=>{palette.close();target.focus();};
    matches.append(button);
  }
  if(!matches.childElementCount)matches.append(box('p','',t('noAction')));
}
$('find').oninput=search;
$('find').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('matches').querySelector('button')?.click();}};
$('search').onclick=()=>{$('find').value='';search();palette.showModal();};
document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')) return;
  if(e.altKey && (e.key==='/' || e.code==='Slash')) {e.preventDefault();$('search').click();}
  if(editing && (e.ctrlKey||e.metaKey) && e.key==='Enter'){e.preventDefault();$('compare').click();}
});
show(demo);
})();
