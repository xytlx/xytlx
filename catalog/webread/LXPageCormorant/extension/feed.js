(async () => {
  'use strict';
  if (globalThis.lxpcOpen) { globalThis.lxpcOpen(); return; }
  const {Pages, integer, additions, locale} = globalThis.LXPageCore;
  const copy = {
    pick:['Choose a list','选择列表'], cycle:['Find next list','查找下一列表'],
    intro:['Set a page size, then choose a list on this page.','设置每页条数，再选择网页上的列表。'],
    choosing:['Click one item in a repeated list, or use Find next list.','点击列表中的任意一项，或使用“查找下一列表”。'],
    found:['{n} items selected. Check the outline before starting.','已选 {n} 条。请先核对描边范围。'],
    start:['Start paging','开始分页'], size:['Items per page','每页条数'], apply:['Apply','应用'],
    current:['Page {p} of {t}','第 {p} 页，共 {t} 页'], range:['Items {a}–{b} of {n}','第 {a}–{b} 条，共 {n} 条'],
    prev:['← Previous','← 上一页'], next:['Next →','下一页 →'], jump:['Go to page','跳至页码'], go:['Go','跳转'],
    out:['Enter a page from 1 to {t}.','请输入 1 至 {t} 之间的页码。'],
    invalid:['Enter a whole number from 1 to 100.','请输入 1 至 100 之间的整数。'],
    accept:['Include new items ({n})','纳入新条目（{n}）'], restore:['Restore original list','恢复原列表'],
    changed:['The list changed. Paging stopped and hidden items were released.','列表结构或内容已变化，已停止分页并取消隐藏。'],
    virtual:['This may be a virtual or mixed list. Choose a different list.','可能是虚拟列表或混合内容，请改选其他列表。'],
    none:['No suitable list found. Try a page with repeated rows.','未找到合适的列表，请尝试有重复条目的页面。'],
    end:['End of loaded items','已到已载入内容末尾'], pause:['End of this page','本页到此结束'],
    note:['Only loaded items are grouped. The site may still load more.','仅对已载入内容分页，网站仍可能自行加载。'],
    move:['Move panel to the other side','移至另一侧'], close:['Close and restore (Esc)','关闭并恢复（Esc）'],
    memory:['Language applies to this session only.','语言仅在本次使用时生效。']
  };
  const host = document.createElement('div');
  host.id = 'lxpc-panel';
  const root = host.attachShadow({mode:'open'});
  const frame = document.createElement('div');
  frame.id = 'outline'; frame.hidden = true;
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`
    :host{all:initial!important;position:fixed!important;inset:clamp(14px,10vh,96px) 24px auto auto!important;
      display:block!important;z-index:2147483647!important;color-scheme:light!important}
    :host([data-left]){inset-inline:24px auto!important;direction:ltr!important}
    *{box-sizing:border-box} [hidden]{display:none!important}
    #outline{position:fixed;pointer-events:none;outline:3px solid #046d64;background:#12cdb010;border-radius:5px}
    #box{position:relative;background:#fff;width:min(340px,88vw);border-radius:17px;max-height:83vh;overflow:auto;
      font:15px/1.5 "Segoe UI","Microsoft YaHei",sans-serif;box-shadow:0 18px 54px #09244530,0 3px 9px #042b4d18;
      color:#122f49;direction:ltr;text-align:left;border:1px solid #c4d7e1}
    header,.row{display:flex;align-items:center;gap:8px}header{background:#102e49;color:white;padding:14px 17px}
    strong,label,#prev,#next{flex:1}strong{font-size:16px}main{padding:17px 21px}
    .row{margin:11px 0;flex-wrap:wrap}button,input{font:600 14px/1.3 "Segoe UI","Microsoft YaHei",sans-serif;
      background:#fff;color:#153653;border:1px solid #b3c8d4;border-radius:8px;padding:10px 12px}
    button{cursor:pointer}button:hover{background:#e1f6f1}button[aria-pressed=true]{background:#d5f6ee;color:#00544a;border-color:#007c70}
    :focus-visible{outline:3px solid #5466d8;outline-offset:2px}header button{background:transparent;border:0;color:white;font-size:19px;padding:4px 7px}
    header button:hover{background:#31546b}header :focus-visible{outline-color:white}
    input{width:60px;text-align:center;padding:9px 3px}label{font-weight:600;font-size:14px}
    button:disabled{color:#60788a;background:#eaf1f6;cursor:default}
    #pick,#cycle,#start,#restore,#accept{width:100%;margin-top:7px}
    #pick,#start,#go,#next:enabled{background:#076b61;color:white;border-color:#076b61}
    #pick:hover,#start:hover,#next:enabled:hover,#go:hover{background:#084e49}
    #accept{background:#dbf7ed;color:#065a50;border-color:#71c0af}
    #notice{font-weight:600;color:#234663}#notice:empty{display:none}
    #current{font:normal 31px Georgia,"Microsoft YaHei",serif;margin-top:11px}
    #range{color:#496278}#stop{display:flex;align-items:center;gap:9px;font-size:13px;color:#00675c;margin:17px 0}
    #stop:before,#stop:after{content:"";height:1px;background:#71c0af;flex:1}
    #note,#memory{font-size:13px;color:#455e71;margin:13px 0 0}
    #languages{margin-top:0}#languages button{padding:7px 12px}
  `);
  root.adoptedStyleSheets = [sheet];
  root.append(frame);
  const controller = new AbortController();
  const {signal} = controller;
  let lang = 'en', mode = 'idle', message = '', target, list, pages, currentNodes = [], extra = [];
  let observer, preview, lostStorage = false;
  const beforeFocus = document.activeElement;
  const ui = {};
  function make(tag,id,parent) {
    const el = document.createElement(tag);
    if (id) {el.id = id; ui[id] = el;}
    parent.append(el);
    return el;
  }
  function btn(id,parent,fn,text) {
    const el = make('button',id,parent);
    el.type = 'button'; el.onclick = fn;
    if (text) el.textContent = text;
    return el;
  }
  function row(parent,id) {
    const el = make('div',id,parent);
    el.className='row'; return el;
  }
  function number(id,parent,val) {
    make('label',id+'Label',parent).htmlFor=id;
    const el = make('input',id,parent);
    el.inputMode='numeric'; el.maxLength=6; el.value=val;
    el.onkeydown = e => { if(e.key==='Enter') id==='jump'?go():apply(); };
    return el;
  }
  const box=make('section','box',root);
  box.setAttribute('aria-label','LXPageCormorant');
  const header=make('header','',box);
  make('strong','',header).textContent='LXPageCormorant';
  btn('move',header,()=>host.toggleAttribute('data-left'),'⇆');
  btn('close',header,close,'×');
  const main=make('main','',box), languages=row(main,'languages');
  btn('en',languages,()=>chooseLanguage('en'),'English').lang='en';
  btn('zh',languages,()=>chooseLanguage('zh-CN'),'简体中文').lang='zh-CN';
  make('div','memory',main);
  const stats=make('div','stats',main);
  stats.setAttribute('aria-live','polite');
  make('div','current',stats); make('div','range',stats);
  const sizeRow=row(main);
  number('size',sizeRow,'20');
  btn('apply',sizeRow,apply);
  make('div','notice',main).setAttribute('role','status');
  btn('pick',main,()=>{mode='pick';target=null;message='';outline(null);render();ui.cycle.focus();});
  btn('cycle',main,cycle);
  btn('start',main,start);
  const controls=make('div','controls',main);
  make('div','stop',controls);
  const nav=row(controls);
  btn('prev',nav,()=>go(pages.page-1));btn('next',nav,()=>go(pages.page+1));
  const jump=row(controls);
  number('jump',jump,'1');btn('go',jump,()=>go());
  btn('accept',controls,()=>{
    if(!validateLive()) return;
    pages.adopt(currentNodes); extra=[]; showPage();
  });
  btn('restore',controls,close);
  make('p','note',main);

  function t(key,data={}) {
    return copy[key][Number(lang==='zh-CN')].replace(/\{(\w+)\}/g,(_,k)=>data[k]);
  }
  function render() {
    box.lang=lang;
    const active=mode==='active';
    for(const id of ['pick','cycle','start','prev','next','go','restore','note','memory','apply']) ui[id].textContent=t(id);
    for(const id of ['close','move']){
      ui[id].title=t(id);ui[id].setAttribute('aria-label',t(id));
    }
    for(const id of ['size','jump']) ui[id+'Label'].textContent=t(id);
    ui.en.setAttribute('aria-pressed',lang==='en');
    ui.zh.setAttribute('aria-pressed',lang==='zh-CN');
    ui.memory.hidden=!lostStorage;
    ui.stats.hidden=ui.controls.hidden=ui.apply.hidden=!active;
    ui.pick.hidden=active||mode==='pick';
    ui.cycle.hidden=active||mode==='idle';
    ui.start.hidden=mode!=='confirm';
    const hint=message||({idle:'intro',pick:'choosing',confirm:'found'})[mode];
    ui.notice.textContent=hint ? t(hint,{n:target?.childElementCount,t:pages?.total}) : '';
    if(active){
      ui.current.textContent=t('current',{p:pages.page,t:pages.total});
      ui.range.textContent=t('range',{a:pages.start+1,b:pages.end,n:pages.items.length});
      ui.next.disabled=pages.page===pages.total;
      ui.prev.disabled=pages.page===1;
      ui.stop.textContent=t(ui.next.disabled?'end':'pause');
      ui.accept.hidden=!extra.length;
      ui.accept.textContent=t('accept',{n:extra.length});
    }
  }
  async function chooseLanguage(value) {
    lang=value; render();
    try { await chrome.storage.local.set({language:value}); }
    catch { lostStorage=true; render(); }
  }
  function sync(changes,area) {
    if(area==='local' && changes.language){ lang=locale(changes.language.newValue);render(); }
  }

  // Only consider ordinary, uniform direct children. Never take ownership of a site's inline styles.
  const allowed='li,article,div,section,p,blockquote';
  const virtual=/virtual|recycl|windowed|react-window|virtuoso|spacer|infinite-loader/i;
  const suspect=el=>virtual.test([el.className,el.id,el.getAttribute('data-testid')].join(' ')) ||
    el.matches('[data-virtualized],[data-virtual-index],[data-item-index],[aria-rowcount],[aria-setsize],[aria-posinset],[aria-rowindex],[data-virtuoso-scroller]');
  function shape(el) {
    if(!el || !el.matches('ul,ol,div,main,section,aside,article,[role="feed"],[role="list"]') ||
      el===host || el.childElementCount<2 || el.childElementCount>2000 || el.closest('nav,form,header,footer,dialog,[contenteditable]'))return false;
    const first=el.firstElementChild;
    return first.matches(allowed) && Array.from(el.children).every(n=>n.tagName===first.tagName);
  }
  function safe(el) {
    if(!el?.isConnected || !shape(el) || [...el.childNodes].some(n=>n.nodeType===3 && n.data.trim()))return false;
    for(let a=el; a && a!==document.body;a=a.parentElement) if(suspect(a))return false;
    const style=getComputedStyle(el);
    if(style.transform!=='none'||style.flexDirection.endsWith('reverse')||style.display==='none')return false;
    const nodes=[...el.children];
    return nodes.every(n=>{
      if(suspect(n) || n.hidden || n.matches('[aria-hidden="true"],[inert]'))return false;
      const s=getComputedStyle(n);
      if(['absolute','fixed','sticky'].includes(s.position)||s.transform!=='none'||s.translate!=='none'||s.order!=='0')return false;
      return masked.has(n) || (s.visibility==='visible' && n.getClientRects().length>0);
    });
  }
  function outline(el) {
    preview=el;
    frame.hidden=!el;
    if(!el)return;
    const r=el.getBoundingClientRect();
    Object.assign(frame.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
  }
  function locate(el) {
    for(let n=el;n && n!==document.body;n=n.parentElement){
      if(shape(n))return n;
    }
    return null;
  }
  function confirm(el) {
    if(!safe(el)){target=null;mode='pick';message='virtual';outline(null);}
    else {target=el;mode='confirm';message='';outline(el);}
    render();
    if(target)ui.start.focus({preventScroll:true});
  }
  function cycle() {
    const choices=Array.from(document.querySelectorAll('ul,ol,main,section,article,div,[role="feed"],[role="list"]'))
      .slice(0,5000).filter(shape);
    const from=choices.indexOf(target);
    for(let i=1;i<=choices.length;i++){
      const el=choices[(from+i)%choices.length];
      if(safe(el)){confirm(el);return;}
    }
    message='none';render();
  }
  function intercept(e) {
    if(mode!=='pick' || e.composedPath().includes(host))return;
    e.preventDefault();e.stopImmediatePropagation();
    if(e.type==='click')confirm(locate(e.target));
  }
  for(const type of ['pointerdown','mousedown','mouseup','pointerup','click','auxclick'])
    window.addEventListener(type,intercept,{capture:true,signal});
  window.addEventListener('pointermove',e=>{
    if(mode==='pick' && !e.composedPath().includes(host))outline(locate(e.target));
  },{signal,passive:true});
  for(const type of ['scroll','resize'])window.addEventListener(type,()=>{if(preview)outline(preview);},{signal,capture:true,passive:true});
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();}
  },{signal,capture:true});
  box.addEventListener('keydown',e=>e.stopPropagation());

  const mask='data-lxpc-'+crypto.getRandomValues(new Uint32Array(2)).join('-');
  const masked=new Set();
  const hideSheet=new CSSStyleSheet();
  hideSheet.replaceSync('['+mask+']{display:none!important}');
  function release() {
    observer?.disconnect();
    for(const node of masked)node.removeAttribute(mask);
    masked.clear();
    document.adoptedStyleSheets=document.adoptedStyleSheets.filter(s=>s!==hideSheet);
    currentNodes=[];extra=[];target=list=pages=null;
    if(!signal.aborted)watchRemoval();
  }
  function stop() {
    release();mode='idle';message='changed';render();return false;
  }
  function validateLive() {
    if(!list || !safe(list))return stop();
    const now=[...list.children];
    if(!additions(currentNodes,now))return stop();
    currentNodes=now;extra=additions(pages.items,now);
    return true;
  }
  function showPage(reset=true) {
    const visible=new Set(pages.visible);
    for(const node of currentNodes){
      if(visible.has(node)){
        if(masked.delete(node))node.removeAttribute(mask);
      }else if(!masked.has(node)){
        node.setAttribute(mask,'');masked.add(node);
      }
    }
    if([...masked].some(n=>getComputedStyle(n).display!=='none'))return stop();
    if(reset){ui.jump.value=pages.page;ui.size.value=pages.size;message='';}
    render();
  }
  function start() {
    if(!integer(ui.size.value,100)){message='invalid';render();ui.size.focus();return;}
    if(!safe(target)){confirm(null);return;}
    list=target;currentNodes=Array.from(list.children);
    pages=new Pages(currentNodes,Number(ui.size.value));
    mode='active';outline(null);watchRemoval();
    document.adoptedStyleSheets=[...document.adoptedStyleSheets,hideSheet];
    observer=new MutationObserver(records=>{
      // Any in-place replacement or index mutation can mean row recycling.
      if(records.some(r=>r.target!==list || r.type!=='childList' ||
        [...r.removedNodes].some(n=>n.nodeType===1)))return stop();
      if(validateLive())showPage(false);
    });
    observer.observe(list,{childList:true,subtree:true,characterData:true,attributes:true,
      attributeFilter:['class','style','id','data-index','data-key','data-id','aria-setsize','aria-posinset','hidden','data-virtualized']});
    showPage();
    ui.jump.focus({preventScroll:true});
  }
  function apply() {
    if(!pages)return;
    if(!pages.resize(ui.size.value)){message='invalid';render();return;}
    showPage();
  }
  function go(raw=ui.jump.value) {
    if(!pages.go(raw)){message='out';render();return;}
    showPage();
    // No synthetic scrolling, link clicks or loader calls.
  }
  function close() {
    controller.abort();lifetime.disconnect();release();
    try{chrome.storage.onChanged.removeListener(sync);}catch{}
    host.remove();delete globalThis.lxpcOpen;
    if(beforeFocus?.isConnected)beforeFocus.focus({preventScroll:true});
  }
  const lifetime=new MutationObserver(()=>{
    if(!host.isConnected)close();
    else if(list && !list.isConnected)stop();
  });
  window.addEventListener('pagehide',close,{signal,once:true});
  globalThis.lxpcOpen=()=>{if(host.isConnected)close();};
  try {
    lang=locale((await chrome.storage.local.get('language')).language);
    chrome.storage.onChanged.addListener(sync);
  } catch { lostStorage=true; }
  if(signal.aborted)return;
  render();document.documentElement.append(host);
  function watchRemoval() {
    lifetime.disconnect();
    lifetime.observe(document.documentElement,{childList:true});
    for(let parent=list?.parentElement;parent;parent=parent.parentElement)
      lifetime.observe(parent,{childList:true});
  }
  watchRemoval();
  ui.pick.focus({preventScroll:true});
})();
