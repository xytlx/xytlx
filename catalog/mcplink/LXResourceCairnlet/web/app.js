'use strict';
const $=id=>document.getElementById(id);
const pref='LXResourceCairnlet.lang';
const paths={
  shield:'M12 2l8 3v6q0 7-8 11Q4 18 4 11V5z M8 11l3 3 5-5',
  plug:'M14 3l-3 3m9 3-3 3M9 4l11 11m-10-9-4 4a5 5 0 0 0 8 8l4-4M7 17l-5 5',
  folder:'M3 18V5h7l2 3h9v3M2 19l3-8h17l-3 8z',
  plus:'M12 4v16M4 12h16',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  search:'M16 16l5 5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',
  sample:'M3 10a9 9 0 1 1 2 8M3 4v6h6m3-3v5l3 2',
  trash:'M3 6h18m-15 0 1 15h10l1-15m-9 0V3h6v3m-5 4v7m4-7v7',
  minus:'M5 12h14M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0',
  stack:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  tool:'M21 6l-5 5-3-3 5-5a6 6 0 0 0-8 7l-7 7a3 3 0 0 0 4 4l7-7a6 6 0 0 0 7-8z',
  copy:'M8 8h13v13H8zM4 15H3V3h12v1',
  sliders:'M3 7h5m4 0h9M8 5h4v4H8zM3 17h10m4 0h4m-8-2h4v4h-4z',
  expand:'M4 10V4h6M14 4h6v6M20 14v6h-6m-4 0H4v-6',
  x:'M5 5l14 14M5 19 19 5',
  check:'M8 12l3 3 5-6m6 3a10 10 0 1 0-20 0 10 10 0 1 0 20 0',
  alert:'M12 3 2 21h20zM12 9v5m0 3v.1'
};
function icon(key){
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg>';
}
function pageIcon(mime){
  const [color,fill,shape]=({
    'text/markdown':['#236751','#c6e4d3','M6 20v-7l3 4 3-4v7m3-3 2 3 2-3m-2-4v6'],
    'application/json':['#3567cc','#dae5fc','M10 12q-2 0-2 3 0 2-2 2 2 0 2 2 0 3 2 3m4-10q2 0 2 3 0 2 2 2-2 0-2 2 0 3-2 3'],
    'text/csv':['#327056','#cfefe1','M6 12h12v10H6zM10 12v10m4-10v10M6 17h12']
  })[mime] || ['#406c86','#d8e9f1','M6 12h12M6 16h12M6 20h8'];
  return '<svg viewBox="0 0 24 28" aria-hidden="true" stroke="'+color+'" stroke-linejoin="round" stroke-linecap="round"><path d="M2 2h12l8 8v16H2Z" fill="'+fill+'"/><path fill="#fff" d="M14 2v8h8Z"/><path d="'+shape+'" fill="none" stroke-width="1.6"/></svg>';
}
document.querySelectorAll('[data-i]').forEach(n=>n.innerHTML=icon(n.dataset.i));
for(const m of Cairn.mimes) $('mime').add(new Option(m,m));
function preference(value){return value==='zh-CN'?value:'en';}
let lang='en';
try{lang=preference(localStorage.getItem(pref));}catch{}
const t=(key,n)=>messages[lang][key].replace('{n}',n);
const size=n=>n<1024?n+' B':(n/1024).toFixed(1)+' KiB';
const set=(id,v)=>$(id).textContent=v;
const pressed=(id,v)=>$(id).setAttribute('aria-pressed',String(v));
let docs=structuredClone(example.resources), current=0, demo=true, dirty=false;
let tool=false,ranged=false,working=false, notice=null, confirmAction, askKey;
let meta=[], issues=new Map(), repeated=new Set(), packError=false, source='', result='';
const pack=()=>({version:1,resources:docs});
function show(key,error=false,n='',file=''){
  notice=key?{key,error,n,file}:null;
  displayNotice();
}
function displayNotice(){
  $('notice').hidden=!notice;
  if(!notice) return;
  const {key,error,n,file}=notice;
  $('notice').classList.toggle('error',error);
  set('message',(file?file+' · ':'')+t(key,n)+(file?' '+t('reject'):''));
}
function translate(){
  document.documentElement.lang=lang;
  document.title='LXResourceCairnlet · '+t('title');
  document.querySelectorAll('[data-t]').forEach(n=>n.textContent=t(n.dataset.t));
  document.querySelectorAll('[data-label]').forEach(n=>{
    n.title=t(n.dataset.label);n.setAttribute('aria-label',n.title);
  });
  $('find').placeholder=t('find');
  set('args','/path/to/main.cjs\n--catalog\n/path/to/catalog.json'+(lang==='en'?'':'\n--lang\nzh-CN'));
  pressed('en',lang==='en');pressed('zh',lang==='zh-CN');
  if(askKey) set('askTitle',t(askKey));
  displayNotice();paint();
}
for(const [id,value] of [['en','en'],['zh','zh-CN']]) $(id).onclick=()=>{
  lang=value;
  try {localStorage.setItem(pref,lang);} catch {show('denied');}
  translate();
};
window.addEventListener('storage',e=>{if(e.key===pref){lang=preference(e.newValue);translate();}});
function validate(){
  issues.clear();repeated.clear();packError=false;
  const ids=new Map(),texts=new Map();
  meta=docs.map((r,i)=>{
    if(texts.has(r.text)) repeated.add(texts.get(r.text)).add(i);
    else texts.set(r.text,i);
    try{
      const m=Cairn.validate(r,i);
      if(ids.has(m.uri)){
        issues.set(ids.get(m.uri),'duplicate');issues.set(i,'duplicate');
      }
      ids.set(m.uri,i);
      return m;
    }catch{issues.set(i,'errorName');return {size:Cairn.bytes(r.text)};}
  });
  packError=Cairn.bytes(JSON.stringify(pack()))>Cairn.maxPack;
}
function table(){
  const query=$('find').value.toLowerCase(), frag=document.createDocumentFragment();
  docs.forEach((r,i)=>{
    if(!r.name.toLowerCase().includes(query)) return;
    const row=document.createElement('tr');
    const btn=document.createElement('button');
    btn.innerHTML=pageIcon(r.mimeType);
    const label=document.createElement('span');
    label.textContent=r.name||t('check');
    btn.append(label);
    btn.title=r.name;
    btn.setAttribute('aria-pressed',String(current===i));
    if(current===i) row.classList.add('selected');
    if(issues.has(i)||repeated.has(i)){
      const marker=document.createElement('i');
      marker.innerHTML=icon('alert');
      marker.title=issues.has(i)?t(issues.get(i)):t('identical',repeated.size);
      btn.setAttribute('aria-label',label.textContent+' · '+marker.title);
      btn.append(marker);
    }
    if(issues.has(i)) row.classList.add('issue');
    row.insertCell().append(btn);
    row.insertCell().textContent=r.mimeType;
    row.insertCell().textContent=size(meta[i].size);
    row.onclick=()=>{
      if(working) return;
      current=i;show();select();
      $('rows').querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
    };
    frag.append(row);
  });
  $('empty').hidden=!!frag.childElementCount;
  set('empty',t(docs.length?'noMatch':'empty'));
  $('rows').replaceChildren(frag);
}
function paint(){
  set('count',docs.length);set('badge',t(demo?'sample':'mine'));
  $('badge').className=demo?'example':'';
  set('note',t(demo&&!dirty?'note':'private'));
  table();
  const bad=issues.size>0||packError;
  const ok=!!docs.length&&!bad;
  $('export').disabled=working||!ok;
  for(const id of ['add','sample','open']) $(id).disabled=working;
  for(const id of ['name','mime','clear','remove']) $(id).disabled=working||!docs.length;
  $('health').className=bad||repeated.size?'warn':'';
  $('health').innerHTML=!docs.length?'':icon(bad||repeated.size?'alert':'check');
  if(docs.length) $('health').append(document.createTextNode(
    packError?t('big'):issues.size?t('invalid'):repeated.size?t('identical',repeated.size):
      t('valid')+'  ·  '+size(meta.reduce((s,r)=>s+r.size,0))));
  $('name').setAttribute('aria-invalid',String(issues.has(current)));
  set('problem',issues.has(current)?t(issues.get(current)):'');
  const uri=meta[current]?.uri;
  set('uri',uri||'—');$('copyUri').disabled=!uri;
  preview();
}
function select(){
  $('name').value=docs[current]?.name||'';
  $('mime').value=docs[current]?.mimeType||'';
  $('offset').value=0;
  $('limit').value=120;
  $('response').scrollTop=0;
  validate();paint();
}
function edit(){
  if(!docs.length||working) return;
  show();dirty=true;
  docs[current].name=$('name').value;
  docs[current].mimeType=$('mime').value;
  validate();paint();
}
$('name').oninput=edit;$('mime').onchange=edit;$('find').oninput=table;
function renderRequest(value){
  const target=$('request');
  target.replaceChildren();
  for(const str of value.split(/("(?:[^"\\]|\\.)*":?)/g)){
    const span=document.createElement('span');
    if(str.startsWith('"')) span.className=str.endsWith(':')?'key':'value';
    span.textContent=str;
    target.append(span);
  }
}
function preview(){
  document.querySelector('.preview').classList.toggle('tool',tool);
  pressed('tools',tool);pressed('native',!tool);pressed('range',ranged);
  // Keep the range selection while a document name is being corrected.
  const r=docs[current], uri=meta[current]?.uri;
  const conflict=issues.has(current);
  let error=conflict?t(issues.get(current)):!uri?t('idle'):'';
  set('returnTitle',t(conflict?'bodyTitle':'response'));
  $('bounds').hidden=conflict||!ranged;$('full').hidden=!conflict&&ranged;
  const args={uri};
  if(ranged) Object.assign(args,{offset:$('offset').valueAsNumber,limit:$('limit').valueAsNumber});
  result='';source='';
  if(!error){
    try{
      result=Cairn.create({version:1,resources:[r]}).read(args).contents[0].text;
      const params=tool?{name:'read_resource',arguments:args}:args;
      const call={jsonrpc:'2.0',id:1,method:tool?'tools/call':'resources/read',params};
      source=JSON.stringify(call,null,2)
        .replace('  "jsonrpc": "2.0",\n  "id": 1,','  "jsonrpc": "2.0", "id": 1,')
        .replace(/"params": \{\n    "name": "read_resource",/,'"params": { "name": "read_resource",')
        .replace(/"arguments": \{\n      "uri": ([^\n]+?)\n    \}/,'"arguments": { "uri": $1 }')
        .replace(/"offset": (\d+),\n\s+"limit": /,'"offset": $1, "limit": ');
    }catch{error=t('badRange');}
  }
  if(error) set('request',error);else renderRequest(source);
  // A name conflict prevents routing, but the user still needs to compare the originals.
  if(conflict) result=r.text;
  const unavailable=!!error&&!conflict;
  set('response',unavailable?'—':result||t('emptyText'));
  set('length',unavailable?'':t('unit',Array.from(result).length));
  $('copy').disabled=!!error;
  $('copyText').disabled=$('expand').disabled=unavailable;
  $('range').disabled=!r||conflict;
  if($('reader').open) set('expanded',result||t('emptyText'));
}
$('tools').onclick=()=>{tool=true;preview();};
$('native').onclick=()=>{tool=false;preview();};
$('range').onclick=()=>{ranged=!ranged;preview();};
$('offset').oninput=$('limit').oninput=preview;
$('expand').onclick=()=>{set('expanded',result||t('emptyText'));$('reader').showModal();};
$('guide').onclick=()=>$('help').showModal();
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('dismiss').onclick=()=>show();
for(const [id,value] of [['copy',()=>JSON.stringify(JSON.parse(source))],['copyUri',()=>$('uri').textContent],['copyText',()=>result]]){
  $(id).onclick=async()=>{
    try{await navigator.clipboard.writeText(value());show('copied');}
    catch{show('failedCopy',true);}
  };
}
function ask(key,action){
  askKey=key;confirmAction=action;
  set('askTitle',t(key));set('which',key==='erase'?docs[current].name:'');
  $('ask').showModal();
}
$('cancel').onclick=()=>$('ask').close();
$('confirm').onclick=()=>{$('ask').close();confirmAction();};
function replace(rows,sample=false){
  docs=rows;demo=sample;current=0;dirty=false;
  $('find').value='';$('scroll').scrollTop=0;ranged=false;
  show();select();
}
function replacing(action){
  if(docs.length&&(!demo||dirty)) ask('discard',action);
  else action();
}
$('sample').onclick=()=>replacing(()=>replace(structuredClone(example.resources),true));
$('clear').onclick=()=>ask('eraseAll',()=>replace([]));
$('remove').onclick=()=>ask('erase',()=>{
  docs.splice(current,1);current=Math.max(0,Math.min(current,docs.length-1));
  dirty=!!docs.length;if(!dirty)demo=false;
  show();select();
});
$('export').onclick=()=>{
  const a=document.createElement('a');
  a.download='catalog.json';
  a.href=URL.createObjectURL(new Blob([JSON.stringify(pack())],{type:'application/json'}));
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  show('saved');
};
$('add').onclick=()=>$('files').click();
$('open').onclick=()=>$('json').click();
const format=name=>({__proto__:null,md:'text/markdown',markdown:'text/markdown',csv:'text/csv',tsv:'text/tab-separated-values',
  xml:'application/xml',json:'application/json',yaml:'application/yaml',yml:'application/yaml',log:'text/x-log'
})[name.toLowerCase().split('.').pop()] || 'text/plain';
async function load(input,reopen){
  const files=Array.from(input.files);
  input.value='';
  if(!files.length||working) return;
  working=true;show('busy');paint();
  let file='',error='badFile';
  try{
    const start=demo?[]:docs;
    if(!reopen&&start.length+files.length>Cairn.maxCount) throw Error('count');
    if(files.reduce((n,f)=>n+f.size,0)>Cairn.maxPack) throw Error('large');
    if(reopen){
      file=files[0].name;error='schema';
      const p=JSON.parse(Cairn.decode(await files[0].arrayBuffer()).replace(/^\uFEFF/,''));
      Cairn.create(p);
      show();
      replacing(()=>{replace(p.resources);show('ready',false,docs.length);});
    }else{
      const incoming=[];
      for(const f of files){
        file=f.name;
        if(f.size>Cairn.maxFile) throw Error('large');
        const r={name:f.name,mimeType:format(f.name),text:Cairn.decode(await f.arrayBuffer())};
        Cairn.validate(r);
        incoming.push(r);
      }
      const next=start.concat(incoming);
      if(Cairn.bytes(JSON.stringify({version:1,resources:next}))>Cairn.maxPack) throw Error('large');
      const apply=()=>{
        docs=next;demo=false;dirty=true;current=start.length;
        $('find').value='';ranged=false;
        select();
        const area=$('scroll'), row=$('rows').querySelector('.selected');
        if(row) area.scrollTop+=row.getBoundingClientRect().top-area.getBoundingClientRect().top-38;
        show('ready',false,files.length);
      };
      if(demo&&dirty){show();ask('discard',apply);}
      else apply();
    }
  }catch(e){
    const key=({text:'text',count:'count',large:'large',name:'errorName',duplicate:'duplicate'})[e.message];
    show(key||error,true,'',file);
  }finally{
    working=false;paint();
  }
}
$('files').onchange=e=>load(e.target,false);
$('json').onchange=e=>load(e.target,true);
select();translate();
