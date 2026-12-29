const $=id=>document.getElementById(id);
const elem=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
const editor=$('template'),table=$('table'),proof=$('proof');
const icons={
 shield:'M12 3 4 6v5q0 7 8 10 8-3 8-10V6Z M8 12l3 3 5-6',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6',
 book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
 moon:'M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
 plus:'M5 12h14M12 5v14',open:'M3 18V5h7l2 3h8v3M3 19l3-8h16l-3 8Z',
 save:'M4 3h13l4 4v14H3V3ZM8 3v6h8V3M7 21v-7h10v7',
 braces:'M9 3c-7 0 0 9-7 9 7 0 0 9 7 9M15 3c7 0 0 9 7 9-7 0 0 9-7 9',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 6v7l4 2',
 sample:'M3 4h5v16H3zM11 4v16M15 5l4-1 3 15-4 1Z',
 single:'M5 3h11l3 3v15H5zM9 10h6M9 14h6',
 grid:'M3 4h18v16H3ZM3 10h18M3 15h18M10 4v16',
 sliders:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
 left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',
 compass:'M12 1 14 9 23 12 14 14 12 23 10 14 1 12 10 9ZM5 5l2 2m10 10 2 2m0-14-2 2M7 17l-2 2',
 copy:'M9 9h12v12H9zM5 15H3V3h12v2',download:'M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5',
 stack:'m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 check:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6',
 warn:'M12 3 2 21h20ZM12 9v5m0 3v.2'
};
function svg(tag,attrs){
 const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
 for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
 return el;
}
function icon(name,el=elem('i')){
 const g=svg('svg',{viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.8,
  'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'});
 g.append(svg('path',{d:icons[name]}));el.dataset.icon=name;el.replaceChildren(g);return el;
}
document.querySelectorAll('[data-icon]').forEach(el=>icon(el.dataset.icon,el));
// Two families of contour lines on the paper header.
for(let i=0;i<43;i++){
 const u=i/42;
 const d='M 260 '+(-16+u*4)+' C 383 '+(-48+u*77)+' 380 '+(126-85*u)+' 491 '+(76-51*u)+
  ' S 595 '+(4+132*u)+' 691 '+(75+35*u);
 $('waves').append(svg('path',{d,fill:'none',stroke:'var(--accent)','stroke-width':.8,opacity:.52}));
}
for(let i=0;i<23;i++){
 const d='M 394 -4 Q 474 '+(172-i*5)+' 560 '+(57-i*1.4)+' T 703 '+(41+i);
 $('waves').append(svg('path',{d,fill:'none',stroke:'var(--blue)','stroke-width':.75,opacity:.48}));
}
const samples={
 coast:{
  template:'You are a {{role}} creating a field guide to {{place}}.\n\nWrite for {{audience}} in a {{tone}} voice. Explain how the tide shapes this habitat, using one detail a visitor can spot from shore.\n\nEnd with a question that invites closer observation.',
  fields:{role:{default:'naturalist'},tone:{type:'choice',options:['curious','playful','reflective','formal'],default:'curious'}},
  values:{role:'marine ecologist',place:'Monterey Bay',audience:'young explorers',tone:'curious'},
  table:'role,place,audience,tone\nmarine ecologist,Monterey Bay,young explorers,curious\npark ranger,Bay of Fundy,first-time visitors,playful\nfield biologist,Puget Sound,local students,reflective'
 },
 release:{
  template:'Prepare release notes for {{product}} on {{date}}.\n\nLead with the change users will notice first. Summarize the supplied changes in {{count}} short bullets. Identify any manual steps. Do not infer missing details.',
  fields:{date:{type:'date'},count:{type:'number',default:'3'}},
  values:{product:'Atlas notebook',date:'2026-08-12',count:'4'},
  table:'product,date,count\nAtlas notebook,2026-08-12,4\nTide journal,2026-09-01,'
 },
 brief:{
  template:'今天是 {{日期}}。你是负责跟踪{{主题}}的研究助理。\n\n只使用用户给出的材料，分别列出观测、解释与待核实的说法。注明观测日期和资料出处，缺少证据时明确说明。\n\n按{{格式}}整理，供{{读者}}阅读。',
  fields:{'日期':{type:'date'},'格式':{type:'choice',options:['要点','短文','表格'],default:'要点'},'读者':{default:'课题组'}},
  values:{'日期':'2026-03-12','主题':'近岸海草床恢复','格式':'要点','读者':'野外调查小组'},
  table:'日期,主题,格式,读者\n2026-03-12,近岸海草床恢复,要点,野外调查小组\n2026-03-13,潮间带水质,表格,监测团队'
 }
};
const storageKey='LXPromptAcanthus.language';
let lang='en',batch=false,demo=true,selection=0,current,meta,fieldName,noticeTimer;
let fields=new Map(),values=new Map(),isTable=false,busy=false;
try{if(localStorage.getItem(storageKey)==='zh-CN')lang='zh-CN'}catch{}
const t=(key,p={})=>words[lang][key].replace(/\{(\w+)\}/g,(m,k)=>p[k]??m);
function notify(key){
 clearTimeout(noticeTimer);$('toast').textContent=t(key);
 noticeTimer=setTimeout(()=>$('toast').textContent='',3200);
}
function label(el,text){el.setAttribute('aria-label',text);el.title=text}
function pressed(el,v){el.setAttribute('aria-pressed',String(v))}
function translate(){
 document.documentElement.lang=lang;
 document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));
 document.querySelectorAll('[data-label]').forEach(e=>label(e,t(e.dataset.label)));
 document.querySelectorAll('[data-placeholder]').forEach(e=>e.placeholder=t(e.dataset.placeholder));
 pressed($('zh'),lang==='zh-CN');pressed($('en'),lang==='en');
 $('toast').textContent='';
}
function language(id){
 const scroll=window.scrollY,offset=proof.scrollTop;
 lang=id;translate();refresh(true);proof.scrollTop=offset;window.scrollTo(0,scroll);
 try{localStorage.setItem(storageKey,id)}catch{notify('fallback')}
}
$('en').onclick=()=>language('en');$('zh').onclick=()=>language('zh-CN');
$('theme').onclick=()=>{
 const dark=document.documentElement.classList.toggle('night');
 $('theme').dataset.label=dark?'light':'dark';label($('theme'),t($('theme').dataset.label));
 icon(dark?'sun':'moon',$('theme').firstElementChild);
};
function activeFields(){
 return Object.fromEntries(meta.names.filter(n=>fields.has(n)).map(n=>[n,fields.get(n)]));
}
function model(){return {template:editor.value,fields:activeFields()}}
function paint(el,text,segments){
 const out=document.createDocumentFragment();let at=0;
 for(const {name,index,end} of segments){
  const mark=elem('mark',text.slice(index,end));mark.dataset.tone=meta.names.indexOf(name)%2;
  out.append(text.slice(at,index),mark);at=end;
 }
 out.append(text.slice(at));el.replaceChildren(out);
}
function sync(){
 $('mirror').style.width=editor.clientWidth+'px';
 $('mirror').scrollTop=editor.scrollTop;
}
new ResizeObserver(sync).observe(editor);editor.onscroll=sync;
function option(value,text){const o=elem('option',text);o.value=value;return o}
function buildForm(){
 $('form').replaceChildren();
 if(!meta.names.length)$('form').append(elem('p',t('emptyForm')));
 meta.names.forEach((name,i)=>{
  const r=fields.get(name)||{},value=values.get(name)??'',box=elem('div');box.className='entry';
  const title=elem('label',name+((r.required??true)&&!r.default?.trim()?' *':''));title.htmlFor='field'+i;
  const input=elem(r.type==='choice'?'select':'textarea');
  input.dataset.value=name;input.id=title.htmlFor;
  const hint=r.default?t('default')+' · '+r.default:r.required===false?t('optional'):t('req');
  if(r.type==='choice'){
   input.append(option('',hint));r.options.forEach(v=>input.append(option(v,v)));
   if(value&&!r.options.includes(value))input.append(option(value,t('invalid')+' · '+value));
  }else{
   input.placeholder=r.type==='date'?'YYYY-MM-DD':r.type==='number'&&!r.default?t('badNumber'):hint;
   input.rows=1;
  }
  input.value=value;input.autocomplete='off';
  input.oninput=()=>{values.set(name,input.value);demo=false;refresh()};
  const edit=elem('button');edit.append(icon('sliders'));edit.className='icon';
  edit.dataset.rule=name;label(edit,t('config',{name}));edit.onclick=()=>configure(name);
  box.append(title,input,edit);$('form').append(box);
 });
}
function locate(e,source){
 if(source==='form'){
  const control=[...document.querySelectorAll('[data-value]')].find(el=>el.dataset.value===e.field);
  if(control)control.focus();return;
 }
 if(e.row&&current.results.length){selection=e.row-1;refresh()}
 const area=source==='template'?editor:table;
 const index=e.index??0;
 area.focus();area.setSelectionRange(index,e.end??index+2);
 const lines=area.value.slice(0,index).split('\n').length;
 area.scrollTop=(lines-2)*parseFloat(getComputedStyle(area).lineHeight);
 if(area===table)area.scrollLeft=Math.max(0,((e.column??1)-5)*9);
}
function showIssues(errors,source){
 const list=$('issues');list.replaceChildren();list.hidden=!errors.length;
 for(const e of errors.slice(0,8)){
  const txt=[batch&&e.row?t('row',{n:e.row}):'',e.line?t('line',e):'',e.field,e.message].filter(Boolean).join(' · ');
  const b=elem('button');b.append(icon('warn'),elem('span',txt));b.onclick=()=>locate(e,source);list.append(b);
 }
 if(errors.length>8)list.append(elem('p',t('more')));
}
function refresh(rebuild=false){
 $('origin').textContent=t(demo?'demo':'mine');
 if(rebuild){
  meta=Core.inspect({template:editor.value,language:lang});
  paint($('mirror'),editor.value+'\n',meta.tokens);sync();
  buildForm();
 }
 $('count').textContent=meta.names.length;
 pressed($('single'),!batch);pressed($('batch'),batch);
 $('form').hidden=$('hint').hidden=batch;$('many').hidden=$('all').hidden=!batch;
 const rows=[Object.fromEntries(meta.names.map(n=>[n,values.get(n)??'']))],spans=[];
 current=Core.render({...model(),language:lang,...(batch?{table:table.value}:{rows})},
  (row,name,index,end)=>{if(row===selection+1)spans.push({name,index,end})});
 const {results,errors,valid}=current;
 if(selection>=results.length&&selection!==0){selection=0;return refresh()}
 const selected=results[selection],ok=selected?.text!==undefined;
 $('pager').hidden=!batch||!results.length;
 if(batch){
  $('pick').replaceChildren(...results.map((r,i)=>option(i,t('row',{n:i+1})+(r.errors.length?' !':''))));
  $('pick').value=selection;
  $('prev').disabled=!selection;$('next').disabled=selection+1>=results.length;
 }
 const issues=errors.length?errors:results.flatMap(r=>r.errors);
 showIssues(issues,meta.errors.length?'template':batch?'table':'form');
 for(const el of document.querySelectorAll('[data-value]')){
  el.setAttribute('aria-invalid',String(!batch&&issues.some(e=>e.field===el.dataset.value)));
 }
 const status=$('status');
 status.classList.toggle('bad',!!issues.length);
 status.replaceChildren(icon(issues.length?'warn':'check'),
  batch&&results.length?t('progress',{n:valid,total:results.length}):t(issues.length?'fix':'ready'));
 proof.classList.toggle('idle',!ok);
 if(ok)paint(proof,selected.text,spans);
 else proof.textContent=t(meta.errors.length?'incomplete':batch?'correct':'emptyProof');
 $('stats').textContent=ok?t('chars',{n:Array.from(selected.text).length}):'';
 $('copy').disabled=$('text').disabled=!ok;
 $('all').disabled=!!issues.length||!results.length;
 $('save').disabled=!!meta.errors.length;
 $('head').disabled=!meta.names.length;
 $('rules').disabled=!meta.names.length;
}
function mode(m){batch=m;selection=0;refresh()}
function reset(data,isDemo){
 editor.value=data.template;table.value=data.table||'';
 fields=new Map(Object.entries(data.fields||{}));values=new Map(Object.entries(data.values||{}));
 demo=isDemo;selection=0;batch=false;refresh(true);
}
editor.oninput=()=>{demo=false;refresh(true)};
table.oninput=()=>{demo=false;refresh()};
$('single').onclick=()=>mode(false);$('batch').onclick=()=>mode(true);
$('prev').onclick=()=>{selection--;refresh()};
$('next').onclick=()=>{selection++;refresh()};
$('pick').onchange=()=>{selection=Number($('pick').value);refresh()};
$('highlight').onchange=()=>proof.classList.toggle('noMarks',!$('highlight').checked);
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('help').onclick=()=>$('manual').showModal();
function configure(name){
 fieldName=name;
 const r=fields.get(name)||{};
 $('configTitle').textContent=t('config',{name});
 $('type').value=r.type||'text';$('def').value=r.default||'';
 $('req').checked=r.required!==false;$('options').value=(r.options||[]).join('\n');
 $('ruleError').textContent='';$('type').onchange();
 $('config').showModal();
}
$('type').onchange=()=>$('optBlock').hidden=$('type').value!=='choice';
$('apply').onclick=()=>{
 const rule={type:$('type').value,required:$('req').checked,default:$('def').value};
 if(rule.type==='choice')rule.options=$('options').value.split('\n').filter(x=>x!=='');
 if(Core.inspect({template:'{{'+fieldName+'}}',fields:{[fieldName]:rule}}).errors.length){
  $('ruleError').textContent=t('badRule');return;
 }
 fields.set(fieldName,rule);demo=false;$('config').close();refresh(true);
 if(!batch)$('field'+meta.names.indexOf(fieldName))?.focus();
};
function choose(title,intro,labels,action){
 $('chooseTitle').textContent=t(title);$('intro').textContent=intro?t(intro):'';
 $('choices').replaceChildren(...labels.map((v,i)=>{
  const b=elem('button',v);b.onclick=()=>{$('choose').close();action(i)};return b;
 }));
 $('choose').showModal();
}
$('rules').onclick=()=>choose('rules','',meta.names,i=>configure(meta.names[i]));
function canReplace(){return demo||confirm(t('replace'))}
$('new').onclick=()=>{if(canReplace()){reset({template:''},false);editor.focus()}};
$('sample').onclick=()=>{
 const keys=Object.keys(samples);
 choose('sample','examples',keys.map(k=>t(k)),i=>{if(canReplace())reset(samples[keys[i]],true)});
};
function insert(value){
 if(editor.selectionStart!==editor.selectionEnd&&!confirm(t('replaceSelection')))return;
 editor.setRangeText(value,editor.selectionStart,editor.selectionEnd,'end');
 editor.focus();editor.oninput();
}
$('insert').onclick=()=>{$('key').value='';$('keyError').textContent='';$('add').showModal()};
$('addNow').onclick=()=>{
 const name=$('key').value.trim(),value='{{'+name+'}}';
 const info=Core.inspect({template:value});
 if(info.errors.length||info.names[0]!==name){$('keyError').textContent=t('wrongName');return}
 $('add').close();insert(value);
};
$('key').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('addNow').click()};
$('clock').onclick=()=>{
 const now=new Date(),off=-now.getTimezoneOffset(),pad=n=>String(n).padStart(2,'0');
 const iso=new Date(now.valueOf()+off*60000).toISOString().slice(0,19);
 const stamps=[iso.slice(0,10),iso.slice(11),iso+(off>=0?'+':'-')+pad(Math.floor(Math.abs(off)/60))+':'+pad(Math.abs(off)%60)];
 choose('clock','now',stamps,i=>insert(stamps[i]));
};
$('head').onclick=()=>{
 if(table.value&&!confirm(t('replaceTable')))return;
 table.value=meta.names.join(',')+'\n';table.focus();table.oninput();
};
function openFile(many){
 if(busy)return notify('fileBusy');
 isTable=many;
 $('file').accept=many?'.csv,.tsv,.txt':'.json,.txt';
 $('file').value='';$('file').click();
}
$('open').onclick=()=>openFile(false);$('load').onclick=()=>openFile(true);
$('file').onchange=async()=>{
 const file=$('file').files[0];if(!file)return;
 busy=true;notify('reading');
 try{
  if(file.size>2097152)throw Error();
  const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
  if(text.includes('\0'))throw Error();
  if(isTable){
   if(text.length>Core.limits.input)throw Error();
   if(table.value&&!confirm(t('replaceTable')))return;
   table.value=text;demo=false;mode(true);
  }else{
   const json=/\.json$/i.test(file.name),data=json?JSON.parse(text):{template:text};
   if(!data||typeof data.template!=='string'||data.template.length>Core.limits.template||
     Object.keys(data).some(k=>!['template','fields'].includes(k))||
     (json&&Core.inspect(data).errors.length))throw Error();
   if(canReplace())reset(data,false);
  }
 }catch{
  $('noticeTitle').textContent=t('failed');$('noticeText').textContent=t('badFile');
  $('notice').showModal();
 }finally{busy=false;$('toast').textContent=''}
};
function download(name,value){
 const json=name.endsWith('.json');
 const blob=new Blob([json?JSON.stringify(value,null,2):value],{type:json?'application/json':'text/plain;charset=utf-8'});
 const a=elem('a');a.download=name;a.href=URL.createObjectURL(blob);a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),30000);notify('done');
}
$('save').onclick=()=>download('template.json',model());
$('text').onclick=()=>download('prompt-'+(selection+1)+'.txt',current.results[selection].text);
$('all').onclick=()=>download('prompts.json',current.results.map(({row,text})=>({row,text})));
$('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText(current.results[selection].text);notify('copied')}
 catch{
  const range=document.createRange();range.selectNodeContents(proof);
  const s=window.getSelection();s.removeAllRanges();s.addRange(range);notify('manualCopy');
 }
};
let matches=[],cursor=0,previous;
function focusResult(i){
 const target=matches[i]?.el;if(!target)return;
 $('finder').close();target.focus();target.scrollIntoView({block:'nearest'});
}
function find(){
 const term=$('query').value.trim().toLowerCase();cursor=0;
 matches=[...document.querySelectorAll('header button,main button,main textarea,main input,main select')]
  .filter(el=>el.getClientRects().length&&!el.disabled&&el!==$('find'))
  .map(el=>({el,text:el.getAttribute('aria-label')||el.labels?.[0]?.textContent||el.textContent}))
  .filter(x=>x.text.toLowerCase().includes(term));
 $('matches').replaceChildren(...matches.map(({text},i)=>{
  const b=elem('button',text);b.onclick=()=>focusResult(i);b.classList.toggle('active',!i);return b;
 }));
 if(!matches.length)$('matches').append(elem('p',t('empty')));
}
$('query').oninput=find;
$('query').onkeydown=e=>{
 if(e.isComposing||!matches.length)return;
 if(e.key==='Enter'){e.preventDefault();focusResult(cursor)}
 if(['ArrowUp','ArrowDown'].includes(e.key)){
  e.preventDefault();const items=$('matches').children;items[cursor].classList.remove('active');
  cursor=(cursor+(e.key==='ArrowDown'?1:-1)+matches.length)%matches.length;
  items[cursor].classList.add('active');items[cursor].scrollIntoView({block:'nearest'});
 }
};
$('find').onclick=()=>{
 previous=document.activeElement;$('query').value='';find();$('finder').showModal();$('query').focus();
};
$('finder').oncancel=e=>{e.preventDefault();$('finder').close();previous?.focus()};
document.addEventListener('keydown',e=>{
 if(e.altKey&&(e.key==='/'||e.code==='Slash')&&!document.querySelector('dialog[open]')){
  e.preventDefault();$('find').onclick();
 }
});
translate();reset(samples.coast,true);
