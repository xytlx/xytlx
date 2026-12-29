const $=id=>document.getElementById(id);
const all=s=>Array.from(document.querySelectorAll(s));
const storageKey='LXRefLilac.language';
let lang='en';
try{ if(localStorage.getItem(storageKey)==='zh-CN') lang='zh-CN'; }catch{}
const t=key=>messages[lang][key];
const paths={
  folder:'M2 6V4h7l3 3h10v13H2zM2 10h20',
  shield:'M12 3 4 6v5q0 6 8 10 8-4 8-10V6z M8.5 11.5l2.5 2.5 4.5-5',
  help:'M21 12a9 9 0 1 0-18 0 9 9 0 0 0 18 0M9 9a3 3 0 1 1 5 2q-2 1-2 3m0 3v.2',
  sample:'M3 5v5h5M4 9a8.5 8.5 0 1 1 .8 8',
  remove:'M3 6h18M6 6l1 15h10l1-15m-9 0V3h6v3m-5 4v7m4-7v7',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  upload:'M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5',
  tree:'M5 7a2.5 2.5 0 1 0 0-5 2.5 2.5 0 1 0 0 5M5 7v10q0 2 2 2h8M5 10h10M15 7h6v6h-6zM15 16h6v6h-6z',
  add:'M5 12h14M12 5v14',
  save:'M3 4h13l5 5v11H3zM8 4v6h8V4M8 20v-6h8v6',
  file:'M5 2.5h9l5 5v14H5zM14 3v5h5M9 12h6m-6 4h5',
  pen:'M4 20l1-5L17 3l4 4L9 19zM14 6l4 4',
  pointer:'M5 3l15 9-7 1 4 7-3 1-4-7-5 5z',
  book:'M12 6q-4-3-10-1v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  link:'M9 14l6-6m-4-1 2-2a5 5 0 0 1 7 7l-3 3m-4 2-2 2a5 5 0 0 1-7-7l3-3',
  copy:'M9 8h11v13H9zM15 5V3H4v13h2',
  close:'M5 5l14 14M5 19 19 5',
  ok:'M21 12a9 9 0 1 0-18 0 9 9 0 0 0 18 0M8 12l3 3 5-6',
  issue:'M21 12a9 9 0 1 0-18 0 9 9 0 0 0 18 0M12 7v6m0 4v.1',
  arrow:'M4 12h16m-6-6 6 6-6 6',
  skip:'M4 5h5a4 4 0 0 1 4 4v6q0 4 4 4h3M17 16l3 3-3 3M4 19h2M18 5h2',
  trace:'M5 4v11q0 3 3 3h12m-5-5 5 5-5 5'
};
function node(tag,cls='',text=''){
  const el=document.createElement(tag);
  el.className=cls;
  el.textContent=text;
  return el;
}
function icon(name){
  const space='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(space,'svg');
  for(const [key,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.8,
    'stroke-linejoin':'round','stroke-linecap':'round','aria-hidden':true})) svg.setAttribute(key,value);
  const p=document.createElementNS(space,'path');
  p.setAttribute('d',paths[name]);
  svg.append(p);
  return svg;
}
function label(el,id,symbol){
  el.textContent=t(id);
  if(symbol) el.prepend(icon(symbol));
}
function button(cls,fn){
  const b=node('button',cls);
  b.type='button';
  b.onclick=fn;
  return b;
}
const sample={
  'AGENTS.md':'# Team playbook\nKeep changes small and easy to review.\n\n!include "voice.md"\n\n!include "delivery.md"\n\n!include "review.md"\n\n!include "privacy.md"\n\n## Handoff\n- List any open questions.',
  'voice.md':'## Writing style\n- Lead with the decision.\n- Use plain language and short examples.',
  'delivery.md':'## Delivery\n- Explain the change before editing.\n!include "testing.md"',
  'testing.md':'- Run the smallest relevant test first.\n- Report what passed and what failed.',
  'review.md':'## Code review\n- Flag breaking changes in public APIs.\n!include "testing.md"',
  'privacy.md':'## Privacy\n- Remove personal data from examples.'
};
let files={...sample}, entry='AGENTS.md', current=entry, policy='once';
let result,issue,edited=null,isSample=true,dirty=false,view='preview',selected=4,output=4;
let warnTimer,renderTimer;
const palette=['#6336ba','#166c68','#255bc8','#425db0','#783eb9','#42683a'];
const tone=f=>palette[Math.max(0,Object.keys(files).indexOf(f))%palette.length];
function notice(msg,keep=false){
  clearTimeout(warnTimer);
  $('toast').textContent=msg;
  $('toast').hidden=false;
  if(!keep) warnTimer=setTimeout(()=>$('toast').hidden=true,4500);
}
function language(next,remember=false){
  const saved=['tree','source','preview','mapping','problem','editor'].map(id=>[id,$(id).scrollTop]);
  lang=next;
  document.documentElement.lang=next;
  document.title='LXRefLilac · '+t('title');
  for(const id of ['en','zh']) $(id).setAttribute('aria-pressed',String(id==='en'?lang==='en':lang==='zh-CN'));
  for(const el of all('[data-t]')) el.textContent=t(el.dataset.t);
  for(const el of all('[data-icon]')){
    if(!el.dataset.t) el.replaceChildren();
    el.prepend(icon(el.dataset.icon));
  }
  for(const el of all('[data-label]')){
    el.title=t(el.dataset.label);
    el.setAttribute('aria-label',el.title);
  }
  $('toast').hidden=true;
  if(remember){
    try{localStorage.setItem(storageKey,lang);}catch{notice(t('notStored'));}
  }
  render();
  for(const [id,pos] of saved) $(id).scrollTop=pos;
}
function optionList(el,keys,value){
  el.replaceChildren(...keys.map(k=>new Option(k,k)));
  el.value=keys.includes(value)?value:keys[0]||'';
  el.disabled=!keys.length;
  el.title=el.value;
}
function tree(){
  const panel=$('tree');
  const previous=panel.scrollTop;
  panel.replaceChildren();
  if(!entry){panel.append(node('p','empty',t('nothing')));return;}
  const children=new Map(), linked=new Set();
  for(const e of result?.map.edges||[]){
    if(!children.has(e.parent)) children.set(e.parent,[]);
    children.get(e.parent).push(e);
  }
  function draw(file,id,branches=[],skipped=false){
    const first=!linked.has(file);
    linked.add(file);
    const b=button('fileRow',()=>openFile(file,1,id));
    if(file===current&&first) b.classList.add('current');
    b.title=file;
    b.style.setProperty('--tone',tone(file));
    const levels=branches.slice(-3);
    b.style.paddingLeft=(8+levels.length*19)+'px';
    levels.forEach((last,i)=>{
      const end=i===levels.length-1;
      if(!last||end){
        const leg=node('span','elbow '+(end?(last?'last':'branch'):''));
        leg.style.left=(16+i*19)+'px';
        b.append(leg);
      }
    });
    b.append(icon('file'),node('span','',file));
    if(file===entry) b.append(node('small','',t('root')));
    if(skipped){
      const tag=icon('skip');
      tag.classList.add('skip');
      b.title+=' · '+t('skipped');
      b.setAttribute('aria-label',b.title);
      b.append(tag);
    }
    panel.append(b);
    if(id===null) return;
    const list=children.get(id)||[];
    list.forEach((e,i)=>draw(e.to,e.id,[...branches,i===list.length-1],e.status==='skipped'));
  }
  draw(entry,0);
  const rest=Object.keys(files).filter(f=>!linked.has(f));
  if(rest.length) panel.append(node('div','other',t('loose')));
  rest.forEach(f=>draw(f,null));
  panel.scrollTop=previous;
}
function lineButton(n,value,key,fn){
  const b=button('ln',fn);
  b.dataset[key]=n;
  b.append(node('span','num',n),node('span','content',value));
  return b;
}
function source(){
  const panel=$('source');
  const top=panel.scrollTop;
  panel.replaceChildren();
  $('filename').textContent=current||t('from');
  const editing=edited!==null;
  label($('edit'),editing?'done':'edit',editing?'ok':'pen');
  $('cancel').hidden=$('editor').hidden=$('insertBar').hidden=!editing;
  $('source').hidden=$('hint').hidden=editing;
  $('rename').hidden=$('delete').hidden=editing;
  $('rename').disabled=!current;
  $('delete').disabled=$('edit').disabled=!current;
  if(editing){
    const candidates=Object.keys(files).filter(f=>f!==current);
    optionList($('target'),candidates,$('target').value);
    $('insert').disabled=!candidates.length;
    return;
  }
  if(!current||!files[current]){
    panel.append(node('p','empty',t(current?'blank':'empty')));
    return;
  }
  if(issue?.code==='limit' && files[current].length>core.limits.lines &&
    (files[current].length>core.limits.fileBytes||files[current].split(/\r\n?|\n/,core.limits.lines+2).length>core.limits.lines+1)){
    panel.append(node('p','empty',t('limit')));
    return;
  }
  for(const {line,value,ref,literal} of core.parse(files[current])){
    const b=lineButton(line,value,'line',()=>selectLine(line));
    if(ref!==undefined){
      b.classList.add('ref');
      const content=b.lastChild;
      content.replaceChildren(node('b','',value.slice(0,value.indexOf('!include')+8)),value.slice(value.indexOf('!include')+8));
      const arrow=node('span','arrow');
      arrow.append(icon('trace'));
      b.append(arrow);
    }else if(!literal&&/^#+ /.test(value)) b.classList.add('sourceTitle');
    if(issue?.trace?.some(x=>x.file===current&&x.line===line)) b.classList.add('fault');
    panel.append(b);
  }
  panel.scrollTop=top;
}
function sourceRange(n){
  return result?.map.ranges.find(r=>n>=r.output[0]&&n<=r.output[1]);
}
function outputFor(file,line,via){
  const ranges=result?.map.ranges||[];
  const direct=r=>r.file===file && r.source[0]<=line && r.source[1]>=line;
  const r=ranges.find(r=>direct(r)&&r.via===via)||ranges.find(direct);
  if(r) return r.output[0]+line-r.source[0];
  const edges=result?.map.edges||[];
  const edge=edges.find(e=>e.from===file&&e.line===line&&e.parent===via)||edges.find(e=>e.from===file&&e.line===line);
  if(!edge||edge.status==='skipped') return 0;
  const reachable=new Set([edge.id]);
  for(const e of edges) if(reachable.has(e.parent)) reachable.add(e.id);
  return ranges.find(r=>reachable.has(r.via))?.output[0]||0;
}
function selectLine(line){
  selected=line;
  output=outputFor(current,line,sourceRange(output)?.via);
  highlight('out');
}
function openFile(file,line,via){
  commitDraft();
  current=file;
  selected=line;
  output=outputFor(file,line,via);
  render();
  highlight('both');
}
function selectOutput(n,changeView=false){
  commitDraft();
  const r=sourceRange(n);
  if(!r) return;
  current=r.file;
  selected=r.source[0]+n-r.output[0];
  output=n;
  if(changeView) view='preview';
  tree();
  source();
  if(changeView) showResult();
  highlight('both');
}
function badge(file){
  const tag=node('span','origin',file);
  tag.style.setProperty('--tone',tone(file));
  return tag;
}
const spanText=pair=>pair[0]===pair[1]?String(pair[0]):pair.join('–');
function preview(){
  const panel=$('preview'),top=panel.scrollTop;
  panel.replaceChildren();
  const lines=result.markdown.split('\n');
  const rows=new Map();
  for(const range of result.map.ranges){
    if(!rows.has(range.file)) rows.set(range.file,core.parse(files[range.file]));
    for(let n=range.output[0];n<=range.output[1];n++){
      const value=lines[n-1];
      const b=lineButton(n,value,'out',()=>selectOutput(n));
      b.title=range.file+' · '+(range.source[0]+n-range.output[0]);
      b.style.setProperty('--tone',tone(range.file));
      if(!value) b.classList.add('space');
      const header=/^(#{1,6}) (.*)/.exec(value);
      const c=b.lastChild;
      if(rows.get(range.file)[range.source[0]-1+n-range.output[0]].literal) b.classList.add('literal');
      else if(header){b.classList.add(header[1]==='#'?'title1':'title2');c.textContent=header[2];}
      else if(/^[-*] /.test(value)){c.classList.add('bullet');c.textContent=value.slice(2);}
      if(n===range.output[0]&&value && (range.file!==entry||n===1)) b.append(badge(range.file));
      panel.append(b);
    }
  }
  if(!result.map.lines) panel.append(node('p','empty',t('noLines')));
  panel.scrollTop=top;
}
function mapping(){
  const panel=$('mapping'),top=panel.scrollTop;
  panel.replaceChildren(node('h3','',t('ranges')));
  for(const r of result.map.ranges){
    const b=button('mapRow',()=>selectOutput(r.output[0],true));
    b.dataset.out=r.output[0];
    b.append(badge(r.file),node('span','range',spanText(r.source)),icon('arrow'),node('span','range',t('to')+' '+spanText(r.output)));
    panel.append(b);
  }
  if(!result.map.lines) panel.append(node('p','empty',t('noLines')));
  panel.append(node('h3','',t('direct')));
  for(const e of result.map.edges){
    const b=button('mapRow',()=>openFile(e.from,e.line,e.parent));
    b.append(node('span','',e.from+' · '+e.line),icon('arrow'),node('span','dest',e.to+(e.status==='skipped'?' · '+t('skipped'):'')));
    panel.append(b);
  }
  if(!result.map.edges.length) panel.append(node('p','empty',t('noRef')));
  panel.scrollTop=top;
}
function problem(){
  const panel=$('problem');
  if(!issue){panel.replaceChildren(node('p','empty',t('empty')));return;}
  const {code,target,trace=[]}=issue;
  const title=t(code+'Help')?t(code):t('fileError');
  panel.replaceChildren(node('h3','',title),node('strong','',target),node('p','',t(code+'Help')||t(code)||t('input')));
  if(trace.length) panel.append(node('h3','chain',t('chain')));
  for(const {file,line} of trace){
    const b=button('hop',()=>openFile(file,line));
    b.append(icon('file'),file+' · '+line,icon('arrow'));
    panel.append(b);
  }
  if(trace.length){
    const {file,line}=trace.at(-1);
    if(target&&['cycle','missing','duplicate'].includes(code)){
      const dest=node('div','destination',target);
      dest.prepend(icon('issue'));
      panel.append(dest);
    }
    const b=button('primary',()=>{openFile(file,line);editFile(line);});
    label(b,'fix','pen');
    panel.append(b);
  }
}
function showResult(){
  $('preview').hidden=!result||view!=='preview';
  $('mapping').hidden=!result||view!=='mapping';
  $('problem').hidden=!!result;
  for(const [tab,mode] of [['previewTab','preview'],['mapTab','mapping']]){
    $(tab).setAttribute('aria-pressed',String(view===mode));
    $(tab).disabled=!result;
  }
  for(const key of ['download','json','copy']) $(key).disabled=!result;
  if(!result) problem();
  else if(view==='preview') preview();
  else mapping();
  const panel=$('summary');
  const status=node('span','status'+(issue?' bad':''));
  label(status,issue?'failed':result?'ready':'nothing',issue?'issue':result?'ok':'file');
  panel.replaceChildren(status);
  if(result){
    const {edges,lines}=result.map;
    for(const [id,count] of [['files',Object.keys(files).length],['links',edges.length],['skipped',edges.filter(e=>e.status==='skipped').length],['lines',lines]]){
      const item=node('span','',t(id));
      item.append(node('b','',count));
      panel.append(item);
    }
  }
}
let startPoint,endPoint;
function drawWire(){
  const svg=$('wire');
  svg.replaceChildren();
  if(!startPoint?.isConnected||!endPoint?.isConnected||!svg.clientWidth) return;
  const box=svg.getBoundingClientRect();
  const pos=el=>{
    const b=el.getBoundingClientRect(),parent=el.parentNode.getBoundingClientRect();
    const mid=b.top+b.height/2;
    return mid>=parent.top&&mid<=parent.bottom ? mid-box.top : -1;
  };
  const y=pos(startPoint),z=pos(endPoint),w=box.width;
  if(y<0||z<0) return;
  const space='http://www.w3.org/2000/svg';
  const path=document.createElementNS(space,'path');
  path.setAttribute('d','M0 '+y+' C '+w*.65+' '+y+' '+w*.35+' '+z+' '+w+' '+z);
  path.setAttribute('fill','none');
  path.setAttribute('stroke','var(--edge)');
  path.setAttribute('stroke-width',2.5);
  svg.append(path);
  for(const [x,cy] of [[0,y],[w,z]]){
    const dot=document.createElementNS(space,'circle');
    dot.setAttribute('cx',x);dot.setAttribute('cy',cy);dot.setAttribute('r','4');
    dot.setAttribute('fill','var(--edge)');svg.append(dot);
  }
}
function reveal(el){
  if(!el) return;
  const box=el.parentNode.getBoundingClientRect(),item=el.getBoundingClientRect();
  if(item.top<box.top||item.bottom>box.bottom) el.parentNode.scrollTop+=item.top-box.top-40;
}
function highlight(scroll){
  all('.chosen').forEach(e=>e.classList.remove('chosen'));
  startPoint=document.querySelector('#source [data-line="'+selected+'"]');
  const r=sourceRange(output);
  endPoint=r?document.querySelector('#'+view+' [data-out="'+(view==='mapping'?r.output[0]:output)+'"]'):null;
  startPoint?.classList.add('chosen');
  endPoint?.classList.add('chosen');
  if(scroll==='both') reveal(startPoint);
  if(scroll) reveal(endPoint);
  const panel=$('trace');
  panel.replaceChildren();
  if(r&&selected&&edited===null){
    const address=r.file+' · '+(r.source[0]+output-r.output[0]);
    panel.append(icon('link'),node('span','trace',address),icon('arrow'),node('span','',t('to')+' '+output));
  }else{
    panel.append(icon('link'),node('span','',t(issue?'navigate':!result?'empty':selected&&!r?'notUsed':view==='mapping'?'choose':'select')));
  }
  drawWire();
}
function render(){
  clearTimeout(renderTimer);
  renderTimer=null;
  result=issue=null;
  if(entry){
    try{result=core.resolve({files,entry,policy});}
    catch(e){issue=e;}
  }
  $('example').hidden=!isSample;
  $('clear').disabled=$('save').disabled=!entry;
  optionList($('entry'),Object.keys(files),entry);
  $('policy').value=policy;
  tree();
  source();
  showResult();
  highlight();
}
function reset(next,example=false){
  edited=null;
  files=next.files;
  entry=current=next.entry;
  policy=next.policy||'once';
  isSample=example;
  dirty=false;
  view='preview';
  selected=output=example?4:0;
  for(const id of ['tree','source','preview','mapping','problem']) $(id).scrollTop=0;
  render();
}
function commitDraft(){
  if(edited===null) return;
  edited=null;
  if(renderTimer) render();
}
function editFile(line){
  edited={text:files[current],dirty};
  $('editor').value=files[current];
  selected=output=0;
  source();
  highlight();
  const editor=$('editor');
  editor.focus();
  const offset=line?editor.value.split('\n').slice(0,line-1).reduce((n,v)=>n+v.length+1,0):editor.value.length;
  editor.setSelectionRange(offset,line?offset+editor.value.split('\n')[line-1].length:offset);
  editor.scrollTop=line?Math.max(0,(line-3)*parseFloat(getComputedStyle(editor).lineHeight)):0;
}
function updateDraft(){
  dirty=true;
  files[current]=$('editor').value;
  clearTimeout(renderTimer);
  $('download').disabled=$('copy').disabled=$('json').disabled=true;
  renderTimer=setTimeout(render,120);
}
let renaming=false;
function dialog(create,rename=false){
  renaming=rename;
  $('renameHint').hidden=!rename;
  $('create').textContent=t(rename?'apply':'create');
  $('guide').hidden=create;
  $('createForm').hidden=!create;
  $('dialogTitle').textContent=t(rename?'rename':create?'add':'help');
  $('nameError').textContent='';
  $('newName').value=rename?current:'';
  $('dialog').showModal();
  if(create) $('newName').focus();
}
function allowReplace(){return !dirty||confirm(t('discard'));}
function createFile(e){
  e.preventDefault();
  const name=$('newName').value;
  if(renaming&&name===current){$('dialog').close();return;}
  const next={...files,[name]:renaming?files[current]:''};
  if(renaming) delete next[current];
  try{
    if(Object.hasOwn(files,name)) throw {code:'conflict'};
    core.validate(next);
  }catch(err){$('nameError').textContent=t(err.code)||t('input');return;}
  $('dialog').close();
  commitDraft();
  files=next;
  if(!entry||(renaming&&entry===current)) entry=name;
  current=name;
  dirty=true;
  selected=output=0;
  render();
  if(!renaming) editFile();
}
function include(){
  const target=$('target').value.split('/'),base=current.split('/').slice(0,-1);
  while(base.length && target.length>1 && target[0]===base[0]){target.shift();base.shift();}
  const editor=$('editor');
  const pos=editor.selectionStart;
  const ref='!include "'+'../'.repeat(base.length)+target.join('/')+'"';
  const before=pos>0&&editor.value[pos-1]!=='\n'?'\n':'';
  const after=pos<editor.value.length&&editor.value[pos]!=='\n'?'\n':'';
  editor.setRangeText(before+ref+after,pos,pos,'end');
  editor.focus();
  updateDraft();
}
function download(name,text,type='application/json'){
  const url=URL.createObjectURL(new Blob([text],{type:type+';charset=utf-8'}));
  const a=node('a');
  a.href=url;
  a.download=name;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),5000);
}
async function importFiles(){
  const chosen=Array.from($('picker').files);
  $('picker').value='';
  if(!chosen.length) return;
  $('workspace').inert=true;
  notice(t('reading'),true);
  try{
    const bundle=chosen.length===1&&/\.json$/i.test(chosen[0].name);
    const decode=async f=>new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
    if(bundle){
      if(chosen[0].size>4194304) throw {code:'limit'};
      const data=JSON.parse(await decode(chosen[0]));
      if(!data||!['once','repeat','error'].includes(data.policy??'once')||typeof data.entry!=='string'||
         Object.keys(data).some(k=>!['files','entry','policy'].includes(k))) throw {code:'invalid'};
      core.validate(data.files);
      if(!Object.hasOwn(data.files,data.entry)) throw {code:'invalid'};
      if(allowReplace()) reset(data);
    }else{
      if(chosen.length>core.limits.files||chosen.reduce((n,f)=>n+f.size,0)>core.limits.bytes) throw {code:'limit'};
      const fresh=!entry||(isSample&&!dirty);
      const next=fresh?{}:{...files};
      for(const f of chosen){
        if(f.size>core.limits.fileBytes) throw {code:'limit'};
        if(!/\.(md|markdown|txt)$/i.test(f.name)) throw {code:'invalid'};
        if(Object.hasOwn(next,f.name)) throw {code:'conflict',target:f.name};
        next[f.name]=await decode(f);
      }
      core.validate(next);
      const first=Object.keys(next).find(k=>k.toLowerCase()==='agents.md')||Object.keys(next)[0];
      if(fresh) reset({files:next,entry:first,policy});
      else {commitDraft();files=next;render();}
      dirty=true;
    }
    $('toast').hidden=true;
  }catch(err){
    notice([t('loadFail'),t(err.code)||t('invalid'),err.target].filter(Boolean).join(' '));
  }finally{$('workspace').inert=false;}
}

$('en').onclick=()=>language('en',true);
$('zh').onclick=()=>language('zh-CN',true);
$('edit').onclick=()=>{if(edited!==null){commitDraft();render();}else editFile();};
$('editor').oninput=updateDraft;
$('insert').onclick=include;
$('cancel').onclick=()=>{
  files[current]=edited.text;
  dirty=edited.dirty;
  edited=null;
  render();
};
$('entry').onchange=e=>{
  if(!isSample) dirty=true;
  entry=current=e.target.value;
  edited=null;
  selected=output=0;
  render();
};
$('policy').onchange=e=>{
  if(!isSample){
    dirty=true;
    if(edited) edited.dirty=true;
  }
  policy=e.target.value;
  selected=output=0;
  render();
};
$('previewTab').onclick=()=>{view='preview';showResult();highlight('out');};
$('mapTab').onclick=()=>{view='mapping';showResult();highlight('out');};
$('save').onclick=()=>download('workspace.json',JSON.stringify({files,entry,policy},null,2)+'\n');
$('download').onclick=()=>download('merged.md',result.markdown,'text/markdown');
$('json').onclick=()=>download('source-map.json',JSON.stringify(result.map,null,2)+'\n');
$('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(result.markdown);notice(t('copied'));}
  catch{notice(t('copyFailed'));}
};
$('import').onclick=()=>$('picker').click();
$('picker').onchange=importFiles;
$('sample').onclick=()=>{if(allowReplace()) reset({files:{...sample},entry:'AGENTS.md'},true);};
$('clear').onclick=()=>{if(allowReplace()) reset({files:{},entry:''});};
$('delete').onclick=()=>{
  if(!confirm(t('remove'))) return;
  delete files[current];
  if(entry===current) entry=Object.keys(files)[0]||'';
  current=entry;
  dirty=!!entry;
  isSample=isSample&&dirty;
  selected=output=0;
  render();
};
$('add').onclick=()=>dialog(true);
$('rename').onclick=()=>dialog(true,true);
$('help').onclick=()=>dialog(false);
$('createForm').onsubmit=createFile;
$('close').onclick=()=>$('dialog').close();
for(const id of ['source','mapping','preview']) $(id).onscroll=drawWire;
window.addEventListener('resize',drawWire);
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true;}});
language(lang);
