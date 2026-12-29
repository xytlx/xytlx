(async()=>{
  'use strict';
  if(globalThis.stopBracken){globalThis.stopBracken();return}
  const core=globalThis.AltBracken;
  const words=globalThis.AltWords;
  const anchor=document.activeElement;
  const host=document.createElement('div');
  host.dataset.lxReader='';
  const root=host.attachShadow({mode:'open'});
  const mark='data-lx-'+crypto.getRandomValues(new Uint32Array(4)).join('-');
  const sheet=new CSSStyleSheet();
  sheet.replaceSync('['+mark+']{display:none!important}');
  const controller=new AbortController();
  const gone=controller.signal;
  const hidden=new Map();
  let lang='en',paused=false,groups=[],exceptions=new WeakSet(),error='',frame=0,warning=false;
  const t=(k,vals={})=>words[lang][k].replace(/\{(\w+)\}/g,(_,key)=>vals[key]);
  const el=(tag,text='',cls='')=>{
    const e=document.createElement(tag);e.textContent=text;e.className=cls;return e;
  };
  function important(n,props){
    for(const [key,val] of Object.entries(props))n.style.setProperty(key,val,'important');
  }
  important(host,{all:'initial',position:'fixed',right:'18px',top:'18px',width:'min(428px, calc(100vw - 36px))',
    display:'block','z-index':'2147483647',direction:'ltr','color-scheme':'light'});
  root.innerHTML='<style>'+
    '*{box-sizing:border-box}section{display:flex;flex-direction:column;color:#1c3929;background:#f5f8fa;border:1px solid #acbcab;max-height:calc(100dvh - 36px);overflow:auto;box-shadow:0 12px 40px #142a2024;border-radius:15px;font:15px/1.45 "Segoe UI","Microsoft YaHei",sans-serif;scrollbar-color:#9fa7b3 #f3f5f8}'+
    'header,.row,footer{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap}header{background:#234b35;color:#fcfcfe;padding:14px 18px}b{font:bold 20px Georgia}header button{border:1px solid #94ac93;background:none;color:white;font-size:13px;padding:4px 8px}header button[aria-pressed=true]{background:#f3f6fa;color:#244936}'+
    'button,select{font:600 14px "Segoe UI","Microsoft YaHei",sans-serif;color:#20482f;border:1px solid #98a2ae;background:#fdfefe;min-height:32px;border-radius:6px;padding:5px 9px;cursor:pointer;max-width:100%}button:hover{background:#e0f1e9;color:#143323}button:focus-visible,select:focus-visible,div:focus-visible{outline:3px solid #3a72e3;outline-offset:2px}header button:focus-visible{outline-color:#c4d6f9}'+
    '.tools{padding:16px 18px 12px;border-bottom:1px solid #d1d6dd}h2{font:normal 28px Georgia,"Microsoft YaHei",serif;letter-spacing:-.5px;margin:0}.stats{font-size:14px;margin:5px 0 14px;color:#455d4c}select{min-height:38px;padding:7px 4px}#mode{flex:auto}.row{margin-top:9px}.link{border:0;background:transparent;padding:4px;color:#285c40;text-decoration:underline;text-underline-offset:3px}'+
    '#rows{overflow:auto;min-height:105px;flex:auto;padding:0 18px;background:#fdfefe;overflow-wrap:anywhere}.result{padding:13px 0 16px;border-bottom:1px solid #d8dde4}.result:last-child{border:0}.result .row{margin:0 0 6px;justify-content:flex-start;gap:9px}strong{font-size:14px;font-weight:600}.status{padding:3px 7px;border-radius:5px;background:#dff0e8;color:#255939;font-size:13px;font-weight:600}.gap{color:#1148b7;background:#e4ebfb}.result button{margin-left:auto}p{margin:4px 0;font:20px/1.35 Georgia,"Microsoft YaHei",serif;white-space:pre-wrap}small,.note{font-size:14px;color:#485f4e;display:block;margin-top:5px}footer{padding:12px 18px;border-top:1px solid #cfd4dc}#close{background:#28583e;color:white}#close:hover{background:#1a3b2a}#warn{color:#174eba}'+
    '@media(max-height:540px){#rows{overflow:visible;min-height:0}.tools{padding:10px 14px}header{padding:8px 14px}}'+
    '</style><section aria-labelledby="title"><header><b>LXAltBracken</b><div><button id="en" lang="en">English</button> <button id="zh" lang="zh-CN">简体中文</button></div></header>'+
    '<div class="tools"><h2 id="title" data-t="title"></h2><div class="stats" id="count" role="status"></div>'+
    '<div class="row"><select id="scope"><option value="article" data-t="article"></option><option value="li" data-t="li"></option><option value="section" data-t="section"></option></select>'+
    '<select id="mode"><option value="off" data-t="off"></option><option value="any" data-t="any"></option><option value="all" data-t="all"></option></select></div>'+
    '<div class="row"><button id="pause"></button><button id="refresh" class="link" data-t="recheck"></button><button class="link" id="move" data-t="move"></button></div>'+
    '<div id="warn" role="status"></div></div><div id="rows" tabindex="0" role="region"></div>'+
    '<footer><button id="close" data-t="close"></button><span id="total"></span></footer></section>';
  const $=id=>root.getElementById(id);
  const mode=$('mode'),scope=$('scope'),rows=$('rows');
  const observer=new MutationObserver(()=>{
    if(!paused&&!frame)frame=requestAnimationFrame(()=>{frame=0;scan()});
  });
  function listen(){
    if(!paused&&!gone.aborted)observer.observe(document.documentElement,{subtree:true,childList:true,
      attributes:true,characterData:true,attributeFilter:['alt','role','aria-hidden','aria-label','aria-labelledby','aria-description','aria-describedby','title','id','hidden']});
  }
  function clearEntry(entry){
    const slot=hidden.get(entry);
    if(!slot)return;
    const hadFocus=slot===document.activeElement;
    entry.removeAttribute(mark);
    slot.remove();hidden.delete(entry);
    if(hadFocus)mode.focus({preventScroll:true});
  }
  function show(entry){
    exceptions.add(entry);
    clearEntry(entry);render();
    entry.scrollIntoView({block:'center',inline:'nearest'});
  }
  function hide(entry,caption){
    if(!hidden.has(entry)){
      const gap=document.createElement('div');
      gap.dataset.lxGap='';
      important(gap,{all:'initial',display:'block',margin:'12px 0',direction:'ltr'});
      const shadow=gap.attachShadow({mode:'open'});
      shadow.innerHTML='<style>div{display:flex;flex-wrap:wrap;background:#dcf3f6;color:#1444a5;padding:14px 18px;align-items:center;justify-content:space-between;gap:12px;border:1px dashed #5f7bb1;border-radius:9px;font:600 16px/1.4 "Segoe UI","Microsoft YaHei",sans-serif}button{font:600 15px "Segoe UI","Microsoft YaHei",sans-serif;padding:8px 15px;border:1px solid #76818f;color:#244e35;background:#fdfefe;border-radius:7px;cursor:pointer}button:focus-visible{outline:3px solid #1f60e3;outline-offset:3px}button:hover{background:#d2ebe1}</style><div><span></span><button type="button"></button></div>';
      shadow.querySelector('button').onclick=e=>{if(e.isTrusted)show(entry)};
      entry.before(gap);
      hidden.set(entry,gap);
      entry.setAttribute(mark,'');
    }
    const gap=hidden.get(entry);
    gap.lang=lang;
    gap.shadowRoot.querySelector('span').textContent=caption;
    gap.shadowRoot.querySelector('button').textContent=t('show');
  }
  function render(){
    if(gone.aborted)return;
    observer.disconnect();
    const scroll=rows.scrollTop,previous=root.activeElement?.dataset.jump;
    const frag=document.createDocumentFragment();
    let total=0,gaps=0;
    const toHide=new Set();
    groups.forEach(({node,items})=>{
      if(node?.isConnected&&!exceptions.has(node)&&core.fold(items,mode.value)&&
        node.style.getPropertyPriority('display')!=='important'&&
        !node.contains(document.activeElement)&&!node.contains(host)&&!node.closest('[hidden],form,[contenteditable]')&&
        !node.querySelector('form,textarea,input,[contenteditable]')&&!node.querySelector(scope.value==='article'?'article,[role="article"]':scope.value)&&
        (hidden.has(node)||getComputedStyle(node).display!=='none'))toHide.add(node);
    });
    for(const [entry,slot] of hidden){
      if(!toHide.has(entry)||slot.nextSibling!==entry)clearEntry(entry);
    }
    const add=(row,entry)=>{
      const n=++total,block=el('div','','result'),meta=el('div','','row');
      if(row.gap)gaps++;
      const jump=el('button',t('jump'),'link');jump.dataset.jump=n;
      jump.setAttribute('aria-label',t('jump')+' · '+t('image',{n}));
      jump.onclick=e=>{
        if(!e.isTrusted)return;
        if(hidden.has(entry))show(entry);
        row.image.scrollIntoView({block:'center',inline:'center'});
      };
      meta.append(el('strong',t('image',{n:String(n).padStart(2,'0')})),el('span',t(row.kind),'status'+(row.gap?' gap':'')),jump);
      block.append(meta);
      if(row.alt?.trim())block.append(el('p',row.alt));
      else block.append(el('small',t(row.alt===null?'missingAlt':'blankAlt')));
      for(const [k,v] of row.notes){
        block.append(el('small',k),el('p',v));
      }
      if(row.unresolved)block.append(el('small',t('broken')));
      if(!entry)block.append(el('small',t('solo')));
      frag.append(block);
    };
    groups.forEach(({node,items},index)=>{
      if(toHide.has(node)){
        const caption=t('hidden',{n:index+1,g:items.filter(x=>x.gap).length});
        hide(node,caption);
        if(getComputedStyle(node).display!=='none'){
          clearEntry(node);
          for(const row of items)add(row,node);
          return;
        }
        const block=el('div','','result'),meta=el('div','','row'),button=el('button',t('show'));
        button.onclick=e=>{if(e.isTrusted)show(node)};
        button.dataset.jump=total+1;
        meta.append(el('strong',caption,'status gap'),button);block.append(meta);frag.append(block);
        total+=items.length;gaps+=items.filter(x=>x.gap).length;
      }else for(const row of items)add(row,node);
    });
    if(!total)frag.append(el('p',t(error||'emptyFeed')));
    frag.append(el('div',t('hint'),'result note'));
    rows.replaceChildren(frag);
    $('count').textContent=t('summary',{n:total,g:gaps});
    $('total').textContent=t('folded',{n:hidden.size});
    $('pause').textContent=t(paused?'resume':'pause');
    $('warn').textContent=warning?t('persist'):'';
    if(previous)([...rows.querySelectorAll('button')].find(b=>b.dataset.jump===previous)||rows).focus({preventScroll:true});
    rows.scrollTop=scroll;
    listen();
  }
  function scan(){
    if(!host.isConnected){stop();return}
    try{
      const selector=scope.value==='article'?'article,[role="article"]':scope.value;
      groups=core.collect(document,selector,true);
      error='';
    }catch(e){groups=[];error=e.message==='limit'?'limit':'failure'}
    render();
  }
  function translate(value){
    lang=value==='zh-CN'?'zh-CN':'en';
    host.lang=lang;
    root.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));
    for(const id of ['zh','en'])$(id).setAttribute('aria-pressed',String(id==='en'?lang==='en':lang==='zh-CN'));
    scope.setAttribute('aria-label',t('scope'));mode.setAttribute('aria-label',t('filter'));
    rows.setAttribute('aria-label',t('feed'));
    mode.title=t('hint');
  }
  function sync(changes,area){
    if(area==='local'&&changes.lang&&!gone.aborted){translate(changes.lang.newValue);render()}
  }
  function stop(){
    if(gone.aborted)return;
    const focused=document.activeElement;
    const restore=focused===host||[...hidden.values()].includes(focused);
    controller.abort();observer.disconnect();cancelAnimationFrame(frame);
    try{chrome.storage.onChanged.removeListener(sync)}catch{}
    for(const node of hidden.keys())clearEntry(node);
    document.adoptedStyleSheets=document.adoptedStyleSheets.filter(x=>x!==sheet);
    host.remove();delete globalThis.stopBracken;
    if(restore&&anchor?.isConnected)anchor.focus({preventScroll:true});
  }
  globalThis.stopBracken=stop;
  try{
    let pref;
    try{pref=(await chrome.storage.local.get('lang')).lang;chrome.storage.onChanged.addListener(sync)}catch{warning=true}
    if(gone.aborted)return;
    translate(pref);
    for(const id of ['zh','en'])$(id).onclick=async e=>{
      if(!e.isTrusted)return;
      translate(id==='zh'?'zh-CN':'en');render();
      try{await chrome.storage.local.set({lang})}catch{warning=true;render()}
    };
    mode.onchange=()=>{exceptions=new WeakSet();render()};
    scope.onchange=()=>{exceptions=new WeakSet();scan()};
    $('refresh').onclick=scan;
    $('pause').onclick=()=>{
      paused=!paused;
      if(paused){observer.disconnect();cancelAnimationFrame(frame);frame=0;render()}
      else scan();
    };
    $('move').onclick=()=>{
      const left=host.style.right!=='auto';
      important(host,{right:left?'auto':'18px',left:left?'18px':'auto'});
    };
    $('close').onclick=stop;
    root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();stop()}});
    window.addEventListener('pagehide',stop,{signal:gone,once:true});
    document.adoptedStyleSheets=[...document.adoptedStyleSheets,sheet];
    document.documentElement.append(host);
    $('count').textContent=t('pending');
    scan();
    mode.focus({preventScroll:true});
  }catch(e){stop();throw e}
})();
