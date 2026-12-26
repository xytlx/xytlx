'use strict';
const $=id=>document.getElementById(id);
const key='LXOutputFjord.language';
let lang='en';
try { if(localStorage.getItem(key)==='zh-CN') lang='zh-CN'; } catch {}
const words={
  open:['Open notebook','打开笔记本'],languages:['Language','界面语言'],help:['How to use','使用说明'],
  export:['Export HTML','导出 HTML'],preview:['Print preview','打印预览'],print:['Print','打印'],back:['Back to editing','返回编辑'],
  visibility:['Cell visibility','单元可见性'],filters:['Filter the list only','仅筛选左侧列表'],reset:['Reset','恢复默认'],
  cells:['Notebook cells','笔记本单元'],report:['Report preview','报告预览'],smaller:['Zoom out','缩小'],larger:['Zoom in','放大'],
  normal:['Reset zoom','恢复原始缩放'],focus:['Expand preview','展开预览'],collapse:['Show cell list','显示单元列表'],
  offline:['Offline · Local only','离线 · 仅在本机处理'],privacy:['Outputs can reveal private data or code. Review them before sharing.','输出可能含有隐私信息或代码，分享前请逐项检查。'],
  close:['Close','关闭'],printNote:['Check page breaks in the print dialog. Turn off browser headers and footers to omit local paths.','请在打印对话框中核对分页，关闭浏览器页眉和页脚可避免打印本地路径。'],
  all:['All cells','全部'],errors:['Errors','报错'],blank:['Blank','空白'],sample:['Sample','示例'],loadSample:['Load sample','载入示例'],
  reload:['Reload the sample and reset selections','重新载入示例并重置选择'],
  confirm:['Replace this draft with the sample? Your file will stay unchanged.','用示例替换当前草稿？原文件不会改变。'],
  code:['Code','代码'],run:['Run #','运行号'],output:['Output','输出'],cell:['Cell','单元'],
  bulk:['Toggle this column for listed cells','切换列表中这一列的可见性'],inspect:['Inspect cell','查看单元'],
  raw:['Raw text','原始文本'],markdown:['Markdown','文稿'],error:['Error','报错'],emptyCell:['Empty cell','空白单元'],
  noResults:['No output','无输出'],text:['Plain text','纯文本'],image:['Image','图片'],notes:['Text','正文'],
  noMatch:['No matching cells. Choose All cells to see the full list.','无匹配项。选择“全部”查看完整列表。'],
  none:['This notebook has no cells. Open another notebook or load the sample.','这个笔记本没有单元。请打开其他文件或载入示例。'],
  noReport:['Nothing selected. Check a box in the cell list to include content.','尚未选择内容。在左侧勾选要保留的内容。'],
  noContent:['No supported content in this cell.','此单元没有可显示的内容。'],
  skipped:['Outputs with omitted formats or invalid images: {n}. See Help for limits.','有 {n} 项输出含跳过的格式或无效图片。限制详见使用说明。'],
  total:['{n} of {m} cells','已选 {n} / {m} 个单元'],loading:['Reading locally…','正在本机读取…'],
  json:['Cannot read UTF-8 JSON. Choose a valid .ipynb file.','无法读取 UTF-8 JSON，请选择有效的 .ipynb 文件。'],
  format:['Invalid notebook structure. Choose an nbformat 4 file.','文件结构不正确，请选择 nbformat 4 笔记本。'],
  size:['File exceeds 16 MiB. Reduce the notebook size and try again.','文件超过 16 MiB，请缩减笔记本后重试。'],
  limit:['Size or count limit exceeded. Reduce the notebook or selection. See Help for limits.','超出大小或数量限制。请精简笔记本或减少勾选项，限制详见使用说明。'],
  io:['Could not read the file. Reopen it or try another notebook.','读取文件失败。请重新打开或换一个笔记本。'],
  resetDone:['Default visibility restored.','已恢复默认可见性。'],opened:['Notebook loaded. Review the selected outputs.','笔记本已载入。请检查勾选的输出。'],
  exported:['HTML download started. Check your browser’s downloads.','已发起 HTML 下载，请查看浏览器的下载列表。'],
  saved:['Language changed for this session. Storage is unavailable.','存储不可用，语言切换只在本次会话生效。'],
  help1:['1. Open a local notebook','1. 打开本机笔记本'],
  tip1:['Choose a UTF-8 .ipynb file in nbformat 4. Opening another file replaces this draft. Your original file stays unchanged. Only your language choice is saved locally.','选择 UTF-8 编码的 nbformat 4 格式 .ipynb 文件。打开其他文件会替换当前草稿，原文件保持不变。本机仅保存语言偏好。'],
  help2:['2. Choose what readers see','2. 选择要展示的内容'],
  tip2:['Select a cell name to inspect it. Check Code, Run # or Output to include that part. Output also controls prose. Column headings toggle the listed cells. Filters only narrow the list. Errors include stderr. Blank cells have no source or substantive output. Reset hides code, run numbers and outputs of error cells.','点击单元名称查看内容。勾选代码、运行号或输出即可保留对应部分，正文也由输出列控制。点击列名可批量切换当前列表。筛选仅影响列表。报错含标准错误流，空白指没有源码和实质输出。恢复默认会隐藏代码、运行号和报错单元的输出。'],
  help3:['3. Review, print or export','3. 预览、打印或导出'],
  tip3:['Only selected content enters the static HTML. A traceback or plot may repeat hidden code or show private information. Review every included result. Print preview shows the continuous draft. Your browser determines pagination.','独立 HTML 仅包含已选内容。回溯信息或图表可能重复隐藏代码或泄露隐私，请逐项检查。打印预览显示连续文稿，实际分页由浏览器决定。'],
  help4:['Supported content and limits','内容与大小限制'],
  tip4:['Text and simple Markdown headings, plain output, PNG and JPEG only. No execution, linked media, HTML formatting, widgets or SVG. One image per output, with plain text as fallback. Oversized or unreadable images are skipped.','仅保留文本、简单的 Markdown 标题、纯文本输出、PNG 和 JPEG。不会运行代码，不加载链接媒体、HTML 排版、组件或 SVG。每条输出优先选一张图片，失败时尝试纯文本。过大或不可读的图片会跳过。'],
  limits:['Input up to 16 MiB, 1,000 cells and 3,000 outputs. Images up to 3 MiB, 4,096 px per side and 8 MP each. Decode budget of 100 images and 20 MP, with 20 MiB of encoded images. HTML up to 24 MiB.','输入最大 16 MiB、1,000 个单元和 3,000 项输出。单图最大 3 MiB、单边 4,096 像素、800 万像素。最多尝试解码 100 张、累计 2,000 万像素，重编码后图片共 20 MiB。HTML 最大 24 MiB。']
};
const t=(id,n,m)=>words[id][lang==='en'?0:1].replace('{n}',n).replace('{m}',m);
const paths={
 folder:'M3 18V5h7l2 3h9v3M3 19l3-8h16l-3 8Z',
 print:'M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6zM17 11.5h1',
 save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.2c-1.5 1-2 1.2-2 2.8M12 17h.01',
 book:'M5 3h15v18H5zM9 3v18M3 7h3M3 12h3M3 17h3M12 8h5',
 page:'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6M9 17h5',
 shield:'M12 2 4 5v6q0 6 8 11 8-5 8-11V5zM8.5 11.5l2.5 2.5 5-5',
 alert:'M12 3 2 21h20zM12 9v5m0 3v.1',
 reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
 focus:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',collapse:'M10 4v6H4m10-6v6h6M4 14h6v6m4 0v-6h6',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',close:'M5 5l14 14M5 19 19 5',back:'M20 12H4m7-7-7 7 7 7',
 code:'M7 7l-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',markdown:'M4 8V5h16v3M12 5v14m-4 0h8',
 raw:'M4 6h16M4 12h16M4 18h10',error:'M12 6v8m0 3v.1M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
 blank:'M4 8V4h4m8 0h4v4m0 8v4h-4m-8 0H4v-4'
};
function icon(name){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  for(const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.85,'stroke-linejoin':'round','stroke-linecap':'round','aria-hidden':'true'}))svg.setAttribute(k,v);
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',paths[name]);svg.append(path);return svg;
}
function make(tag,cls,text){
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text!==undefined)node.textContent=text;
  return node;
}
function label(el,text){el.title=text;el.setAttribute('aria-label',text)}
const columns=['code','run','output'];
let cells=[],filename='',demo=true,filter='all',scale=100,draft,noticeTimer;
const style=$('printStyles').textContent;
function notice(id='',error=false){
  clearTimeout(noticeTimer);
  const el=$('notice');
  el.hidden=!id;el.setAttribute('role',error?'alert':'status');
  el.textContent=id?t(id):'';el.dataset.message=id;
  if(!error && id && id!=='loading')noticeTimer=setTimeout(()=>notice(),4500);
}

async function rasterize(type,bytes,w,h){
  const bitmap=await createImageBitmap(new Blob([bytes],{type}));
  try {
    if(bitmap.width*bitmap.height!==w*h) throw Error('dimensions');
    const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;
    canvas.getContext('2d').drawImage(bitmap,0,0);
    return canvas.toDataURL(type,.96);
  } finally { bitmap.close(); }
}
function describe(c){
  if(c.blank)return t('emptyCell');
  if(c.error)return t('error');
  if(c.kind!=='code'){
    const start=c.source.slice(0,400).trim();
    return start.match(/^#{1,6}[ \t]+(.+)/m)?.[1] || start.split('\n')[0] || t('notes');
  }
  const pic=c.parts.find(p=>p.url);
  if(pic)return (pic.url.startsWith('data:image/png')?'PNG':'JPEG')+' · '+t('image');
  return t(c.parts.length?'text':'noResults');
}
function inspect(c){
  $('cellTitle').textContent=t('cell')+' '+(c.index+1)+' · '+t(c.kind);
  const detail=$('detail');detail.replaceChildren();
  if(c.run!==null)detail.append(make('h3','',t('run')+' '+c.run));
  if(c.source.trim())detail.append(make('h3','',t(c.kind==='code'?'code':'notes')),make('pre','',c.source));
  if(c.parts.length)detail.append(make('h3','',t('output')));
  for(const p of c.parts){
    if(p.url){const img=make('img');img.src=p.url;img.alt=t('image');detail.append(img)}
    else detail.append(make('pre','',p.text));
  }
  if(!detail.childElementCount)detail.append(make('p','',t('noContent')));
  $('inspect').showModal();$('inspect').scrollTop=0;
}
function renderReport(){
  const paper=$('paper');
  try {draft=Fjord.report(cells,lang,style)}
  catch {draft=null}
  const count=draft?.count||0;
  $('counter').textContent=t('total',count,cells.length);
  $('size').textContent=count?'HTML · '+(draft.bytes/1024).toFixed(1)+' KiB':'';
  $('export').disabled=$('preview').disabled=!count;
  $('empty').hidden=!!count;paper.hidden=!count;
  $('empty').textContent=t(!draft?'limit':cells.length?'noReport':'none');
  // The only markup sink receives the escaped, fixed-tag report fragments.
  paper.innerHTML=draft?draft.fragments.join(''):'';
}
function renderRows(){
  const list=Fjord.filter(cells,filter);
  const rows=$('rows'),pos=rows.scrollTop;
  for (const name of ['all','errors','blank']){
    const b=$(name);b.setAttribute('aria-pressed',filter===name);
    b.replaceChildren(t(name),make('span','',Fjord.filter(cells,name).length));
  }
  const head=$('columns');head.replaceChildren(make('span','',t('cell')));
  for(const name of columns){
    const b=make('button','',t(name));b.title=t('bulk');b.setAttribute('aria-label',t(name)+' · '+t('bulk'));
    const group=list.filter(c=>c.can[name]);
    b.disabled=!group.length;
    b.onclick=()=>{
      const enable=!group.every(c=>c.show[name]);
      for(const c of group){
        c.show[name]=enable;
        $('i'+c.index+'-'+name).checked=enable;
      }
      notice();renderReport();
    };
    head.append(b);
  }
  const frag=document.createDocumentFragment();
  for(const c of list){
    const row=make('div','row matrix');
    const type=c.blank?'blank':c.error?'error':c.kind;
    const cell=make('button','cell'),symbol=make('span','symbol '+type);
    symbol.append(icon(type));
    const info=make('span','celltext',t(c.kind));info.append(make('small','',describe(c)));
    cell.append(make('span','idx',String(c.index+1).padStart(2,'0')),symbol,info);
    label(cell,t('inspect')+' '+(c.index+1)+' · '+t(c.kind)+' · '+describe(c));
    cell.title=t('inspect')+' '+(c.index+1);cell.onclick=()=>inspect(c);
    row.append(cell);
    for(const name of columns){
      if(!c.can[name]){row.append(make('span','na','–'));continue}
      const area=make('label'),input=make('input');
      input.id='i'+c.index+'-'+name;input.type='checkbox';input.checked=c.show[name];
      label(input,t('cell')+' '+(c.index+1)+' · '+t(name)+(name==='run'?' '+c.run:''));
      area.title=input.title;
      input.onchange=()=>{
        c.show[name]=input.checked;
        notice();renderReport();
        if(!draft?.fragments[c.index])return;
        const n=draft.fragments.slice(0,c.index).filter(Boolean).length;
        const block=$('paper').children[n],frame=$('scroll').getBoundingClientRect();
        const bounds=block.getBoundingClientRect();
        if(bounds.bottom<frame.top || bounds.top>frame.bottom-24)
          $('scroll').scrollTop+=bounds.top-frame.top-24;
      };
      area.append(input);row.append(area);
    }
    frag.append(row);
  }
  if(!list.length)frag.append(make('p','noRows',t(cells.length?'noMatch':'none')));
  rows.replaceChildren(frag);rows.scrollTop=pos;
  const skipped=cells.reduce((n,c)=>n+c.skipped,0);
  $('skipped').hidden=!skipped;$('skipped').textContent=t('skipped',skipped);
}

function translate(){
  document.documentElement.lang=lang;
  document.title='LXOutputFjord · '+t('report');
  for(const el of document.querySelectorAll('[data-t]'))el.textContent=t(el.dataset.t);
  for(const el of document.querySelectorAll('[data-icon]')){
    if(!el.dataset.t)el.replaceChildren();
    el.prepend(icon(el.dataset.icon));
  }
  for(const el of document.querySelectorAll('[data-label]'))label(el,t(el.dataset.label));
  $('en').setAttribute('aria-pressed',lang==='en');$('zh').setAttribute('aria-pressed',lang==='zh-CN');
  $('filename').textContent=$('filename').title=filename;
  $('sample').textContent=t(demo?'sample':'loadSample');
  label($('sample'),t(demo?'reload':'loadSample'));
  $('guideBody').replaceChildren();
  for(let i=1;i<=4;i++)$('guideBody').append(make('h3','',t('help'+i)),make('p','',t('tip'+i)));
  $('guideBody').append(make('p','',t('limits')));
  if(!$('notice').hidden)$('notice').textContent=t($('notice').dataset.message);
  renderRows();renderReport();
}
function zoom(value){
  scale=value;$('paper').style.zoom=value/100;
  $('zoom').textContent=value+'%';$('zoomIn').disabled=value>=160;$('zoomOut').disabled=value<=70;
}
function focusMode(on){
  $('app').classList.toggle('focus',on);
  const el=$('focus'),id=on?'collapse':'focus';
  el.dataset.icon=el.dataset.label=id;el.replaceChildren(icon(id));label(el,t(id));
}
const examples={};
function demoCells(retain=false) {
  return examples[lang].map((cell,i)=>({...cell,show:retain?cells[i].show:{...cell.show}}));
}
async function load(file){
  const busy=['open','sample','reset','export','preview'];
  document.body.dataset.ready='no';

  busy.forEach(id=>$(id).disabled=true);
  $('panel').inert=true;
  if(file) notice('loading');
  try{
    if(file?.size>Fjord.maxFile)throw Error('size');
    let raw,next;
    if(file) {
      const bytes=await file.arrayBuffer();
      try{raw=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
      catch{throw Error('json')}
      next=await Fjord.read(raw,rasterize);
    } else {
      if (!examples.en) {
        examples.en=await Fjord.read(sample(false),rasterize);
        examples['zh-CN']=await Fjord.read(sample(true),rasterize);
      }
      next=demoCells();
    }
    cells=next;filename=file?file.name:'alder-sound.ipynb';demo=!file;
    filter='all';zoom(100);focusMode(false);$('rows').scrollTop=0;
    notice(file?'opened':'');
    translate();
    $('scroll').scrollTop=0;
    await Promise.all(Array.from($('paper').querySelectorAll('img'),img=>img.decode().catch(()=>{})));
  }catch(e){
    notice(['format','size','json','limit'].includes(e.message)?e.message:'io',true);
  }finally{
    $('panel').inert=false;
    busy.forEach(id=>$(id).disabled=false);
    $('preview').disabled=$('export').disabled=!draft?.count;
    document.body.dataset.ready='yes';
  }
}
function language(next,save=true){
  lang=next;
  let failed=false;
  if(save)try{localStorage.setItem(key,next)}catch{failed=true}
  const position=$('scroll').scrollTop;
  if(demo && cells.length)cells=demoCells(true);
  translate();$('scroll').scrollTop=position;
  if(document.body.dataset.ready!=='yes')$('export').disabled=$('preview').disabled=true;
  if(failed)notice('saved');
}
$('open').onclick=()=>$('file').click();
$('file').onchange=()=>{
  const file=$('file').files[0];$('file').value='';
  if(file)load(file);
};
$('sample').onclick=()=>{if(!cells.length||confirm(t('confirm')))load(null)};
$('en').onclick=()=>language('en');$('zh').onclick=()=>language('zh-CN');
window.addEventListener('storage',e=>{if(e.key===key)language(e.newValue==='zh-CN'?'zh-CN':'en',false)});
for(const name of ['all','errors','blank'])$(name).onclick=()=>{
  filter=name;renderRows();$('rows').scrollTop=0;
};
$('reset').onclick=()=>{
  for(const c of cells)c.show={code:false,run:false,output:c.can.output&&!c.error};
  filter='all';renderRows();renderReport();notice('resetDone');
};
$('zoom').onclick=()=>zoom(100);
$('zoomOut').onclick=()=>zoom(scale-10);$('zoomIn').onclick=()=>zoom(scale+10);
$('focus').onclick=()=>focusMode(!$('app').classList.contains('focus'));
$('help').onclick=()=>$('guide').showModal();
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close();
$('preview').onclick=()=>{
  const paper=$('paper').cloneNode(true);paper.removeAttribute('id');paper.removeAttribute('style');
  $('printArea').replaceChildren(paper);$('proof').showModal();$('printArea').scrollTop=0;
};
$('proof').onclose=()=>$('printArea').replaceChildren();
$('print').onclick=()=>window.print();
$('export').onclick=()=>{
  if(!draft?.count)return;
  const link=make('a');
  link.href=URL.createObjectURL(new Blob([draft.html],{type:'text/html;charset=utf-8'}));
  link.download='report.html';link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  notice('exported');
};
load(null);
