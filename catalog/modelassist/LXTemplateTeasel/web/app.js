const $=id=>document.getElementById(id);
const source=$('source');
const fields=['source','runtime','compare'];
const storageKey='lxtt.language';
const sample={
  source:[
    '{% macro badge(role) %}',
    '  {{ role | upper }}',
    '{% endmacro %}',
    '',
    '{% if messages is sequence %}',
    '  {% for item in messages %}',
    '    {{ badge(item.role) }}',
    '    {{ item.content | trim | safe }}',
    '  {% endfor %}',
    '  {{ tools | tojson if tools is defined }}',
    '{% endif %}',
    '{{ finish() }}'
  ].join('\n'),
  runtime:'{\n  "filters": ["upper","trim","tojson"],\n  "tests": ["defined"]\n}',
  compare:'{\n  "filters": ["upper","trim","safe"],\n  "tests": ["sequence", "defined"],\n  "macros": ["finish"]\n}'
};
const paths={
  search:'M17 17l4 4M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
  moon:'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z',
  sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
  help:'M9.4 9a2.7 2.7 0 1 1 4.4 2.2q-1.8 1-1.8 2.8m0 3h.01M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
  folder:'M3 19V5h7l2 2h8v3M3 19l3-8h16l-3 8Z',
  play:'M6 4l13 8-13 8Z',code:'M7 6l-5 6 5 6M17 6l5 6-5 6M14 4l-4 16',
  reset:'M4 4v6h6M4 10a8 8 0 1 1 1 7',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
  layers:'M12 3 2 8l10 5 10-5Z M2 12l10 5 10-5M2 16l10 5 10-5',
  upload:'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',download:'M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5',
  save:'M5 3h10l4 4v14H5ZM14 3v5h5M9 12h6m-6 4h6',
  close:'M5 5l14 14M19 5 5 19',
  info:'M12 11v5m0-9h.01',supported:'M7.5 12l3 3 6-6',unknown:'M9 9a3 3 0 1 1 5 2q-2 1-2 3m0 3h.01',
  missing:'M9 9l6 6m0-6-6 6',local:'M7 12l3 3m-3-3 3-3m7-1v4H7'
};
function node(tag,cls='',text=''){
  const e=document.createElement(tag);
  if(cls) e.className=cls;
  if(text) e.textContent=text;
  return e;
}
function icon(key){
  const el=node('i');
  el.setAttribute('aria-hidden','true');
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const path=document.createElementNS(svg.namespaceURI,'path');
  svg.setAttribute('viewBox','0 0 24 24');
  const ring=['supported','unknown','info','missing','local'].includes(key)?' M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0':'';
  path.setAttribute('d',paths[key]+ring);
  for(const [a,v] of Object.entries({fill:'none',stroke:'currentColor','stroke-width':1.8,'stroke-linecap':'round','stroke-linejoin':'round'})) path.setAttribute(a,v);
  svg.append(path);
  el.append(svg);
  return el;
}
document.querySelectorAll('[data-icon]').forEach(e=>e.replaceWith(icon(e.dataset.icon)));
let lang='en', result, error, filter='all', selected, fileTarget='source', running=0;
let state='dirty', notice='dirty';
const origins={};
try {if(localStorage.getItem(storageKey)==='zh-CN') lang='zh-CN';} catch {}
const t=(key,params={})=>messages[lang][key].replace(/\{(\w+)\}/g,(_,k)=>params[k]);
const pressed=(id,on)=>$(id).setAttribute('aria-pressed',String(on));
function translate(){
  document.documentElement.lang=lang;
  document.title='LXTemplateTeasel · '+t('title');
  document.querySelectorAll('[data-text]').forEach(e=>e.textContent=t(e.dataset.text));
  document.querySelectorAll('[data-label]').forEach(e=>{
    e.setAttribute('aria-label',t(e.dataset.label));
    e.title=t(e.dataset.label);
  });
  document.querySelectorAll('[data-tip]').forEach(e=>e.title=t(e.dataset.tip));
  pressed('en',lang==='en');
  pressed('zh',lang==='zh-CN');
  const scroll=$('scroller').scrollTop;
  position();
  render();
  $('scroller').scrollTop=scroll;
}
function choose(value){
  lang=value;
  try {localStorage.setItem(storageKey,value);} catch {}
  translate();
}
$('en').onclick=()=>choose('en');
$('zh').onclick=()=>choose('zh-CN');
window.addEventListener('storage',e=>{
  if(e.key===storageKey){ lang=e.newValue==='zh-CN'?'zh-CN':'en'; translate(); }
});
$('theme').onclick=()=>{
  const dark=document.documentElement.classList.toggle('dark');
  $('theme').replaceChildren(icon(dark?'sun':'moon'));
};

// Syntax tinting is display-only. Only text nodes receive input data.
function paint(){
  const s=source.value, mirror=$('mirror');
  const count=s.split('\n').length;
  $('numbers').textContent=Array.from({length:Math.min(count,100001)},(_,i)=>i+1).join('\n');
  $('editor').style.setProperty('--gutter',Math.max(50,22+8*String(count).length)+'px');
  mirror.replaceChildren();
  if(s.length>30000) mirror.textContent=s;
  else {
    const re=/\{#[\s\S]*?#\}|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\{%[-+]?|[-+]?%\}|\{\{-?|-?\}\}|\||\b(?:macro|endmacro|for|in|endfor|if|else|endif|is|not|set|elif|and|or)\b|\b[a-zA-Z_]\w*(?=\()/gu;
    let start=0;
    const fragment=document.createDocumentFragment();
    for(const m of s.matchAll(re)){
      fragment.append(s.slice(start,m.index));
      const str=m[0];
      const cls=str.startsWith('{#')?'c':/^['"]/.test(str)?'s':/^\w/.test(str)?'k':'';
      fragment.append(node('span',cls,str));
      start=m.index+str.length;
    }
    fragment.append(s.slice(start));
    mirror.append(fragment);
  }
  mirror.append('\n');
  scrollCode();
  position();
}
function scrollCode(){
  $('numbers').scrollTop=$('mirror').scrollTop=source.scrollTop;
  $('mirror').scrollLeft=source.scrollLeft;
}
function position(){
  const before=source.value.slice(0,source.selectionStart);
  $('position').textContent=t('position',{n:before.split('\n').length,c:before.length-before.lastIndexOf('\n')});
}
source.addEventListener('scroll',scrollCode);
source.addEventListener('selectionchange',position);
function jump(ref){
  selected=ref.offset;
  const length=ref.length??1;
  source.focus();
  source.setSelectionRange(ref.offset,ref.offset+length);
  const line=parseFloat(getComputedStyle(source).lineHeight);
  source.scrollTop=(ref.line-1)*line-source.clientHeight/2+line;
  const measure=document.createElement('canvas').getContext('2d');
  measure.font=getComputedStyle(source).font;
  const prefix=source.value.slice(ref.offset-ref.column+1,ref.offset);
  source.scrollLeft=Math.max(0,measure.measureText(prefix.replace(/\t/g,'    ')).width-source.clientWidth*.45);
  scrollCode();
  position();
  for(const row of $('rows').rows) row.toggleAttribute('data-active',+row.dataset.offset===selected);
}
function originLabels(){
  for (const [i,id] of ['origin','aOrigin','bOrigin'].entries()){
    const from=origins[fields[i]];
    $(id).textContent=from==='sample'?t(i?'exampleList':'sample'):from==='own'?t(i?'ownList':'own'):from?.filename||'';
    $(id).title=$(id).textContent;
  }
}
function status(){
  document.body.dataset.state=state;
  const message=$('message');
  message.replaceChildren(icon(state==='ready'?'supported':'info'));
  message.append(error?t(error.code):t(notice));
  $('run').disabled=state==='busy';
  $('minimum').disabled=$('report').disabled=!result;
  $('scroller').setAttribute('aria-busy',String(state==='busy'));
}
function coverage(){
  $('metrics').replaceChildren();
  $('legend').hidden=!result;
  if(!result) return;
  for(const [label,counts] of Object.entries(result.summary)){
    const total=counts.supported+counts.missing+counts.unknown;
    const row=node('div','metric'), bar=node('div','bar');
    const desc=[];
    for(const key of ['supported','missing','unknown']){
      desc.push(t(key)+' '+counts[key]);
      if(!counts[key]) continue;
      const segment=node('span',key);
      segment.style.flexGrow=counts[key];
      bar.append(segment);
    }
    bar.setAttribute('role','img');
    bar.setAttribute('aria-label',total?t('ratio')+' · '+desc.join(', '):t('noExternal'));
    row.title=bar.getAttribute('aria-label');
    row.append(node('b','',label.toUpperCase()),bar,node('strong','',total?Math.round(100*counts.supported/total)+'%':'—'),node('small','',counts.supported+'/'+total));
    $('metrics').append(row);
  }
}
const filters={
  all:()=>true,
  missing:r=>r.a==='missing'||r.b==='missing',
  unknown:r=>r.a==='unknown'||r.b==='unknown',
  differences:r=>r.b && r.a!==r.b
};
function table(){
  const refs=result?.references||[];
  const dual=$('dual').checked;
  $('differences').hidden=$('bHead').hidden=!dual;
  if(!dual && filter==='differences') filter='all';
  for(const [key,accept] of Object.entries(filters)){
    $(key).replaceChildren(t(key),node('b','',String(refs.filter(accept).length)));
    pressed(key,filter===key);
    $(key).disabled=!result;
  }
  const fragment=document.createDocumentFragment();
  for(const r of refs.filter(filters[filter])){
    const row=node('tr');
    row.dataset.offset=r.offset;
    row.toggleAttribute('data-active',selected===r.offset);
    const cell=node('td'), btn=node('button','location',String(r.line).padStart(2,'0'));
    btn.title=t('jump',{n:r.line,c:r.column});
    btn.setAttribute('aria-label',btn.title+' · '+r.name);
    btn.onclick=()=>jump(r);
    cell.append(btn);
    const name=node('td','',r.name==='?'?t('dynamic'):r.name);
    if(r.definitionLine) name.title=t('declared',{n:r.definitionLine});
    row.append(cell,name,node('td','',t(r.kind)));
    for(const key of dual?['a','b']:['a']){
      const td=node('td'), label=node('span','state '+r[key]);
      label.append(icon(r[key]),t(r[key]));
      td.append(label);
      row.append(td);
    }
    fragment.append(row);
  }
  $('rows').replaceChildren(fragment);
  $('empty').hidden=!!$('rows').children.length;
  $('empty').textContent=result?t(refs.length?'noMatch':'empty'):t(error?'again':notice);
}
function render(){
  originLabels();
  status();
  coverage();
  table();
  const area=$('warnings');
  area.replaceChildren();
  if(error) {
    const [field,key]=error.field.split('.');
    const label={source:'sourceLabel',runtime:'listA',compare:'listB'}[field];
    area.append((label?t(label)+(key?' · '+key:'')+' — ':'')+t('again'));
  }
  if(result){
    const dynamic=result.references.some(r=>r.name==='?');
    if(result.diagnostics.length||dynamic) area.append(node('div','',t('partial')));
    for(const item of result.diagnostics){
      const btn=node('button','link',t('jump',{n:item.line,c:item.column})+' · '+t(item.code));
      btn.onclick=()=>jump(item);
      area.append(btn);
    }
  }
  area.hidden=!area.childNodes.length;
}
for(const key of Object.keys(filters)) $(key).onclick=()=>{
  filter=key;
  table();
  $('scroller').scrollTop=0;
};
function invalidate(){
  running++;
  error=result=selected=undefined;
  state=notice='dirty';
  for(const id of fields) $(id).removeAttribute('aria-invalid');
  render();
}
function showError(e){
  error={code:e.code||'input',field:e.field||''};
  const input=error.field.split('.')[0];
  if(fields.includes(input)){
    $(input).setAttribute('aria-invalid','true');
    $(input).focus();
  }
  state='error';
  notice='again';
  render();
}
function parseList(id){
  if($(id).value.length>512000) throw {code:'jsonSize',field:id};
  try {return JSON.parse($(id).value);}
  catch {throw {code:'json',field:id};}
}
function run(){
  invalidate();
  const ticket=running;
  state='busy';
  notice='checking';
  status();
  requestAnimationFrame(()=>setTimeout(()=>{
    if(ticket!==running) return;
    try{
      result=engine.check({template:source.value,runtime:parseList('runtime'),
        ...($('dual').checked?{compare:parseList('compare')}:{})});
    }catch(e){
      if(e.code==='template') e.field='source';
      return showError(e);
    }
    filter='all';
    state='ready';
    notice='done';
    render();
    $('scroller').scrollTop=0;
  },0));
}
function loadSample(){
  for(const id of fields){
    $(id).value=sample[id];
    $(id).scrollTop=$(id).scrollLeft=0;
    $(id).setSelectionRange(0,0);
    origins[id]='sample';
  }
  $('dual').checked=true;
  $('bPanel').hidden=false;
  paint();
  run();
}
for(const id of fields) $(id).oninput=()=>{
  origins[id]='own';
  if(id==='source') paint();
  invalidate();
};
// Replace just the selected range in one edit for very long multiline pastes.
// Only consume plain text explicitly pasted into this field by the user.
for (const id of fields) $(id).addEventListener('paste',event=>{
  const text=event.clipboardData?.getData('text/plain');
  if(!text || text.length<1000) return;
  const field=$(id);
  const replacement=text.replace(/\r\n?/g,'\n');
  if(field.value.length-field.selectionEnd+field.selectionStart+replacement.length>
      (id==='source'?engine.limits.template:512000)){
    event.preventDefault();
    invalidate();
    showError({code:id==='source'?'template':'jsonSize',field:id});
    return;
  }
  if(replacement.split('\n',501).length<=500) return;
  event.preventDefault();
  field.setRangeText(replacement,field.selectionStart,field.selectionEnd,'end');
  field.dispatchEvent(new Event('input',{bubbles:true}));
});
$('dual').onchange=()=>{ $('bPanel').hidden=!$('dual').checked; invalidate(); };
$('run').onclick=run;
$('example').onclick=()=>{
  if(fields.every(id=>origins[id]==='sample')||confirm(t('sampleConfirm'))) loadSample();
};
for(const [button,id] of Object.entries({open:'source',importA:'runtime',importB:'compare'})){
  $(button).onclick=()=>{
    fileTarget=id;
    $('file').accept=id==='source'?'.txt,.j2,.jinja,.jinja2,.tmpl,text/plain':'.json,application/json';
    $('file').click();
  };
}
$('file').onchange=async()=>{
  const file=$('file').files[0], id=fileTarget;
  if(!file) return;
  $('file').value='';
  let content;
  try{
    if(file.size>1048576) throw Error();
    content=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    if(content.includes('\0')) throw Error();
  } catch {invalidate();showError({field:id,code:'invalidFile'});return;}
  if(origins[id]!=='sample' && $(id).value && !confirm(t('replace'))) return;
  $(id).value=content;
  origins[id]={filename:file.name};
  $(id).setSelectionRange(0,0);
  if(id==='source') paint();
  invalidate();
};
function download(minimum){
  if(!result) return;
  const link=node('a');
  const body=JSON.stringify(minimum?result.requirements:result,null,2)+'\n';
  link.href=URL.createObjectURL(new Blob([body],{type:'application/json'}));
  link.download=minimum?'requirements.json':'template-report.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),5000);
  notice='downloaded';
  status();
}
$('minimum').onclick=()=>download(true);
$('report').onclick=()=>download(false);
$('help').onclick=()=>$('guide').showModal();
$('closeGuide').onclick=()=>$('guide').close();
$('closeFind').onclick=()=>$('palette').close();
const actions={source:'sourceLabel',runtime:'listA',compare:'listB',open:'open',importA:'importA',importB:'importB',
  run:'run',dual:'dual',example:'example',minimum:'minimum',report:'report',help:'guide',theme:'theme',...Object.fromEntries(Object.keys(filters).map(key=>[key,key]))};
function search(){
  const q=$('query').value.toLowerCase().trim();
  const box=$('matches');
  box.replaceChildren();
  for(const [id,key] of Object.entries(actions)){
    if(!$(id).getClientRects().length || $(id).disabled || !t(key).toLowerCase().includes(q)) continue;
    const action=node('button','',t(key));
    action.onclick=()=>{$('palette').close();$(id).focus();};
    box.append(action);
  }
  if(!box.children.length) box.append(t('noAction'));
  box.scrollTop=0;
}
$('query').oninput=search;
$('query').onkeydown=e=>{
  if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('matches').querySelector('button')?.click();}
};
$('find').onclick=()=>{
  $('query').value='';
  search();
  $('palette').showModal();
  $('query').focus();
};
document.addEventListener('keydown',e=>{
  if(e.isComposing || document.querySelector('dialog[open]')) return;
  if(e.altKey && (e.code==='Slash'||e.key==='/')){e.preventDefault();$('find').click();}
  if((e.ctrlKey||e.metaKey) && e.key==='Enter'){e.preventDefault();run();}
});
translate();
loadSample();
