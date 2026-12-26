'use strict';
const messages={
  open:['Open snapshot','打开快照'],help:['Guide','使用指南'],close:['Close guide','关闭指南'],
  skip:['Skip to symbol search','跳至符号搜索'], search:['Search symbols, qualified names or files','查找符号、限定名或文件'],
  tree:['Files','文件'],outline:['Symbols','符号'],details:['Definition','定义详情'],
  sample:['Load sample','加载示例'],sampleTag:['Sample','示例'],snapshot:['Snapshot','快照'],
  download:['Save sample JSON','保存示例 JSON'], local:['Local only · No uploads','仅在本机处理 · 不上传'],
  all:['All files','所有文件'],kinds:['All kinds','所有类型'],kind:['Kind','类型'],symbol:['Symbol','符号'],
  lines:['Line','行号'],collapse:['Collapse folders','折叠目录'],expand:['Expand folders','展开目录'],
  reset:['Clear filters','清除筛选'],find:['Search','搜索'],move:['Navigate','切换符号'],clear:['Clear search','清空搜索'],
  static:['Static index · Re-export after edits','静态索引 · 修改源码后请重新导出'],
  recent:['Exported','导出于'],old:['May be outdated · Exported','可能已过时 · 导出于'],
  future:['Check the export time','请核对导出时间'],unknown:['Export time unknown','导出时间未知'],
  loading:['Reading snapshot…','正在读取快照…'],
  error:['Could not open this snapshot. Choose a valid UTF-8 LSP JSON file up to 8 MiB. Your previous view is unchanged.',
    '无法打开快照。请选择不超过 8 MiB 的有效 UTF-8 LSP JSON 文件。已保留原视图。'],
  empty:['No symbols in this snapshot','快照中没有符号'],none:['No matching symbols','没有匹配的符号'],
  hint:['Open another snapshot or try the sample.','请打开其他快照或加载示例。'],
  select:['Select a symbol to inspect its definition.','请选择符号查看定义。'],
  qualified:['Qualified name','限定名'],copy:['Copy reference','复制引用'],copied:['Reference copied','引用已复制'],
  manual:['Select this reference and press Ctrl+C or ⌘C.','请选择引用并按 Ctrl+C 或 ⌘C。'],
  position:['Position in file','文件内位置'],span:['Definition span','定义行范围'],
  one:['Reference · 1-based','引用 · 从 1 开始'],zero:['LSP coordinates · 0-based','LSP 坐标 · 从 0 开始'],
  range:['Full range','完整范围'],selection:['Selection','选区'],location:['Location','位置'],
  flat:['Flat record · Container is a label only','扁平记录 · 容器名仅作标签'],
  parent:['Parent','父级'],children:['Children','子级'],same:['Same name','同名符号'],more:['Show more','显示更多'],
  how:['Find a definition','查找定义'],howText:[
    'Select a file or search across all files. Filter by kind, then pick a symbol. The copy button uses file:line:column starting at 1. LSP ranges use UTF-16 positions starting at 0 and exclude the end. The ruler spans the indexed lines only.',
    '点选文件，或在所有文件中搜索。按类型筛选后点选符号。复制的引用为 文件:行:列，从 1 开始。LSP 行列从 0 开始，列按 UTF-16 计，范围不含终点。位置尺只覆盖索引记录到的行。'],
  get:['Open your own snapshot','打开自己的快照'],getText:[
    'Install the optional VSIX manually in VS Code. Run LXSymbolCairn: Export Symbol Snapshot, select saved files, review names and save a new JSON file. Open it here. Raw DocumentSymbol and SymbolInformation arrays also work. Bare document arrays use the label “document”. File URIs get aliases. Try saving the sample to see the file format.',
    '可在 VS Code 手动安装 VSIX，运行 LXSymbolCairn: Export Symbol Snapshot，选择已保存的文件。预览后另存为新的 JSON 文件，再用本页打开。也可使用原始 DocumentSymbol 或 SymbolInformation 数组。无文件名的文档数组标为 document，文件 URI 会改用别名。保存示例可查看文件格式。'],
  client:['Query from a local MCP client','通过本地 MCP 客户端查询'],clientText:[
    'Extract the adapter ZIP. In a trusted stdio client, use Node.js 20+ and replace the two filenames below with local paths. The page does not start a service.',
    '解压适配器 ZIP。在可信的 stdio 客户端中使用 Node.js 20 或更高版本，将下方两个文件名替换为本地路径。网页不会启动服务。'],
  scope:['Review file and symbol names before sharing. Re-export and restart the adapter after editing. A warning appears after 24 hours. Source changes are not monitored.',
    '共享前请检查文件名和符号名。修改后请重新导出并重启适配器。导出超过 24 小时会提示，程序不监控源文件变化。']
};
const cnKinds='文件 模块 命名空间 包 类 方法 属性 字段 构造函数 枚举 接口 函数 变量 常量 字符串 数字 布尔值 数组 对象 键 空值 枚举成员 结构体 事件 运算符 类型参数'.split(' ');
const paths={
  search:'M10 3a7 7 0 1 0 .01 14A7 7 0 0 0 10 3M15 15l6 6',
  help:'M12 2a10 10 0 1 0 .01 20A10 10 0 0 0 12 2M9 9a3 3 0 1 1 4 2.83q-1 .4-1 2M12 17h.01',
  open:'M3 19V5a1 1 0 0 1 1-1h5l3 3h7a1 1 0 0 1 1 1v1M3 19l3-8h16l-3 8Z',
  folder:'M2.5 18V6q0-2 2-2H10l2.5 3h7q2 0 2 2v9q0 2-2 2h-15q-2 0-2-2Z',
  file:'M5 3h9l5 5v13H5ZM14 3v6h5M9 13h6m-6 4h5',
  stack:'M3 7l9-5 9 5-9 5ZM3 12l9 5 9-5M3 17l9 5 9-5',
  tree:'M5 3h5v5H5ZM14 11h5v4h-5Zm0 7h5v4h-5ZM7 8v12h7M7 13h7',
  target:'M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M2 12h5m10 0h5M12 2v5m0 10v5M11 12h2',
  shield:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5ZM8 12l3 3 5-6',
  download:'M12 3v11m-5-5 5 5 5-5M4 15v5h16v-5',undo:'M4 4v6h6M4 10a8 8 0 1 1 1 7',
  fold:'M5 9h11v11H5ZM8 5h12v11M8 14.5h5',x:'M6 6l12 12M18 6 6 18',
  down:'M6 9l6 6 6-6',right:'M9 6l6 6-6 6',copy:'M9 9h11v12H9ZM15 6V3H4v12h2',
  clock:'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 7v5l4 2',
  cube:'M3 7l9-5 9 5v10l-9 5-9-5ZM3 7l9 5 9-5M12 12v10',
  func:'M15 4q-5-1-6 5l-2 8q-.5 4-5 3M5 11h9M15 14l6 6m0-6-6 6',
  prop:'M12 2l9 10-9 10-9-10ZM9 12l3-3 3 3-3 3Z',
  variable:'M4 5h3l4 14h2l5-14h3',braces:'M9 4H6v6l-3 2 3 2v6h3m6-16h3v6l3 2-3 2v6h-3',
  check:'M4 12l5 5L20 6'
};
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=key=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[key]+'"/></svg>';
const pref='LXSymbolCairn.lang';
let zh=false;
try {zh=localStorage.getItem(pref)==='zh-CN';} catch {}
const t=k=>messages[k][+zh];
const kindName=k=>(zh?cnKinds:SymbolIndex.kinds)[k-1];
const mark=k=>{
  const key=({5:'cube',6:'func',7:'prop',8:'prop',9:'cube',11:'braces',12:'func',13:'variable',14:'variable'})[k]||'braces';
  return '<span class="mark '+key+' k'+k+'">'+icon(key)+'</span>';
};
const attrs=label=>' title="'+esc(label)+'" aria-label="'+esc(label)+'"';
const vars={index:null,sample:false,title:'',file:'',kind:0,current:0,cap:150,folded:new Set(),dirs:new Set(),hidden:new Set()};
let shown=[], fileList=[], serial=0;
const get=id=>vars.index.rows[id-1];
const keys=['tree','results','detail'];
function setLanguage(value,save=false) {
  zh=value;
  if(save)try{localStorage.setItem(pref,zh?'zh-CN':'en');}catch{}
  document.documentElement.lang=zh?'zh-CN':'en';
  document.title='LXSymbolCairn · '+(zh?'编辑器符号索引桥':'Symbol explorer');
  document.querySelectorAll('[data-i]').forEach(e=>e.textContent=t(e.dataset.i));
  $('en').setAttribute('aria-pressed',!zh);
  $('zh').setAttribute('aria-pressed',zh);
  $('search').placeholder=t('search');
  for(const id of ['close','kind','search','reset']){
    $(id).title=t(id);
    $(id).setAttribute('aria-label',t(id));
  }
  if(!vars.index) return;
  const scroll=keys.map(k=>$(k).scrollTop);
  if(!$('error').hidden)$('error').textContent=t('error');
  if($('open').disabled)$('open').lastElementChild.textContent=t('loading');
  $('toast').textContent='';
  render();
  keys.forEach((k,i)=>$(k).scrollTop=scroll[i]);
}
function loadIndex(index,sample,title) {
  Object.assign(vars,{index,sample,title,file:'',kind:0,current:sample?5:0,cap:150});
  vars.folded.clear();vars.dirs.clear();vars.hidden.clear();
  $('error').hidden=true;
  $('search').value='';
  $('toast').textContent='';
  const root=new Map();
  for(const [i,f] of index.files.entries()){
    const parts=f.path.split('/');
    let current=root, prefix='';
    for(const name of parts.slice(0,-1)){
      prefix+=name+'/';
      if(!current.has(prefix))current.set(prefix,{name,prefix,children:new Map()});
      vars.dirs.add(prefix);
      current=current.get(prefix).children;
    }
    current.set(f.path,{name:parts.at(-1),i});
  }
  fileList=[];
  function walk(items,depth) {
    for(const e of items.values()){
      fileList.push({...e,depth});
      if(e.children)walk(e.children,depth+1);
    }
  }
  walk(root,0);
  render();
  keys.forEach(k=>$(k).scrollTop=0);
}
function summary(){
  $('name').textContent=vars.title;
  $('tag').textContent=t(vars.sample?'sampleTag':'snapshot');
  $('sample').hidden=vars.sample;
  $('download').hidden=!vars.sample;
  const {files,rows,generatedAt}=vars.index;
  $('stats').textContent=zh?files.length+' 个文件  /  '+rows.length+' 个符号':
    files.length+' file'+(files.length===1?'':'s')+'  /  '+rows.length+' symbol'+(rows.length===1?'':'s');
  const key=SymbolIndex.freshness(vars.index);
  $('age').className=key;
  $('age').hidden=vars.sample;
  $('age').innerHTML=icon('clock')+t(key)+(generatedAt?' '+new Date(generatedAt).toISOString().slice(0,16).replace('T',' ')+' UTC':'');
}
function renderTree(){
  const {files}=vars.index, closed=vars.folded.size>0;
  $('fold').disabled=!vars.dirs.size;
  $('fold').title=t(closed?'expand':'collapse');
  $('fold').setAttribute('aria-label',$('fold').title);
  let out='<button data-all aria-pressed="'+(!vars.file)+'">'+icon('stack')+t('all')+'<small>'+vars.index.rows.length+'</small></button>';
  let skip=Infinity;
  for(const [j,e] of fileList.entries()){
    if(e.depth>skip)continue;
    skip=Infinity;
    const depth=' style="--level:'+Math.min(e.depth,6)+'"';
    if(e.children){
      const folded=vars.folded.has(e.prefix);
      if(folded)skip=e.depth;
      out+='<button class="dir" data-dir="'+j+'" aria-expanded="'+!folded+'"'+depth+'>'+
        icon(folded?'right':'down')+icon('folder')+'<span>'+esc(e.name)+'</span></button>';
    }else{
      const f=files[e.i],ts=f.path.endsWith('.ts');
      out+='<button class="file" data-file="'+e.i+'" aria-pressed="'+(vars.file===f.path)+'"'+depth+attrs(f.path)+
        '>'+(ts?'<b aria-hidden="true">TS</b>':icon('file'))+'<span>'+esc(e.name)+'</span><small>'+f.count+'</small></button>';
    }
  }
  $('tree').innerHTML=out;
}
function render(){
  summary();renderTree();
  const kinds=[...new Set(vars.index.rows.filter(r=>!vars.file||r.file===vars.file).map(r=>r.kind))].sort((a,b)=>a-b);
  if(!kinds.includes(vars.kind))vars.kind=0;
  $('kind').innerHTML='<option value="0">'+t('kinds')+'</option>'+kinds.map(k=>'<option value="'+k+'">'+kindName(k)+'</option>').join('');
  $('kind').value=vars.kind;
  results();
}
function results(){
  const query=$('search').value.trim(), filtered=!!(vars.kind||query);
  const matches=vars.index.rows.filter(r=>(!vars.file || r.file===vars.file) && (!vars.kind || r.kind===vars.kind)
    && (!query || SymbolIndex.match(r,query)));
  shown=[];
  let skip=Infinity;
  for(const r of matches){
    if(!filtered && r.depth>skip)continue;
    skip=!filtered && vars.hidden.has(r.id)?r.depth:Infinity;
    shown.push(r);
  }
  if(!shown.some(r=>r.id===vars.current))vars.current=shown[0]?.id||0;
  $('count').textContent=matches.length;
  $('reset').disabled=!(filtered||vars.file||vars.hidden.size);
  let out='',last=null;
  for(const r of shown.slice(0,vars.cap)){
    if(r.file!==last){
      out+='<div class="group">'+icon('file')+'<span>'+esc(r.file)+'</span></div>';
      last=r.file;
    }
    const canFold=!filtered && r.children.length;
    const symbol=filtered?r.qualified:r.name;
    const num=r.selectionRange.start.line+1;
    out+='<div class="row" style="--depth:'+Math.min(filtered?0:r.depth,5)+'">'+
      (canFold?'<button class="branch" data-branch="'+r.id+'" aria-expanded="'+!vars.hidden.has(r.id)+'"'+attrs(r.name)+'>'+
        icon(vars.hidden.has(r.id)?'right':'down')+'</button>':'')+
      '<button class="sym" data-id="'+r.id+'" aria-pressed="'+(vars.current===r.id)+'" title="'+esc(r.qualified+' · '+r.ref)+'">'+
      '<span class="token">'+mark(r.kind)+'<span>'+esc(symbol)+'</span></span><span class="type">'+kindName(r.kind)+
      '</span><span class="ln">'+num+'</span></button></div>';
  }
  if(vars.cap<shown.length)out+='<button id="more">'+t('more')+'</button>';
  const empty=!vars.index.rows.length;
  $('results').innerHTML=out||'<div id="empty">'+icon('search')+'<strong>'+t(empty?'empty':'none')+'</strong>'+
    (empty?t('hint'):'<button data-clear>'+t('reset')+'</button>')+'</div>';
  detail();
}
function ruler(row){
  const lastLine=r=>Math.max(r.range.start.line+1,r.range.end.line+(r.range.end.character>0?1:0));
  const lines=vars.index.rows.filter(r=>r.file===row.file).reduce((n,r)=>Math.max(n,lastLine(r)),1);
  const a=row.range.start.line,b=lastLine(row);
  const ticks=Array.from({length:41},(_,i)=>'<i class="'+(i%5?'tick':'major')+'"></i>').join('');
  return '<div class="ruler"><div><span>'+t('position')+'</span><strong>L'+(a+1)+(b>a+1?' – '+b:'')+'</strong></div>'+
    '<div class="ticks" aria-hidden="true">'+ticks+'</div><div class="track"><span style="left:'+(100*a/lines)+
    '%;width:'+(100*(b-a)/lines)+'%"></span></div><div class="ends"><span>1</span><span>'+lines+'</span></div></div>';
}
function detail(){
  const row=get(vars.current);
  $('number').textContent=row?'#'+String(row.id).padStart(3,'0'):'';
  if(!row){$('detail').innerHTML='<p class="muted">'+t('select')+'</p>';return;}
  const pair=r=>r.start.line+':'+r.start.character+' → '+r.end.line+':'+r.end.character;
  const others=vars.index.rows.filter(r=>r.name===row.name && r.id!==row.id);
  const related=(key,rows)=>!rows.length?'':'<div class="related"><h3>'+t(key)+
    (rows.length>1?' · '+rows.length:'')+'</h3>'+rows.slice(0,16).map(r=>
    '<button data-goto="'+r.id+'">'+mark(r.kind)+'<span>'+esc(r.qualified)+
    (key==='same'?'<small>'+esc(r.ref)+'</small>':'')+'</span>'+icon('right')+'</button>').join('')+
    (rows.length>16?'<button data-related="'+key+'">'+t('more')+'</button>':'')+'</div>';
  $('detail').innerHTML='<div class="identifier">'+mark(row.kind)+'<div><strong>'+esc(row.name)+'</strong>'+
    '<span>'+kindName(row.kind)+'</span></div></div>'+
    '<h3>'+t('qualified')+'</h3><code>'+esc(row.qualified)+'</code>'+
    '<h3>'+t('one')+'</h3><code id="reference">'+esc(row.ref)+'</code>'+
    '<button id="copy">'+icon('copy')+t('copy')+'</button><div id="manual" hidden>'+t('manual')+'</div>'+
    ruler(row)+'<div class="coords"><h3>'+t('zero')+'</h3>'+
    '<div><span>'+t(row.flat?'location':'range')+'</span><code>'+pair(row.range)+'</code></div>'+
    (row.flat?'<p>'+t('flat')+'</p>':'<div><span>'+t('selection')+'</span><code>'+pair(row.selectionRange)+'</code></div>')+
    '</div>'+related('parent',row.parent?[get(row.parent)]:[])+related('children',row.children.map(get))+related('same',others);
  $('detail').scrollTop=0;
}
function select(id,focus=false) {
  vars.current=id;
  const i=shown.findIndex(r=>r.id===id);
  if(i>=vars.cap){vars.cap=i+1;results();}
  const button=document.querySelector('.sym[data-id="'+id+'"]');
  if(!button)return;
  document.querySelector('.sym[aria-pressed="true"]')?.setAttribute('aria-pressed',false);
  button.setAttribute('aria-pressed',true);
  detail();
  if(focus)button.focus({preventScroll:true});
  button.scrollIntoView({block:'nearest'});
}
function reset(file='',id=0){
  Object.assign(vars,{file,current:id,kind:0,cap:150});
  vars.hidden.clear();
  $('search').value='';
  render();
  $('results').scrollTop=0;
}
function toggle(set,key){if(set.has(key))set.delete(key);else set.add(key);}
let toastTimer;
async function copy(){
  const ref=$('reference');
  try{
    await navigator.clipboard.writeText(ref.textContent);
    $('toast').textContent=t('copied');
    clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>$('toast').textContent='',1500);
  }catch{
    if(!ref.isConnected)return;
    $('manual').hidden=false;
    const range=document.createRange();
    range.selectNodeContents(ref);
    const selection=window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  }
}
document.querySelectorAll('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon));
$('en').onclick=()=>setLanguage(false,true);
$('zh').onclick=()=>setLanguage(true,true);
$('help').onclick=()=>$('guide').closest('dialog').showModal();
$('close').onclick=()=>$('guide').closest('dialog').close();
$('open').onclick=()=>$('input').click();
$('sample').onclick=()=>{serial++;loadIndex(SymbolIndex.parse(sampleSnapshot()),true,'Orbit Kit');};
$('download').onclick=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(sampleSnapshot(),null,2)],{type:'application/json'}));
  a.download='orbit-kit.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),3000);
};
$('input').onchange=async()=>{
  const file=$('input').files[0];if(!file)return;
  const token=++serial;
  $('input').value='';
  $('open').disabled=true;
  $('open').lastElementChild.textContent=t('loading');
  $('error').hidden=true;
  try{
    if(file.size>SymbolIndex.maxBytes)throw Error();
    const data=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    const index=SymbolIndex.parse(JSON.parse(data));
    if(token===serial)loadIndex(index,false,file.name);
  }catch{
    if(token===serial){$('error').hidden=false;$('error').textContent=t('error');}
  }finally{
    $('open').disabled=false;
    $('open').lastElementChild.textContent=t('open');
  }
};
$('fold').onclick=()=>{
  vars.folded=vars.folded.size?new Set():new Set(vars.dirs);
  renderTree();
};
$('tree').onclick=e=>{
  const button=e.target.closest('button');if(!button)return;
  const {dir,file}=button.dataset;
  if(dir!==undefined){
    toggle(vars.folded,fileList[dir].prefix);renderTree();
    document.querySelector('[data-dir="'+dir+'"]').focus({preventScroll:true});
  }else{
    reset(file!==undefined?vars.index.files[file].path:'');
    $('tree').querySelector('[aria-pressed="true"]').focus({preventScroll:true});
  }
};
$('results').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  const {id,branch}=b.dataset;
  if(id)select(+id);
  else if(branch){
    toggle(vars.hidden,+branch);results();
    document.querySelector('[data-branch="'+branch+'"]').focus({preventScroll:true});
  } else if(b.id==='more'){vars.cap+=150;results();}
  else if(b.hasAttribute('data-clear')){reset();$('search').focus();}
};
$('detail').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.id==='copy'){copy();return;}
  const id=+b.dataset.goto;
  if(id){reset(get(id).file,id);select(id,true);}
  if(b.dataset.related){
    const row=get(vars.current);
    reset();
    $('search').value=b.dataset.related==='same'?row.name:row.qualified+'.';
    results();
  }
};
$('reset').onclick=()=>{reset();$('search').focus();};
function filter(){
  vars.cap=150;vars.current=0;vars.kind=+$('kind').value;
  results();$('results').scrollTop=0;
}
$('kind').onchange=filter;
$('search').oninput=filter;
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing||document.querySelector('dialog[open]'))return;
  if(e.key==='/' && e.target!==$('search')){e.preventDefault();$('search').focus();return;}
  if(e.key==='Escape' && $('search').value){$('search').value='';filter();$('search').focus();return;}
  if(e.target!==$('search') && !e.target.closest('.sym'))return;
  if(e.target===$('search') && e.key==='Enter' && vars.current){e.preventDefault();select(vars.current,true);}
  if(!shown.length || !['ArrowUp','ArrowDown'].includes(e.key))return;
  e.preventDefault();
  const i=shown.findIndex(r=>r.id===+(e.target.dataset.id||vars.current));
  const next=Math.max(0,Math.min(shown.length-1,i+(e.key==='ArrowUp'?-1:1)));
  select(shown[next].id,e.target!==$('search'));
});
setLanguage(zh);
loadIndex(SymbolIndex.parse(sampleSnapshot()),true,'Orbit Kit');
setInterval(summary,60000);
