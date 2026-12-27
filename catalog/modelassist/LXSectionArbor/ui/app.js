(()=>{
'use strict';
const $=id=>document.getElementById(id);
const key='LXSectionArbor.lang';
let lang='en';
try{ if(localStorage.getItem(key)==='zh-CN') lang='zh-CN'; }catch{}
const words={
  skip:['Skip to workspace','跳至工作区'],
  open:['Open file','打开文件'],paste:['Paste text','粘贴文本'],outline:['Document outline','文档目录'],
  local:['Offline · On this device','离线运行 · 仅限本机'],example:['Sample','示例'],sample:['Load sample','载入示例'],
  help:['Help','帮助'],title:['Passage preview','片段预览'],export:['Export JSONL','导出 JSONL'],
  limit:['Limit','上限'],unit:['Counting unit','计量单位'],chars:['Characters','字符'],bytes:['UTF-8 bytes','UTF-8 字节'],
  overlap:['Overlap','重叠'],verified:['Reconstruction verified','原文还原校验通过'],preview:['Passages','片段'],
  edit:['Edit source','编辑原文'],source:['Source location','原文位置'],close:['Close','关闭'],format:['Format','输入格式'],
  structured:['Sections · JSON','章节 · JSON'],insert:['Insert example','插入示例'],apply:['Split text','切分文本'],
  cancel:['Cancel','取消'],replace:['Replace your current text?','替换当前文本？'],
  warning:['This will discard your current text. Choose Keep text to go back and save a copy first.','继续将丢弃当前文本。可选择保留文本，返回后先保存副本。'],
  keep:['Keep text','保留文本'],confirm:['Replace','替换'],guide:['Using LXSectionArbor','使用 LXSectionArbor'],
  step:['Open or paste','打开或粘贴'],
  how:['Use UTF-8 Markdown or a JSON array of sections. For Markdown, use # headings or single-line headings underlined with = or -. Headings inside fenced code are ignored. In JSON, each record supplies its own level, title and literal text.','使用 UTF-8 Markdown 或 JSON 章节数组。支持 # 标题和用 = 或 - 加下划线的单行标题。忽略代码围栏内的标题。JSON 每条记录直接提供层级、标题和正文。'],
  bounds:['Limits and overlap','上限与重叠'],
  explain:['Lengths count Unicode code points or UTF-8 bytes. The cap includes overlap from the previous passage in the same section. Overlap shrinks to fit whole blocks. Oversize blocks split first at lines, then words or code points. Input up to 1 MiB, 1,024 sections and 4,096 passages.','长度按 Unicode 码点或 UTF-8 字节计算。上限含同一节上一片的重叠前缀。为保留整块，实际重叠可缩短。超长块优先按行拆分，再尝试词间空白或码点。输入最多 1 MiB、1,024 节和 4,096 片。'],
  jsonl:['One JSON object per passage. Text ranges start at zero and exclude the end. Line numbers start at one and include the end. To rebuild, join text.slice(overlap.utf16) in index order. For sections this recovers the concatenated text fields.','每行一个片段对象。原文偏移从零起，终点不包含在内。行号从一起，包含末行。按索引顺序拼接 text.slice(overlap.utf16) 还原原文。章节数组还原的是各 text 字段拼接的正文。'],
  mcp:['For assistant access, extract the separate adapter and connect your client to node main.cjs using stdio. The viewer works on its own. Only your language is saved here.','接入助手时请解压独立适配器，在客户端用标准输入输出连接 node main.cjs。网页可以单独使用，本机只记住语言。'],
  copyTip:['Select the text and press Ctrl+C or ⌘C','选择文本后按 Ctrl+C 或 ⌘C'],copy:['Copy passage','复制片段'],
  locate:['Show in source','在原文中定位'],find:['Locate','定位'],all:['All passages','全部片段'],untitled:['Untitled','无标题'],intro:['Opening text','开头正文'],
  lines:['Lines','行号'],char:['chars','字符'],byte:['bytes','字节'],copied:['Passage copied.','已复制片段。'],
  busy:['Checking source ranges…','正在核对原文范围…'],fileError:['Choose a UTF-8 text file up to 1 MiB.','请选择不超过 1 MiB 的 UTF-8 文本文件。'],
  badJSON:['Enter a valid JSON array of sections.','请输入有效的 JSON 章节数组。'],plain:['Paste or type Markdown here. Use # for a heading and ## for a subsection.','请在下方粘贴或输入 Markdown。可用 # 标记标题，## 标记小节。'],
  shapeHint:['One record per section. Example: ','每节一条记录，例如 '],pasted:['Pasted text','粘贴的文本'],split:['Split','已拆分'],
  heading:['heading','标题'],list:['list','列表'],code:['code','代码'],table:['table','表格'],space:['spacing','空白'],text:['text','正文'],
  sections:['sections','节'],saved:['JSONL prepared. Check your browser downloads.','JSONL 已生成，请查看浏览器下载。'],
  record:['Record index','记录索引'],fileRead:['Reading file…','正在读取文件…'],repeated:['Repeated prefix','重叠前缀'],
  edited:['Edited text','编辑的文本'],oneSection:['section','节'],once:['Storage unavailable. Language applies to this tab.','存储不可用，语言仅在当前标签页生效。']
};
const paths={
  folder:'M3 18V5h7l2 3h9v3M3 19l3-8h16l-3 8H3Z',
  paste:'M8 5H5v16h14V5h-3M9 3h6v4H9zM9 12h6m-6 4h4',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 018 0v3M12 14v3',
  doc:'M5 2.5h9L19 8v13.5H5ZM14 3v5h5M9 12h6m-6 4h5',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  help:'M21 12a9 9 0 11-18 0 9 9 0 0118 0ZM9 9a3 3 0 116 0c0 2-3 2-3 5m0 3h.01',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  verified:'M21 12a9 9 0 11-18 0 9 9 0 0118 0ZM8 12l3 3 5-6',
  stack:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  edit:'M12 5H4v15h15v-8m-10 3 1-4 9-9 3 3-9 9zM17 4l3 3',
  close:'M5 5l14 14M5 19 19 5',next:'M9 5l7 7-7 7',
  copy:'M9 9h11v12H9ZM5 15H3V3h11v2',
  locate:'M20 12a8 8 0 11-16 0 8 8 0 0116 0ZM12 1v5m0 12v5M1 12h5m12 0h5M14 12a2 2 0 11-4 0 2 2 0 014 0Z',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  split:'M4 7h5l6 10h5m-3-3 3 3-3 3M4 17h5l2-3m3-5 1-2h5m-3-3 3 3-3 3'
};
function node(tag,cls='',s=''){
  const e=document.createElement(tag);e.className=cls;e.textContent=s;return e;
}
function icon(name){
  const ns='http://www.w3.org/2000/svg',s=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
  s.setAttribute('class','ico');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');
  p.setAttribute('d',paths[name]);s.append(p);return s;
}
for(let i=0;i<21;i++){
  const p=document.createElementNS('http://www.w3.org/2000/svg','path');
  p.setAttribute('d','M-30 '+(30+i*6)+' C53 '+(-20+i*7)+' 88 '+(130+i*3)+' 173 '+(64+i*4)+' S257 '+(2+i*6)+' 324 '+(25+i*4));
  $('contours').append(p);
}
const tr=k=>(words[k]||Arbor.messages[k])[lang==='en'?0:1];
const fmt=n=>n.toLocaleString(lang);
const nameOf=p=>p.level?(p.path.at(-1)||tr('untitled')):tr('intro');
const sample={raw:example,format:'markdown',name:'Redwood field guide.md',demo:true};
const jsonExample=JSON.stringify([{level:1,title:'Forest',text:'A quiet grove.\n'},{level:2,title:'Creek',text:'Water flows east.'}],null,2);
let doc=sample, result, selected=-1, active=-1, editing=false, pending, notice='', fault=false, draftError='', timer, draftBase='', editingDoc=false, pageSize=50, nextIndex=0;
const settings=()=>({limit:$('limit').valueAsNumber,overlap:$('overlap').valueAsNumber,unit:$('unit').value});
function parseSource(d){
  if(d.format==='markdown') return {markdown:d.raw};
  try{return {sections:JSON.parse(d.raw.replace(/^\uFEFF/,''))}}
  catch{throw {code:'badJSON'}}
}
function progress(msg='',bad=false){
  notice=msg;fault=bad;
  const e=$('status');e.setAttribute('role',bad?'alert':'status');e.hidden=!msg;e.textContent=msg?tr(msg):'';
}
function showError(key=''){
  draftError=key;
  $('error').hidden=!key;$('error').textContent=key?tr(key):'';
}
function nameFile(){
  const label=doc.name||tr(doc.edited?'edited':'pasted');
  $('name').textContent=label;$('name').title=label;$('badge').hidden=!doc.demo;
}
function translate(){
  document.documentElement.lang=lang;
  document.querySelectorAll('[data-t],[data-icon]').forEach(e=>{
    e.replaceChildren();
    if(e.dataset.icon) e.append(icon(e.dataset.icon));
    if(e.dataset.t) e.append(tr(e.dataset.t));
  });
  document.querySelectorAll('[data-label]').forEach(e=>{
    e.title=tr(e.dataset.label);e.setAttribute('aria-label',e.title);
  });
  $('en').setAttribute('aria-pressed',lang==='en');
  $('zh').setAttribute('aria-pressed',lang==='zh-CN');
  nameFile();hint();showError(draftError);progress(notice,fault);
  if(result) render(true);
}
function language(value,save=true){
  lang=value;translate();
  if(save) try{localStorage.setItem(key,lang)}catch{if(!fault)progress('once')}
}
$('en').onclick=()=>language('en');
$('zh').onclick=()=>language('zh-CN');
window.addEventListener('storage',e=>{if(e.key===key) language(e.newValue==='zh-CN'?'zh-CN':'en',false)});

function tool(key,fn,index){
  const b=node('button',key);
  b.title=tr(key);b.setAttribute('aria-label',b.title+' '+(index+1));
  b.append(icon(key));b.onclick=fn;return b;
}
function article(p){
  const a=node('article'),meta=node('div','meta'),trail=node('div','trail'),tools=node('div','tools');
  a.dataset.index=p.index;
  trail.append(node('span','index',String(p.index+1).padStart(3,'0')));
  (p.level?p.path:[tr('intro')]).forEach((label,i)=>{
    if(i) trail.append(icon('next'));
    trail.append(node('span','',label||tr('untitled')));
  });
  const locate=tool('locate',()=>locatePassage(p.index),p.index);
  locate.append(tr('find'));
  locate.setAttribute('aria-label',tr('find')+' '+(p.index+1)+' · '+tr('locate'));
  locate.setAttribute('aria-pressed',p.index===selected);
  tools.append(locate,tool('copy',()=>copy(p.text),p.index));
  meta.append(trail,tools);a.append(meta);
  const body=node('div','body');
  let text=p.text;
  if(p.blocks[0]==='heading' && !p.splitBlocks.includes('heading') && p.record===null){
    a.append(node('h2','',nameOf(p)));
    const rows=text.split(/\r\n|\r|\n/);
    text=rows.slice(/^ {0,3}#/.test(rows[0].replace(/^\uFEFF/,''))?1:2).join('\n').trimStart();
  }
  if(p.blocks.some(k=>['code','table'].includes(k))) body.classList.add('code');
  if(p.overlap.utf16){
    const m=node('mark','',text.slice(0,p.overlap.utf16));m.title=tr('repeated');
    body.append(m);text=text.slice(p.overlap.utf16);
  }
  body.append(text.trimEnd());
  if(body.textContent.trim()) a.append(body);
  else if(!a.querySelector('h2')) a.append(node('div','body',tr('space')));
  const measure=node('div','measure'),ruler=node('div','ruler'),fill=node('span');
  const {unit,limit}=result, range=p.range[unit], size=range[1]-range[0];
  fill.style.width=(100*size/limit)+'%';ruler.append(fill);
  const u=tr(unit==='bytes'?'byte':'char');
  measure.append(ruler,node('span','size',size+' / '+limit+' '+u));
  if(p.overlap.utf16) measure.append(node('span','',tr('overlap')+' '+p.overlap[unit]));
  if(p.splitBlocks.length){
    const flag=node('span','split',tr('split')+' · '+p.splitBlocks.map(tr).join(' / '));
    flag.prepend(icon('split'));measure.append(flag);
  }
  const ranges=node('div','ranges');
  ranges.append(node('span','',tr('lines')+' '+p.range.lines.join('–')),node('span','',u+' ['+range.join(', ')+')'));
  measure.append(ranges);a.append(measure);
  if(selected===p.index) a.classList.add('selected');
  return a;
}
function appendUntil(end){
  const frag=document.createDocumentFragment();
  while(nextIndex<Math.min(end,result.count)) frag.append(article(result.passages[nextIndex++]));
  $('feed').append(frag);
}
function selectOutline(){
  $('all').setAttribute('aria-current',active===-1);
  for(const b of $('outline').children) b.setAttribute('aria-current',Number(b.dataset.index)===active);
}
function go(index){
  $('toggle').setAttribute('aria-expanded','false');
  active=index;hideSource();
  if(editing) cancelEditor();
  selectOutline();
  const feed=$('feed');
  nextIndex=Math.max(index,0);feed.replaceChildren();appendUntil(nextIndex+pageSize);
  feed.scrollTop=0;feed.focus({preventScroll:true});
}
function render(keep=false){
  const feed=$('feed'), oldTop=feed.scrollTop, oldNav=$('outline').parentNode.scrollTop;
  $('all').replaceChildren(icon('grid'),node('b','',tr('all')),node('small','',result.count));
  $('all').onclick=()=>go(-1);
  $('preview').replaceChildren(icon('stack'),tr('preview'),node('b','',result.count));
  $('summary').textContent=fmt(result.sections)+' '+tr(result.sections===1?'oneSection':'sections')+'  ·  '+fmt(result.chars)+' '+tr('chars').toLowerCase();
  $('outline').replaceChildren();
  const counts=new Map();
  for(const p of result.passages) counts.set(p.section,(counts.get(p.section)||0)+1);
  let last;
  for(const p of result.passages){
    if(p.section===last)continue;
    last=p.section;
    const b=node('button',p.parent?'child':'');
    b.dataset.index=p.index;b.style.setProperty('--depth',Math.max(0,p.path.length-1));
    b.title=p.path.join(' / ')+' · '+p.section;
    b.append(node('b','',nameOf(p)),node('small','',counts.get(p.section)));
    b.onclick=()=>go(p.index);
    $('outline').append(b);
  }
  selectOutline();
  const oldEnd=nextIndex;nextIndex=Math.max(active,0);
  feed.replaceChildren();appendUntil(keep?Math.max(oldEnd,nextIndex+pageSize):nextIndex+pageSize);
  feed.scrollTop=keep?oldTop:0;
  $('outline').parentNode.scrollTop=keep?oldNav:0;
  if(selected>=0) locatePassage(selected,keep);
}
$('feed').onscroll=()=>{
  const f=$('feed');
  if(f.scrollTop+f.clientHeight>=f.scrollHeight-400 && nextIndex<result.count) appendUntil(nextIndex+pageSize);
};
function hideSource(){
  selected=-1;$('origin').hidden=true;
  $('feed').querySelectorAll('.selected').forEach(e=>e.classList.remove('selected'));
  $('feed').querySelectorAll('.locate[aria-pressed=true]').forEach(e=>e.setAttribute('aria-pressed','false'));
}
function locatePassage(i,keep=false){
  const old=$('raw').scrollTop;
  hideSource();selected=i;
  const p=result.passages[i], [a,b]=p.range.utf16;
  const card=$('feed').querySelector('[data-index="'+i+'"]');
  card.classList.add('selected');card.querySelector('.locate').setAttribute('aria-pressed','true');
  $('origin').hidden=false;
  const src=Arbor.reconstruct(result.passages);
  const mark=node('mark','',p.text);
  $('raw').replaceChildren(src.slice(0,a),mark,src.slice(b));
  $('ref').textContent=p.section+'  /  '+tr('lines')+' '+p.range.lines.join('–')+(p.record===null?'':'  ·  '+tr('record')+' '+p.record);
  $('coords').textContent=['chars','bytes','utf16'].map(k=>(k==='utf16'?'UTF-16':tr(k))+'  ['+p.range[k].join(', ')+')').join('\n');
  const box=$('raw');
  box.scrollTop=keep?old:mark.getBoundingClientRect().top-box.getBoundingClientRect().top+box.scrollTop-52;
  if(!keep){
    card.scrollIntoView({block:'start'});
    $('closeOrigin').focus({preventScroll:true});
  }
}
$('closeOrigin').onclick=()=>{
  const button=$('feed').querySelector('.selected .locate');hideSource();button?.focus();
};
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && !document.querySelector('dialog[open]') && selected!==-1) $('closeOrigin').click();
});
async function copy(text){
  try{await navigator.clipboard.writeText(text);progress('copied')}
  catch{$('copyText').value=text;$('copyBox').showModal();$('copyText').select()}
}
$('done').onclick=()=>$('copyBox').close();
$('help').onclick=()=>$('guide').showModal();
$('dismiss').onclick=()=>$('guide').close();
function hint(){
  $('hint').textContent=$('format').value==='markdown'?tr('plain'):tr('shapeHint')+'[{"level":1,"title":"A","text":"Oak"}]';
}
function mode(edit){
  editing=edit;
  $('feed').hidden=edit;$('editor').hidden=!edit;
  $('preview').setAttribute('aria-pressed',!edit);$('edit').setAttribute('aria-pressed',edit);
  $('export').disabled=edit||!result||$('verified').hidden;
  $('all').disabled=edit;
  for(const btn of $('outline').children) btn.disabled=edit;
  if(edit) hideSource();
}
function startEditor(current){
  if(editing){$('draft').focus();return}
  editingDoc=current;
  draftBase=current?doc.raw:'';
  $('draft').value=draftBase;
  $('format').value=current?doc.format:'markdown';
  mode(true);showError();hint();$('draft').focus();
}
function dirty(){return editing && $('draft').value!==draftBase.replace(/\r\n?/g,'\n')}
function protect(needed,action){
  if(!needed){action();return}
  pending=action;$('replace').showModal();
}
$('cancelReplace').onclick=()=>$('replace').close();
$('confirmReplace').onclick=()=>{ $('replace').close();pending() };
function cancelEditor(){
  protect(dirty(),()=>{mode(false);$('preview').focus()});
}
$('preview').onclick=()=>{if(editing)cancelEditor();else go(-1)};
$('cancel').onclick=cancelEditor;
$('paste').onclick=()=>startEditor(false);
$('edit').onclick=()=>startEditor(true);
$('format').onchange=()=>{hint();showError()};
$('fill').onclick=()=>protect(!!$('draft').value,()=>{
  $('draft').value=$('format').value==='markdown'?example:jsonExample;
  showError();$('draft').focus();
});
function commit(d,res){
  clearTimeout(timer);
  doc=d;result=res;active=-1;hideSource();nameFile();progress();showError();
  $('verified').hidden=false;render();mode(false);
}
function calculate(d){return Arbor.split({...parseSource(d),...settings()})}
$('apply').onclick=()=>{
  const changed=dirty(),format=$('format').value;
  const d=editingDoc&&!changed&&format===doc.format?doc:{
    raw:!changed?draftBase:$('draft').value,format,edited:editingDoc};
  try{
    const res=calculate(d);
    protect(!editingDoc&&!doc.demo,()=>{commit(d,res);$('preview').focus()});
  }catch(e){showError(e.code)}
};
function replace(d){
  try{
    const res=calculate(d);
    progress();
    protect(!doc.demo||dirty(),()=>commit(d,res));
  }catch(e){progress(e.code,true)}
}
$('sample').onclick=()=>replace(sample);
$('open').onclick=()=>$('file').click();
$('skip').onclick=()=>$(editing?'draft':selected>=0?'raw':'feed').focus();
$('toggle').onclick=()=>$('toggle').setAttribute('aria-expanded',$('toggle').getAttribute('aria-expanded')!=='true');
$('file').onchange=async()=>{
  const file=$('file').files[0];$('file').value='';
  if(!file)return;
  if(file.size>1048576) return progress('fileError',true);
  progress('fileRead');
  try{
    const raw=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer());
    replace({raw,name:file.name,format:/\.json$/i.test(file.name)?'sections':'markdown'});
  }catch{progress('fileError',true)}
};
function recalc(){
  clearTimeout(timer);
  $('verified').hidden=true;$('export').disabled=true;progress('busy');
  timer=setTimeout(()=>{
    try{
      const res=calculate(doc);
      if(editing){result=res;active=-1;render();mode(true);$('verified').hidden=false;progress()}
      else commit(doc,res);
    }catch(e){progress(e.code,true)}
  },150);
}
for(const id of ['limit','unit','overlap']){
  $(id).oninput=recalc;
  $(id).onkeydown=e=>{if(e.key==='Enter') recalc()};
}
$('export').onclick=()=>{
  const data=result.passages.map(p=>JSON.stringify(p)+'\n');
  const href=URL.createObjectURL(new Blob(data,{type:'application/x-ndjson;charset=utf-8'}));
  const link=node('a');link.href=href;link.download='passages.jsonl';link.click();
  setTimeout(()=>URL.revokeObjectURL(href),30000);progress('saved');
};
translate();commit(sample,calculate(sample));
})();
