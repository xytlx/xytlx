'use strict';
(()=>{
const messages={
  "en": {
    "title": "Post composer",
    "guide": "Quick guide",
    "sample": "Load sample",
    "clear": "New draft",
    "badge": "Sample",
    "bold": "Bold",
    "head": "Heading",
    "list": "Bullet list",
    "quote": "Quote",
    "code": "Inline code",
    "link": "Add link",
    "preview": "Preview",
    "links": "Links",
    "inline": "Inline",
    "end": "At end",
    "read": "Reading",
    "plain": "Plain text",
    "save": "Save all as .txt",
    "copy": "Copy post",
    "copied": "Copied",
    "limit": "Post limit",
    "unit": "characters",
    "prev": "Previous post",
    "next": "Next post",
    "close": "Close",
    "confirm": "Confirm",
    "cancel": "Cancel",
    "local": "Local only · Drafts are not saved",
    "install": "Set up browser extension",
    "field": "Web text area",
    "insert": "Insert post",
    "undo": "Undo insertion",
    "prompt": "Type or paste Markdown here…",
    "empty": "Your preview will appear here as you write.",
    "source": "{n} source characters",
    "post": "Post {n}",
    "room": "{n} characters left in this post. Counts may differ on your site.",
    "tooMany": "Post {n} exceeds the limit. Shorten the URL or code, or raise the limit.",
    "invalid": "Enter a whole number from 1 to 10,000.",
    "large": "Draft too long. Keep it within 30,000 UTF-16 units. Your input is still here.",
    "noStore": "Language will only apply in this window.",
    "failCopy": "Text selected. Use Ctrl+C or ⌘C to copy.",
    "busy": "Copying…",
    "saved": "Text file prepared. Posts are separated by a line of three hyphens.",
    "replace": "Replace your draft? Save a copy of the original first. This will discard your edits.",
    "how1": "Paste Markdown on the left. Use # headings, lists, > quotes, **bold**, backticks, triple fences and [label](https://example.org) links. Other syntax stays as text. Links are inactive.",
    "how2": "Choose inline links or a numbered list at the end. Set a limit and select a post below. Each visible character and line break counts once. A long URL or code block stays intact.",
    "how3": "Reading shows formatting locally. Copy and insert use plain text. Save all uses a line of three hyphens between posts. Save the original yourself before closing. Nothing is posted automatically.",
    "how4": "To insert, focus an ordinary text area on a trusted site and click the toolbar icon. Keep its selection unchanged. Review the post, then confirm. A site may react to edits or save them immediately.",
    "step1": "Extract LXDraftChicory-Extension.zip into a folder you will keep.",
    "step2": "Open chrome://extensions or edge://extensions and enable Developer mode.",
    "step3": "Choose Load unpacked and select the folder containing manifest.json.",
    "step4": "Select text or place the caret in a regular web text area. Click LXDraftChicory in the toolbar to open a new composer.",
    "ready": "Ready to replace the current selection.",
    "caret": "Ready to insert at the original cursor.",
    "missing": "Focus a regular writable text area, then reopen from the toolbar.",
    "restricted": "This page is restricted. Copy manually or reopen on a regular website.",
    "stale": "The target changed or expired. Copy manually or refocus the field and reopen.",
    "length": "The field is too short. Shorten this post and try again.",
    "changed": "The site changed the text. Check the field before editing again.",
    "inserted": "Post {n} inserted. Nothing submitted. Check the site before posting.",
    "ask": "Insert this plain text into the original field? It will replace any selected text. The site may save your edit.",
    "wait": "Checking the original selection…",
    "label": "Link text",
    "word": "Text",
    "demo": "# The Sunday sketch walk\n\nThis week we’re drawing **wildflowers** along the river. Bring a sketchbook.\n\n- Meet at the footbridge at 9 AM\n- Walk to the old mill\n- Stop for tea under the willows\n\n> Draw what catches your eye.\n\n[Trail map](https://example.org/walk)\n\n## What to pack\n\nA folding seat is handy on the riverbank. If you like to paint, bring a water brush and a small tin of colors.\n\n- A jacket for the morning breeze\n- A bottle of water\n- A clip to hold your pages down\n\n> Leave the flowers for the bees.\n\n## After the walk\n\nWe’ll spread our sketches out on the long table by the gate. Pick a favorite detail to share and give it a short title.\n\nFor the group album, use `river-01` as a file name.\n\n[Sketch album](https://example.org/art)",
    "practice": "Try a text area",
    "tryInsert": "Insert here",
    "tryUndo": "Undo",
    "demoNote": "Practice only. Select some text below, then insert this post. This box is local and never submits.",
    "example": "Replace this sample text"
  },
  "zh-CN": {
    "title": "发帖预排",
    "guide": "使用指南",
    "sample": "载入示例",
    "clear": "新建草稿",
    "badge": "示例",
    "bold": "加粗",
    "head": "标题",
    "list": "项目列表",
    "quote": "引用",
    "code": "行内代码",
    "link": "添加链接",
    "preview": "预览",
    "links": "链接",
    "inline": "就地",
    "end": "文末",
    "read": "阅读",
    "plain": "纯文本",
    "save": "导出全部 .txt",
    "copy": "复制本帖",
    "copied": "已复制",
    "limit": "每帖上限",
    "unit": "个字符",
    "prev": "上一帖",
    "next": "下一帖",
    "close": "关闭",
    "confirm": "确认",
    "cancel": "取消",
    "local": "仅本地处理 · 草稿不会自动保存",
    "install": "安装浏览器扩展",
    "field": "网页文本框",
    "insert": "插入本帖",
    "undo": "撤销插入",
    "prompt": "在这里输入或粘贴 Markdown…",
    "empty": "输入内容后，这里会显示预览。",
    "source": "原稿 {n} 字符",
    "post": "第 {n} 帖",
    "room": "本帖还可写 {n} 个字符。实际计数以网站为准。",
    "tooMany": "第 {n} 帖超限。请缩短网址或代码，或提高上限。",
    "invalid": "请输入 1 到 10000 之间的整数。",
    "large": "草稿过长。请缩减到 30000 个 UTF-16 单元以内。已保留原文。",
    "noStore": "语言选择仅在此窗口生效。",
    "failCopy": "已选中文本。请按 Ctrl+C 或 ⌘C 复制。",
    "busy": "正在复制…",
    "saved": "文本文件已生成，各帖之间用三个短横线单独成行分隔。",
    "replace": "要替换当前草稿吗？修改内容会丢失，请先自行保存原稿。",
    "how1": "在左侧粘贴 Markdown。支持 # 标题、列表、> 引用、**加粗**、反引号、三字符围栏和 [名称](https://example.org) 链接。其他语法作为文字保留，链接不可点击。",
    "how2": "选择就地链接或文末编号列表，设置上限，再在下方选择一帖。每个可见字符和换行各计一次。长网址和代码块保留完整。",
    "how3": "阅读模式仅在本地展示格式。复制和插入使用纯文本。导出时各帖之间用三个短横线单独成行分隔。关闭前请自行保存原稿，不会自动发帖。",
    "how4": "如需插入，请在可信网站点入普通多行文本框，再点工具栏图标。保持原选区不变，核对本帖后确认。网站可能响应修改或立即保存。",
    "step1": "将 LXDraftChicory-Extension.zip 解压到长期保留的文件夹。",
    "step2": "打开 chrome://extensions 或 edge://extensions，开启开发者模式。",
    "step3": "点击“加载已解压的扩展程序”，选择包含 manifest.json 的文件夹。",
    "step4": "在普通网页的多行输入框内选择文字或放置光标。点击工具栏中的 LXDraftChicory，打开新的预排窗口。",
    "ready": "可替换当前选区。",
    "caret": "可在原光标处插入。",
    "missing": "请先点入可写的普通多行文本框，再从工具栏重开。",
    "restricted": "此页受限。请手动复制，或在普通网页上从工具栏重开。",
    "stale": "目标已变化或过期。请手动复制，或重新定位文本框后从工具栏重开。",
    "length": "超过网页文本框上限，请缩短本帖后重试。",
    "changed": "网站已更改文本。请先检查页面内容再继续编辑。",
    "inserted": "已插入第 {n} 帖，未提交。请到网页核对后自行发布。",
    "ask": "将下方纯文本插入原文本框吗？现有选区会被替换，网站可能会保存这次修改。",
    "wait": "正在核对原选区…",
    "label": "链接文字",
    "word": "文字",
    "demo": "# 周日河畔写生\n\n这周一起去画河边的 **野花**。带上速写本和一支铅笔，沿着河岸慢慢走。\n\n- 早上九点在木桥边集合\n- 沿小路走到旧磨坊\n- 在柳树下喝茶休息\n\n> 试着画下最先吸引你的那一朵。\n\n[步行路线](https://example.org/walk)\n\n## 随身物品\n\n河边有些潮湿，可以带一张折叠凳。喜欢水彩的朋友，别忘了水笔和颜料盒。\n\n- 一件挡风的薄外套\n- 一瓶饮用水\n- 一个固定画纸的夹子\n\n> 把花留给蜜蜂，把颜色带回家。\n\n## 写生之后\n\n回到入口，在长桌上摊开画稿。挑一个最喜欢的细节，和大家讲讲它的故事。\n\n照片可以用 `river-01` 命名。\n\n[写生相册](https://example.org/art)",
    "practice": "试填文本框",
    "tryInsert": "在此插入",
    "tryUndo": "撤销",
    "demoNote": "此处仅供练习。选中框内一段文字，再插入当前帖。此文本框只在本地运行，不会提交。",
    "example": "替换这段示例文字"
  }
};
const $=id=>document.getElementById(id);
const {compose,count,exportText}=PostStudio;
const extension=typeof editField==='function' && !!globalThis.chrome?.runtime?.id;
const params=new URLSearchParams(location.hash.slice(1));
const pref='LXDraftChicory.language';
const source=$('source'), limit=$('limit'), result=$('result'), dialog=document.querySelector('dialog');
let language='en', blocked=false, sample=!extension, view='read', mode='inline', pages=[], index=0;
let state=params.get('state') || 'restricted', inserted=0, busy=false;
let modal=null, pending=null, copyTimer, undoDemo, revision=0;
try { if(localStorage.getItem(pref)==='zh-CN') language='zh-CN'; }
catch {blocked=true;}
const t=(key,n)=>messages[language][key].replace('{n}',n);
function node(tag, text, cls) {
  const el=document.createElement(tag);
  if(text!==undefined) el.textContent=text;
  if(cls) el.className=cls;
  return el;
}
const toggle=(key,value)=>$(key).setAttribute('aria-pressed',String(value));
function status(key='',error=false,n) {

  $('notice').textContent=key?t(key,n):'';
  $('notice').classList.toggle('error',error);
}
function translate(lang,save) {
  language=lang==='zh-CN'?'zh-CN':'en';
  if(save) {
    try {localStorage.setItem(pref,language);blocked=false;} catch {blocked=true;}
  }
  document.documentElement.lang=language;
  document.title=t('title')+' · LXDraftChicory';
  for(const el of document.querySelectorAll('[data-t]')) el.textContent=t(el.dataset.t);
  for(const el of document.querySelectorAll('[data-label]')) {
    el.title=t(el.dataset.label);el.setAttribute('aria-label',el.title);
  }
  source.placeholder=t('prompt');
  $('memory').textContent=blocked?t('noStore'):'';
  toggle('en',language==='en');toggle('zh',language==='zh-CN');
  update(false);
  if(modal) showModal(...modal);
}
function update(reset=true) {
  if(reset) index=0;
  const value=source.value;
  const error=value.length>30000?'large':!limit.value || !limit.validity.valid?'invalid':'';
  pages=error?[]:compose(value,limit.valueAsNumber,mode);
  index=Math.min(index,Math.max(pages.length-1,0));
  $('size').textContent=error==='large'?'—':t('source',count(value));
  $('badge').hidden=!sample;
  toggle('inline',mode==='inline');toggle('end',mode==='end');
  draw(error);
  gutter();
}
function draw(error='') {
  revision++;
  clearTimeout(copyTimer);
  $('copy').querySelector('span').textContent=t('copy');
  const page=pages[index];
  const position=result.scrollTop;
  result.replaceChildren();
  result.className=page?view:'empty';
  toggle('read',view==='read');toggle('plain',view==='plain');
  if (!page) result.textContent=t(error||'empty');
  else if(view==='plain') result.textContent=page.text;
  else for(const block of page.blocks) {
    const heading=block.type.startsWith('h');
    const el=node('div',undefined,heading?'headingText'+(block.type!=='h1'?' sub':''):block.type);
    if(heading){el.setAttribute('role','heading');el.setAttribute('aria-level',String(2+Number(block.type[1])))}
    if(!block.spans.length) el.className='blank';
    for(const span of block.spans) {
      if(block.type==='quote'&&span.style==='mark')continue;
      const tag=span.style==='strong'?'strong':span.style==='code'?'code':'span';
      el.append(node(tag,span.text,span.style));
    }
    result.append(el);
  }
  result.scrollTop=position;
  $('prev').disabled=index===0;$('next').disabled=index+1>=pages.length;
  $('page').textContent=(page?index+1:0)+' / '+pages.length;
  $('practice').hidden=extension;
  $('practice').disabled=$('copy').disabled=!page||page.over;
  $('save').disabled=!page;
  const firstBad=pages.findIndex(p=>p.over);
  if(error)status(error,true);
  else if(firstBad!==-1)status('tooMany',true,firstBad+1);
  else if(page)status('room',false,limit.valueAsNumber-page.size);
  else status();
  const list=$('rulers');
  list.replaceChildren();
  const start=Math.max(0,Math.min(index-1,pages.length-3));
  for(let n=start;n<Math.min(start+3,pages.length);n++){
    const item=pages[n], btn=node('button'), line=node('span'), bar=node('progress');
    btn.setAttribute('aria-pressed',String(index===n));
    if(item.over) btn.className='over';
    line.append(node('strong',t('post',n+1)),node('span',(item.over?'! ':'')+item.size+' / '+limit.value));
    bar.max=limit.valueAsNumber;bar.value=Math.min(item.size,bar.max);
    bar.setAttribute('aria-hidden','true');
    btn.append(line,bar);btn.onclick=()=>move(n,true);
    list.append(btn);
  }
  const active=list.querySelector('[aria-pressed=true]');
  if(active) list.scrollLeft=active.offsetLeft-list.firstElementChild.offsetLeft;
  connection();
}
function move(n,focus=false){
  index=n;result.scrollTop=0;draw();
  if(focus)$('rulers').querySelector('[aria-pressed=true]').focus({preventScroll:true});
}
function gutter(){
  const g=$('gutter'), rows=source.value.split('\n');
  g.replaceChildren();
  if(source.value.length>30000 || rows.length>1200)return;
  // Use browser line wrapping, including full-width characters and tabs.
  const mirror=node('div');
  mirror.className='measure';
  mirror.style.width=source.clientWidth+'px';
  for(const row of rows) mirror.append(node('div',row||' '));
  document.body.append(mirror);
  const heights=Array.from(mirror.children,e=>e.offsetHeight);
  mirror.remove();
  const frag=document.createDocumentFragment();
  heights.forEach((h,i)=>{const line=node('div',i+1);line.style.height=h+'px';frag.append(line)});
  g.append(frag);g.scrollTop=source.scrollTop;
}
function showModal(kind,fn,body){
  modal=[kind,fn,body];pending=fn;
  $('dt').textContent=t(kind);
  const d=$('details'); d.replaceChildren();
  $('trial').hidden=kind!=='practice';
  if(kind==='practice'){
    if(!box.dataset.started){
      box.value=t('example');box.select();box.dataset.started='yes';
    }
  } else if(kind==='guide') for(let i=1;i<=4;i++) d.append(node('p',t('how'+i)));
  else if(kind==='install')for(let i=1;i<=4;i++){
    const row=node('div',undefined,'step');row.append(node('b',i),node('span',t('step'+i)));d.append(row);
  } else {
    d.append(node('p',t(kind==='insert'?'ask':'replace')));
    if(body)d.append(node('pre',body));
  }
  $('confirm').hidden=!fn;$('cancel').hidden=!fn;
  if(!dialog.open)dialog.showModal();
  if(fn)$('cancel').focus();
}
function replaceDemo(use){
  const action=()=>{
    sample=use;source.value=use?t('demo'):'';source.scrollTop=result.scrollTop=0;
    update();source.setSelectionRange(0,0);source.focus();source.scrollTop=0;
  };
  if(!sample && source.value)showModal(use?'sample':'clear',action);
  else action();
}
function format(id) {
  const start=source.selectionStart,end=source.selectionEnd, selected=source.value.slice(start,end);
  const block={head:'# ',list:'- ',quote:'> '}[id];
  const from=block?source.value.slice(0,start).lastIndexOf('\n')+1:start;
  const [open,close]=block?[block,'']:{bold:['**','**'],link:['[','](https://example.org)'],code:['`','`']}[id];
  const body=source.value.slice(from,end) || (block&&source.value.slice(from)?'':t(id==='link'?'label':'word'));
  const value=block?body.split('\n').map(x=>open+x).join('\n'):open+body+close;
  source.focus();source.setRangeText(value,from,end,'end');
  if(!selected&&!block) source.setSelectionRange(from+open.length,from+open.length+body.length);
  source.dispatchEvent(new Event('input'));
}
async function copy(){
  const value=pages[index].text, requested=revision;
  clearTimeout(copyTimer);
  $('copy').disabled=true;status('busy');
  try {
    await navigator.clipboard.writeText(value);
    if(requested!==revision)return;
    $('copy').querySelector('span').textContent=t('copied');
    status('copied');
    copyTimer=setTimeout(()=>$('copy').querySelector('span').textContent=t('copy'),1700);
  } catch {
    if(requested!==revision)return;
    view='plain';update(false);
    const range=document.createRange();range.selectNodeContents(result);
    const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);status('failCopy',true);
  } finally {$('copy').disabled=!pages[index]||pages[index].over;}
}
function download(){
  const a=node('a');
  a.href=URL.createObjectURL(new Blob([exportText(pages)],{type:'text/plain;charset=utf-8'}));
  a.download='LXDraftChicory.txt';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),5000);status('saved');
}
function connection(){
  if(!extension)return;
  $('connection').hidden=false;$('install').hidden=true;
  const ready=['ready','length'].includes(state);
  const page=pages[index];
  $('insert').disabled=busy||!page||page.over||!ready;
  $('insert').hidden=state==='inserted';
  $('undo').hidden=state!=='inserted';$('undo').disabled=busy;
  const selected=Number(params.get('selected'));
  const key=busy?'wait':state==='ready'&&!selected?'caret':state;
  const target=$('target');
  target.dataset.state=busy?'wait':state;
  target.classList.toggle('error',!['ready','inserted'].includes(state));
  target.textContent=t(Object.hasOwn(messages.en,key)?key:'restricted',state==='inserted'?inserted:selected);
}
async function field(command,text=''){
  busy=true;connection();
  try {
    const tabId=Number(params.get('tab')), windowId=Number(params.get('win'));
    const [active]=await chrome.tabs.query({windowId,active:true});
    if(active?.id!==tabId) throw Error('stale');
    const [res]=await chrome.scripting.executeScript({
      target:{tabId,documentIds:[params.get('doc')]},func:editField,args:[command,params.get('key'),text]
    });
    state=res.result.state;
    if(state==='inserted')inserted=index+1;
  } catch {state='stale';}
  finally {busy=false;connection();}
}
$('insert').onclick=()=>{
  const text=pages[index].text;
  showModal('insert',()=>field('insert',text),text);
};
$('undo').onclick=()=>field('undo');
if(extension)window.addEventListener('pagehide',()=>{if(params.has('doc'))void field('release')},{once:true});
const box=$('sandbox');
$('practice').onclick=()=>showModal('practice');
box.oninput=()=>{undoDemo=null;$('tryUndo').disabled=true;};
$('tryInsert').onclick=()=>{
  undoDemo={value:box.value,a:box.selectionStart,b:box.selectionEnd};
  box.setRangeText(pages[index].text,undoDemo.a,undoDemo.b,'end');
  $('tryUndo').disabled=false;
  box.focus();
};
$('tryUndo').onclick=()=>{
  if(!undoDemo)return;
  box.value=undoDemo.value;box.setSelectionRange(undoDemo.a,undoDemo.b);
  box.focus();box.oninput();
};
$('guide').onclick=()=>showModal('guide');$('install').onclick=()=>showModal('install');
$('cancel').onclick=$('close').onclick=()=>dialog.close();
$('confirm').onclick=()=>{const fn=pending;dialog.close();fn?.();};
dialog.onclose=()=>{modal=pending=null;};
$('sample').onclick=()=>replaceDemo(true);$('clear').onclick=()=>replaceDemo(false);
$('en').onclick=()=>translate('en',true);$('zh').onclick=()=>translate('zh-CN',true);
window.addEventListener('storage',e=>{if(e.key===pref)translate(e.newValue,false)});
for(const key of ['read','plain'])$(key).onclick=()=>{view=key;update(false)};
for(const key of ['inline','end'])$(key).onclick=()=>{mode=key;update()};
for(const key of ['bold','head','list','quote','code','link'])$(key).onclick=()=>format(key);
source.oninput=()=>{sample=false;update()};
source.onscroll=()=>{$('gutter').scrollTop=source.scrollTop;};
new ResizeObserver(gutter).observe(source);
limit.oninput=()=>update();
$('next').onclick=()=>move(index+1);$('prev').onclick=()=>move(index-1);
$('copy').onclick=copy;$('save').onclick=download;
if(sample)source.value=t('demo');
translate(language,false);
})();
