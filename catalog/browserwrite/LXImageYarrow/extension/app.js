'use strict';
const labels = {
  listLabel:['Image reference list','图片引用列表'],
  mode:['Offline workspace','离线工作台'], commands:['Find actions','查找操作'],help:['Help','帮助'],
  scope:['Page scope','页面范围'],viewport:['In view','当前视口'],page:['Whole page','整页'],selectionLabel:['Page selection','网页选区'],liveScan:['Scan images','扫描图片'],
  title:['Image addresses','图片地址'],local:['No image downloads','不下载图片'],filter:['Filter by URL or alt text','筛选网址或替代文本'],kind:['Source type','来源类型'],all:['All sources','全部来源'],
  select:['Select visible','全选筛选结果'],clear:['Clear selection','取消选择'],export:['Export JSON','导出 JSON'],
  helpTitle:['Picking image addresses','选取图片地址'],offlineHelp:['Paste HTML or open a UTF-8 file. Enter the original page URL for relative paths. The first base href takes precedence. Offline HTML has no currentSrc or measured sizes. Press Alt + / to find an action.','粘贴 HTML 或打开 UTF-8 文件。相对路径需填写原网页地址，首个 base href 优先。离线 HTML 没有 currentSrc 或实测尺寸。按 Alt + / 查找操作。'],
  liveHelp:['Choose a scope and scan once. For a selection, drag across images before opening this popup. Only the main document is scanned. Closing the popup clears the list.','选好范围后扫描一次。使用网页选区时，先在原网页拖选包含图片的内容，再打开弹窗。只扫描主文档，关闭弹窗即清空列表。'],
  info:['currentSrc is the browser choice. src is the fallback. srcset lists declared alternatives, including picture sources. Repeated URLs keep each origin. Width and density labels are declarations.','currentSrc 是浏览器选择的地址，src 是回退地址。srcset 列出声明的候选，包括 picture 来源。同一地址保留各自出处。宽度和密度标签均为声明值。'],
  privacy:['HTTP(S) only. No images are fetched. JSON includes checked rows even when filtered out. Review private links, query parameters and permissions before sharing.','只列 HTTP(S) 地址，不请求图片。JSON 包含所有已勾选项，包括筛选后隐藏的项。分享前请检查私有链接、查询参数和授权。'],
  keys:['Focus a checkbox. ↑ ↓ move, Space selects, Enter copies the URL.','聚焦复选框后，按 ↑ ↓ 移动，空格选取，回车复制网址。'],
  close:['Close','关闭'],manual:['Copy with Ctrl+C or ⌘C','请按 Ctrl+C 或 ⌘C 复制'],source:['HTML source','HTML 来源'],baseLabel:['Original page URL','原网页地址'],
  markup:['HTML','HTML'],sample:['Example','示例'],open:['Open file','打开文件'],paste:['Paste HTML here…','在此粘贴 HTML…'],
  tip:['Use the original page URL to resolve relative paths.','填写原网页地址以解析相对路径。'],scan:['Find image addresses','提取图片地址'],
  confirm:['Replace your input?','替换当前输入？'],warning:['This replaces the HTML and page URL and clears your selection.','替换 HTML 和网页地址后，当前勾选将被清除。'],
  replace:['Replace','替换'],cancel:['Cancel','取消'],search:['Search actions…','搜索操作…'],personal:['Your input','你的输入'],
  selected:['{n} selected','已选 {n} 条'],count:['{n} addresses','{n} 条地址'],photo:['Image {n}','图片 {n}'],noAlt:['No alt attribute','缺少替代文本'],blankAlt:['Empty alt text','替代文本为空'],
  declared:['Declared','声明尺寸'],natural:['Intrinsic','固有尺寸'],unknown:['Size unknown','尺寸未知'],copy:['Copy URL','复制网址'],
  copied:['URL copied','网址已复制'],saved:['JSON download requested','已请求下载 JSON'],downloadError:['Download blocked. Allow downloads and try again.','下载被拦截，请允许下载后重试。'],
  ready:['{n} shown · {i} images','显示 {n} 条 · {i} 张图'],single:['{n} shown · 1 image','显示 {n} 条 · 1 张图'],skip:['{n} excluded','已排除 {n} 条'],
  idle:['Choose a scope to begin','请选择扫描范围'],idleHint:['Scan the current page to list image addresses. No image files are fetched.','扫描当前网页即可列出图片地址，不请求图片文件。'],
  dirty:['Input changed','输入已更改'],dirtyHint:['Run the search again to refresh the list.','请重新提取以更新列表。'],
  busy:['Reading image references…','正在读取图片引用…'],base:['Invalid page or base URL','网页或基准地址无效'],baseHint:['Use an HTTP or HTTPS address without a username or password. Check the first base tag too.','请使用不含账号密码的 HTTP 或 HTTPS 地址，并检查首个 base 标签。'],
  missing:['Relative paths need a base URL','相对路径缺少基准地址'],missingHint:['Enter the original page URL and try again.','请填写原网页地址后重试。'],
  selection:['No page selection','未选中页面内容'],selectionHint:['Select a range containing images on the page, then reopen this tool.','请先在网页上选中包含图片的区域，再重新打开工具。'],
  restricted:['Page unavailable','无法读取此页'],restrictedHint:['Open the extension on a permitted HTTP or HTTPS page.','请在允许访问的 HTTP 或 HTTPS 网页上打开扩展。'],
  empty:['No eligible image URLs','没有可用的图片地址'],emptyHint:['Check for img elements with HTTP(S) addresses. Data and blob URLs are excluded.','请检查 img 元素是否包含 HTTP(S) 地址。已排除 data 和 blob 地址。'],
  none:['No matches','没有匹配项'],noneHint:['Clear the filter or choose another source.','请清空筛选词或更改来源。'],
  limit:['Input too large','输入过大'],limitHint:['Use a smaller range or HTML fragment. Limits include 2 MB of text, 500 images and 1,500 addresses.','请缩小范围或减少 HTML 内容。限制包括 2 MB 文本、500 张图片和 1,500 条地址。'],
  readError:['Could not read this file','无法读取文件'],readErrorHint:['Try a UTF-8 HTML file up to 2 MB.','请使用不超过 2 MB 的 UTF-8 HTML 文件。'],
  prefer:['Language applies until closing','本次关闭前语言选择有效'],
  show:['Show complete URL','查看完整网址'], choose:['Select address','选择地址'],hide:['Collapse URL','收起网址'],
  excluded:['Some relative addresses were skipped. Add the page URL.','已跳过部分相对地址，请填写网页地址。']
};

const live = document.body.classList.contains('live');
const $ = id => document.getElementById(id);
const iconPaths = {
  scan:'M3 8V4h5 M16 4h5v4 M3 16v4h5 M16 20h5v-4 M3 12h18',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',
  copy:'M8 9h12v12H8z M4 15V3h11v2',
  folder:'M2 6V4h7l3 3h9v13H2zM2 10h19',
  download:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 0-1 2m0 3h.01',
  shield:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5zM8 11l3 3 5-5',
  photo:'M3 4h18v16H3z M3 17l6-7 5 6 2-2 5 5 M17 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0'
};
function icon(name){
  const ns='http://www.w3.org/2000/svg';
  const el=document.createElementNS(ns,'svg');
  el.setAttribute('viewBox','0 0 24 24');
  el.setAttribute('class','glyph');
  el.setAttribute('aria-hidden','true');
  const path=document.createElementNS(ns,'path');
  path.setAttribute('d',iconPaths[name]);
  el.append(path);
  return el;
}
document.querySelectorAll('[data-icon]').forEach(el=>el.prepend(icon(el.dataset.icon)));
function el(tag,cls,text){
  const n=document.createElement(tag);
  n.className=cls;
  if(text!==undefined)n.textContent=text;
  return n;
}
const sampleBase='https://atlas.example/field/notes/';
const sampleCode='<img src="../ice/blue-hour.jpg"\n  srcset="../ice/blue-hour-2x.jpg 2x"\n  width="960" height="640"\n  alt="Blue hour over the icefield">\n\n'+
  '<picture>\n  <source type="image/avif"\n    srcset="/ridge/west.avif 800w,\n            /ridge/west-xl.avif 1600w">\n  <img src="/ridge/west.jpg"\n    width="800" height="500"\n    alt="West ridge from the pass">\n</picture>\n\n'+
  '<img src="./lake.webp"\n  srcset="./lake-wide.webp 1440w"\n  width="720" height="480"\n  alt="Meltwater below the glacier">';
let lang='en', rows=[], visible=[], excluded=0, missing=0, state='idle', example=false;
const picked=new Set();
let scanning=false, revision=0;
const t=(key,values={})=>labels[key][lang==='en'?0:1].replace(/\{(\w+)\}/g,(_,k)=>values[k]);
const key='yarrow.lang';
try{ if(localStorage.getItem(key)==='zh-CN')lang='zh-CN'; }catch{}
function translate(){
  document.documentElement.lang=lang;
  document.title='LXImageYarrow · '+t('title');
  for(const node of document.querySelectorAll('[data-t]'))node.textContent=t(node.dataset.t);
  for(const node of document.querySelectorAll('[data-label]'))node.setAttribute('aria-label',t(node.dataset.label));
  for(const node of document.querySelectorAll('[data-ph]'))node.placeholder=t(node.dataset.ph);
  $('en').setAttribute('aria-pressed',lang==='en');
  $('zh').setAttribute('aria-pressed',lang==='zh-CN');
  if(!live)$('badge').textContent=t(example?'sample':'personal');
}
function language(next,save){
  lang=next;
  const top=$('list').scrollTop;
  const focus=document.activeElement;
  const ref=focus.closest('.row')?.dataset.index;
  translate();
  render();
  if(ref)document.querySelector('.row[data-index="'+ref+'"] .'+focus.classList[0])?.focus({preventScroll:true});
  $('list').scrollTop=top;
  if(save)try{localStorage.setItem(key,lang)}catch{feedback('prefer')}
}
$('en').onclick=()=>language('en',true);
$('zh').onclick=()=>language('zh-CN',true);
window.addEventListener('storage',e=>{
  if(e.key===key)language(e.newValue==='zh-CN'?'zh-CN':'en',false);
});
$('help').onclick=()=>$('helpBox').showModal();
function feedback(code,message=t(code)){
  $('status').dataset.state=code;
  $('status').textContent=message;
}
function refresh(){
  const checks=visible.filter(i=>picked.has(i)).length;
  $('all').disabled=!visible.length;
  $('all').checked=checks>0 && checks===visible.length;
  $('all').indeterminate=checks>0 && checks<visible.length;
  $('selected').textContent=t('selected',{n:picked.size});
  $('save').disabled=!picked.size;
  $('clear').hidden=!picked.size;
  for(const box of $('list').querySelectorAll('.pick'))box.checked=picked.has(Number(box.value));
}
async function copyUrl(url){
  try{
    await navigator.clipboard.writeText(url);
    feedback('copied');
  }catch{
    $('manualUrl').value=url;
    $('manual').showModal();
    $('manualUrl').select();
  }
}
function sizeText(r){
  const dims=r.natural || r.declared;
  if(!dims?.some(n=>n!=null))return t('unknown');
  return t(r.natural?'natural':'declared')+'  '+dims.map(n=>n??'—').join(' × ')+' px';
}
function groupTitle(r){
  const h=el('h2','group');
  const alt=r.alt===null?t('noAlt'):r.alt||t('blankAlt');
  const label=el('span','alt',alt);
  label.title=alt;
  h.append(icon('photo'),el('span','number',String(r.image).padStart(2,'0')),label,el('span','size',sizeText(r)));
  return h;
}
function rowNode(r,i){
  const row=el('div','row');
  row.dataset.index=i;
  const box=el('input','pick');
  box.type='checkbox';
  box.value=i;
  box.setAttribute('aria-label',t('choose')+' '+r.kind+' '+r.url);
  box.onchange=()=>{
    if(box.checked)picked.add(i);else picked.delete(i);
    refresh();
  };
  box.onkeydown=e=>{
    if(e.key==='Enter'){
      e.preventDefault();
      copyUrl(r.url);
    }
    if(['ArrowDown','ArrowUp'].includes(e.key)){
      e.preventDefault();
      const pos=visible.indexOf(i)+(e.key==='ArrowDown'?1:-1);
      $('list').querySelector('.pick[value="'+visible[pos]+'"]')?.focus();
    }
  };
  const source=r.kind==='picture'?'picture · srcset':r.kind;
  const address=el('button','address');
  const url=el('span','url',r.url);
  const file=new URL(r.url);
  const name=el('b','filename',file.pathname.split('/').pop()||file.hostname);
  const headline=el('span','file');
  headline.append(name,el('span','tag '+r.kind,source));
  if(r.descriptor)headline.append(el('span','descriptor',r.descriptor));
  address.append(headline,url);
  if(r.media||r.type)address.append(el('span','media',[r.media,r.type].filter(Boolean).join(' · ')));
  address.title=t('show')+' · '+r.url;
  address.setAttribute('aria-expanded','false');
  address.onclick=()=>{
    const open=row.classList.toggle('expanded');
    address.setAttribute('aria-expanded',open);
    address.title=t(open?'hide':'show');
  };
  const copy=el('button','copy');
  copy.append(icon('copy'));
  copy.setAttribute('aria-label',t('copy')+' '+r.url);
  copy.title=t('copy');
  copy.onclick=()=>copyUrl(r.url);
  row.append(box,address,copy);
  return row;
}
function render(){
  const query=$('filter').value.trim().toLowerCase(), kind=$('kind').value;
  visible=[];
  const list=document.createDocumentFragment();
  let group=0,images=0;
  rows.forEach((r,i)=>{
    if((kind!=='all' && r.kind!==kind)||!((r.url+' '+(r.alt||'')).toLowerCase().includes(query)))return;
    if(group!==r.image){
      group=r.image;
      images++;
      list.append(groupTitle(r));
    }
    visible.push(i);
    list.append(rowNode(r,i));
  });
  $('count').textContent=rows.length;
  $('count').title=t('count',{n:rows.length});
  if(!visible.length){
    const reason=rows.length?'none':state;
    const area=el('div','empty');
    area.append(icon('scan'),el('strong','',t(reason)));
    if(labels[reason+'Hint'])area.append(el('p','',t(reason+'Hint')));
    list.append(area);
    feedback(reason,reason==='empty' && excluded ? t('skip',{n:excluded}) : t(reason));
  }else{
    const msg=t(images===1?'single':'ready',{n:visible.length,i:images});
    feedback('ready',missing?t('excluded'):msg+(excluded?' · '+t('skip',{n:excluded}):''));
  }
  $('list').replaceChildren(list);
  $('list').scrollTop=0;
  refresh();
}
$('filter').oninput=render;
$('kind').onchange=render;
$('all').onchange=()=>{
  for(const i of visible)if($('all').checked)picked.add(i);else picked.delete(i);
  refresh();
};
$('clear').onclick=()=>{picked.clear();refresh();$('all').focus()};
$('save').onclick=()=>{
  const data={format:'LXImageYarrow/1',input:live?'page':example?'example':'html',
    references:rows.filter((_,i)=>picked.has(i))};
  const a=el('a','');
  try{
    a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}));
    a.download='image-references.json';
    a.click();
    feedback('saved');
    setTimeout(()=>URL.revokeObjectURL(a.href),10000);
  }catch{feedback('downloadError')}
};

function reset(reason){
  rows=[];visible=[];excluded=missing=0;state=reason;
  picked.clear();
  $('filter').value='';$('kind').value='all';
  render();
}
function accept(payload){
  if(payload.error)throw Error(payload.error);
  const parsed=resolveImages(payload);
  rows=parsed.rows;
  excluded=parsed.skipped;
  missing=parsed.missing;
  state=rows.length?'ready':missing?'missing':'empty';
  render();
}
function offlineInput(){
  const code=$('markup').value;
  if(code.length>2000000 || $('base').value.length>8192)throw Error('limit');
  let base=$('base').value.trim();
  if(base && !httpUrl(base))throw Error('base');
  // Template contents are inert and never attached to the visible document.
  const template=document.createElement('template');
  template.innerHTML=code;
  const first=template.content.querySelector('base[href]');
  if(first){
    const raw=first.getAttribute('href').trim();
    if(raw)base=httpUrl(raw,base);
    if(!base && raw)throw Error('base');
  }
  if(base.length>8192)throw Error('limit');
  return {...collectImages('html',template.content),base};
}
async function scan(){
  if(scanning)return;
  scanning=true;
  const token=++revision;
  document.body.setAttribute('aria-busy','true');
  $('scan').disabled=true;
  reset('busy');
  try{
    await new Promise(done=>setTimeout(done,36));
    if(token!==revision)return;
    if(live){
      const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
      const [response]=await chrome.scripting.executeScript({
        target:{tabId:tab.id},func:collectImages,args:[$('scope').value]
      });
      if(token===revision)accept(response.result);
    }else accept(offlineInput());
  }catch(e){
    if(token===revision)reset(['base','limit','selection','restricted'].includes(e.message)?e.message:'restricted');
  }finally{
    scanning=false;
    $('scan').disabled=false;
    document.body.setAttribute('aria-busy','false');
  }
}
$('scan').onclick=scan;
translate();
if(live){
  $('scope').onchange=()=>{revision++;reset('idle')};
  render();
}else{
  function dirty(){
    revision++;
    example=false;
    $('badge').textContent=t('personal');
    reset('dirty');
  }
  $('base').oninput=dirty;
  $('markup').oninput=()=>{
    // Never silently resolve a user's fragment against the demonstration site.
    if(example)$('base').value='';
    dirty();
  };
  function sample(){
    revision++;
    example=true;
    $('badge').textContent=t('sample');
    $('base').value=sampleBase;
    $('markup').value=sampleCode;
    reset('busy');
    accept(offlineInput());
  }
  function replace(fn){
    if(example || (!$('base').value && !$('markup').value))return fn();
    $('replace').onclick=fn;
    $('confirm').showModal();
  }
  $('sample').onclick=()=>replace(sample);
  $('open').onclick=()=>$('file').click();
  $('file').onchange=async()=>{
    const file=$('file').files[0];
    if(!file)return;
    $('file').value='';
    try{
      if(file.size>2000000)throw Error('limit');
      const content=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      replace(()=>{
        $('base').value='';
        $('markup').value=content;
        dirty();
        scan();
      });
    }catch{
      feedback('readError',t('readErrorHint'));
    }
  };
  const actions={markup:'markup',base:'baseLabel',open:'open',sample:'sample',scan:'scan',
    filter:'filter',kind:'kind',list:'title',all:'select',save:'export',help:'help'};
  function commands(){
    $('matches').replaceChildren();
    for(const [id,label] of Object.entries(actions)){
      if($(id).disabled||!t(label).toLowerCase().includes($('command').value.toLowerCase().trim()))continue;
      const b=el('button','',t(label));
      b.onclick=()=>{$('palette').close();$(id).focus()};
      $('matches').append(b);
    }
    if(!$('matches').childElementCount)$('matches').textContent=t('none');
  }
  $('find').onclick=()=>{
    $('command').value='';
    commands();
    $('palette').showModal();
    $('command').focus();
  };
  $('command').oninput=commands;
  $('command').onkeydown=e=>{
    if(e.key==='Enter'){
      e.preventDefault();
      $('matches').querySelector('button')?.click();
    }
    if(e.key==='ArrowDown')$('matches').querySelector('button')?.focus();
    if(e.key==='Escape'){e.preventDefault();$('palette').close()}
  };
  document.addEventListener('keydown',e=>{
    if(e.altKey && (e.code==='Slash'||e.key==='/') && !document.querySelector('dialog[open]')){
      e.preventDefault();
      $('find').click();
    }
  });
  sample();
}
document.body.dataset.ready='yes';
