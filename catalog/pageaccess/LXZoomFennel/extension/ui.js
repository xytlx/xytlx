(() => {
  'use strict';
  const ns='http://www.w3.org/2000/svg';
  const paths={
    open:'M3 19V5h7l2 3h9v4M3 19l3-8h16l-3 8z',
    sample:'M3 4h18v16H3zM3 17l6-7 5 6 3-3 4 5M15 8h.1',
    install:'M4 4h6a3 3 0 1 1 6 0h4v6a3 3 0 1 0 0 6v4H4v-5a3 3 0 1 0 0-6z',
    fit:'M3 9V4h6m6 0h6v5m0 6v5h-6m-6 0H3v-5M8 9h8v6H8z',
    actual:'M4 4h16v16H4zM8 13l5-5m-5 0h5v5m3-2v5h-5',
    reset:'M4 9a9 9 0 1 1 0 7M4 3v6h6',less:'M5 12h14',more:'M5 12h14m-7-7v14',
    close:'M5 5l14 14M19 5L5 19',back:'M20 12H4l7-7m-7 7l7 7',
    pan:'M12 2v20M2 12h20M9 5l3-3 3 3m0 14l-3 3-3-3M5 9l-3 3 3 3m14 0l3-3-3-3',
    scroll:'M6 8a6 6 0 0 1 12 0v8a6 6 0 0 1-12 0zM12 6v4',
    keys:'M2 5h20v14H2zM6 9h.2m3.8 0h.2m3.8 0h.2m3.8 0h.2M6 12h.2m3.8 0h.2m3.8 0h.2m3.8 0h.2M8 15h8',
    guide1:'M4 3h16v18H4zM12 3v10m-4-4 4 4 4-4m-8 8h8',
    guide2:'M3 5h18v15H3zM3 10h18M6 7.5h.1m3 0h.1',guide3:'M3 19V5h7l2 3h9v4M3 19l3-8h16l-3 8z',
    guide4:'M4 3l5 17 3-7 7-3zM14 14l6 6'
  };
  function el(parent,tag,cls,id){
    const e=document.createElement(tag);
    if(cls)e.className=cls;
    if(id)e.id=id;
    parent.append(e);
    return e;
  }
  function graphic(parent,key){
    const svg=document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 24 24'); svg.setAttribute('aria-hidden','true');
    const path=document.createElementNS(ns,'path');
    for(const [k,v] of Object.entries({d:paths[key],stroke:'currentColor','stroke-width':1.8,fill:'none','stroke-linecap':'round','stroke-linejoin':'round'}))path.setAttribute(k,v);
    svg.append(path);parent.append(svg);
  }
  function brand(parent){
    const box=el(parent,'h1','brand');
    const svg=document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 128 128');svg.setAttribute('aria-hidden','true');
    for(const [tag,attrs] of [
      ['rect',{width:128,height:128,rx:29,fill:'#f5b968'}],
      ['path',{d:'M78 78l28 28',stroke:'#1e2626','stroke-width':15,'stroke-linecap':'round'}],
      ['circle',{cx:55,cy:54,r:36,stroke:'#1e2626','stroke-width':11,fill:'#fff2d9'}],
      ['path',{d:'M36 70c1-22 12-29 38-34-1 21-10 34-29 36l17-22z',fill:'#215047'}]
    ]){
      const n=document.createElementNS(ns,tag);
      for(const [k,v]of Object.entries(attrs))n.setAttribute(k,v);
      svg.append(n);
    }
    box.append(svg,'LXZoomFennel');
  }
  function style(root){
    const sheet=new CSSStyleSheet();
    sheet.replaceSync(LXZF.css);
    root.adoptedStyleSheets=[...root.adoptedStyleSheets,sheet];
  }
  function ui(root,lang,save){
    let active=LXZF.language(lang);
    const t=key=>LXZF.messages[key][active==='zh-CN'?1:0];
    const translate=()=>{
      root.lang=active;
      for(const n of root.querySelectorAll('[data-text]'))n.textContent=t(n.dataset.text);
      for(const n of root.querySelectorAll('[data-label]')){
        n.setAttribute('aria-label',t(n.dataset.label));
        if(n.tagName==='BUTTON')n.title=t(n.dataset.label);
      }
      for(const n of root.querySelectorAll('[data-language]'))n.setAttribute('aria-pressed',String(n.dataset.language===active));
    };
    function text(n,key){n.dataset.text=key;n.textContent=t(key);return n}
    function label(n,key){n.dataset.label=key;n.setAttribute('aria-label',t(key));return n}
    function button(parent,id,key,fn,icon,cls){
      const b=el(parent,'button',cls,id);b.type='button';
      if(icon)graphic(b,icon);
      if(key)text(el(b,'span'),key);
      else if(icon)label(b,icon);
      b.addEventListener('click',fn);return b;
    }
    function set(value){active=LXZF.language(value);translate()}
    function languages(parent){
      const group=label(el(parent,'div','languages'),'keyLang');group.role='group';
      for(const [id,value,title] of [['en','en','English'],['zh','zh-CN','简体中文']]){
        const b=button(group,id,null,()=>{set(value);save(value)});
        b.dataset.language=value;b.lang=value;b.textContent=title;
      }
    }
    function modal(id,name){
      const dlg=label(el(root,'dialog','',id),name);
      const head=el(dlg,'div','dialogtop');text(el(head,'h2'),name);
      button(head,'',null,()=>dlg.close(),'close');
      return dlg;
    }
    set(active);
    return {t,text,label,button,languages,modal,translate,set,lang:()=>active};
  }
  Object.assign(LXZF,{el,brand,graphic,style,ui});
})();
