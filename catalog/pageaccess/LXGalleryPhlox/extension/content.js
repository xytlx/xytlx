(() => {
'use strict';
const strings={
  "en": {
    "choose": "Open images",
    "save": "Export PNG",
    "lang": "简体中文",
    "help": "Help",
    "close": "Close",
    "clear": "Clear",
    "demo": "Load samples",
    "actions": "Find an action",
    "empty": "Drop your images here",
    "formats": "Or use Open images to choose up to 60 JPEG, PNG, WebP, AVIF or GIF files.",
    "source": "Sample collection",
    "own": "Local files",
    "page": "Selected region",
    "heading": "Contact sheet",
    "sheet": "Grid",
    "detail": "Detail",
    "columns": "Columns",
    "count": "{n} images",
    "single": "1 image",
    "move": "Move",
    "open": "Open",
    "back": "Back",
    "exit": "Exit",
    "previous": "Previous",
    "next": "Next",
    "jump": "Show on page",
    "file": "Image {n}",
    "selected": "Selected",
    "local": "Local only",
    "drop": "Drop files to replace this sheet",
    "dropHere": "Release to open images",
    "busy": "Opening images…",
    "saving": "Preparing PNG…",
    "done": "PNG ready. Check your browser downloads.",
    "invalid": "No readable images. Try a JPEG or PNG under 25 MB. Your sheet is unchanged.",
    "skipped": "Skipped {n} files. Check formats and limits in Help.",
    "failed": "Could not save. Try fewer images or allow downloads.",
    "blocked": "Language changed for this session. Storage is unavailable.",
    "nothing": "No matching actions. Try a shorter word.",
    "instructions": "Choose or drop files to replace the current set. You can load the samples again after clearing. Your originals stay untouched.",
    "limits": "Up to 60 images, 25 MB and 40 megapixels each. Preview and export use still frames up to 2,048 px per side.",
    "exportHelp": "Export PNG saves one sheet in grid order, with numbers and filenames. Check filenames before sharing. Only your language choice is remembered.",
    "keys": "Use the arrow keys to move, Home or End to jump, Enter for detail and Esc to go back. Alt+/ finds an action.",
    "scan": "Open grid",
    "pick": "Click inside a post or section",
    "adjust": "Check the outline, then open the grid.",
    "wider": "Wider region",
    "narrower": "Smaller region",
    "again": "Pick again",
    "emptyPage": "No eligible images. Pick a different region or wait for images to load.",
    "limitPage": "Showing the first 120. Choose a smaller region to see others.",
    "gone": "This image changed or was removed. Pick the region again.",
    "reading": "Collecting displayed images…",
    "pageTip": "Only loaded images · Esc to cancel",
    "region": "Region",
    "dismiss": "Dismiss message",
    "loadFailed": "Image unavailable",
    "snapshot": "Page preview"
  },
  "zh-CN": {
    "choose": "打开图片",
    "save": "导出 PNG",
    "lang": "English",
    "help": "帮助",
    "close": "关闭",
    "clear": "清空",
    "demo": "载入示例",
    "actions": "查找操作",
    "empty": "将图片拖到这里",
    "formats": "也可点击“打开图片”，选择最多 60 张 JPEG、PNG、WebP、AVIF 或 GIF。",
    "source": "示例图集",
    "own": "本地文件",
    "page": "所选区域",
    "heading": "接触表",
    "sheet": "网格",
    "detail": "单图",
    "columns": "列数",
    "count": "{n} 张图片",
    "single": "1 张图片",
    "move": "选择",
    "open": "查看",
    "back": "返回",
    "exit": "退出",
    "previous": "上一张",
    "next": "下一张",
    "jump": "定位原图",
    "file": "图片 {n}",
    "selected": "已选",
    "local": "仅本地处理",
    "drop": "拖入文件以替换图集",
    "dropHere": "松开以打开图片",
    "busy": "正在打开图片…",
    "saving": "正在生成 PNG…",
    "done": "PNG 已生成，请查看浏览器下载记录。",
    "invalid": "没有可读取的图片。请改用 25 MB 以内的 JPEG 或 PNG。已保留原图集。",
    "skipped": "已跳过 {n} 个文件。请在帮助中查看格式和限制。",
    "failed": "无法保存。请减少图片数量或允许下载。",
    "blocked": "存储不可用，语言仅在本次使用期间生效。",
    "nothing": "没有匹配的操作。请缩短关键词。",
    "instructions": "选择或拖入文件会替换当前图集。清空后可重新载入示例。原文件保持不变。",
    "limits": "最多 60 张，每张不超过 25 MB 和 4000 万像素。预览与导出使用长边最多 2048 像素的静帧。",
    "exportHelp": "导出 PNG 会按网格顺序保存一张带序号和文件名的接触表。分享前请检查文件名。仅语言偏好会保留。",
    "keys": "用方向键选图，Home 或 End 跳至首尾，Enter 查看单图，Esc 返回。Alt+/ 可查找操作。",
    "scan": "展开网格",
    "pick": "点击帖子或内容区内部",
    "adjust": "确认轮廓后展开网格。",
    "wider": "扩大范围",
    "narrower": "缩小范围",
    "again": "重新选区",
    "emptyPage": "没有符合条件的图片。请改选区域，或等图片加载后再试。",
    "limitPage": "仅显示前 120 张。可缩小选区查看其余图片。",
    "gone": "这张图片已更换或移除，请重新选区。",
    "reading": "正在整理已显示的图片…",
    "pageTip": "仅限已加载图片 · Esc 取消",
    "region": "区域",
    "dismiss": "关闭提示",
    "loadFailed": "图片不可用",
    "snapshot": "网页预览"
  }
}
;
const logo="<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"128\" height=\"128\" viewBox=\"0 0 128 128\">\n  <rect width=\"128\" height=\"128\" rx=\"29\" fill=\"#091518\"/>\n  <path fill=\"#59ecdb\" d=\"M19 19h23a17 17 0 0 1 17 17v23H36a17 17 0 0 1-17-17zM109 19v23a17 17 0 0 1-17 17H69V36a17 17 0 0 1 17-17zM109 109H86a17 17 0 0 1-17-17V69h23a17 17 0 0 1 17 17z\"/>\n  <path fill=\"#fff\" d=\"M19 109V86a17 17 0 0 1 17-17h23v23a17 17 0 0 1-17 17z\"/>\n</svg>\n";
function galleryCore() {
  function collect(nodes, displayed, limit = 120) {
    const seen = new Set(), items = [];
    for (const image of nodes) {
      if (!image.complete || image.naturalWidth < 32 || image.naturalHeight < 32) continue;
      const key = image.currentSrc;
      if (!key || seen.has(key) || !displayed(image)) continue;
      if (items.length === limit) return {items, more: true};
      seen.add(key);
      items.push(image);
    }
    return {items, more: false};
  }
  function move(key, i, count, columns) {
    const last = count - 1;
    switch (key) {
      case 'Home': return 0;
      case 'End': return last;
      case 'ArrowLeft': return Math.max(0, i - 1);
      case 'ArrowRight': return Math.min(last, i + 1);
      case 'ArrowDown': return i + columns <= last ? i + columns :
        Math.floor(i / columns) < Math.floor(last / columns) ? last : i;
      case 'ArrowUp': return i < columns ? i : i - columns;
      default: return i;
    }
  }
  function sheet(count, columns) {
    const rows = Math.ceil(count / columns);
    const cell = Math.min(480, Math.floor(16384 / rows), Math.floor(Math.sqrt(24000000 / (columns * rows))));
    const block = Math.floor(cell * 0.8);
    return {width: columns * cell, height: rows * block, rows, cell, block};
  }
  return {collect, move, sheet, language: value => value === 'zh-CN' ? value : 'en'};
}
if (typeof module !== 'undefined' && module.exports) module.exports = galleryCore();
function viewer(panel, local, initial, saveLanguage, end, signal) {
  const core = galleryCore();
  let lang = core.language(initial);
  const t = (key, n) => strings[lang][key].replace('{n}', n ?? '');
  const q = sel => panel.querySelector(sel);
  const el = (tag, parent, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.append(e);
    return e;
  };
  const on = (node, event, handler, opts = {}) => node.addEventListener(event, handler, {...opts,signal});
  const svg = (path, parent) => {
    const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns,'svg');
    const p = document.createElementNS(ns,'path');
    s.setAttribute('viewBox','0 0 24 24');
    s.setAttribute('aria-hidden','true');
    p.setAttribute('d',path); s.append(p); parent.append(s);
  };
  const paths = {
    choose:'M3 7h7l2 2h9v11H3z M3 7V4h7l2 2h7v3',
    save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    lang:'M3 7h11M8 4v3m3 0c0 6-5 10-8 11m2-8 5 5m2 5 5-13 5 13m-8-4h6',
    help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM9 9a3 3 0 1 1 5 2c-2 1-2 2-2 3m0 3h.01',
    clear:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
    sheet:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    detail:'M3 4h18v16H3z M3 17l6-6 4 4 2-2 6 6 M15 9h.1',
    actions:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
    close:'M5 5l14 14M5 19 19 5', previous:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',
    local:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 5v1',
    jump:'M10 5 3 12l7 7M3 12h13a5 5 0 0 0 5-5V4',
    again:'M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5M9 9h6v6H9z'
  };
  function label(node, key) { node.dataset.text=key; node.textContent=t(key); return node; }
  function button(parent,id,icon=id,only=false,key=id) {
    const b=el('button',parent,only?'square':'');
    b.id=id; b.type='button'; b.dataset.label=key;
    if(paths[icon]) svg(paths[icon],b);
    if(!only) label(el('span',b),key);
    return b;
  }
  function brand(where) {
    const mark=el('span',where,'brand');
    const icon=new DOMParser().parseFromString(logo,'image/svg+xml').documentElement;
    icon.setAttribute('aria-hidden','true'); mark.append(document.importNode(icon,true));
    el('strong',mark,'','LXGalleryPhlox');
  }
  const work=el(local?'main':'dialog',panel);
  work.id='work';
  if(!local) work.setAttribute('aria-label','LXGalleryPhlox');
  const top=el('header',work), bar=el('div',top,'line wrap');
  brand(bar);
  el('span',bar,'space');
  const utility=el('div',bar,'line tools');
  if(local) {
    const search=button(utility,'actions','actions',true);
    el('kbd',search,'','Alt /');
    button(utility,'help','help',true);
  }
  const langBtn=button(utility,'lang');
  const buttons=el('div',bar,'line buttons');
  if(local) {
    button(buttons,'choose').className='primary';
    button(buttons,'save').disabled=true;
  } else {
    button(buttons,'again');
    button(buttons,'jump').className='primary';
    button(buttons,'close','close',true);
  }
  const body=el('div',work,'body wrap');
  const caption=el('div',body,'line caption');
  const left=el('div',caption,'summary');
  const title=el('h1',left);
  const info=el('div',left,'line info');
  const src=el('span',info), amount=el('span',info);
  const options=el('div',caption,'line layout');
  const cols=el('label',options,'line cols');
  label(el('span',cols),'columns');
  const select=el('select',cols); select.id='columns';
  for (let n=1;n<=6;n++) select.add(new Option(String(n),String(n)));
  select.value='4';
  const group=el('div',options,'line switch');
  const gridBtn=button(group,'sheet'), viewBtn=button(group,'detail');
  if(local) button(options,'clear','clear',true);
  const notice=el('div',body,'line');notice.id='notice';notice.hidden=true;
  const message=el('span',notice);message.setAttribute('role','status');
  const dismiss=button(notice,'hideMessage','close',true,'dismiss');
  const empty=el('section',body);empty.id='empty';empty.hidden=true;
  if(local){
    svg(paths.detail,empty);label(el('h2',empty),'empty');label(el('p',empty),'formats');
    button(empty,'demo','again');
  }
  const grid=el('div',body); grid.id='grid';
  const large=el('div',body);large.id='large';large.hidden=true;
  const prev=button(large,'previous','previous',true);
  const stage=el('div',large,'stage');
  const next=button(large,'next','next',true);
  const foot=el('footer',work), bottom=el('div',foot,'line wrap');
  const position=el('span',bottom);position.id='position';position.setAttribute('aria-live','polite');
  const shortcuts=el('div',bottom,'line shortcuts');
  for (const [key,name] of [['← ↑ ↓ →','move'],['Enter','open'],['Esc',local?'back':'exit']]) {
    const bit=el('span',shortcuts,'line');
    el('kbd',bit,'',key);label(el('span',bit),name);
  }
  el('span',bottom,'space');
  const privateNote=el('div',bottom,'line privacy');
  svg(paths.local,privateNote);label(el('span',privateNote),local?'local':'snapshot');
  let items=[], index=0, detail=false, source=local?'source':'page', alertKey='', alertValue;
  const pad=n=>String(n).padStart(2,'0');
  let frames=[];
  function notify(key='',value) {
    alertKey=key;alertValue=value;
    notice.hidden=!key;message.textContent=key?t(key,value):'';
  }
  dismiss.onclick=()=>notify();
  function paint(parent,item,limit) {
    const c=el('canvas',parent);
    const scale=Math.min(1,limit/Math.max(item.w,item.h));
    c.width=Math.max(1,Math.round(item.w*scale));c.height=Math.max(1,Math.round(item.h*scale));
    c.setAttribute('aria-hidden','true');
    try {
      if (item.key && item.image.currentSrc!==item.key) throw Error();
      c.getContext('2d').drawImage(item.image,0,0,c.width,c.height);
    } catch {
      c.remove();label(el('span',parent),'loadFailed');
    }
  }
  function nameOf(item,i) {return item.name || t('file',i+1)}
  function updateLabels() {
    panel.lang=lang;
    if(local) document.documentElement.lang=lang;
    for(const e of panel.querySelectorAll('[data-text]')) e.textContent=t(e.dataset.text);
    for(const e of panel.querySelectorAll('[data-label]')) {
      const name=t(e.dataset.label);e.title=name;e.setAttribute('aria-label',name);
    }
    langBtn.lang=lang==='en'?'zh-CN':'en';
    if(q('#query')) q('#query').placeholder=t('actions');
    notify(alertKey,alertValue);
    for (let i=0;i<frames.length;i++) {
      const frame=frames[i], name=nameOf(items[i],i);
      frame.querySelector('.name').textContent=name;
      frame.title=name;
    }
    display(false);
  }
  function display(focus) {
    const item=items[index];
    amount.textContent=t(items.length===1?'single':'count',items.length);
    src.textContent=t(source);
    title.textContent=detail?nameOf(item,index):t('heading');
    title.title=title.textContent;
    if(detail) amount.textContent=item.w+' × '+item.h+' px';
    position.textContent=pad(item?index+1:0)+' / '+pad(items.length);
    select.disabled=!item || detail;
    gridBtn.setAttribute('aria-pressed',String(!detail));
    viewBtn.setAttribute('aria-pressed',String(detail));viewBtn.disabled=!item;
    large.hidden=!detail;grid.hidden=!item;empty.hidden=!!item;
    if(local) { q('#clear').disabled=!item;q('#save').disabled=!item; }
    body.classList.toggle('detail',detail);
    stage.replaceChildren();
    if(detail) {
      paint(stage,item,2400);
      prev.disabled=index===0;next.disabled=index===items.length-1;
    }
    frames.forEach((b,i)=>{
      b.tabIndex=i===index?0:-1;
      b.setAttribute('aria-current',String(i===index));
    });
    if (focus && item) {
      frames[index].focus({preventScroll:true});
      frames[index].scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    }
  }
  function show(i,full,focus=true) {
    if(!items[i]) return;
    index=i;detail=full;
    display(focus);
  }
  function columns() {
    if (!body.clientWidth) return +select.value;
    const max=body.clientWidth<640?2:body.clientWidth<900?3:body.clientWidth<1160?4:6;
    const n=Math.min(+select.value,max);
    grid.style.setProperty('--cols',n);
    for(const opt of select.options) opt.disabled=+opt.value>max;
    if (+select.value>max) select.value=String(n);
    return n;
  }
  function fill(list,kind,focus=false) {
    items=list;source=kind;index=0;detail=false;grid.replaceChildren();notify();
    frames=list.map((item,i)=>{
      const b=el('button',grid,'frame');b.type='button';b.dataset.index=i;
      const thumb=el('span',b,'thumb');
      paint(thumb,item,620);
      const line=el('span',b,'meta line');
      el('span',line,'num',pad(i+1));
      const name=nameOf(item,i);
      const caption=el('span',line,'name',name);caption.dir='auto';b.title=name;
      el('span',line,'size',item.w+' × '+item.h);
      b.onclick=()=>show(i,true);
      b.onfocus=()=>{if (index!==i) show(i,detail,false)};
      return b;
    });
    columns();display(focus);
  }
  function setLanguage(value) {lang=core.language(value);updateLabels()}
  langBtn.onclick=async()=>{
    setLanguage(lang==='en'?'zh-CN':'en');
    try {await saveLanguage(lang)} catch {notify('blocked')}
  };
  gridBtn.onclick=()=>show(index,false);viewBtn.onclick=()=>show(index,true);
  prev.onclick=()=>show(index-1,true);next.onclick=()=>show(index+1,true);
  select.onchange=columns;
  on(window,'resize',()=>{if (work.offsetWidth) columns()});
  on(panel,'keydown',event=>{
    if(event.altKey||event.metaKey||event.ctrlKey||event.target.closest('#guide,#finder')||(!local&&!work.open)) return;
    const key=event.key;
    if(key==='Escape') {
      if(detail) show(index,false);
      else if(!local) end();
      else if(alertKey) notify();
      else return;
    } else if(event.target.closest('.frame') && ['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','Home','End'].includes(key)) {
      show(core.move(key,index,items.length,detail?1:columns()),detail);
    } else if(event.target.closest('.frame') && key==='Enter') {
      show(index,!detail);
    } else return;
    event.preventDefault();event.stopPropagation();
  });
  updateLabels();
  return {q,el,button,label,on,t,work,brand,fill,notify,updateLabels,setLanguage,
    get selected(){return items[index]},get items(){return items},get lang(){return lang}};
}
const styleText=":host{all:initial!important;display:block!important;position:fixed!important;inset:0!important;z-index:2147483647!important;pointer-events:none!important}\n#panel{--fg:#f2f7fa;--soft:#a4b4bf;--edge:#28343b;--cyan:#61eada;--ink:#080d10;--raised:#141d23;--pad:clamp(22px,4.2vw,84px);color-scheme:dark;color:var(--fg);font:15px/1.48 \"Segoe UI\",system-ui,\"Microsoft YaHei\",sans-serif;text-align:left;direction:ltr;letter-spacing:normal;pointer-events:auto}\n#panel *{box-sizing:border-box;scrollbar-color:#47636c var(--ink);scrollbar-width:thin}\n#panel [hidden]{display:none!important}\n#panel ::selection{background:#327c80;color:white}\n#work{display:flex;flex-direction:column;width:100%;min-height:100dvh;background:var(--ink);color:var(--fg)}\ndialog#work:not([open]){display:none}\ndialog#work{max-width:none;max-height:none;height:100dvh;inset:0;overflow:auto;overscroll-behavior:contain;margin:0;border:0;padding:0}\ndialog::backdrop{background:#03080bd9}\n.wrap{width:100%;max-width:1750px;margin:auto;padding-inline:var(--pad)}\n.line{display:flex;align-items:center;gap:10px}\n.space{flex:1}\nheader,footer{background:#0d1317;flex:none}\nheader{border-bottom:1px solid var(--edge)}\nheader>.wrap{min-height:78px;gap:20px;padding-block:14px;flex-wrap:wrap}\n.brand{display:flex;align-items:center;gap:12px;white-space:nowrap;font-size:20px;letter-spacing:-.65px}\n.brand strong{font-weight:650}\n.brand svg{height:40px;width:40px;margin-left:-4px}\nbutton,select,input{font:inherit;font-size:14px;color:var(--fg);border-radius:8px;border:1px solid #35434c;background:var(--raised);min-height:40px;padding:0 14px;display:inline-flex;align-items:center;justify-content:center;gap:9px;font-weight:550;line-height:1.25}\nbutton,select{cursor:pointer;white-space:nowrap}\nbutton svg,.privacy svg,#empty svg{width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;flex:none}\nbutton:hover:enabled,select:hover:enabled{background:#20303a;border-color:#607680}\nbutton.primary{color:#06201f;font-weight:700;background:var(--cyan);border-color:var(--cyan)}\nbutton.primary:enabled:hover{background:#96f7ec}\nbutton:disabled,select:disabled{opacity:.48;cursor:default}\nbutton.square{padding:0;min-width:40px}\nbutton:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid #93d7ff;outline-offset:3px}\n.tools{gap:4px}\n.tools button,#clear,#hideMessage,#close,#actions{border:1px solid transparent;background:transparent;color:#c7d5dd}\n.tools button:hover:enabled,#clear:hover:enabled,#hideMessage:hover,#close:hover,#actions:hover{background:#1e2d36;color:white}\n#lang{padding-inline:10px}\n#actions{padding-inline:9px}\nkbd,.num,.size,#position{font:13px/1.3 Consolas,\"SFMono-Regular\",monospace;font-variant-numeric:tabular-nums}\nkbd{border:1px solid #354650;border-radius:5px;background:#172128;color:#c2d2dd;padding:2px 6px}\n.buttons{border-left:1px solid var(--edge);padding-left:22px}\n.body{flex:1 0 auto;display:flex;flex-direction:column;min-height:0}\n.caption{flex-wrap:wrap;justify-content:space-between;gap:16px 24px;padding-block:clamp(26px,4.3vh,56px) clamp(22px,3.5vh,40px)}\n.summary{min-width:0;max-width:100%}\nh1,h2,p{margin:0}\nh1{font-size:clamp(29px,2.55vw,42px);font-weight:600;line-height:1.18;letter-spacing:-.035em;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}\n.info{font-size:15px;color:var(--soft);margin-top:8px}\n.info>span+span::before{content:\"\";display:inline-block;width:3px;height:3px;border-radius:50%;background:#70828d;vertical-align:middle;margin-right:10px}\n.info>span:first-child{color:var(--cyan);font-weight:500}\n.layout{gap:19px;flex-wrap:wrap}\n.cols{color:var(--soft);font-size:14px}\nselect{padding-inline:14px 10px;min-width:62px}\n.switch{background:#10191e;border:1px solid var(--edge);border-radius:10px;gap:2px;padding:3px}\n.switch button{min-height:34px;color:var(--soft);background:none;border:1px solid transparent;border-radius:7px}\n.switch button[aria-pressed=true]{background:#173536;border-color:#2c585b;color:var(--cyan)}\n#grid{display:grid;grid-template-columns:repeat(var(--cols),minmax(0,1fr));gap:clamp(20px,3.2vh,42px) clamp(16px,1.75vw,34px);padding-bottom:36px}\n.frame{position:relative;display:flex;flex-direction:column;align-items:stretch;min-width:0;min-height:0;padding:0;border:0;border-radius:7px;background:transparent;gap:0;scroll-margin:20px}\n.frame:hover:enabled{background:transparent}\n.thumb{display:grid;place-items:center;width:100%;aspect-ratio:1.5;overflow:hidden;border-radius:7px;position:relative;background:#10181e}\n.thumb::after{content:\"\";position:absolute;inset:0;border:1px solid #e6feff18;border-radius:inherit}\n.frame:hover .thumb::after{border-color:#c8f5ffab}\n.frame[aria-current=true] .thumb{outline:2px solid var(--cyan);outline-offset:3px}\n.frame[aria-current=true] .num{color:#071e20;background:var(--cyan)}\ncanvas{display:block;width:100%;height:100%;object-fit:contain;min-height:0;min-width:0}\n.meta{padding-top:14px;gap:9px;min-width:0;text-align:left}\n.num{color:var(--cyan);padding:2px 5px;background:#10262a;border-radius:4px;font-weight:700}\n.name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;font-size:14px;font-weight:550}\n.size{color:var(--soft);font-size:12px}\nfooter{border-top:1px solid var(--edge);margin-top:auto;color:var(--soft);font-size:13px}\nfooter .wrap{min-height:55px;gap:24px;flex-wrap:wrap;padding-block:12px}\n#position{color:var(--cyan);font-size:14px}\n.shortcuts{gap:20px}\n.shortcuts .line,.privacy{gap:8px}\n.privacy svg{width:15px;color:var(--cyan)}\n#large{display:grid;grid-template-columns:44px 1fr 44px;align-items:center;gap:14px;margin-bottom:18px;min-height:250px;height:calc(100dvh - 400px)}\n.stage{height:100%;display:grid;min-height:0;place-items:center;overflow:hidden}\n.stage canvas{height:100%;width:100%;object-fit:contain}\n.detail .caption{padding-block:22px}\n.detail .summary{max-width:min(56vw,850px)}\n.detail h1{font-size:24px}\n.detail #grid{display:flex;order:3;justify-content:safe center;gap:14px;overflow-x:auto;padding:8px 7px 19px}\n.detail .frame{flex:none;width:105px}\n.detail .meta{position:absolute;left:5px;bottom:4px}\n.detail .size,.detail .name{display:none}\n#notice{background:#152830;padding:8px 12px 8px 16px;margin:0 0 18px;color:#d4faff;border-left:3px solid var(--cyan);justify-content:space-between}\n#hideMessage{min-height:30px}\n#empty{border:1px dashed #526976;border-radius:14px;display:grid;place-items:center;text-align:center;align-content:center;gap:18px;min-height:350px;padding:32px;margin-bottom:30px}\n#empty svg:not(button svg){width:45px;height:45px;color:var(--cyan)}\n#empty p{color:var(--soft);max-width:400px}\n@media(max-width:1150px){.size{display:none}.buttons{padding-left:12px}header>.wrap{gap:10px}}\n@media(max-width:950px){header>.wrap{flex-wrap:wrap}.layout{gap:8px}.buttons{border:0;padding:0}.detail .summary{max-width:85vw}.shortcuts{gap:10px}.tools kbd{display:none}}\n@media(max-width:760px){.shortcuts,.cols>span{display:none}.caption{padding-block:18px}#large{grid-template-columns:40px minmax(0,1fr) 40px;gap:6px}.tools{flex-wrap:wrap}.layout{gap:4px}.buttons{flex-wrap:wrap}.switch button{padding:0 8px}.tools #actions{padding:0}.buttons button{padding:0 10px}.brand{font-size:18px}}\n@media(prefers-reduced-motion:no-preference){button{transition:background-color .14s ease,border-color .14s ease}.stage canvas{animation:appear .16s ease-out}@keyframes appear{from{opacity:.65}to{opacity:1}}}\n#picker{position:fixed;inset:0;overflow:hidden;cursor:crosshair;background:#06161a1f}\n#picker #notice{position:fixed;bottom:18px;left:50%;transform:translateX(-50%);margin:0;cursor:auto;max-width:90vw}\n#tools{position:fixed;top:18px;left:50%;transform:translateX(-50%);padding:14px 16px 14px 20px;background:#0d171dfc;border:1px solid #435863;border-radius:14px;box-shadow:0 12px 44px #00151da6;cursor:default;width:max-content;max-width:96vw;flex-wrap:wrap;justify-content:center}\n.pickText{margin-right:12px}\n.pickText strong,.pickText small{display:block}\n.pickText small{color:#afc4cf;font-size:13px}\n#tools .controls{flex-wrap:wrap}\n#outline{position:fixed;pointer-events:none;outline:3px solid var(--cyan);outline-offset:-3px;box-shadow:0 0 0 200vmax #03121894;background:#2afbe513}\n#outline span{position:absolute;background:var(--cyan);color:#03191e;border-radius:0 0 7px 0;padding:4px 9px;white-space:nowrap;font:600 13px/1.5 \"Segoe UI\",system-ui,sans-serif}\n";
async function startPage(){
  const slot=Symbol.for('LXGalleryPhlox.session');
  if(globalThis[slot]) { globalThis[slot]();return }
  const original={x:scrollX,y:scrollY,focus:document.activeElement};
  const stop=new AbortController();
  const host=document.createElement('lx-gallery-phlox');
  const root=host.attachShadow({mode:'open'});
  const sheet=new CSSStyleSheet();
  sheet.replaceSync(styleText);
  root.adoptedStyleSheets=[sheet];
  const panel=document.createElement('div');panel.id='panel';root.append(panel);
  let observer,frame=0,storageListener;
  function exit(target){
    if(stop.signal.aborted)return;
    stop.abort();cancelAnimationFrame(frame);
    observer?.disconnect();
    try { if(storageListener) chrome.storage.onChanged.removeListener(storageListener) } catch {}
    root.querySelector('dialog[open]')?.close();
    host.remove();delete globalThis[slot];
    if(original.focus?.isConnected) original.focus.focus?.({preventScroll:true});
    if(target?.isConnected)target.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
    else window.scrollTo({left:original.x,top:original.y,behavior:'instant'});
  }
  globalThis[slot]=exit;
  try {
    let pref;
    try {pref=(await chrome.storage.local.get('lang')).lang}catch {}
    if(stop.signal.aborted)return;
    const ui=viewer(panel,false,pref,value=>chrome.storage.local.set({lang:value}),exit,stop.signal);
    const {q,on,work,el,fill,button,label,notify,t}=ui;
    const picker=el('div',panel);picker.id='picker';
    const outline=el('div',picker);outline.id='outline';
    const rack=el('div',picker,'line');rack.id='tools';
    const instructions=el('div',rack,'pickText');
    const lead=label(el('strong',instructions),'pick');
    label(el('small',instructions),'pageTip');
    const controls=el('div',rack,'line controls');
    const minus=button(controls,'narrower'),plus=button(controls,'wider');
    const scan=button(controls,'scan','sheet');scan.className='primary';
    const lang=q('#lang'),close=q('#close'),utility=lang.parentElement,actions=close.parentElement;
    const notice=q('#notice'),body=notice.parentElement;
    const core=galleryCore();
    const active=()=>!stop.signal.aborted;
    const fit=el('span',outline);
    let chain=[],level=-1,busy=false;
    const selected=()=>chain[level];
    function updateOutline(){
      const current=selected();
      const valid=!!current?.isConnected;
      minus.disabled=!valid||level===0||busy;plus.disabled=!valid||level===chain.length-1||busy;
      scan.disabled=!valid||busy;outline.hidden=!valid;
      label(lead,valid?'adjust':'pick');
      if(!valid)return;
      const r=current.getBoundingClientRect();
      Object.assign(outline.style,{top:r.top+'px',left:r.left+'px',width:r.width+'px',height:r.height+'px'});
      fit.textContent=t('region')+' · '+current.tagName.toLowerCase();
      fit.style.top=Math.max(0,Math.min(r.height-27,-r.top+4))+'px';
    }
    function schedule(){
      if(frame||work.open)return;
      frame=requestAnimationFrame(()=>{frame=0;updateOutline()});
    }
    function aim(node){
      if(!node||busy)return;
      notify();
      chain=[];
      for(let p=node;p&&p!==document.documentElement;p=p.parentElement){
        if(p===host)break;
        const b=p.getBoundingClientRect();
        if(b.width>=12&&b.height>=12)chain.push(p);
      }
      const topic=chain.findIndex(el=>el.matches('article,[role="article"],section,[role="region"],main'));
      const parent=chain.findIndex(el=>el.matches('div,ul,ol,figure,table,body'));
      level=topic>=0?topic:Math.max(0,parent);
      updateOutline();
      (scan.disabled ? close : scan).focus({preventScroll:true});
    }
    function under(x,y){
      picker.hidden=true;
      const node=document.elementFromPoint(x,y);
      picker.hidden=false;
      return node;
    }
    function choose(){
      if(work.open)work.close();
      fill([],'page');chain=[];level=-1;
      rack.append(lang,close);picker.append(notice);
      picker.hidden=false;updateOutline();
      close.focus({preventScroll:true});
    }
    function displayed(img){
      if(!img.isConnected||!img.checkVisibility({opacityProperty:true,visibilityProperty:true,contentVisibilityAuto:true}))return false;
      const rect=img.getBoundingClientRect();
      let {top,bottom,left,right}=rect;
      if(rect.width<24||rect.height<24||right+scrollX<=0||bottom+scrollY<=0)return false;
      for(let p=img;p;p=p.parentElement){
        if(p.hidden||p.inert||p.getAttribute('aria-hidden')?.toLowerCase()==='true')return false;
        const css=getComputedStyle(p);
        if(css.visibility!=='visible'||Number(css.opacity)<.02||css.clipPath!=='none'||css.clip!=='auto'||css.contentVisibility==='hidden')return false;
        if(css.filter.includes('opacity(0)'))return false;
        if(p===img||p===document.documentElement||p===document.body)continue;
        if(css.overflowX!=='visible'||css.overflowY!=='visible'){
          const b=p.getBoundingClientRect();
          if(css.overflowX!=='visible'){left=Math.max(left,b.left);right=Math.min(right,b.right)}
          if(css.overflowY!=='visible'){top=Math.max(top,b.top);bottom=Math.min(bottom,b.bottom)}
        }
      }
      return right-left>=24 && bottom-top>=24;
    }
    async function collect(){
      const region=selected();
      if(!region?.isConnected||busy)return;
      busy=true;updateOutline();notify('reading');close.focus({preventScroll:true});
      await new Promise(resolve=>requestAnimationFrame(resolve));
      if(!active())return;
      try {
        const images=region.matches('img')?[region]:region.querySelectorAll('img');
        const {items,more}=core.collect(images,displayed);
        if(!items.length){notify('emptyPage');return}
        const records=items.map(image=>({image,key:image.currentSrc,w:image.naturalWidth,h:image.naturalHeight,
          name:image.alt.trim().slice(0,300)}));
        picker.hidden=true;
        utility.append(lang);actions.append(close);body.insertBefore(notice,q('#empty'));
        work.showModal();fill(records,'page',true);
        if(more)notify('limitPage');
      } finally {busy=false;updateOutline()}
    }
    on(picker,'mousedown',event=>{if(event.target===picker)event.preventDefault()});
    on(picker,'click',event=>{
      if(event.target!==picker)return;
      event.stopPropagation();event.preventDefault();aim(under(event.clientX,event.clientY));
    });
    for(const type of ['click','pointerdown','pointerup','mousedown','mouseup','keyup'])on(panel,type,e=>e.stopPropagation());
    on(panel,'keydown',e=>{
      e.stopPropagation();
      if(e.defaultPrevented||work.open)return;
      if(e.key==='Escape'){e.preventDefault();exit()}
      else if(e.key==='ArrowUp'||e.key==='ArrowDown'){
        e.preventDefault();
        if(!selected())aim(under(innerWidth/2,innerHeight/2));
        else if(e.key==='ArrowUp')plus.click();
        else minus.click();
      }else if(e.key==='Tab'){
        const buttons=[...rack.querySelectorAll('button:enabled')];
        const offset=buttons.indexOf(root.activeElement)+(e.shiftKey?-1:1);
        buttons[(offset+buttons.length)%buttons.length].focus();e.preventDefault();
      }
    });
    on(work,'cancel',e=>{e.preventDefault();exit()});
    on(window,'pagehide',()=>exit());
    on(window,'scroll',schedule,{capture:true,passive:true});
    on(window,'resize',schedule);
    plus.onclick=()=>{level++;notify();updateOutline();if(plus.disabled)scan.focus({preventScroll:true})};
    minus.onclick=()=>{level--;notify();updateOutline();if(minus.disabled)scan.focus({preventScroll:true})};
    scan.onclick=collect;
    close.onclick=()=>exit();
    q('#again').onclick=choose;
    q('#jump').onclick=()=>{
      const item=ui.selected;
      if(!item || item.image.currentSrc!==item.key || !displayed(item.image)){notify('gone');return}
      exit(item.image);
    };
    on(lang,'click',schedule);
    storageListener=(changes,area)=>{
      if(area==='local' && changes.lang&&changes.lang.newValue!==ui.lang){
        ui.setLanguage(changes.lang.newValue);schedule();
      }
    };
    try{chrome.storage.onChanged.addListener(storageListener)}catch {}
    observer=new MutationObserver(()=>{if(!host.isConnected)exit()});
    document.documentElement.append(host);
    observer.observe(document.documentElement,{childList:true});
    ui.updateLabels();choose();
  } catch(error) {
    exit();throw error;
  }
}
startPage();
})();
