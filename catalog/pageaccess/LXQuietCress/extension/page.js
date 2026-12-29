// Runs only in the extension's isolated world after the popup action.
(() => {
  'use strict';
  const {match,semantic}=globalThis.LXQuietRules;
  const controls='button,a,[role="button"],[role="link"]';
  const excluded='textarea,input,select,script,style,noscript,template,code,pre,kbd,samp,time,svg,canvas,iframe,[hidden],[inert],[contenteditable]:not([contenteditable="false"]),[role="textbox"],lx-quiet-cress';
  const bodyText='p,h1,h2,h3,h4,h5,h6,blockquote,[role="heading"]';
  const usable='span,div,small,strong,b,em,i,output,dd,dt,li,label,abbr,footer,section,'+controls;
  function labelled(el) {
    return ['aria-label','title','data-testid','data-action','data-reaction','id'].some(k=>semantic(el.getAttribute(k))) ||
      Array.from(el.classList).some(k=>/count|btn|button/i.test(k) && semantic(k)) ||
      el.hasAttribute('data-like-count') || el.hasAttribute('data-reaction-count');
  }
  function identify(text){
    const el=text.parentElement;
    if(!el || !el.matches(usable) || el.closest(excluded) || el.isContentEditable)return null;
    const button=el.closest(controls);
    if(!button && el.closest(bodyText) && !(el.childElementCount===0 && labelled(el)))return null;
    const own=match(text.data);
    if(own && (button || el.childElementCount===0))return own;
    const bare=match(text.data,true);
    if(!bare || bare.label)return null;
    if(el.childElementCount===0 && labelled(el))return bare;
    // Never guess which of several numbers belongs to one action.
    const group=button || el.parentElement;
    if(!group || group.childElementCount>8 || group===document.body)return null;
    const combined=group.textContent;
    if(combined.length>95)return null;
    const m=match(combined);
    if(m && m.value===bare.value)return bare;
    if(combined.trim()===bare.value && labelled(group))return bare;
    return null;
  }
  const words={
    en:{bar:'Reaction counts',count:'hidden',prev:'Previous count',next:'Next count',show:'Reveal',hide:'Hide',stop:'Restore all',empty:'No matches yet',fold:'Minimize',expand:'Expand',current:'Selected'},
    'zh-CN':{bar:'反应计数',count:'处已隐藏',prev:'上一处',next:'下一处',show:'揭示',hide:'隐藏',stop:'全部恢复',empty:'暂未匹配',fold:'收起',expand:'展开',current:'已选'}
  };
  const mask='lxqc-mask',chosen='lxqc-chosen';
  globalThis.startQuietCress=lang=>{
    if(!/^https?:$/.test(location.protocol)||!document.body||!CSS.highlights||!globalThis.Highlight)return false;
    if(globalThis.quietSession){globalThis.quietSession.update(lang);return true;}
    if(CSS.highlights.has(mask)||CSS.highlights.has(chosen))return false;

    const sheet=new CSSStyleSheet();
    sheet.replaceSync('::highlight(lxqc-mask){color:transparent!important;background-color:#476dbb!important;text-shadow:none!important}'+
      '::highlight(lxqc-chosen){text-decoration:underline double #27c8b3}');
    document.adoptedStyleSheets=[...document.adoptedStyleSheets,sheet];
    const host=document.createElement('lx-quiet-cress');
    host.style.cssText='all:initial!important;position:fixed!important;bottom:18px!important;right:18px!important;z-index:2147483647!important;display:block!important;';
    const shadow=host.attachShadow({mode:'open'});
    const style=document.createElement('style');
    style.textContent='div{display:flex;max-width:calc(100vw - 52px);align-items:center;flex-wrap:wrap;gap:5px;background:#102653;color:white;border-radius:10px;padding:7px;font:14px/1.4 system-ui,sans-serif;box-shadow:0 4px 20px #10265338}button{border:0;border-radius:6px;padding:7px 10px;font:600 14px system-ui,sans-serif;color:white;background:#274679;cursor:pointer}button:focus-visible{outline:2px solid #93f6ed}button:hover{background:#385ca0}button:disabled{opacity:.64;cursor:default}#stop{color:#102653;background:white}#count{padding:0 6px}#fold{font-weight:700}';
    const panel=document.createElement('div');
    panel.setAttribute('role','group');
    shadow.append(style,panel);
    const nodes={};
    for(const key of ['fold','count','prev','next','peek','stop']){
      const el=document.createElement(key==='count'?'span':'button');
      if(key==='count')el.setAttribute('role','status');
      else el.type='button';
      nodes[key]=el;
      el.id=key;
      panel.append(el);
    }
    document.documentElement.append(host);
    const seen=new WeakSet();
    let list=[],index=0,folded=false,timer=0,stopped=false,selected=false;
    function paint(){
      const matches=new Highlight(),selection=new Highlight();
      for(const r of list) if(!seen.has(r.startContainer))matches.add(r);
      if(selected && list[index])selection.add(list[index]);
      CSS.highlights.set(mask,matches);
      CSS.highlights.set(chosen,selection);
      const w=words[lang],n=list.length;
      host.lang=lang;
      panel.setAttribute('aria-label','LXQuietCress · '+w.bar);
      const labels={prev:w.prev,next:w.next,peek:n&&seen.has(list[index].startContainer)?w.hide:w.show,stop:w.stop,fold:folded?w.expand:w.fold};
      for(const [id,el] of Object.entries(nodes)){
        el.hidden=folded && id!=='fold';
        if(id==='count'){
          el.dataset.hidden=String(matches.size);
          el.textContent=n?matches.size+' '+w.count+'  ·  '+(index+1)+' / '+n:w.empty;
          el.title=w.current;
        }else{
          el.textContent=({prev:'‹',next:'›',fold:folded?'LX':'−'})[id]||labels[id];
          el.title=labels[id];
          el.setAttribute('aria-label',labels[id]);
          el.disabled=(id==='peek' && !n)||(['prev','next'].includes(id)&&n<2);
        }
      }
    }
    function scan(){
      timer=0;
      if(stopped)return;
      if(!host.isConnected || !document.body){stop();return;}
      const previous=list[index]?.startContainer;
      list=[];
      const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
      for(let t=walker.nextNode();t;t=walker.nextNode()){
        if(t.length>95||!/[0-9]/.test(t.data))continue;
        const mark=identify(t);
        if(!mark)continue;
        const r=new Range();
        r.setStart(t,mark.start);
        r.setEnd(t,mark.end);
        if(r.getClientRects().length && getComputedStyle(t.parentElement).visibility==='visible')list.push(r);
      }
      index=Math.max(0,list.findIndex(r=>r.startContainer===previous));
      paint();
    }
    function queue(){
      if(!timer && !stopped)timer=setTimeout(scan,140);
    }
    function move(step,toggle=false,scroll=true){
      if(!list.length)return;
      index=(index+step+list.length)%list.length;
      const t=list[index].startContainer;
      if(toggle)seen.has(t)?seen.delete(t):seen.add(t);
      selected=true;
      if(scroll)t.parentElement?.scrollIntoView({block:'center',inline:'nearest'});
      paint();
    }
    function altClick(e){
      if(!e.altKey||e.button!==0||e.target===host)return;
      const i=list.findIndex(r=>e.composedPath().includes(r.startContainer.parentElement) && Array.from(r.getClientRects()).some(b=>b.left<=e.clientX && e.clientX<=b.right && b.top<=e.clientY && e.clientY<=b.bottom));
      if(i===-1)return;
      e.preventDefault();e.stopImmediatePropagation();
      if(e.type==='click'){index=i;move(0,true,false);}
    }
    const events=['pointerdown','mousedown','mouseup','pointerup','click'];
    const observer=new MutationObserver(queue);
    function stop(){
      stopped=true;
      clearTimeout(timer);
      observer.disconnect();
      for(const event of events)window.removeEventListener(event,altClick,true);
      window.removeEventListener('resize',queue);
      window.removeEventListener('pagehide',stop);
      chrome.runtime.onMessage.removeListener(message);
      CSS.highlights.delete(mask);
      CSS.highlights.delete(chosen);
      document.adoptedStyleSheets=document.adoptedStyleSheets.filter(s=>s!==sheet);
      host.remove();
      delete globalThis.quietSession;
    }
    function update(language){if(words[language]){lang=language;paint();}}
    function message(msg,sender,reply){
      if(sender.id!==chrome.runtime.id)return;
      if(msg.op==='stop')stop();
      if(msg.op==='language')update(msg.lang);
      reply(true);
    }
    nodes.prev.onclick=()=>move(-1);
    nodes.next.onclick=()=>move(1);
    nodes.peek.onclick=()=>move(0,true);
    nodes.stop.onclick=stop;
    nodes.fold.onclick=()=>{folded=!folded;paint();};
    globalThis.quietSession={update};
    chrome.runtime.onMessage.addListener(message);
    for(const event of events)window.addEventListener(event,altClick,true);
    window.addEventListener('resize',queue);
    window.addEventListener('pagehide',stop);
    observer.observe(document.documentElement,{childList:true,characterData:true,attributes:true,subtree:true,
      attributeFilter:['aria-label','class','hidden','title','style','contenteditable','role','data-testid','data-like-count','data-reaction-count']});
    scan();
    return true;
  };
})();
