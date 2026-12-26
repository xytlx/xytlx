'use strict';
(() => {
const $=s=>document.getElementById(s);
const pref='LXFlagWicker.language';
let lang='en';
try{if(localStorage.getItem(pref)==='zh-CN')lang='zh-CN';}catch{}
function t(key,params={}){
  return words[lang][key].replace(/\{(\w+)\}/g,(_,k)=>params[k]);
}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const strokes={
 conflict:'M12 3L22 20H2zM12 9v4m0 3v.4',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2M12 17v.2',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 reset:'M4 5v6h6M4 11a8.5 8.5 0 1 1 2 7',
 plus:'M12 5v14M5 12h14', close:'M6 6l12 12M6 18 18 6',
 folder:'M3 18V5h7l2 3h9v3M3 19l3-8h16l-3 8z',
 layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 up:'M12 20V4M5 11l7-7 7 7',down:'M12 4v16M5 13l7 7 7-7',
 edit:'M4 15 16 3l5 5L9 20l-6 1zM13 6l5 5',
 trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
 clear:'M3 5h17M3 11h10M3 17h7M16 14l6 6m-6 0 6-6',
 code:'M8 6l-6 6 6 6m8-12 6 6-6 6M14 4l-4 16',
 merge:'M6 20V4m-3 3 3-3 3 3m9 12v-3c0-6-12-2-12-8M16 20a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
 copy:'M8 8h12v13H8zM15 5V3H3v13h2',
 target:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 1v5M12 18v5M1 12h5M18 12h5M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 file:'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 4h4',
 table:'M2 4h20v16H2zM2 9h20M2 14h20M10 9v11',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3',
 arrow:'M4 12h16m-6-6 6 6-6 6'
};
function icon(id){
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+strokes[id]+'"/></svg>';
}
function translate(){
  document.documentElement.lang=lang;
  document.title='LXFlagWicker · '+t('subtitle');
  document.querySelectorAll('[data-t],[data-icon]').forEach(el=>{
    el.innerHTML=(el.dataset.icon?icon(el.dataset.icon):'')+(el.dataset.t?t(el.dataset.t):'');
  });
  document.querySelectorAll('[data-label]').forEach(el=>{
    el.title=t(el.dataset.label);el.setAttribute('aria-label',el.title);
  });
  $('en').setAttribute('aria-pressed',lang==='en');
  $('zh').setAttribute('aria-pressed',lang==='zh-CN');
}
let timer;
function notice(key,params={}){
  clearTimeout(timer);
  $('notice').hidden=false;
  $('notice').textContent=t(key,params);
  timer=setTimeout(()=>$('notice').hidden=true,4200);
}
const editor=$('editor'),pathBox=$('path');
let items=[],paths=[],index=0,merged=false,active='indent_size',doc,report,problem;
let pristine=false,busy=false,serial=0,session=0;
function sample(){
  items=[
    {name:'base.editorconfig',text:[
      'root = true','','[*]','charset = utf-8','indent_style = space','indent_size = 4',
      'end_of_line = lf','insert_final_newline = true','trim_trailing_whitespace = true',
      '','[*.md]','trim_trailing_whitespace = false'
    ].join('\n')},
    {name:'web.editorconfig',text:[
      '[*.{js,ts,tsx}]','indent_size = 2','','[*.{yaml,yml}]','indent_size = 2'
    ].join('\n')},
    {name:'local.editorconfig',text:[
      '[src/legacy/**]','indent_size = 8','','[docs/**.md]','indent_size = unset',
      '','[*.cmd]','indent_style = tab','indent_size = tab','tab_width = 4','end_of_line = crlf'
    ].join('\n')}
  ];
  paths=['src/index.ts','docs/guide.md','tools/build.cmd'];
  pathBox.value=paths[0];index=0;merged=false;active='indent_size';pristine=true;session++;
  refresh();
}
function assess(){
  doc=report=problem=null;
  if(!items.length)return;
  try{
    doc=FlagWicker.compose(items);
    if(pathBox.value)report=FlagWicker.query(doc,pathBox.value);
  }catch(e){problem=e;if(!doc)merged=false;}
}
function layers(){
  const wrap=$('layers'),scroll=wrap.scrollTop;
  $('demo').hidden=!pristine;
  pathBox.placeholder='src/index.ts';
  $('count').textContent=items.length;
  wrap.innerHTML=items.map((item,i)=>{
    const s=item.text.split(/\r?\n/).filter(x=>x.trim()&&!/^\s*[#;]/.test(x));
    const sections=s.filter(x=>x.trimStart().startsWith('[')).length;
    const label=t('sections',{s:sections,r:s.length-sections});
    return '<div class="layer"><button class="pick" aria-pressed="'+(i===index)+'" title="'+esc(item.name)+'"><span class="num">'+String(i+1).padStart(2,'0')+
      '</span><span>'+esc(item.name)+'<small>'+label+'</small></span></button></div>';
  }).join('')||'<p class="hint">'+t('empty')+'</p>';
  wrap.scrollTop=scroll;
  wrap.querySelectorAll('.pick').forEach((b,i)=>b.onclick=()=>select(i));
  $('up').disabled=index<=0;
  $('down').disabled=index>=items.length-1;
  $('rename').disabled=$('remove').disabled=!items.length;
  $('root').textContent=doc?'root = '+doc.root:'—';
  $('scopeText').textContent=doc?t(doc.root?'stop':'parents'):t(items.length?'idle':'empty');
  $('notes').textContent=doc?.notes.length?t('custom',{n:doc.notes.length}):'';
}
function colorLine(line){
  if(/^\s*[#;]/.test(line))return '<span class="comment">'+esc(line)+'</span>';
  if(/^\s*\[/.test(line))return '<span class="pattern">'+esc(line)+'</span>';
  const eq=line.indexOf('=');
  return eq<0?esc(line):esc(line.slice(0,eq))+'<span class="eq">=</span><span class="value">'+esc(line.slice(eq+1))+'</span>';
}
function sync(){
  $('paint').scrollTop=editor.scrollTop;
  $('paint').scrollLeft=editor.scrollLeft;
}
editor.onscroll=sync;
function draw(){
  const item=items[index];
  const content=merged?doc.text:item?.text??'';
  const name=merged?'.editorconfig':item?.name??t('source');
  const normalized=content.replace(/\r\n?/g,'\n');
  if(editor.value!==normalized){editor.value=normalized;editor.scrollTop=editor.scrollLeft=0;}
  editor.readOnly=merged||!item;
  editor.setAttribute('aria-label',t(merged?'merged':'source')+' · '+name);
  $('filename').textContent=name;
  $('filename').title=name;
  $('source').setAttribute('aria-pressed',!merged);
  $('merged').setAttribute('aria-pressed',merged);
  $('merged').disabled=$('export').disabled=!doc;
  $('copy').disabled=!content;
  const lines=editor.value.split('\n');
  $('lines').textContent=t('lines',{n:lines.length});
  const visible=merged&&report?
    FlagWicker.query(FlagWicker.compose([{name,text:content}]),pathBox.value):report;
  const marks=new Set(visible?.history.filter(h=>(merged||h.layer===index+1)&&h.key===active).map(h=>h.line));
  $('paint').innerHTML=lines.map((s,i)=>{
    const kind=!merged&&problem?.layer===index+1&&problem.line===i+1?'bad':marks.has(i+1)?'mark':'';
    return '<span class="line '+kind+'" data-n="'+(i+1)+'">'+colorLine(s)+'</span>';
  }).join('');
  sync();
}
function jump(h){
  index=h.layer-1;merged=false;refresh();showLayer();
  const lines=editor.value.split('\n');
  const row=Math.min(lines.length-1,(h.line||1)-1);
  const start=lines.slice(0,row).reduce((n,s)=>n+s.length+1,0);
  editor.focus();editor.setSelectionRange(start,start+lines[row].length);
  editor.scrollTop=Math.max(0,row*parseFloat(getComputedStyle(editor).lineHeight)-65);sync();
}
function inspect(){
  const err=$('error');
  err.hidden=!problem;
  err.replaceChildren();
  if(problem){
    if(problem.layer){
      const jumpTo=document.createElement('button');
      jumpTo.textContent=problem.layer+' · '+problem.source+':'+(problem.line||1);
      jumpTo.onclick=()=>jump(problem);err.append(jumpTo);
    }
    err.append(document.createTextNode(FlagWicker.message(problem,lang)));
  }
  const rules=$('rules'),trace=$('trace'),scroll=rules.scrollTop;
  $('changes').hidden=!report;
  $('changes').textContent=report?.conflicts.length?t('changes',{n:report.conflicts.length}):t('valid');
  $('changes').classList.toggle('ok',!report?.conflicts.length);
  const groups=new Map();
  for(const h of report?.history||[]){
    if(!groups.has(h.key))groups.set(h.key,[]);
    groups.get(h.key).push(h);
  }
  const keys=[...groups.keys()];
  if(!groups.has(active))active=report?.conflicts[0]??keys.find(k=>k!=='root')??keys[0]??'indent_size';
  const fmt=v=>v===''?t('emptyValue'):esc(v);
  rules.innerHTML=keys.length?'<div class="prop labels"><span>'+t('property')+'</span><span>'+t('value')+'</span><span>'+t('from')+'</span></div>'+
    keys.map(key=>{
      const h=groups.get(key).at(-1),changed=report.conflicts.includes(key);
      return '<button class="prop '+(changed?'changed':'')+'" data-key="'+esc(key)+'" aria-pressed="'+(active===key)+'" title="'+
        esc(h.source)+':'+h.line+' · '+esc(h.pattern??'root')+'"><span>'+esc(key)+(changed?icon('conflict')+'<span class="sr">'+t('conflict')+'</span>':'')+'</span><span class="val">'+fmt(h.value)+
        '</span><span class="ref">'+String(h.layer).padStart(2,'0')+' · L'+h.line+'</span></button>';
    }).join(''):'<p class="hint">'+t(!items.length?'empty':problem?'invalid':!pathBox.value?'enterPath':'noMatches')+'</p>';
  rules.scrollTop=scroll;
  rules.querySelectorAll('button').forEach((btn,i)=>btn.onclick=()=>{
    active=keys[i];inspect();draw();rules.querySelectorAll('button')[i].focus({preventScroll:true});
  });
  trace.hidden=!keys.length;
  const entries=groups.get(active)||[];
  trace.innerHTML='<div class="summary">'+t('trace')+'<code>'+esc(active)+'</code></div><div class="trail">'+entries.map(h=>
    '<button title="'+esc(h.pattern??'root')+'"><span>'+String(h.layer).padStart(2,'0')+' · '+esc(h.source)+' · L'+h.line+'</span><code>'+fmt(h.value)+'</code></button>').join('')+'</div>';
  trace.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>jump(entries[i]));
}
function matrix(){
  $('columns').innerHTML='<tr>'+['tablePath','indent','tab','eol','final','matched','drop'].map((k,i)=>'<th scope="col">'+(i===6?'<span class="sr">'+t(k)+'</span>':t(k))+'</th>').join('')+'</tr>';
  const body=$('matrix');
  body.innerHTML=paths.map((p,i)=>{
    let r;
    try{if(doc)r=FlagWicker.query(doc,p);}catch{}
    const f=r?.format,nl=r?.values.insert_final_newline;
    const indent=f?(f.style?t(f.style==='space'?'spaces':'tabs'):t('default'))+(f.indent?' · '+f.indent:''):'—';
    return '<tr class="'+(pathBox.value===p?'selected':'')+'"><td><button class="view">'+icon('file')+esc(p)+'</button></td><td>'+indent+
      '</td><td>'+(f?.tab??'—')+'</td><td>'+(f?.eol?'<span class="eol">'+f.eol.toUpperCase()+'</span>':'—')+
      '</td><td>'+(nl?t(nl==='true'?'yes':'no'):'—')+'</td><td>'+(r?r.matches.length:doc?t('invalid'):'—')+
      '</td><td><button class="bare drop" aria-label="'+t('drop')+' '+esc(p)+'">'+icon('close')+'</button></td></tr>';
  }).join('')||'<tr><td colspan="7">'+t('zero')+'</td></tr>';
  body.querySelectorAll('.view').forEach((b,i)=>b.onclick=()=>{
    pathBox.value=paths[i];refresh();pathBox.focus();
  });
  body.querySelectorAll('.drop').forEach((b,i)=>b.onclick=()=>{
    paths.splice(i,1);matrix();(body.querySelectorAll('.drop')[Math.min(i,paths.length-1)]||pathBox).focus();
  });
}
function refresh(){assess();layers();inspect();draw();matrix();}
function showLayer(){
  const wrap=$('layers'),b=wrap.children[index];
  if(b){
    const y=b.getBoundingClientRect().top-wrap.getBoundingClientRect().top;
    if(y<0)wrap.scrollTop+=y-3;
    else if(y+b.offsetHeight>wrap.clientHeight)wrap.scrollTop+=y+b.offsetHeight-wrap.clientHeight+3;
  }
}
function select(i){
  index=i;merged=false;refresh();showLayer();editor.focus({preventScroll:true});
}
function move(delta){
  const next=index+delta;
  [items[next],items[index]]=[items[index],items[next]];
  index=next;pristine=false;refresh();showLayer();
  if($(delta<0?'up':'down').disabled)$(delta<0?'down':'up').focus();
}
$('up').onclick=()=>move(-1);
$('down').onclick=()=>move(1);
$('source').onclick=()=>select(index);
$('merged').onclick=()=>{merged=true;draw();};
editor.oninput=()=>{
  if(!merged&&items[index]){
    items[index].text=editor.value;pristine=false;refresh();
  }
};
pathBox.oninput=()=>{assess();inspect();draw();matrix();};
$('trial').onsubmit=e=>{
  e.preventDefault();
  if(!report){pathBox.focus();return;}
  if(!paths.includes(pathBox.value)){
    if(paths.length>=12){notice('max');return;}
    paths.unshift(pathBox.value);matrix();
  }
  pathBox.focus();
};
$('add').onclick=()=>{
  if(pristine)items=[];
  if(items.length>=64){notice('max');return;}
  let name;
  do{name=t('newName')+'-'+(++serial)+'.editorconfig';}while(items.some(i=>i.name===name));
  items.push({name,text:'[*]\n'});pristine=false;select(items.length-1);
  editor.focus();editor.setSelectionRange(4,4);
};
function dialog(key,run){
  const guide=key==='guide',rename=key==='rename';
  $('dialogTitle').textContent=t(key);
  $('details').innerHTML=guide?[1,2,3,4].map(i=>'<b>'+t('g'+i)+'</b><p>'+t('b'+i)+'</p>').join(''):
    rename?'':t(key+'Msg')+(key==='remove'?'<p>'+esc(items[index].name)+'</p>':'');
  $('newname').hidden=!rename;
  if(rename)$('newname').value=items[index].name;
  $('cancel').hidden=guide;
  $('saveAs').hidden=key!=='export'||!window.showSaveFilePicker;
  $('confirm').textContent=t(guide?'close':rename?'save':key==='export'?'download':key);
  $('ask').onsubmit=e=>{
    e.preventDefault();
    if(rename&&(!($('newname').value.trim())||/[/\\\x00-\x1f]/.test($('newname').value))){
      $('details').textContent=t('badName');$('newname').focus();return;
    }
    $('dialog').close();run?.();
  };
  $('dialog').showModal();
  if(rename)$('newname').select();
}
$('cancel').onclick=()=>$('dialog').close();
$('guide').onclick=()=>dialog('guide');
$('sample').onclick=()=>dialog('sample',sample);
$('clear').onclick=()=>dialog('clear',()=>{
  items=[];paths=[];index=0;merged=false;pristine=false;session++;
  pathBox.value='';refresh();$('add').focus();
});
$('rename').onclick=()=>dialog('rename',()=>{
  items[index].name=$('newname').value.trim();pristine=false;refresh();
});
$('remove').onclick=()=>dialog('remove',()=>{
  items.splice(index,1);index=Math.max(0,index-1);pristine=false;merged=false;refresh();showLayer();
});
$('import').onclick=()=>$('files').click();
$('files').onchange=async()=>{
  const selected=Array.from($('files').files);$('files').value='';
  if(busy||!selected.length)return;
  const id=session;
  busy=true;$('import').disabled=true;$('import').textContent=t('busy');notice('loading');
  try{
    if(selected.length>64||selected.some(f=>!f.name.toLowerCase().endsWith('.editorconfig'))||
      selected.reduce((n,f)=>n+f.size,0)>524288)throw new Error();
    const batch=await Promise.all(selected.map(async f=>({name:f.name,text:new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer())})));
    if(id!==session)return;
    const kept=pristine?[]:items;
    if(kept.length+batch.length>64||new TextEncoder().encode(kept.map(i=>i.text).join('')).length+selected.reduce((n,f)=>n+f.size,0)>524288)throw new Error();
    items=[...kept,...batch];pristine=false;select(kept.length);
    notice('imported',{n:batch.length});
  }catch{notice('badFile');}
  finally{busy=false;$('import').disabled=false;translate();}
};
$('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(editor.value);notice('copied');}
  catch{editor.focus();editor.select();notice('manual');}
};
$('saveAs').onclick=async()=>{
  const text=doc.text;
  try{
    const handle=await window.showSaveFilePicker({suggestedName:'.editorconfig'});
    const stream=await handle.createWritable();
    await stream.write(text);
    await stream.close();
    $('dialog').close();notice('done');
  }catch(e){if(e.name!=='AbortError')$('details').textContent=t('failed');}
};
$('export').onclick=()=>dialog('export',()=>{
  if(!doc)return;
  const url=URL.createObjectURL(new Blob([doc.text],{type:'text/plain;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download='rules.editorconfig';
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);notice('saved');
});
function choose(value){
  lang=value;try{localStorage.setItem(pref,lang);}catch{}
  $('notice').hidden=true;
  translate();refresh();
}
$('en').onclick=()=>choose('en');
$('zh').onclick=()=>choose('zh-CN');
translate();sample();
})();
