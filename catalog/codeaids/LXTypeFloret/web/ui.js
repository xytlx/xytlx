'use strict';
const $=id=>document.getElementById(id);
const icons={
  arrow:'M3 12h17m-7-7 7 7-7 7',
  shield:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5z M8 12l3 3 5-6',
  help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 4 3c-1 .3-1 1-1 2m0 3h.01',
  enter:'M20 5v10H4m5-5-5 5 5 5',
  copy:'M8 8h12v13H8z M16 5V3H4v14h1',
  braces:'M9 3Q6 3 6 6v3q0 3-3 3 3 0 3 3v3q0 3 3 3M15 3q3 0 3 3v3q0 3 3 3-3 0-3 3v3q0 3-3 3',
  sample:'M12 21v-6q0-8-9-8 0 8 9 8M12 13Q12 3 21 3q0 10-9 10',
  open:'M3 19V5h7l2 3h8v3M3 19l3-8h16l-3 8H3',
  align:'M4 5h16M8 10h10M8 15h12M4 20h12',
  trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7',
  tree:'M3 3h6v5H3z M14 9h7v5h-7z M14 17h7v5h-7z M6 8v11h8m-8-8h8',
  pointer:'M5 3l15 10-7 1-3 7z',
  code:'m7 6-6 6 6 6m10-12 6 6-6 6M14 3l-4 18',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v6m0-10h.01',
  array:'M9 4H5v16h4M15 4h4v16h-4',
  flower:'M12 9C6-1 18-1 12 9C20 1 26 14 15 12C25 16 15 25 12 15C9 25-1 16 9 12C-2 14 4 1 12 9ZM12 10a2 2 0 1 0 0 4 2 2 0 1 0 0-4',
  ok:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6'
};
function draw(node,name){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  path.setAttribute('d',icons[name]);svg.append(path);node.append(svg);
}
function icon(name){const i=document.createElement('i');draw(i,name);return i}
document.querySelectorAll('[data-icon]').forEach(node=>draw(node,node.dataset.icon));
const messages={
  title:['JSON to TypeScript','从配置生成精确类型'],language:['Language','语言'],help:['Quick guide','使用指南'],
  local:['Offline','离线运行'],compare:['Compare types','对照类型'],path:['Selected path','选中路径'],apply:['Apply path','应用路径'],
  broad:['Broad type','宽泛类型'],literal:['Literal type','精确类型'],copyUnion:['Copy type','复制类型'],
  input:['JSON input','JSON 输入'],sample:['Sample','示例'],open:['Open JSON','打开 JSON'],
  format:['Format','格式化'],clear:['Clear input','清空输入'],fields:['Field paths','字段路径'],select:['Select a path to inspect','选择路径查看取值'],
  precision:['Declaration style','声明精度'],exact:['Exact','精确'],wide:['Broad','宽泛'],name:['Type name','类型名'],
  strategy:['Array strategy','数组策略'],tuple:['Tuple','元组'],array:['Array','数组'],copy:['Copy','复制'],save:['Save .d.ts','保存 .d.ts'],
  start:['Replace the sample with strict JSON or open a UTF-8 file. Pick a field to highlight its observed literals. Copy type copies the selected alias. Save .d.ts exports the displayed declaration and selected alias.','粘贴严格 JSON 替换示例，也可以打开 UTF-8 文件。选择字段后会高亮实际出现的值。“复制类型”只复制所选类型别名。保存 .d.ts 会同时导出当前显示的声明与所选别名。'],
  syntax:['Press Enter to apply a path. Use $ for the root, $.agents[*].mode for all modes, [0] for one index and $["a.b"] for a key with a dot. Missing fields add no value. Empty matches on an empty array yield never.','输入路径后按回车。$ 表示根，$.agents[*].mode 取所有模式，[0] 取首项，$["a.b"] 取带点的键。缺失字段不加入取值。空数组的通配结果为 never。'],
  strategies:['Tuple keeps each position. Array merges fields and may allow new combinations. Broad replaces literals with primitive types. Names start with A–Z. Config changes require a new export.','元组保留每个位置。数组合并字段，可能允许新的组合。宽泛模式用基础类型替代字面量。类型名用大写英文字母开头。配置变化后需要重新导出。'],
  privacy:['Only the language preference is saved. Keep secrets out of shared types. Limits apply to depth (40), values (10,000) and text (262,144 UTF-16 units).','仅保存语言偏好。分享前请检查类型中是否含有秘密信息。最多嵌套 40 层、10,000 个值，文本限 262,144 个 UTF-16 码元。'],
  close:['Close','关闭'],warning:['Replace your input?','替换当前输入？'],loss:['The current JSON is only in this tab. Replacing it will discard your edits.','当前 JSON 仅保留在此页面中。继续将丢弃当前编辑内容。'],
  cancel:['Cancel','取消'],replace:['Continue','继续'],manual:['Press Ctrl+C or ⌘C to copy','请按 Ctrl+C 或 ⌘C 复制'],
  empty:['Paste JSON here or open a file.','在此粘贴 JSON 或打开文件。'],pending:['Checking JSON…','正在检查 JSON…'],loading:['Reading file…','正在读取文件…'],
  valid:['Valid JSON','JSON 有效'],edited:['Edited JSON','已编辑的 JSON'],sampleLabel:['Sample · agents.json','示例 · agents.json'],noInput:['No input','暂无输入'],
  copied:['Copied to clipboard','已复制到剪贴板'],saved:['Download requested','已请求下载'],badFile:['Choose a readable UTF-8 file up to 1 MiB. Your input was kept.','请选择 1 MiB 以内可读取的 UTF-8 文件。原输入已保留。'],
  lines:['{n} lines','{n} 行'],matches:['{n} matched values','匹配 {n} 个值'],one:['1 matched value','匹配 1 个值'],locate:['Go to error','定位错误'],
  root:['Root','根节点'],tupleHint:['Readonly tuples keep the order and exact length of each array.','只读元组保留每个数组的顺序和确切长度。'],
  arrayHint:['Merged arrays mark missing fields with ? and may allow new combinations.','合并数组用 ? 标记缺失字段，可能允许新的字段组合。'],
  optional:['Optional field','可选字段'],more:['Show more paths','显示更多路径'],wait:['Results appear here when the input is valid.','输入有效后将在这里显示结果。'],
  reset:['Path no longer present. Showing the root.','原路径已不存在，已显示根节点。'],long:['Long paths over 2,048 characters cannot be selected.','超过 2,048 个字符的路径无法选择。'],
  editedSuffix:[' · edited',' · 已编辑']
};
const sample=JSON.stringify({
  project:'Orchid',
  agents:[
    {id:'scout',mode:'read',limit:4},
    {id:'scribe',mode:'write',limit:8},
    {id:'critic',mode:'review'}
  ],
  enabled:true,
  fallback:null
},null,2);
const source=$('source'), selector=$('selector'), key='LXTypeFloret.lang';
let language='en',mode='tuple',wide=false,origin='sample',fileName='',data,paths=[],limit=250;
let current='$.agents[*].mode',result,problem,timer,toastTimer,revision=0,dirty=false;
try{if(localStorage.getItem(key)==='zh-CN')language='zh-CN'}catch{}
const t=(id,n)=>messages[id][language==='en'?0:1].replace('{n}',n);
const set=(id,value)=>{$(id).textContent=value};
const press=(id,state)=>$(id).setAttribute('aria-pressed',String(state));
function toast(id){
  clearTimeout(toastTimer);set('notice',t(id));
  toastTimer=setTimeout(()=>set('notice',''),4000);
}
function labels(){
  document.documentElement.lang=language;
  document.title='LXTypeFloret · '+t('title');
  document.querySelectorAll('[data-t]').forEach(n=>n.textContent=t(n.dataset.t));
  document.querySelectorAll('[data-label]').forEach(n=>{
    n.setAttribute('aria-label',t(n.dataset.label));
    if(n.tagName==='BUTTON')n.title=t(n.dataset.label);
  });
  press('en',language==='en');press('zh',language!=='en');
  source.placeholder=t('empty');
  $('tuple').title=t('tupleHint');$('array').title=t('arrayHint');
}
function localize(lang){
  language=lang;
  try{localStorage.setItem(key,lang)}catch{}
  const scroll=['branches','code','literal','summary'].map(id=>[$(id),$(id).scrollTop,$(id).scrollLeft]);
  set('notice','');labels();
  if(document.body.dataset.state==='pending') status('pending');
  else if(document.body.dataset.state==='loading') status('loading');
  else if(problem) status('error',problem);
  else if(result) display();
  else status('empty');
  tree();
  for(const [el,y,x] of scroll){el.scrollTop=y;el.scrollLeft=x}
}
function details(){
  press('tuple',mode==='tuple');press('array',mode==='array');press('wide',wide);press('exact',!wide);
  set('explain',t(mode==='tuple'?'tupleHint':'arrayHint'));
  const label=origin==='sample'?t('sampleLabel'):fileName?fileName+(origin==='edited'?t('editedSuffix'):''):t(source.value?'edited':'noInput');
  set('origin',label);$('origin').title=label;
}
function status(state,error){
  problem=error;document.body.dataset.state=state;details();
  const ready=state==='ready';
  for(const id of ['copy','copyUnion','save'])$(id).disabled=!ready;
  $('format').disabled=data===undefined;
  $('clear').disabled=!source.value;
  const row=$('feedback');
  row.className=ready?'good':error?'bad':'';
  row.textContent=error?explain(error,language):t(ready?'valid':state);
  if(ready)row.prepend(icon('ok'));
  const invalid=error && !['name','path'].includes(error.code);
  $('locate').hidden=!(invalid && error.code!=='limit');
  source.setAttribute('aria-invalid',String(!!invalid));
  for(const [id,code] of [['selector','path'],['name','name']])$(id).setAttribute('aria-invalid',String(error?.code===code));
  if(!ready){
    result=null;
    for(const id of ['literal','summary','lines','matches'])set(id,'');
    set('code',t('wait'));
    paint();
  }
}
function tree(){
  const holder=$('branches');
  const children=document.createDocumentFragment();
  const stop=Math.min(paths.length,limit);
  for(let i=0;i<stop;i++){
    const row=paths[i],b=document.createElement('button'),label=document.createElement('span');
    b.type='button';b.className='branch'+(i===0?' root':'');b.dataset.path=row.path;b.dataset.group=row.group;
    b.title=row.path+(row.optional?' · '+t('optional'):'');
    b.setAttribute('aria-pressed',String(row.path===current));b.setAttribute('aria-label',b.title);
    b.style.setProperty('--level',Math.min(5,row.depth));
    label.className='label';label.textContent=(i===0?t('root'):row.label)+(row.optional?'?':'');
    const badge=document.createElement('small');badge.textContent=row.count>1?'× '+row.count:'';
    const glyph=row.group==='object'?'braces':row.group==='array'?'array':row.path===current?'flower':'sample';
    b.append(icon(glyph),label,badge);
    b.onclick=()=>{selector.value=row.path;apply();};
    children.append(b);
  }
  if(stop<paths.length){
    const more=document.createElement('button');more.textContent=t('more');
    more.onclick=()=>{limit+=250;tree();holder.children[stop].focus()};
    children.append(more);
  }
  holder.replaceChildren(children);set('total',String(paths.length));
}
const tokens=/"(?:[^"\\\r\n]|\\[^\r\n])*"|[A-Za-z_$][\w$]*|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
function color(el,text,highlights,ts){
  // Syntax accents are built from text nodes, never from user-supplied markup.
  if(text.length>60000){el.textContent=text;return}
  const nodes=document.createDocumentFragment();
  let end=0;
  for(const m of text.matchAll(tokens)){
    if(m.index>end)nodes.append(text.slice(end,m.index));
    const word=m[0];end=m.index+word.length;
    const isKey=/^[ \t]*\??:/.test(text.slice(end,end+100));
    const kind=isKey?'key':word.startsWith('"')?'str':/^[-\d]/.test(word)?'num':/^(true|false|null|readonly|export|type|ReadonlyArray|never|string|number|boolean)$/.test(word)?'kw':'';
    if(!isKey && highlights.has(word)){
      const mark=document.createElement('mark');mark.textContent=word;nodes.append(mark);
    }else if(kind){
      const s=document.createElement('span');s.className=kind;s.textContent=word;nodes.append(s);
    }else nodes.append(word);
  }
  nodes.append(text.slice(end)+(ts?'':'\n'));
  el.replaceChildren(nodes);
}
function scrollPaper(){
  $('mirror').scrollTop=source.scrollTop;$('mirror').scrollLeft=source.scrollLeft;
  $('gutter').scrollTop=source.scrollTop;
}
function paint(values=new Set()){
  color($('mirror'),source.value,values,false);
  const n=source.value.split('\n').length;
  set('gutter',Array.from({length:Math.min(n,20000)},(_,i)=>i+1).join('\n'));scrollPaper();
}
function display(){
  status('ready');
  const snippet=wide?result.broad:result.root;
  set('literal',result.literal);set('summary',result.wide);
  set('matches',t(result.count===1?'one':'matches',result.count));set('lines',t('lines',snippet.split('\n').length));
  const selected=Floret.select(data,current);
  const highlights=new Set(selected.filter(v=>v===null||typeof v!=='object').map(v=>JSON.stringify(v)));
  paint(highlights);
  color($('code'),snippet,wide?new Set():highlights,true);
}
function apply(){
  if(data===undefined)return;
  const changed=current!==selector.value;
  current=selector.value;
  try{
    result=Floret.generate({json:source.value,mode,name:$('name').value,path:current});
    display();
  }catch(error){status('error',error)}
  for(const b of document.querySelectorAll('.branch')){
    const active=b.dataset.path===current;
    b.setAttribute('aria-pressed',String(active));
    if(b.dataset.group==='value')b.firstChild.replaceWith(icon(active?'flower':'sample'));
  }
  if(changed){
    const hit=$('code').querySelector('mark');
    if(hit)$('code').scrollTop=Math.max(0,hit.offsetTop-$('code').offsetTop-80);
  }
}
function update(){
  clearTimeout(timer);
  data=undefined;paths=[];limit=250;
  if(!source.value){tree();status('empty');return}
  try{
    data=Floret.parse(source.value);
    paths=Floret.listPaths(data);
    try{Floret.select(data,current)}catch{
      current=paths.find(p=>p.count>1 && p.group==='value')?.path||paths.find(p=>p.group==='value')?.path||'$';
    }
    selector.value=current;tree();apply();
  }catch(error){status('error',error);tree()}
}
function load(value,kind,file=''){
  revision++;origin=kind;dirty=kind!=='sample' && !!value;fileName=file;
  source.value=value;source.scrollTop=source.scrollLeft=$('code').scrollTop=$('branches').scrollTop=0;
  current=kind==='sample'?'$.agents[*].mode':'';
  update();
}
function protect(action){
  if(!dirty || !source.value){action();return}
  const d=$('confirm');d.returnValue='';d.onclose=()=>{if(d.returnValue==='ok')action()};d.showModal();
}
function declaration(){
  return (wide?result.broad:result.root)+(current==='$'?'':'\n\n'+(wide?'export type SelectedValue = '+result.wide+';':result.selected))+'\n';
}
async function copy(text){
  try{await navigator.clipboard.writeText(text);toast('copied')}
  catch{$('copyText').value=text;$('manual').showModal();$('copyText').focus();$('copyText').select()}
}
$('en').onclick=()=>localize('en');$('zh').onclick=()=>localize('zh-CN');
$('help').onclick=()=>$('guide').showModal();$('close').onclick=()=>$('guide').close();
$('cancel').onclick=()=>$('confirm').close();$('replace').onclick=()=>$('confirm').close('ok');
$('done').onclick=()=>$('manual').close();
$('clear').onclick=()=>protect(()=>{load('','edited');source.focus()});
$('sample').onclick=()=>protect(()=>load(sample,'sample'));
$('open').onclick=()=>$('file').click();
$('file').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  if(file.size>1048576){toast('badFile');return}
  const stamp=++revision;
  clearTimeout(timer);data=undefined;paths=[];tree();status('loading');
  let text;
  try{text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer())}
  catch{if(revision===stamp){update();toast('badFile')}return}
  if(revision!==stamp)return;
  update();
  protect(()=>load(text,'file',file.name));
};
source.oninput=()=>{
  revision++;origin='edited';dirty=true;data=undefined;paths=[];tree();status('pending');
  clearTimeout(timer);timer=setTimeout(update,145);
};
source.onscroll=scrollPaper;
$('format').onclick=()=>{
  const formatted=JSON.stringify(data,null,2);
  if(formatted.length>Floret.MAX){set('notice',explain({code:'limit'},language));return}
  source.value=formatted;update();
};
$('locate').onclick=()=>{source.focus();source.setSelectionRange(problem.index,problem.index+1);source.scrollTop=(problem.line-3)*23};
$('name').oninput=apply;
selector.oninput=()=>{if(data!==undefined)status('error',{code:'path'})};
selector.onkeydown=e=>{if(e.key==='Enter')apply()};
$('go').onclick=apply;
for(const id of ['tuple','array'])$(id).onclick=()=>{mode=id;details();apply()};
for(const id of ['wide','exact'])$(id).onclick=()=>{wide=id==='wide';details();apply()};
$('copyUnion').onclick=()=>copy(result.selected);
$('copy').onclick=()=>copy(declaration());
$('save').onclick=()=>{
  const url=URL.createObjectURL(new Blob([declaration()],{type:'text/plain;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download=$('name').value+'.d.ts';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),15000);toast('saved');
};
labels();load(sample,'sample');
