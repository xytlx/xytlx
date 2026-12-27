'use strict';
const paths={
  plus:'M12 5v14M5 12h14', x:'M6 6l12 12M18 6 6 18',
  help:'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2M12 17v.2',
  in:'M4 15v5h16v-5M12 3v12m-5-5 5 5 5-5',out:'M4 15v5h16v-5M12 15V3M7 8l5-5 5 5',
  book:'M12 6Q7 3 2 5v14q6-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  search:'M17 10a7 7 0 1 0-14 0 7 7 0 0 0 14 0m-2 5 6 6',
  open:'M11 5H4v15h15v-7M14 3h7v7m0-7L10 14',
  trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 15v2',
  arrow:'M9 5l7 7-7 7',tick:'m5 12 4 4L19 6'
};
function icon(name) {
  const ns='http://www.w3.org/2000/svg', svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  svg.classList.add('icon'); p.setAttribute('d',paths[name]);svg.append(p);return svg;
}
function node(type,cls,text) {
  const n=document.createElement(type);
  if(cls) n.className=cls;
  if(text!==undefined) n.textContent=text;
  return n;
}
function button(cls,text,run) {
  const b=node('button',cls,text);b.type='button';b.onclick=run;return b;
}
for(const el of document.querySelectorAll('[data-icon]')) el.prepend(icon(el.dataset.icon));
const demo=Thyme.fresh();
demo.items=[
  ['A field guide to small forests','Nature',0,2640,50],
  ['纸张的纹理与书的温度','Design',1600,0,0],
  ['The quiet architecture of libraries','Design',0,3960,25],
  ['沿着海岸线，寻找潮汐','Nature',960,220,0],
  ['Letters from the hill garden','Essays',0,1540,100]
].map(([title,group,han,words,progress],i)=>({id:'sample-'+i,title,group,han,words,progress,url:''}));
const offline=location.protocol==='file:';
let sample=offline && !library.items.length && last===null;
let filter='all',groupFilter='',selected=location.hash.slice(1),mode='',editing,noticeTimer;
let incoming,originalFocus,changeKey;
const data=()=>sample?demo:library;
const time=i=>Thyme.minutes(i,data().pace);
const total=items=>items.reduce((sum,i)=>sum+time(i),0);
const names=()=>[...new Set(data().items.map(i=>i.group).filter(Boolean))];
const states=['unread','reading','read'];
const articleCount=n=>language==='en'?n+(n===1?' article':' articles'):n+' 篇文章';
function tell(msg) {
  clearTimeout(noticeTimer);
  $('toast').hidden=false;$('toast').textContent=msg;
  noticeTimer=setTimeout(()=>$('toast').hidden=true,3500);
}
function fail(k) {
  $('error').dataset.t=k;$('error').textContent=t(k);$('error').hidden=false;
}
function commit(next) {
  if(sample) { Object.assign(demo,Thyme.check(next)); return true; }
  return store(next);
}
function reset() { filter='all';groupFilter='';$('search').value=''; }
function paintList() {
  const {items}=data(),remaining=total(items);
  const done=items.filter(x=>x.progress===100).length;
  $('summary').replaceChildren(node('strong','',duration(remaining)),
    node('span','',language==='en'?'left in total':'总剩余时间'),
    node('span','divider','·'),node('span','',articleCount(items.length)),
    node('span','divider','·'),node('span','',language==='en'?done+' read':done+' 篇已读'));
  $('sampleRibbon').hidden=!sample;
  $('switch').replaceChildren(icon('book'),document.createTextNode(t(sample?'mine':'try')));
  $('export').disabled=!items.length;
  $('groups').replaceChildren(new Option(t('groups'),''),...names().map(g=>new Option(g,g)));
  if(!names().includes(groupFilter)) groupFilter='';
  $('groups').value=groupFilter;
  const q=$('search').value.toLowerCase().trim();
  const subset=items.filter(i=>(!groupFilter || i.group===groupFilter) &&
    [i.title,i.url,i.group].some(x=>x.toLowerCase().includes(q)));
  const matches=(i,k)=>k==='all'||Thyme.status(i.progress)===k;
  $('filters').replaceChildren(...['all',...states].map(k=>{
    const b=button('',t(k),()=>{filter=k;paintList();$('filter-'+k).focus();});
    b.id='filter-'+k;b.setAttribute('aria-pressed',String(k===filter));
    b.append(node('span','badge',subset.filter(i=>matches(i,k)).length));
    return b;
  }));
  const rows=subset.filter(i=>matches(i,filter));
  $('rows').replaceChildren();
  for(const i of rows) {
    const state=Thyme.status(i.progress);
    const row=button('row '+state,'',()=>openEdit(i));
    row.id='row-'+i.id;
    if(i.id===selected) row.classList.add('selected');
    const meta=node('span','meta');
    meta.append(node('span','category',i.group || t('ungrouped')),node('span','',i.url?new URL(i.url).hostname:sample?t('sample'):t('pasted')));
    const info=node('span','info');info.append(node('strong','',i.title),meta);
    const progress=node('span','progress');
    const rail=node('span','rail'),ink=node('i');
    ink.style.width=i.progress+'%';rail.append(ink);
    const line=node('span','line');
    line.append(node('span','',t(state)),node('span','',i.progress+'%'));
    progress.append(line,rail);
    const clock=node('span','time',duration(time(i)));
    if(i.progress===100) clock.replaceChildren(icon('tick'),document.createTextNode(t('read')));
    row.append(info,progress,clock,icon('arrow'));
    $('rows').append(row);
  }
  if(!rows.length) {
    const box=node('div','empty');
    box.append(icon(items.length?'search':'book'),node('h2','',t(items.length?'noMatch':'blank')));
    if(items.length) { const clear=button('link',t('clear'),()=>{reset();paintList();$('search').focus();});clear.id='clear';box.append(clear); }
    else box.append(node('p','',t('start')),button('link',t('add'),openAdd));
    $('rows').append(box);
  }
}
function paintPlan() {
  const {items,pace}=data();
  const picks=Thyme.plan(items,pace),used=total(picks);
  for(const k of ['han','words','budget']) {
    if(document.activeElement!==$(k)) $(k).value=pace[k];
  }
  $('fitSummary').replaceChildren(node('strong','',articleCount(picks.length)),node('span','',used+' / '+duration(pace.budget)));
  $('used').style.width=100*used/pace.budget+'%';
  $('picks').replaceChildren();
  for(const [idx,i] of picks.entries()) {
    const b=button('pick','',()=>openEdit(i));
    b.append(node('span','index',String(idx+1).padStart(2,'0')),node('span','',i.title),node('span','',duration(time(i))));
    $('picks').append(b);
  }
  if(!picks.length) $('picks').append(node('p','',t(!items.length?'noPlan':total(items)?'noFit':'done')));
}
function paintDialog() {
  if(!mode) return;
  $('dialogTitle').textContent=t({add:'add',edit:'edit',guide:'guide',remove:'remove',import:'import',export:'export'}[mode]);
  $('entry').hidden=mode!=='add';$('editing').hidden=mode!=='edit';$('guide').hidden=mode!=='guide';
  $('syncBox').hidden=mode!=='import' || !library.items.length;
  $('confirm').hidden=!['import','export','remove'].includes(mode);
  $('remove').hidden=mode!=='edit';$('groupBox').hidden=!['add','edit'].includes(mode);
  $('cancel').hidden=mode==='guide';
  $('submit').textContent=t({add:'save',edit:'update',guide:'ok'}[mode]||mode);
  $('submit').classList.toggle('danger',mode==='remove');
  const source=mode==='add'?library:data();
  $('choices').replaceChildren(...[...new Set(source.items.map(i=>i.group).filter(Boolean))].map(s=>new Option(s,s)));
  if(mode==='add') live();
  if(mode==='edit') {
    $('articleTitle').textContent=editing.title;
    $('open').hidden=!editing.url;
    if(editing.url) {
      $('open').href=editing.url;
      $('open').replaceChildren(icon('open'),document.createTextNode(t('open')+' · '+new URL(editing.url).hostname));
      $('open').title=editing.url;
    }
    $('measures').textContent=lengthOf(editing);
    $('status').replaceChildren(...states.map((s,n)=>button('',t(s),()=>{
      const p=$('percent').valueAsNumber;
      $('percent').value=[0,p>0&&p<100?p:50,100][n];adjust();
    })));
    adjust();
  }
  if(mode==='import') $('confirm').textContent=articleCount(incoming.items.length)+' · '+t('importInfo');
  if(mode==='export') $('confirm').textContent=t(sample?'exportDemo':'exportInfo');
  if(mode==='remove') $('confirm').textContent=editing.title+' — '+t('removeHint');
}
function refresh() {
  localize();
  document.title='LXReadThyme · '+t('heading');
  paintList();paintPlan();paintDialog();
}
function paceChange(k,value) {
  if(!Number.isInteger(value) || value<1 || value>(k==='budget'?1440:5000)) {
    $(k).value=data().pace[k];tell(t(k==='budget'?'budgetError':'speedError'));return;
  }
  if(!commit({...data(),pace:{...data().pace,[k]:value}})) tell(t('stale'));
  $(k).value=data().pace[k];paintPlan();paintList();
}
for(const k of ['han','words','budget']) {
  $(k).onchange=()=>paceChange(k,$(k).valueAsNumber);
  $(k).onkeydown=e=>{ if(e.key==='Enter') $(k).blur(); };
}
$('less').onclick=()=>paceChange('budget',Math.max(1,data().pace.budget-5));
$('more').onclick=()=>paceChange('budget',Math.min(1440,data().pace.budget+5));
$('groups').onchange=()=>{groupFilter=$('groups').value;paintList();};
$('search').oninput=paintList;
$('switch').onclick=()=>{sample=!sample;reset();refresh();};
function show(which) {
  mode=which;
  $('error').hidden=true;
  if(!$('dialog').open) {
    originalFocus=document.activeElement.id;
    changeKey=last;
    $('toast').hidden=true;
    $('dialog').showModal();
  }
  paintDialog();
  (mode==='add'?$('title'):mode==='edit'?$('percent'):mode==='remove'?$('cancel'):$('submit')).focus();
}
function finish() {
  $('dialog').close();
  mode='';editing=null;incoming=null;
  $('form').reset();$('text').value='';$('entry').hidden=true;
  if(originalFocus && $(originalFocus)) $(originalFocus).focus({preventScroll:true});
  else $('add').focus({preventScroll:true});
}
function cancel() {
  if(mode==='remove') show('edit');
  else finish();
}
$('cancel').onclick=$('close').onclick=cancel;
$('dialog').oncancel=e=>{e.preventDefault();cancel();};
$('help').onclick=()=>show('guide');
$('export').onclick=()=>show('export');
$('remove').onclick=()=>show('remove');
function openAdd() { $('form').reset();show('add'); }
function openEdit(i) {
  editing=i;
  $('group').value=i.group;$('percent').value=i.progress;show('edit');
}
$('add').onclick=openAdd;
function adjust() {
  const p=$('percent').valueAsNumber;
  const valid=Number.isInteger(p)&&p>=0&&p<=100;
  if(valid) $('range').value=p;
  for(const [idx,b] of [...$('status').children].entries()) b.setAttribute('aria-pressed',String(valid&&states[idx]===Thyme.status(p)));
  $('estimate').textContent=valid?t('time')+' · '+duration(time({...editing,progress:p})):t('badProgress');
}
$('range').oninput=()=>{ $('percent').value=$('range').value;adjust(); };
$('percent').oninput=adjust;
function live() {
  const s=$('text').value;
  if(s.length>1000000) { $('live').textContent=t('large');return; }
  const counts=Thyme.count(s);
  $('live').textContent=lengthOf(counts)+' · '+duration(Thyme.minutes({...counts,progress:0},library.pace));
}
$('text').oninput=live;
function putText(text,title) {
  if($('text').value && !window.confirm(t('discard'))) return;
  $('text').value=text;if(!$('title').value) $('title').value=title;
  $('error').hidden=true;live();
}
$('sampleText').onclick=()=>putText(
  'We walked beside the estuary. A line of reeds crossed the water. 潮水退去，泥滩上留下了细小的足迹。',t('sampleText'));
$('choose').onclick=()=>$('file').click();
$('import').onclick=()=>$('json').click();
async function readFile(el,kind) {
  const file=el.files[0];el.value='';if(!file) return;
  const json=kind==='json';
  if(json) tell(t('busy'));else $('live').textContent=t('busy');
  try {
    if(file.size>(json?4000000:1000000) || !file.name.toLowerCase().endsWith(json?'.json':'.txt')) throw Error();
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    if(json) {
      incoming=Thyme.check(JSON.parse(text));$('toast').hidden=true;show('import');
    } else if(mode==='add') putText(text,file.name.slice(0,-4).slice(0,240));
  } catch {
    if(json) tell(t('invalid'));
    else { live();fail('wrongFile'); }
  }
}
$('file').onchange=()=>readFile($('file'),'text');
$('json').onchange=()=>readFile($('json'),'json');
function download() {
  const blob=new Blob([JSON.stringify(data(),null,2)],{type:'application/json'});
  const link=node('a');
  link.href=URL.createObjectURL(blob);link.download=sample?'LXReadThyme-sample.json':'LXReadThyme.json';
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000);
}
$('form').onsubmit=e=>{
  e.preventDefault();
  if(mode==='guide') return finish();
  if(mode==='export') {download();finish();tell(t('exported'));return;}
  let msg,focusId='';
  try {
    if(mode==='add') {
      let url;
      try {url=Thyme.address($('url').value.trim());} catch {return fail('unsafe');}
      const old=library.items.find(i=>url && i.url===url);
      if(old) { focusId=old.id;msg=t('duplicate'); }
      else {
        const title=$('title').value.trim(),text=$('text').value;
        if(text.length>1000000) return fail('large');
        const stats=Thyme.count(text);
        if(!title || !(stats.han+stats.words)) return fail('badText');
        const row={title,url,...stats,id:crypto.randomUUID(),progress:0,group:$('group').value.trim()};
        if(!store({...library,items:[row,...library.items]})) return fail('stale');
        msg=t('saveOk');focusId=row.id;
      }
      sample=false;reset();
    } else if(mode==='import') {
      const update=$('sync').checked;
      const next=Thyme.merge(library,incoming,update);
      const count=next.items.length-library.items.length;
      if(!store(next)) return fail('stale');
      sample=false;reset();msg=update?t('synced'):t('imported')+' · '+count;
    } else {
      if(!sample && changeKey!==last) return fail('stale');
      const progress=$('percent').valueAsNumber;
      if(mode==='edit' && (!Number.isInteger(progress)||progress<0||progress>100)) return fail('badProgress');
      const items=mode==='remove'?data().items.filter(i=>i!==editing):
        data().items.map(i=>i===editing?{...i,progress,group:$('group').value.trim()}:i);
      if(!commit({...data(),items})) return fail('stale');
      msg=t(mode==='remove'?'removed':'changed');
      if(mode==='edit') focusId=editing.id;
    }
  } catch { return fail(mode==='import'?'invalid':'badData'); }
  selected=focusId;finish();refresh();tell(msg);
  if(focusId) $('row-'+focusId)?.focus({preventScroll:true});
};
refresh();
if(selected) $('row-'+selected)?.scrollIntoView({block:'nearest'});
