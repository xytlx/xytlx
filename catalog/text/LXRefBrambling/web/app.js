const $=id=>document.getElementById(id);
const source=$('source'), output=$('output'), editor=source.parentElement;
const modal=$('modal'), options=$('options'), pref='lxrefbrambling.lang';
let lang='en', filename='Salt marsh survey.md', example=true, endings=[], bom='';
let result, expanded='', active='indexTab', delay, noticeTimer, dirty=false, loading=false;
try {if(localStorage.getItem(pref)==='zh-CN') lang='zh-CN';} catch {}
function t(key,values={}) {
  return messages[lang][key].replace(/\{(\w+)\}/g,(_,k)=>values[k]);
}
function el(tag,text,cls) {
  const node=document.createElement(tag);
  if(cls) node.className=cls;
  if(text!==undefined) node.textContent=text;
  return node;
}
function icon(name) {
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg'), path=document.createElementNS(ns,'path');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  svg.setAttribute('class','ico');path.setAttribute('d',icons[name]);svg.append(path);
  return svg;
}
function button(text,fn,cls,id) {
  const b=el('button',text,cls);
  if(id) b.id=id;
  b.onclick=fn;
  return b;
}
function accessible(node,label) {node.title=label;node.setAttribute('aria-label',label);}
function announce(key) {
  clearTimeout(noticeTimer);
  $('notice').hidden=!key;
  $('notice').textContent=key?t(key):'';
  if(key) noticeTimer=setTimeout(()=>announce(),3800);
}
function identity() {
  $('filename').textContent=filename||t('untitled');
  $('filename').title=$('filename').textContent;
  $('origin').textContent=t(example?'demo':'user');
  $('origin').classList.toggle('own',!example);
}
function theme() {
  const dark=document.documentElement.classList.contains('dark');
  $('theme').replaceChildren(icon(dark?'sun':'moon'));
  accessible($('theme'),t(dark?'light':'dark'));
}
function translate(to,persist=true) {
  lang=to;
  if(persist) try {localStorage.setItem(pref,to);} catch {}
  const scroll=$('entries').scrollTop, other=$('problems').scrollTop;
  document.documentElement.lang=to;
  document.title='LXRefBrambling · '+t('tag');
  document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));
  document.querySelectorAll('[data-icon]').forEach(e=>{
    if(!e.querySelector(':scope > svg')) e.prepend(icon(e.dataset.icon));
  });
  document.querySelectorAll('[data-a]').forEach(e=>accessible(e,t(e.dataset.a)));
  document.querySelectorAll('[data-p]').forEach(e=>e.placeholder=t(e.dataset.p));
  $('en').setAttribute('aria-pressed',to==='en');$('zh').setAttribute('aria-pressed',to==='zh-CN');
  theme();identity();announce();position();
  if(result!==undefined) render();
  $('entries').scrollTop=scroll;$('problems').scrollTop=other;
}
function tab(id) {
  active=id;
  for(const name of ['indexTab','issuesTab','outputTab']){
    const b=$(name);
    b.setAttribute('aria-pressed',name===id);
    $(b.getAttribute('aria-controls')).hidden=name!==id;
  }
}
function position() {
  const before=source.value.slice(0,source.selectionStart);
  const n=before.split('\n').length, c=before.length-before.lastIndexOf('\n');
  $('pos').textContent=t('pos',{n,c});
}
function sync() {
  $('numbers').scrollTop=$('ink').scrollTop=source.scrollTop;
  $('ink').scrollLeft=source.scrollLeft;
}
function paint() {
  const text=source.value, rows=text.split('\n');
  $('lines').textContent=t('lines',{n:rows.length});
  const plain=rows.length>3000||text.length>120000||!result;
  editor.classList.toggle('plain',plain);
  $('numbers').textContent=plain?'':rows.map((_,i)=>i+1).join('\n');
  const pre=$('ink');
  pre.replaceChildren();
  if(plain) return;
  const marks=[...result.index.definitions.map(m=>[m,'mark']),
    ...result.index.references.filter(m=>m.id).map(m=>[m,'ref']),
    ...result.issues.map(m=>[m,'invalid'])].sort((a,b)=>a[0].start-b[0].start);
  let offset=0, next=0;
  const fragment=document.createDocumentFragment();
  for(const line of rows){
    const end=offset+line.length;
    const root=el('span',undefined,/^ {0,3}#{1,6}\s/.test(line)?'head':'');
    while(next<marks.length && marks[next][0].start<end){
      const [m,cls]=marks[next++];
      root.append(text.slice(offset,m.start),el('span',text.slice(m.start,m.end),cls));offset=m.end;
    }
    root.append(text.slice(offset,end));
    fragment.append(root,'\n');offset=end+1;
  }
  pre.append(fragment);sync();
}
function locate(item) {
  source.focus();
  source.setSelectionRange(item.start,item.end);
  const style=getComputedStyle(source);
  if(editor.classList.contains('wrapped')||editor.classList.contains('plain')){
    const mirror=el('pre',source.value.slice(0,item.start)+'|');
    Object.assign(mirror.style,{position:'absolute',visibility:'hidden',whiteSpace:'pre-wrap',overflowWrap:'anywhere',
      font:style.font,lineHeight:style.lineHeight,padding:style.padding,width:source.clientWidth+'px',tabSize:'4'});
    document.body.append(mirror);
    source.scrollTop=mirror.offsetHeight-source.clientHeight/2-32;mirror.remove();
  }else{
    source.scrollTop=(item.line-1)*parseFloat(style.lineHeight)-source.clientHeight*.36;
    const ctx=el('canvas').getContext('2d');
    ctx.font=style.fontSize+' '+style.fontFamily;
    const prefix=source.value.slice(item.start-item.column+1,item.start);
    source.scrollLeft=Math.max(0,ctx.measureText(prefix.replace(/\t/g,'    ')).width-source.clientWidth*.48);
  }
  position();sync();
}
function blank(title,hint) {
  const box=el('div',undefined,'blank');
  box.append(el('strong',t(title)));
  if(hint) box.append(el('p',t(hint)));
  return box;
}
function renderEntries() {
  const entries=$('entries'), fragment=document.createDocumentFragment();
  if(!result){entries.replaceChildren(blank('tooBig','limit'));return;}
  const {definitions,references}=result.index;
  const filter=$('filter').value.trim().toLowerCase();
  for(const d of definitions) {
    const name=label(d.kind,d.number,lang);
    if(filter&&![d.title,d.key,name].some(v=>v.toLowerCase().includes(filter))) continue;
    const row=el('div',undefined,'row '+d.kind);
    const link=button(undefined,()=>locate(d),'entry');
    const tag=el('span',name,'type');tag.prepend(icon(d.kind));
    link.append(tag,el('span',d.title,'caption'),el('span','','dots'),el('span','L'+d.line,'loc'));
    accessible(link,name+' · '+d.title+' · '+d.key+' · '+t('line',{n:d.line}));
    const uses=button(String(d.uses),()=>{
      expanded=expanded===d.key?'':d.key;
      const y=entries.scrollTop;
      renderEntries();entries.scrollTop=y;
      const current=entries.querySelector('[data-at="'+d.start+'"]');
      current.focus({preventScroll:true});
      if(expanded)current.parentNode.nextSibling.scrollIntoView({block:'nearest'});
    },'backlinks');
    uses.prepend(icon('back'));uses.dataset.at=d.start;
    uses.setAttribute('aria-expanded',expanded===d.key);
    accessible(uses,t('refs',{key:d.key,n:d.uses}));
    row.append(link,uses);fragment.append(row);
    if(expanded===d.key){
      const panel=el('div',undefined,'uses');panel.append(el('code',d.key));
      if(!d.uses) panel.append(t('noRefs'));
      for(const ref of references) if(ref.id===d.id) {
        const b=button(t('line',{n:ref.line}),()=>locate(ref));
        accessible(b,t('pos',{n:ref.line,c:ref.column}));panel.append(b);
      }
      fragment.append(panel);
    }
  }
  if(!fragment.childNodes.length) fragment.append(definitions.length?blank('noResults'):blank('noEntries','noHint'));
  entries.replaceChildren(fragment);
}
function render() {
  const defs=result?.index.definitions||[], refs=result?.index.references||[];
  const problems=$('problems'), problemsList=result?.issues||[];
  $('summary').replaceChildren();
  for(const kind of ['sec','fig','tbl']){
    const n=defs.filter(d=>d.kind===kind).length;
    const count=el('span',t(kind+'s')+' '+n,kind);
    count.prepend(icon(kind));$('summary').append(count);
  }
  renderEntries();
  const fragment=document.createDocumentFragment();
  for(const m of problemsList){
    const b=button(undefined,()=>locate(m),'issue');
    const info=el('span');info.append(el('b',source.value.slice(m.start,m.end)),t(m.code));
    b.append(icon('warning'),info,el('span','L'+m.line,'loc'));
    fragment.append(b);
  }
  if(!result) fragment.append(blank('tooBig','limit'));
  else if(!problemsList.length) fragment.append(defs.length?blank('noIssues','clearHint'):blank('noEntries','noHint'));
  problems.replaceChildren(fragment);
  const count=problemsList.length;
  $('total').textContent=result?count:'!';
  $('total').classList.toggle('alert',!!count||!result);
  const linked=refs.filter(r=>r.id).length;
  $('links').textContent=t('links',{n:linked,m:refs.length});
  const status=$('status');
  status.className=!result||count?'bad':linked?'good':'';
  status.textContent=!result?t('tooBig'):count?t('inspect',{n:count}):linked?t('ok'):t(source.value?'none':'idle');
  if(status.className) status.prepend(icon(status.className==='good'?'check':'warning'));
  $('copy').disabled=!result?.markdown;
  $('cite').disabled=!defs.length;
  $('export').disabled=!source.value;
  $('anchor').disabled=!result;
}
function processSource(){
  clearTimeout(delay);delay=null;
  try {
    if(source.value.length>500000 || materialize(source.value).length>500000) throw new RangeError('input');
    result=compile(source.value,$('labels').value);
  }
  catch(err){if(!(err instanceof RangeError))throw err;result=null;announce('limit');}
  output.value=result?.markdown||'';
  paint();position();render();
}
function edit(){
  dirty=true;example=false;identity();announce();
  clearTimeout(delay);
  if(source.value.length<20000) processSource();
  else {
    editor.classList.add('plain');$('status').textContent=t('busy');
    for(const id of ['export','copy','cite','anchor']) $(id).disabled=true;
    delay=setTimeout(processSource,100);
  }
}
function loadDraft(text,name,isExample=false){
  bom=text.startsWith('\uFEFF')?'\uFEFF':'';
  endings=text.match(/\r\n?|\n/g)||[];
  source.value=text.slice(bom.length);
  source.setSelectionRange(0,0);source.scrollTop=source.scrollLeft=0;
  filename=name;example=isExample;dirty=false;expanded='';
  $('filter').value='';$('entries').scrollTop=0;
  identity();tab('indexTab');processSource();announce();
}
function show(title,...items){
  $('dialogTitle').textContent=t(title);
  options.replaceChildren(...items);
  modal.showModal();modal.scrollTop=0;
}
function endButtons(...buttons){
  const row=el('div',undefined,'end');row.append(...buttons);return row;
}
function replaceDraft(fn){
  if(!dirty||!source.value){fn();return;}
  show('confirm',el('p',t('replaceHint')),endButtons(
    button(t('cancel'),()=>modal.close(),'outline','cancelReplace'),
    button(t('replace'),()=>{modal.close();fn();},'primary','replace')));
  $('cancelReplace').focus();
}
async function readFile(file){
  if(!file||loading)return;
  loading=true;
  $('open').disabled=true;announce('working');
  try{
    if(file.size>2000003)throw Error();
    const data=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer());
    compile(data);
    announce();
    replaceDraft(()=>{loadDraft(data,file.name);announce('loaded');});
  }catch {announce('loadFail');}
  finally{loading=false;$('open').disabled=false;$('file').value='';}
}
function insert(value,at){
  modal.close();source.focus();source.setRangeText(value,at,at,'end');edit();
}
function field(id,text){
  const l=el('label',t(text));l.htmlFor=id;return l;
}
function addAnchor(){
  const text=source.value, pos=source.selectionStart;
  const start=text.slice(0,pos).lastIndexOf('\n')+1;
  const line=text.slice(start).split('\n',1)[0].trimEnd();
  if(!line.trim()||/\{#(fig|tbl|sec):/.test(line)){announce('needLine');source.focus();return;}
  const heading=/^ {0,3}#{1,6}\s/.test(line);
  const kind=el('select');kind.id='kind';
  for(const k of heading?['sec']:['fig','tbl'])kind.add(new Option(t(k),k));
  const key=el('input');key.id='key';key.autocomplete='off';key.placeholder=heading?'site':'map';
  const hint=el('p',t('keyHint'));
  const apply=()=>{
    const id=kind.value+':'+key.value.trim();
    if(!/^[\p{L}\p{N}][\p{L}\p{N}\p{M}_-]{0,63}$/u.test(key.value.trim())||text.includes('{#'+id+'}')){
      hint.className='alert';hint.textContent=t(text.includes('{#'+id+'}')?'exists':'keyHint');
      key.focus();return;
    }
    const next=text.slice(0,start+line.length)+' {#'+id+'}'+text.slice(start+line.length);
    try{
      const check=compile(next);
      if(!check.index.definitions.some(d=>d.key===id&&d.start===start+line.length+1)){
        hint.className='alert';hint.textContent=t(check.issues.find(m=>m.key===id)?.code||'needLine');return;
      }
    }catch{hint.textContent=t('limit');return;}
    insert(' {#'+id+'}',start+line.length);
  };
  key.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();apply();}};
  show('anchor',field('kind','kind'),kind,field('key','key'),key,hint,endButtons(button(t('anchor'),apply,'primary','addMark')));
  key.focus();
}
function cite(){
  const pos=source.selectionStart;
  const targets=el('select');targets.id='targets';
  for(const d of result.index.definitions) targets.add(new Option(label(d.kind,d.number,lang)+' · '+d.title+' ('+d.key+')',d.key));
  const apply=()=>insert('[@'+targets.value+']',pos);
  show('cite',field('targets','target'),targets,endButtons(button(t('insert'),apply,'primary','addCite')));
  targets.focus();
}

// Textareas always expose LF. Restore the source convention before indexing the saved file.
function materialize(text){
  let line=0;
  return bom+text.replace(/\n/g,()=>endings[line++]||endings[0]||'\n');
}
function indexFile(){
  const saved=compile(materialize(source.value),$('labels').value);
  return JSON.stringify({...saved.index,issues:saved.issues},null,2)+'\n';
}
function download(name,text,type){
  const a=el('a');
  a.href=URL.createObjectURL(new Blob([text],{type:type+';charset=utf-8'}));
  a.download=(filename||'draft').replace(/\.(md|markdown|txt)$/i,'').slice(0,90)+name;
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);modal.close();announce('saved');
}
function exportsMenu(){
  const choices=[];
  if(result?.issues.length) choices.push(el('p',t('unsolved'),'alert'));
  if(!result) choices.push(el('p',t('limit'),'alert'));
  for(const [id,glyph,info,fn] of [
    ['saveMd','page','resultInfo',()=>download('-numbered.md',materialize(result.markdown),'text/markdown')],
    ['saveIndex','list','indexInfo',()=>download('-index.json',indexFile(),'application/json')],
    ['saveSource','code','sourceInfo',()=>download('-source.md',materialize(source.value),'text/markdown')]
  ]) {
    const b=button(undefined,fn,'choice',id),desc=el('span',t(id));
    desc.append(el('small',t(info)));b.append(icon(glyph),desc);
    b.disabled=!result&&id!=='saveSource';choices.push(b);
  }
  show('export',...choices);
}
function guide(){
  show('help',el('h3',t('how1')),el('p',t('text1')),
    el('code','## … {#sec:site}\n![…](map.png) {#fig:map}\n… {#tbl:plots}'),
    el('h3',t('how2')),el('p',t('text2')),el('code','[@fig:map]   [@tbl:plots]   [@sec:site]'),
    el('h3',t('how3')),el('p',t('text3')),el('p',t('limits'),'info'));
}
function find(){
  const input=el('input');input.id='query';input.type='search';input.placeholder=t('query');
  accessible(input,t('query'));
  const list=el('div');
  function search(){
    list.replaceChildren();
    for(const id of ['open','fresh','sample','source','anchor','cite','wrap','indexTab','issuesTab','outputTab','export','help','theme','en','zh']){
      const target=$(id);
      const name=id==='source'?t('source'):target.title||target.innerText.trim();
      if(target.disabled||!name.toLowerCase().includes(input.value.trim().toLowerCase()))continue;
      const choice=button(name,()=>{modal.close();target.focus();},'choice');
      choice.prepend(icon(target.dataset.icon||'arrow'));list.append(choice);
    }
    if(!list.childNodes.length) list.append(el('p',t('noResults')));
  }
  input.oninput=search;
  input.onkeydown=e=>{
    if(e.isComposing)return;
    if(e.key==='Enter'){e.preventDefault();list.querySelector('button')?.click();}
    if(e.key==='ArrowDown')list.querySelector('button')?.focus();
    if(e.key==='Escape'){e.preventDefault();modal.close();}
  };
  search();show('find',input,el('p',t('jump')),list);input.focus();
}
$('help').onclick=guide;
$('find').onclick=find;
$('close').onclick=()=>modal.close();
$('zh').onclick=()=>translate('zh-CN');
$('en').onclick=()=>translate('en');
$('theme').onclick=()=>{document.documentElement.classList.toggle('dark');theme();};
$('fresh').onclick=()=>replaceDraft(()=>{loadDraft('','');source.focus();});
$('sample').onclick=()=>replaceDraft(()=>loadDraft(sampleText,'Salt marsh survey.md',true));
$('open').onclick=()=>$('file').click();
$('file').onchange=e=>readFile(e.target.files[0]);
$('export').onclick=exportsMenu;
$('anchor').onclick=addAnchor;
$('cite').onclick=cite;
$('wrap').onclick=()=>{
  $('wrap').setAttribute('aria-pressed',editor.classList.toggle('wrapped'));sync();
};
$('filter').oninput=renderEntries;
$('labels').onchange=processSource;
$('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(output.value);announce('copyOk');}
  catch{output.focus();output.select();announce('manualCopy');}
};
for(const name of ['indexTab','issuesTab','outputTab']) $(name).onclick=()=>{if(delay)processSource();tab(name);};
source.oninput=edit;source.onscroll=sync;source.onselectionchange=position;
document.addEventListener('keydown',e=>{
  if(e.altKey&&(e.key==='/'||e.code==='Slash')&&!modal.open){e.preventDefault();find();}
});
translate(lang,false);loadDraft(sampleText,'Salt marsh survey.md',true);
