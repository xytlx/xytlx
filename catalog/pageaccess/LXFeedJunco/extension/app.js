'use strict';
(() => {
const $=s=>document.querySelector(s);
const live=location.protocol==='chrome-extension:';
document.body.classList.toggle('live',live);
const paths={
 search:'M18 18l4 4M19 11a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2m0 3h.01',
 in:'M12 3v12m-5-5 5 5 5-5M3 15v4q0 2 2 2h14q2 0 2-2v-4',
 out:'M12 15V3m-5 5 5-5 5 5M3 15v4q0 2 2 2h14q2 0 2-2v-4',
 tune:'M3 7h4m6 0h8M13 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0M3 17h8m6 0h4m-4 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 bot:'M12 3v4M7 7h10q3 0 3 3v7q0 3-3 3H7q-3 0-3-3v-7q0-3 3-3M1 12v3m22-3v3M9 12v2m6-2v2M10 3h4',
 repeat:'M19 9a8 8 0 0 0-14-2L3 10m0-5v5h5m-3 5a8 8 0 0 0 14 2l2-3m0 5v-5h-5',
 shield:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6L12 2ZM9 12l2 2 4-5',
 plus:'M12 5v14M5 12h14',cross:'M6 6l12 12M6 18 18 6',
 fold:'M5 4l7 6 7-6M5 20l7-6 7 6',
 again:'M4 5v6h6M4 11a8.5 8.5 0 1 1 2 7',
 file:'M6 2h8l5 5v15H6ZM14 2v6h5M9 13h7m-7 4h5',
 keep:'M2 12q10-16 20 0-10 16-20 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 match:'M4 6h16L12 13Z M5 18h14', safe:'M5 12l5 5 9-10',
 folded:'M4 9h16M4 15h16'
};
function make(tag,cls,text) {
 const el=document.createElement(tag);if(cls)el.className=cls;
 if(text!==undefined)el.textContent=text;return el;
}
function icon(name){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class','ico');svg.setAttribute('aria-hidden','true');
 const path=document.createElementNS(svg.namespaceURI,'path');
 path.setAttribute('d',paths[name]);svg.append(path);return svg;
}
document.querySelectorAll('[data-icon]').forEach(e=>e.prepend(icon(e.dataset.icon)));
function button(cls,title,ico,fn){
 const b=make('button',cls);b.type='button';b.title=title;b.setAttribute('aria-label',title);
 if(ico)b.append(icon(ico));
 b.onclick=fn;return b;
}
const sample=[
 ['@tidewire','Tide Wire','Bot','The next high tide at North Pier is at 16:42, reaching 3.8 m.'],
 ['@mina','Mina Park','','Spotted a pair of juncos on the cedar trail this morning.'],
 ['@orbit','Orbit Watch','Automated','A satellite pass starts at 21:08. Look above the western horizon.'],
 ['@ridge','Ridge Station','Bot','Trail update · The eastern footbridge is open again.'],
 ['@arlo','Arlo Chen','','Has anyone tried the new birding route by the wetlands?'],
 ['@alpine','Alpine Notes','Automated account','Fresh snow overnight at the upper lake. The trail is still open.'],
 ['@petal','Petal Log','','The first violets are out by the stream.'],
 ['@sound','Harbor Radio','Bot','The light at the harbor entrance is back in service.']
].map(([account,name,badge,text])=>({account,name,badge,text}));
const defaults=()=>({bot:true,auto:true});
let lang='en',memory=false;
function get(key){
 try{return localStorage.getItem('junco.'+key)}catch{memory=true;return null}
}
function set(key,value){
 try{localStorage.setItem('junco.'+key,value)}catch{memory=true}
}
const t=(k,args={})=>labels[lang][k].replace(/\{(\w+)\}/g,(_,key)=>String(args[key]));
function setLang(code,remember=false){
 lang=code==='zh-CN'?'zh-CN':'en';
 if(remember)set('lang',lang);
 document.documentElement.lang=lang;
 document.title='LXFeedJunco · '+t('title');
 for(const id of ['#en','#zh'])$(id).setAttribute('aria-pressed',$(id).lang===lang);
 document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));
 document.querySelectorAll('[data-label]').forEach(e=>{
  const name=t(e.dataset.label);e.setAttribute('aria-label',name);
  if(e.tagName==='BUTTON')e.title=name;
 });
 $('#search').placeholder=t('search');$('#words').textContent=Object.values(Junco.groups).flat().join(' · ');
 if(!live)$('#input').placeholder=t('pasteHint');
 draw();
}
let source=live?'live':'sample', rows=live?[]:sample, rules=defaults(), safe=live?[]:['@ridge'];
let tab='all', folded=[], notice='',bad='',busy=false,view=null,tabId=null,docId=null;
let expanded=new Set(), sampleSafe=safe, userSafe=[];
const active=()=>folded.length>0;
const prefKey=()=> 'site.'+view.origin;
function save(){
 if(live&&view)set(prefKey(),JSON.stringify({rules,safe}));
 if(!live){if(source==='sample')sampleSafe=safe;else userSafe=safe}
}
function loadPrefs(){
 rules=defaults();safe=[];
 try{
  const config=JSON.parse(get(prefKey()));
  if(typeof config?.rules?.bot==='boolean'&&typeof config.rules.auto==='boolean')rules=config.rules;
  if(Array.isArray(config?.safe)&&config.safe.length<=500)safe=config.safe.filter(a=>typeof a==='string'&&a.length<=160&&Junco.handle.test(a));
 }catch{/* Invalid settings use the defaults. */}
}
function protect(name,remove=false){
 if(busy||active())return;
 bad='';
 if(!Junco.handle.test(name)||name.length>160)bad='invalid';
 else if(remove)safe=safe.filter(a=>a.toLowerCase()!==name.toLowerCase());
 else if(!safe.some(a=>a.toLowerCase()===name.toLowerCase())){
   if(safe.length>=500)bad='max';else safe=[...safe,name];
 }
 if(!bad)$('#account').value='';
 save();draw();
}
function report(){
 return rows.map((row,i)=>{
  const item=Junco.review(row,rules,safe);
  if(folded.includes(i))item.status='folded';
  return item;
 });
}
function draw(){
 const data=report(),num=k=>data.filter(r=>r.status===k).length;
 const total=data.length,matched=num('match')+num('folded'),saved=num('safe'),kept=num('keep');
 const locked=busy||active()||(live&&!view);
 const focus=document.activeElement?.dataset.focus;
 $('#source').textContent=t(source);
 $('#memory').hidden=!memory;
 $('#badHandle').textContent=bad?t(bad):'';
 $('#notice').textContent=notice?t(notice,{n:folded.length}):'';
 $('#notice').className=['blocked','many','changed'].includes(notice)?'error':'';
 $('#bot').checked=rules.bot;$('#auto').checked=rules.auto;
 for(const s of ['#bot','#auto','#account','#addForm button'])$(s).disabled=locked;
 if(live)$('#scan').disabled=active()||busy;
 else {$('#reset').hidden=source==='sample';$('#load').disabled=active();$('#reset').disabled=active()}
 $('#preview').textContent=t(active()?'result':'preview');
 $('#summary').textContent=t('summary',{n:total-matched,total});
 $('#apply span').textContent=t(matched===1?'one':'apply',{n:matched});
 $('#apply').disabled=!matched||locked||notice==='changed';
 $('#apply').hidden=active();$('#restore').hidden=!active();$('#restore').disabled=busy;
 for(const [slot,count,key] of [['Keep',kept,'keep'],['Safe',saved,'safe'],['Match',matched,active()?'folded':'match']]){
   $('#bar'+slot).style.width=(total?count/total*100:0)+'%';$('#lg'+slot).textContent=t(key)+' '+count;
 }
 for(const [id,count] of Object.entries({all:total,matches:matched,protected:saved})){
   const b=$('#'+id);b.setAttribute('aria-pressed',tab===id);b.querySelector('em').textContent=count;
 }
 $('#safeCount').textContent=safe.length;
 const list=$('#safeList'),oldTop=list.scrollTop;
 list.replaceChildren();
 if(!safe.length)list.append(make('small','',t('none')));
 safe.forEach((name,i)=>{
  const el=make('div','member');const b=button('quiet',t('no',{name}),'cross',()=>protect(name,true));
  b.dataset.focus='member'+i;b.disabled=locked;el.append(make('bdi','',name),b);list.append(el);
 });
 list.scrollTop=oldTop;
 const needle=$('#search').value.toLowerCase().trim();
 const content=document.createDocumentFragment();
 data.forEach((item,i)=>{
   if(tab==='matches'&&!['match','folded'].includes(item.status)||tab==='protected'&&item.status!=='safe')return;
   if(needle&&![item.account,item.name,item.text,item.badge].some(v=>v?.toLowerCase().includes(needle)))return;
   content.append(article(item,i,locked));
 });
 $('#empty').hidden=content.childElementCount>0||busy;
 $('#empty p').textContent=t(total?'nomatch':live?'noCards':'empty');
 $('#clear').hidden=!total;
 $('#feed').replaceChildren(content);
 if(focus)document.querySelector('[data-focus="'+focus+'"]')?.focus({preventScroll:true});
}
function avatar(row,i){
 const a=make('span','avatar tone'+(i%8));a.setAttribute('aria-hidden','true');
 if(source==='sample'){
   const shapes=[
    'M0 12Q8 5 16 12T32 12M0 18Q8 11 16 18T32 18M0 24Q8 17 16 24T32 24',
    'M16 28V14M16 21Q4 20 5 9 16 10 16 21M16 15Q16 4 27 4 27 15 16 15',
    'M21 16a5 5 0 1 1-10 0 5 5 0 1 1 10 0M25 10C36 4 27 22 10 25S10 10 17 9M24 4v6m-3-3h6',
    'M0 25 12 7l6 10 4-6 10 14M7 15l4 2 3-3 4 3M0 25h32',
    'M7 24 16 5l9 19M10 19h12M5 25h22',
    'M3 26 16 5l13 21ZM11 14l5 3 4-4',
    'M16 28C-10 10 21-2 16 28 12 4 41 10 16 28ZM16 22V8',
    'M13 12q-5 4 0 8m6-8q5 4 0 8M9 7q-9 9 0 18M23 7q9 9 0 18M16 16h.1'
   ];
   const svg=icon('plus');svg.setAttribute('viewBox','0 0 32 32');svg.firstChild.setAttribute('d',shapes[i%8]);a.append(svg);
 }else a.textContent=Array.from(row.account)[1]?.toUpperCase();
 return a;
}
function article(item,i,locked){
 const {account:name,status,kind,badge,text}=item,open=expanded.has(i);
 const card=make('article',status);
 card.dataset.status=status;
 const main=button('post',t('open',{name}),null,()=>{
   if(expanded.has(i))expanded.delete(i);else expanded.add(i);
   draw();
 });
 main.removeAttribute('aria-label');main.setAttribute('aria-expanded',open);main.dataset.focus='p'+i;
 const body=make('span','postBody'),line=make('span','byline');
 line.append(make('bdi','author',item.name||name));
 if(item.name)line.append(make('bdi','handle',name));
 if(badge){
  const mark=make('bdi','badge '+kind,badge);
  if(kind)mark.prepend(icon(kind==='bot'?'bot':'repeat'));
  line.append(mark);
 }
 body.append(line,make('bdi','excerpt',status==='folded'&&!open?t('hidden'):text||t('noText')));
 if(open){
   const evidence=[t('proof'),badge||t('missing')];
   if(kind)evidence.push(t(kind));
   else if(badge)evidence.push(t('unknown'));
   if(status==='safe')evidence.push(t('explain'));
   else if(kind&&!rules[kind])evidence.push(t('disabled'));
   body.append(make('span','evidence',evidence.join(' · ')));
 }
 const verdict=make('span','verdict',t(status));verdict.prepend(icon(status));
 main.append(avatar(item,i),body,verdict);
 const safeNow=status==='safe';
 const sh=button('quiet protect',locked?t('lock'):t(safeNow?'no':'yes',{name}),'shield',()=>protect(name,safeNow));
 sh.disabled=locked;sh.dataset.focus='s'+i;sh.setAttribute('aria-pressed',safeNow);
 card.append(main,sh);return card;
}
async function pageOp(op,indices=[]){
 if(busy)return;
 busy=true;document.body.ariaBusy='true';
 notice=op==='scan'?'busy':'working';draw();
 try{
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
  if(tabId===null)tabId=tab.id;
  if(tabId!==tab.id)throw Error('Tab changed');
  const target={tabId};
  if(docId&&op!=='scan')target.documentIds=[docId];
  const [response]=await chrome.scripting.executeScript({
   target,func:inspectFeed,args:[{op,id:view?.id||'',words:Object.values(Junco.groups).flat(),indices,rules,protected:safe}]
  });
  const next=response.result;
  if(next.error){
   notice=next.error;
   if(op==='scan'||op==='restore'){rows=[];view=null;folded=[]}
   return;
  }
  const first=!view||next.origin!==view.origin;
  view=next;docId=response.documentId;rows=view.rows;folded=view.indices;
  if(active()){rules=view.rules;safe=view.protected}
  else if(first)loadPrefs();
  expanded.clear();notice=active()?'done':op==='restore'?'back':'';
 }catch{
  notice='blocked';
  if(!active()){rows=[];view=null}
 }finally{
  busy=false;draw();document.body.ariaBusy='false';
 }
}
for(const id of ['all','matches','protected'])$('#'+id).onclick=()=>{tab=id;draw()};
for(const id of ['bot','auto'])$('#'+id).onchange=e=>{rules[id]=e.target.checked;save();draw()};
$('#clear').onclick=()=>{tab='all';$('#search').value='';draw();$('#search').focus()};
$('#search').oninput=draw;
$('#addForm').onsubmit=e=>{e.preventDefault();protect($('#account').value.trim());$('#account').focus()};
$('#help').onclick=()=>$('#info').showModal();
document.querySelectorAll('.dismiss').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('#en').onclick=()=>setLang('en',true);
$('#zh').onclick=()=>setLang('zh-CN',true);
window.addEventListener('storage',e=>{if(e.key==='junco.lang')setLang(e.newValue)});
$('#apply').onclick=async()=>{
 const indices=report().flatMap((r,i)=>r.status==='match'?[i]:[]);
 if(!indices.length)return;
 if(live)await pageOp('apply',indices);
 else {folded=indices;expanded.clear();notice='done';draw()}
 if(active())$('#restore').focus({preventScroll:true});
};
$('#restore').onclick=async()=>{
 if(live)await pageOp('restore');
 else {folded=[];notice='back';draw()}
 if(!active())$('#apply').focus({preventScroll:true});
};
function offline(){
 function change(next,feed){
  rows=feed;source=next;safe=source==='sample'?sampleSafe:userSafe;tab='all';
  $('#search').value='';$('#account').value='';notice=bad='';expanded.clear();draw();
 }
 $('#reset').onclick=()=>change('sample',sample);
 const entry=$('#entry'),input=$('#input'),problem=$('#problem');
 $('#load').onclick=()=>{problem.textContent='';entry.showModal();input.focus()};
 $('#choose').onclick=()=>$('#file').click();
 $('#file').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;e.target.value='';
  if(file.size>1048576){problem.textContent=t('size');return}
  try{input.value=await file.text();problem.textContent=''}catch{problem.textContent=t('readFail')}
 };
 $('#erase').onclick=()=>{input.value='';problem.textContent='';input.focus()};
 $('#import').onclick=()=>{
  let next;
  try{next=Junco.parse(input.value)}catch(error){
   const [key,n]=error.message.split(' ');problem.textContent=t(key,{n});input.focus();return;
  }
  change('mine',next);entry.close();$('#all').focus();
 };
 $('#export').onclick=()=>{
  const link=make('a');const blob=new Blob([JSON.stringify(report(),null,2)+'\n'],{type:'application/json'});
  const url=URL.createObjectURL(blob);link.href=url;link.download='LXFeedJunco.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);notice='exported';draw();
 };
 const palette=$('#palette'),q=$('#query'),options=$('#options');
 const commands={load:'load',export:'export',help:'guide',search:'search',bot:'bot',auto:'auto',account:'add',apply:'apply',restore:'restore',reset:'reset',all:'all',matches:'matches',protected:'protected'};
 let caller;
 function results(){
  options.replaceChildren();
  for(const [id,key] of Object.entries(commands)){
   const el=$('#'+id);
   const title=id==='apply'?el.innerText:t(key);
   if(!el.disabled&&!el.hidden&&title.toLowerCase().includes(q.value.toLowerCase().trim())){
    const option=button('',title,null,()=>{palette.close();el.focus()});
    option.textContent=title;options.append(option);
   }
  }
  if(!options.childElementCount)options.textContent=t('notFound');
 }
 function find(){
  if($('dialog[open]'))return;
  caller=document.activeElement;q.value='';results();palette.showModal();q.focus();
 }
 $('#find').onclick=find;
 q.oninput=results;
 q.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();options.querySelector('button')?.click()}};
 palette.oncancel=e=>{e.preventDefault();palette.close();caller?.focus()};
 window.addEventListener('keydown',e=>{if(e.altKey&&(e.key==='/'||e.code==='Slash')){e.preventDefault();find()}});
}
async function boot(){
 setLang(get('lang'));
 if(live){$('#scan').onclick=()=>pageOp('scan');await pageOp('scan')}
 else offline();
 document.body.dataset.ready='yes';
}
boot();
})();
