'use strict';
const $=id=>document.getElementById(id);
const live=location.protocol==='chrome-extension:';
const paths={
  search:'M16.5 16.5 21 21 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0',
  x:'M6 6 18 18 M6 18 18 6',plus:'M12 4v16M4 12h16',
  up:'M5 15l7-7 7 7',down:'M5 9l7 7 7-7',
  jump:'M10 5H5v14h14v-5M13 4h7v7M20 4 10 14',
  download:'M12 3v12M7 10l5 5 5-5M4 15v5h16v-5',
  file:'M14 2H5v20h14V7zM14 2v6h5M8 13h8m-8 4h5',
  trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
  ruler:'M3 6h18v12H3zM7 6v5M12 6v3M17 6v5',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3c-1 .6-1 1-1 2M12 17h.01',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3',
  command:'M9 9H6a3 3 0 1 1 3-3v12a3 3 0 1 1-3-3h12a3 3 0 1 1-3 3V6a3 3 0 1 1 3 3Z',
  tab:'M3 6h6l2 3h10v11H3ZM4 3h7l2 3h7',
  arrow:'M5 12h14M14 7l5 5-5 5',
  warn:'M12 3 2 21h20ZM12 10v4m0 3v.1'
};
function node(tag,cls='',text='') {
  const el=document.createElement(tag);
  el.className=cls;
  el.textContent=text;
  return el;
}
function icon(name) {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const p=document.createElementNS(svg.namespaceURI,'path');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  p.setAttribute('d',paths[name]);
  svg.append(p);
  return svg;
}
document.querySelectorAll('[data-icon]').forEach(el=>el.replaceWith(icon(el.dataset.icon)));
function label(el,name) {
  el.setAttribute('aria-label',name);
  el.title=name;
}
const samples=[
  ['Harbor field notes','The early tide reached the lower landing just before sunrise. We set a marker on the first dry step.\n\nAt low tide the old mooring rings appear along the eastern wall. The stones stay cool even in direct sun.\n\nWe recorded the last tide reading from the footbridge before returning to the station.'],
  ['Coastal habitat survey','Small crabs sheltered in narrow cracks under the seaweed. Farther along the shore, each tide pool held a different mix of shells and algae.\n\nA falling tide exposed the sandy channel between the two rock shelves. The water was clear enough to see the bottom.'],
  ['Lighthouse logbook','A thin layer of fog moved in from the west.\n\nThe tide turned at noon. From the gallery, the change was easiest to see around the breakwater.\n\nThe lantern window was cleaned at dusk, before the next high tide.'],
  ['North pier sketchbook','Three fishing boats returned to the harbor. A gull followed them to the pier.\n\nThe tide line left a ribbon of pale shells across the sand.']
];
let pages=[], hits=[], cursor=-1, demo=false, seq=0, notice='', busy=false;
const query=$('query');
function loadSamples(){
  demo=true;
  pages=samples.map(([title,text],i)=>({title,text,id:'sample-'+i}));
  query.value='tide';
  $('exact').setAttribute('aria-pressed','false');
  cursor=-1;
}
function inform(key=''){
  notice=key;
  $('notice').hidden=!key;
  $('notice').replaceChildren();
  if(key) $('notice').append(icon(['importing','locating'].includes(key)?'search':'warn'),t(key));
}
function matchCount(n){return t(n===1?'single':'hits',{n});}
function refreshText(){
  $('mode').textContent=t(live?'live':'offline');
  $('headline').textContent=t(live?'tabHeadline':'headline');
  $('sourceTitle').textContent=t(live?'tabs':'scope');
  $('how').textContent=t(live?'liveHelp':'offlineHelp');
  $('session').hidden=!live;
  $('go').hidden=$('locate').hidden=$('manage').hidden=!live;
  $('import').hidden=$('add').hidden=live;
  $('inputError').textContent=$('inputError').textContent?t('invalid'):'';
  render(true);
  inform(notice);
  if($('finder').open) listActions();
}
function render(keep=false) {
  const old=keep && hits[cursor];
  const scroll=$('results').scrollTop;
  const leftScroll=$('sources').scrollTop;
  hits=Search.find(pages,query.value,$('exact').getAttribute('aria-pressed')==='true');
  cursor=old ? hits.findIndex(h=>h.page.id===old.page.id && h.start===old.start) : -1;
  if(cursor<0 && hits.length) cursor=0;
  const included=pages.filter(p=>!p.excluded).length;
  const matched=new Set(hits.map(h=>h.page.id)).size;
  $('origin').textContent=t(demo?'demo':live?'authorized':'own');
  $('selected').textContent=t('selected',{n:included,total:pages.length});
  $('select').textContent=t(included===pages.length?'none':'all');
  $('select').disabled=$('clear').disabled=!pages.length || busy;
  $('sample').hidden=live || pages.length>0;
  $('reset').disabled=!query.value;
  $('limit').hidden=!hits.limited;
  $('total').textContent=matchCount(hits.length);
  $('across').textContent=matched?t(matched===1?'page':'pages',{n:matched}):'';
  $('export').disabled=!hits.length;
  $('export').title=t('exportTip');
  $('next').disabled=$('prev').disabled=!hits.length;
  $('locate').disabled=!hits.length;
  $('sources').replaceChildren();
  $('results').replaceChildren();
  for (const [index,page] of pages.entries()) {
    const matches=hits.filter(h=>h.page.id===page.id);
    const row=node('div','pageRow'+(page.excluded?' excluded':''));
    const container=node('label','source');
    const box=node('input');
    box.type='checkbox';
    box.checked=!page.excluded;
    box.id='page-'+index;
    label(box,t('include',{title:page.title}));
    box.onchange=()=>{
      page.excluded=!box.checked;
      render(true);
      $(box.id)?.focus({preventScroll:true});
    };
    const stack=node('span','stack'), title=node('span','name',page.title);
    title.title=page.title;
    const track=node('span','track');
    track.setAttribute('aria-hidden','true');
    for(const hit of matches) {
      const tick=node('i',hit===hits[cursor]?'here':'');
      tick.style.left=(100*hit.start/page.text.length)+'%';
      track.append(tick);
    }
    stack.append(title,track);
    const amount=node('span','amount',page.excluded?'–':matches.length);
    amount.title=page.excluded?t('skip'):matchCount(matches.length);
    container.append(box,stack,amount);
    const del=node('button','remove');
    del.append(icon('x'));
    label(del,t('remove',{title:page.title}));
    del.onclick=()=>remove([page.id],index);
    row.append(container,del);
    $('sources').append(row);
  }
  if(!pages.length) $('sources').append(node('p','emptyPages',t(live?'startTabs':'first')));
  if(!hits.length) {
    const el=node('div','empty');
    el.id='empty';
    el.append(icon('search'),node('h3','',t(!pages.length?'noPages':!included?'noScope':!query.value.trim()?'needTerm':'noMatches')),
      node('p','',t(!pages.length?(live?'startTabs':'first'):!included?'excludeTip':query.value.trim()?'retry':'query')));
    $('results').append(el);
  }
  let currentPage;
  for (const [i,h] of hits.entries()) {
    if(currentPage!==h.page) {
      currentPage=h.page;
      const head=node('div','group');
      const title=node('strong','',h.page.title);
      title.title=h.page.title;
      head.append(icon('tab'),title,node('span','',matchCount(hits.filter(item=>item.page===currentPage).length)));
      $('results').append(head);
    }
    const b=node('button','hit');
    b.dataset.i=i;
    const [a,m,z]=Search.excerpt(h);
    const line=node('span','snippet');
    line.append(a,node('mark','',m),z);
    b.append(node('span','number',String(i+1).padStart(2,'0')),line,icon('arrow'));
    b.title=t('preview');
    b.onclick=()=>{
      cursor=i;
      indicate(false);
      $('reading').showModal();
      showPassage();
    };
    $('results').append(b);
  }
  $('results').scrollTop=keep?scroll:0;
  $('sources').scrollTop=keep?leftScroll:0;
  indicate(false);
  if($('reading').open) {
    if(!hits.length || !hits.some(h=>h.page.id===old?.page.id)) $('reading').close();
    else showPassage();
  }
}
function indicate(reveal) {
  $('counter').textContent=(cursor+1)+' / '+hits.length;
  $('counter').setAttribute('aria-label',t('current',{n:cursor+1,total:hits.length}));
  const bar=$('results');
  const before=bar.querySelector('.active');
  if(before){before.classList.remove('active');before.removeAttribute('aria-current');}
  const current=bar.querySelector('[data-i="'+cursor+'"]');
  if(!current) return;
  current.classList.add('active');
  current.setAttribute('aria-current','true');
  document.querySelector('.track .here')?.classList.remove('here');
  document.querySelectorAll('.track i')[cursor]?.classList.add('here');
  if(reveal) {
    const rect=current.getBoundingClientRect(), frame=bar.getBoundingClientRect();
    if(rect.top<frame.top+40 || rect.bottom>frame.bottom) bar.scrollTop+=rect.top-frame.top-frame.height/2+rect.height/2;
  }
}
function showPassage(){
  const {page,start,end}=hits[cursor], reader=$('reader');
  $('readTitle').textContent=page.title;
  $('readCount').textContent=t('current',{n:cursor+1,total:hits.length});
  const mark=node('mark','',page.text.slice(start,end));
  reader.replaceChildren(page.text.slice(0,start),mark,page.text.slice(end));
  reader.scrollTop+=mark.getBoundingClientRect().top-reader.getBoundingClientRect().top-reader.clientHeight/2;
}
function move(step) {
  if(!hits.length)return;
  cursor=Search.step(cursor,step,hits.length);
  indicate(true);
  if($('reading').open)showPassage();
}
$('readPrev').onclick=$('prev').onclick=()=>move(-1);
$('readNext').onclick=$('next').onclick=()=>move(1);
query.oninput=()=>{inform();render();};
query.onkeydown=e=>{if(e.key==='Enter' && !e.isComposing)move(e.shiftKey?-1:1);};
$('reset').onclick=()=>{query.value='';query.focus();query.oninput();};
$('exact').onclick=()=>{
  $('exact').setAttribute('aria-pressed',String($('exact').getAttribute('aria-pressed')==='false'));
  render();
};
$('select').onclick=()=>{
  const exclude=pages.every(p=>!p.excluded);
  pages.forEach(p=>p.excluded=exclude);
  render();
};
async function remove(ids,index) {
  if(live) {
    try{await chrome.storage.session.remove(ids);}
    catch{inform('storage');return;}
  }
  pages=pages.filter(x=>!ids.includes(x.id));
  if(!pages.length)demo=false;
  render(true);
  if(index!==undefined) ($('page-'+Math.min(index,pages.length-1)) || query).focus();
}
$('clear').onclick=()=>$('confirmBox').showModal();
$('confirm').onclick=()=>{
  $('confirmBox').close();
  inform();
  remove(pages.map(p=>p.id));
};
$('sample').onclick=()=>{loadSamples();inform();render();};
$('help').onclick=$('manage').onclick=()=>$('guide').showModal();
document.querySelectorAll('[data-dismiss]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
function room(n) {return (demo?0:pages.length)+n<=Search.pages;}
function insert(items) {
  if(!room(items.length)){inform('full');return;}
  if(demo) {pages=[];demo=false;query.value='';}
  for(const item of items) pages.push({...item,id:'local-'+(++seq)});
  inform();
  render();
  query.focus();
}
$('add').onclick=()=>{
  if(!room(1)){inform('full');return;}
  $('replace').hidden=!demo;
  $('inputError').textContent='';
  $('editor').showModal();
};
$('save').onclick=()=>{
  const text=$('body').value;
  if(!text.trim() || text.length>Search.chars) {
    $('inputError').textContent=t('invalid');
    $('body').focus();return;
  }
  $('editor').close();
  insert([{title:$('title').value.trim() || t('unnamed',{n:seq+1}),text}]);
  $('body').value=$('title').value='';
};
$('import').onclick=()=>$('files').click();
$('files').onchange=async()=>{
  const files=Array.from($('files').files);
  $('files').value='';
  if(!files.length)return;
  if(!room(files.length)){inform('full');return;}
  busy=$('import').disabled=$('add').disabled=true;
  $('sources').inert=true;
  $('clear').disabled=$('sample').disabled=true;
  inform('importing');
  try {
    const input=[];
    for(const file of files) {
      if(!/\.(txt|md)$/i.test(file.name) || file.size>Search.chars*4)throw Error();
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      if(!text.trim() || text.includes('\0') || text.length>Search.chars)throw Error();
      input.push({title:file.name,text});
    }
    insert(input);
  }catch{inform('invalidFile');}
  finally{
    busy=$('import').disabled=$('add').disabled=$('sample').disabled=$('sources').inert=false;
    $('clear').disabled=$('select').disabled=!pages.length;
  }
};
$('export').onclick=()=>{
  const lines=['LXTabGrevillea',t('report')+' · '+query.value,matchCount(hits.length)];
  if(hits.limited)lines.push(t('limited'));
  hits.forEach((h,i)=>lines.push('',(i+1)+' · '+h.page.title,Search.excerpt(h).join('')));
  const a=node('a');
  a.href=URL.createObjectURL(new Blob([lines.join('\n')+'\n'],{type:'text/plain;charset=utf-8'}));
  a.download='LXTabGrevillea.txt';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1500);
};
function listActions(){
  const list=$('options');
  list.replaceChildren();
  for(const id of ['query','add','import','exact','prev','next','locate','export','select','sample','clear','help','lang']){
    const el=$(id), text=el.getAttribute('aria-label') || el.textContent;
    if(el.hidden || el.disabled || !text.toLowerCase().includes($('command').value.toLowerCase().trim()))continue;
    const option=node('button','choice',text);
    option.onclick=()=>{$('finder').close();el.focus();};
    list.append(option);
  }
  if(!list.children.length)list.append(node('p','',t('noAction')));
}
$('palette').onclick=()=>{$('command').value='';listActions();$('finder').showModal();};
$('command').oninput=listActions;
$('command').onkeydown=e=>{
  if(e.key==='Enter' && !e.isComposing){e.preventDefault();$('options').querySelector('button')?.click();}
  if(e.key==='ArrowDown')$('options').querySelector('button')?.focus();
};
document.addEventListener('keydown',e=>{
  if(e.altKey && (e.key==='/' || e.code==='Slash') && !document.querySelector('dialog[open]')){
    e.preventDefault();$('palette').click();
  }
});
let generation=0;
async function syncPages() {
  const version=++generation;
  try{
    const values=await chrome.storage.session.get(null);
    if(version!==generation)return;
    const excluded=new Set(pages.filter(x=>x.excluded).map(p=>p.id));
    pages=Object.entries(values).filter(([k])=>k.startsWith('tab-')).map(([,p])=>({...p,excluded:excluded.has(p.id)})).sort((a,b)=>a.time-b.time);
    render(true);
  }catch{inform('storage');}
}
async function locate(){
  if(!live || !hits[cursor])return;
  const {page,start,end}=hits[cursor];
  if($('reading').open)$('reading').close();
  $('locate').disabled=true;
  inform('locating');
  try{
    const [reply]=await chrome.scripting.executeScript({
      target:{tabId:page.tabId,documentIds:[page.documentId]},
      func:readPage,args:[Search.chars,{text:page.text,start,end}]
    });
    if(!reply?.result?.located)throw Error();
    const tab=await chrome.tabs.update(page.tabId,{active:true});
    await chrome.windows.update(tab.windowId,{focused:true});
    inform();
  }catch{
    await remove([page.id]);
    inform('stale');
  }finally{$('locate').disabled=!hits.length;}
}
$('go').onclick=$('locate').onclick=locate;
if(!live) loadSamples();
initLanguage(refreshText);
if(live){
  chrome.storage.session.onChanged.addListener(syncPages);
  syncPages();
}
