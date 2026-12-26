'use strict';
const live=location.protocol==='chrome-extension:';
const sampleBlocks=[
  ['python','def tally(sightings):\n    counts = {}\n    for bird in sightings:\n        counts[bird] = counts.get(bird, 0) + 1\n\n    return counts'],
  ['javascript','const birds = sightings.filter(item => item.stations > 1);\n\nconst names = birds.map(bird => bird.species);\nconsole.log(names.join(", "));'],
  ['sql',"SELECT species, COUNT(*) AS visits\nFROM observations\nWHERE season = 'spring'\nGROUP BY species\nORDER BY visits DESC;"],
  ['python','route = "Lakeside"\nrecords = [row for row in sightings if row.route == route]\nprint(len(records))'],
  ['bash','head -n 6 sightings.csv']
];
let blocks=[], selected=new Set(), filter=null, expanded=new Set(), type='md', source=null;
let notice='', warning=false, pending=0, busy=false;
function message(code='',warn=false){
  notice=code;warning=warn;
  $('status').textContent=code?t(code):'';
  $('status').classList.toggle('warn',warn);
}
function setBusy(value){
  busy=value;
  for(const id of ['load','paste','sample','reset']) $(id).disabled=value;
  $('list').setAttribute('aria-busy',value);
}
function language(value,persist=false){
  lang=value==='zh-CN'?value:'en';
  document.documentElement.lang=lang;
  document.title='LXMarkupFinch · '+t('title');
  for(const id of ['en','zh']) $(id).setAttribute('aria-pressed',(id==='en')===(lang==='en'));
  document.querySelectorAll('[data-i]').forEach(el=>el.textContent=t(el.dataset.i));
  document.querySelectorAll('[data-icon]').forEach(el=>{
    el.querySelector('svg')?.remove();
    el.prepend(icon(el.dataset.icon));
  });
  document.querySelectorAll('.close').forEach(b=>b.setAttribute('aria-label',t('close')));
  $('where').textContent=t(live?'live':'offline');
  $('clean').title=t('numbers');
  $('clean').parentElement.title=t('numbers');
  if ($('problem').textContent) $('problem').textContent=t($('problem').dataset.code);
  if (persist) try { localStorage.setItem(key,lang); }catch{ if(!warning)message('savedOff'); }
  message(notice,warning);
  const pos=Array.from(document.querySelectorAll('.code'),e=>[e.scrollLeft,e.scrollTop]);
  const y=scrollY, q=$('queue').scrollTop;
  render();
  document.querySelectorAll('.code').forEach((e,i)=>e.scrollTo(...(pos[i]||[0,0])));
  $('queue').scrollTop=q;
  scrollTo(0,y);
  if ($('source').open) showOriginal(+$('source').dataset.index);
}
$('en').onclick=()=>language('en',true);
$('zh').onclick=()=>language('zh-CN',true);
addEventListener('storage',e=>{if(e.key===key)language(e.newValue);});
function setBlocks(data,origin,issue=''){
  pending++;
  blocks=data;
  source=origin;
  filter=null;
  selected=new Set();
  expanded.clear();
  if (origin?.kind==='origin') { selected.add(0);selected.add(1); }
  else if(blocks.length===1) selected.add(0);
  $('clean').checked=false;
  $('input').value='';
  $('mode').value='auto';
  $('original').replaceChildren();
  $('big').value='';
  setBusy(false);
  message(issue,!!issue);
  render();
  scrollTo(0,0);
}
function render(){
  $('origin').replaceChildren(icon(source?.kind==='webpage'?'sample':'code'),node('span','',source?.name || t(source?.kind||'noSource')));
  const empty=blocks.length===0;
  $('blank').hidden=!empty || busy;
  $('end').hidden=empty;
  document.querySelector('.tools').hidden=empty;
  const langs=new Map();
  for(const b of blocks)langs.set(b.language,(langs.get(b.language)||0)+1);
  $('filters').replaceChildren();
  for(const [v,count] of [[null,blocks.length],...langs]){
    const f=button('filter',v===null?t('any'):langName(v),()=>{
      filter=v;
      updateFilter();
    });
    if(v!==null)f.prepend(dot(v));
    f.append(node('span','num',count));
    f.dataset.lang=v??'*';
    $('filters').append(f);
  }
  $('list').replaceChildren(...blocks.map(card));
  updateFilter();
  updateSelection();
}
function updateFilter(){
  document.querySelectorAll('.filter').forEach(b=>b.setAttribute('aria-pressed',b.dataset.lang===(filter??'*')));
  document.querySelectorAll('.block').forEach((b,i)=>b.hidden=filter!==null && blocks[i].language!==filter);
  $('all').textContent=t(filter===null?'all':'visible');
}
function codeFor(b){return Finch.content(b,$('clean').checked);}
function card(b,i){
  const art=node('article','block');
  const head=node('div','blockTop');
  const label=node('label','label');
  const pick=node('input','pick');
  pick.type='checkbox';
  pick.onchange=()=>{
    if(pick.checked)selected.add(i);else selected.delete(i);
    updateSelection(true);
  };
  const rows=codeFor(b).split('\n');
  const jump=button('jump',t('source'),()=>goTo(i),'jump');
  jump.setAttribute('aria-label',t('jump',i+1));
  label.append(pick,node('span','index','#'+num(i)),tagName(b.language),node('span','length',lines(rows.length)));
  head.append(label,jump);
  const pre=node('pre','code');
  pre.tabIndex=0;
  pre.setAttribute('aria-label',langName(b.language)+' '+num(i));
  const more=button('more','',()=>{
    if(expanded.has(i))expanded.delete(i);else expanded.add(i);
    draw();
    more.focus();
  });
  function draw(){
    const show=expanded.has(i), end=show?rows.length:Math.min(8,rows.length);
    pre.replaceChildren();
    if(show && rows.length>1000){
      pre.textContent=rows.join('\n');
      pre.style.paddingLeft='22px';
    }else{
      pre.style.paddingLeft='';
      for(let j=0;j<end;j++){
        const line=node('span','line');
        const n=node('span','lineNo',j+1);
        n.setAttribute('aria-hidden','true');
        line.append(n);
        accent(line,rows[j],b.language);
        pre.append(line);
      }
    }
    more.hidden=rows.length<=8;
    more.setAttribute('aria-expanded',show);
    more.replaceChildren(icon(show?'up':'down'),show?t('less'):t('more',rows.length));
  }
  draw();
  art.append(head,pre,more);
  return art;
}
function updateSelection(clearNotice=false){
  if(clearNotice && !['open','savedOff'].includes(notice)) message();
  document.querySelectorAll('.block').forEach((el,i)=>{
    el.classList.toggle('chosen',selected.has(i));
    el.querySelector('.pick').checked=selected.has(i);
  });
  const queue=$('queue');
  queue.replaceChildren();
  $('count').textContent=t('selected',selected.size,blocks.length);
  blocks.forEach((b,i)=>{
    if(!selected.has(i))return;
    const item=node('div','qitem');
    const remove=button('remove','',()=>{
      const k=Array.from(queue.children).indexOf(item);
      selected.delete(i);
      updateSelection(true);
      (queue.querySelectorAll('button')[Math.min(k,selected.size-1)] || $('md')).focus();
    },'close');
    remove.setAttribute('aria-label',t('remove',i+1));
    item.append(node('span','index','#'+num(i)),tagName(b.language),node('small','',lines(codeFor(b).split('\n').length)),remove);
    queue.append(item);
  });
  if(!selected.size)queue.append(node('p','',t('choose')));
  const output=Finch.format(blocks,selected,type,$('clean').checked);
  if($('output').value!==output)$('output').value=output;
  $('stats').textContent=lines(output?output.split('\n').length:0)+' · '+t('chars',Array.from(output).length);
  $('ext').textContent='.'+type;
  for(const id of ['md','txt']) $(id).setAttribute('aria-pressed',type===id);
  for(const id of ['copy','download','expand']) $(id).disabled=!output.trim();
  $('none').disabled=!selected.size;
  $('clean').disabled=!blocks.length;
}
$('all').onclick=()=>{
  blocks.forEach((b,i)=>{if(filter===null||filter===b.language)selected.add(i);});
  updateSelection(true);
};
$('none').onclick=()=>{selected.clear();updateSelection(true);};
$('clean').onchange=()=>{render();message( $('clean').checked?'numbers':'' );};
for(const id of ['md','txt']) $(id).onclick=()=>{type=id;updateSelection(true);};
$('expand').onclick=()=>{
  $('big').value=$('output').value;
  $('result').showModal();
  $('big').focus();
};
$('copy').onclick=async()=>{
  const value=$('output').value;
  try{
    await navigator.clipboard.writeText(value);
    if(value===$('output').value)message('copied');
  }catch{
    if(value!==$('output').value)return;
    $('output').focus();
    $('output').select();
    message('denied',true);
  }
};
$('download').onclick=()=>{
  let url;
  try {
    url=URL.createObjectURL(new Blob([$('output').value],{type:'text/plain;charset=utf-8'}));
    const a=node('a');
    a.href=url;
    a.download='code-blocks.'+type;
    a.click();
    message('downloaded');
  }catch{message('failed',true);}
  finally{if(url)setTimeout(()=>URL.revokeObjectURL(url),30000);}
};
$('reset').onclick=()=>{setBlocks([],null);$('paste').focus();};
$('install').onclick=()=>$('guide').showModal();
for(const b of document.querySelectorAll('.close')) b.onclick=()=>b.closest('dialog').close();
$('cancel').onclick=()=>$('pasteDialog').close();
$('paste').onclick=()=>{
  $('problem').textContent='';
  $('pasteDialog').showModal();
  $('input').focus();
};
function importText(text,mode,name){
  const parsed=Finch.parse(text,mode);
  if(!parsed.blocks.length)throw Error('bad');
  setBlocks(parsed.blocks,{kind:'pasted',name,text:text.replace(/\r\n?/g,'\n')},parsed.open?'open':'');
}
$('extract').onclick=()=>{
  try{
    importText($('input').value,$('mode').value);
    $('pasteDialog').close();
  }catch(e){
    const code=e.message==='bad'?'bad':'limit';
    $('problem').dataset.code=code;
    $('problem').textContent=t(code);
    $('input').focus();
  }
};
$('load').onclick=()=>$('file').click();
$('file').onchange=async()=>{
  const file=$('file').files[0];
  if(!file)return;
  $('file').value='';
  message('reading');
  setBusy(true);
  try {
    if(file.size>1000000)throw Error('limit');
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    importText(text,'auto',file.name);
  }catch(e){message(e.message==='bad'?'bad':'limit',true);}
  finally{setBusy(false);}
};
function article(){
  $('original').replaceChildren();
  sampleBlocks.forEach(([language,raw],i)=>{
    const pre=node('pre');
    pre.append(node('code','language-'+language,raw));
    $('original').append(node('p','',t('note'+(i+1))),pre);
  });
}
function sample(){
  article();
  $('source').showModal();
  const result=captureFinch(null,$('original'));
  $('source').close();
  setBlocks(result.blocks||[],{kind:'origin'},result.error);
}
$('sample').onclick=sample;
function showOriginal(i){
  const b=blocks[i];
  $('source').dataset.index=i;
  $('sourceTitle').textContent=source.kind==='origin'?t('origin'):t('inputSource')+' · '+t('row',b.start);
  let target;
  if(source.kind==='origin'){
    article();
    target=$('original').querySelectorAll('code')[i];
    target.replaceChildren(node('mark','',b.raw));
  }else{
    const rows=source.text.split('\n'),offset=b.start-1, end=offset+b.raw.split('\n').length;
    const pre=node('pre');
    target=node('mark','',rows.slice(offset,end).join('\n'));
    pre.append(rows.slice(0,offset).join('\n')+(offset?'\n':''),target,end<rows.length?'\n'+rows.slice(end).join('\n'):'');
    $('original').replaceChildren(pre);
  }
  if(!$('source').open)$('source').showModal();
  target.scrollIntoView({block:'center',inline:'nearest'});
}
async function goTo(i){
  if(source.kind!=='webpage'){showOriginal(i);return;}
  const {tabId,documentId}=source;
  const {language,raw}=blocks[i];
  try{
    const [response]=await chrome.scripting.executeScript({
      target:{tabId,documentIds:[documentId]},func:captureFinch,args:[{index:i,raw,language}]
    });
    if(response.result!==true)throw Error();
    await chrome.tabs.update(tabId,{active:true});
    message();
  }catch{message('changed',true);}
}
function receive(){
  const token=location.hash.slice(1);
  if(!token){setBlocks([],null,'expired');return;}
  setBusy(true);
  message('waiting');
  render();
  const id=++pending;
  const port=chrome.runtime.connect({name:token});
  const fail=()=>{ if(id===pending) finish({error:'expired'}); };
  const timer=setTimeout(fail,5000);
  function finish(data){
    if(id!==pending)return;
    clearTimeout(timer);
    history.replaceState(null,'',location.pathname);
    port.disconnect();
    const list=data.blocks||[];
    setBlocks(list,{kind:'webpage',tabId:data.tabId,documentId:data.documentId},data.error||(!list.length?'missing':''));
    document.body.dataset.ready='true';
  }
  port.onMessage.addListener(finish);
  port.onDisconnect.addListener(()=>{void chrome.runtime.lastError; fail();});
}
language(lang);
if(live) receive(); else sample();
if(!busy)document.body.dataset.ready='true';
addEventListener('pagehide',()=>{
  setBlocks([],null);
  for(const d of document.querySelectorAll('dialog[open]'))d.close();
});
