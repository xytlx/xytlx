'use strict';
(async()=>{
  const previous=globalThis.lxProseClose;
  previous?.();
  const host=document.createElement('lx-prose-thicket');
  const root=host.attachShadow({mode:'closed'});
  const panelStyle=new CSSStyleSheet();
  panelStyle.replaceSync(LXStyle);
  root.adoptedStyleSheets=[panelStyle];
  const marks=new CSSStyleSheet();
  marks.replaceSync(globalThis.LXMarks);
  document.adoptedStyleSheets=[...document.adoptedStyleSheets,marks];
  host.style.cssText='all:initial!important;position:fixed!important;z-index:2147483647!important;top:22px!important;right:22px!important;width:min(394px,calc(100vw - 44px))!important;display:block!important;direction:ltr!important';
  let left=false,closed=false;
  const move=()=>{
    left=!left;
    host.style.removeProperty(left?'right':'left');
    host.style.setProperty(left?'left':'right','22px','important');
  };
  function close(){
    if(closed)return;
    closed=true;
    for(const key of ['phrase','opening','transition','focus'])CSS.highlights.delete('lxpt-'+key);
    document.adoptedStyleSheets=document.adoptedStyleSheets.filter(x=>x!==marks);
    host.remove();window.removeEventListener('pagehide',close);
    chrome.storage?.onChanged.removeListener(sync);
    delete globalThis.lxProseClose;
  }
  globalThis.lxProseClose=close;
  window.addEventListener('pagehide',close);
  let lang='en',ui;
  try{lang=(await chrome.storage.local.get('lang')).lang}catch{}
  if(closed)return;
  function sync(changes,area){if(area==='local'&&changes.lang)ui.setLanguage(changes.lang.newValue)}
  async function save(lang){try{await chrome.storage.local.set({lang})}catch{}}
  let pieces=[];
  function valid(){
    return pieces.every(row=>row.parts.every(({node,from,to,value})=>
      node.isConnected && node.substringData(from,to-from)===value));
  }
  function locate(h,r,jump){
    if(!jump)return;
    const bounds=r.getBoundingClientRect();
    if(bounds.top<60||bounds.bottom>innerHeight-50){
      r.startContainer.parentElement.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
      const rect=r.getBoundingClientRect();
      if(rect.top<0||rect.bottom>innerHeight)window.scrollBy(0,rect.top-innerHeight/2);
    }
    const rect=r.getBoundingClientRect(),box=host.getBoundingClientRect();
    if(rect.bottom>box.top && rect.top<box.bottom && rect.right>box.left && rect.left<box.right){
      if((left?innerWidth-rect.right:rect.left)>box.width+22)move();
    }
  }
  function range({p,a,b}){
    const parts=pieces[p].parts;
    const start=parts.find(x=>x.index+x.value.length>a);
    const end=parts.find(x=>x.index+x.value.length>=b);
    const r=document.createRange();
    r.setStart(start.node,start.from+a-start.index);
    r.setEnd(end.node,end.from+b-end.index);
    return r;
  }
  function extract(selection){
    const skip='script,style,template,noscript,form,input,textarea,select,button,option,code,pre,kbd,samp,var,svg,canvas,iframe,object,embed,[hidden],[inert],[aria-hidden="true"],[contenteditable],[role="textbox"],[role="searchbox"],[role="combobox"],[role="code"]';
    const base=selection.commonAncestorContainer;
    const tree=document.createTreeWalker(base,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{
      acceptNode:n=>selection.intersectsNode(n)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT
    });
    const cache=new WeakMap();
    function inspect(el){
      if(!el)return {block:null};
      if(cache.has(el))return cache.get(el);
      const css=getComputedStyle(el);
      const info=el.matches(skip)||el===host||el.isContentEditable||css.display==='none'||
        css.visibility!=='visible'||css.contentVisibility==='hidden'||Number(css.opacity)===0||
        css.fontSize==='0px'||css.webkitTextSecurity!=='none'||css.clipPath!=='none'||
        css.color==='rgba(0, 0, 0, 0)'||css.clip==='rect(0px, 0px, 0px, 0px)'||
        (css.display!=='inline'&&((['hidden','clip'].includes(css.overflowY)&&el.clientHeight<=1)||
          (['hidden','clip'].includes(css.overflowX)&&el.clientWidth<=1)))
        ?{skip:true}:inspect(el.parentElement);
      const data=info.skip||['inline','contents'].includes(css.display)?info:{block:el};
      cache.set(el,data);
      return data;
    }
    const data=[];
    let row,count=0,seen=0;
    for(let node=base;node;node=tree.nextNode()){
      if(++seen>20000)throw new RangeError();
      if(node.nodeType!==Node.TEXT_NODE){
        if(node.nodeName==='BR'||node.matches?.(skip))row=null;
        continue;
      }
      const {skip:omit,block}=inspect(node.parentElement);
      if(omit){row=null;continue}
      const from=node===selection.startContainer?selection.startOffset:0;
      const to=node===selection.endContainer?selection.endOffset:node.length;
      if(to<=from)continue;
      const rect=document.createRange();rect.setStart(node,from);rect.setEnd(node,to);
      if(![...rect.getClientRects()].some(r=>r.width>0&&r.height>0&&r.right+scrollX>0&&r.bottom+scrollY>0)){
        row=null;
        continue;
      }
      count+=to-from;if(count>30000)throw new RangeError();
      const value=node.substringData(from,to-from);
      if(!row||row.block!==block){row={block,text:'',parts:[]};data.push(row)}
      row.parts.push({node,from,to,index:row.text.length,value});
      row.text+=value;
    }
    return data.filter(row=>row.text.trim());
  }
  const sel=window.getSelection();
  const selection=sel?.rangeCount&&!sel.isCollapsed?sel.getRangeAt(0).cloneRange():null;
  document.documentElement.append(host);
  root.addEventListener('keydown',e=>{
    e.stopPropagation();if(e.key==='Escape')close();
  });
  ui=LXUI.create(root,{close,move,range,valid,locate,lang,save});
  chrome.storage?.onChanged.addListener(sync);
  ui.load([],null,'working');
  requestAnimationFrame(()=>{
    if(closed)return;
    try{
      if(selection)pieces=extract(selection);
      if(!pieces.length){ui.load([],null,'pick');return}
      ui.load(pieces.map(x=>x.text),range);
      sel.removeAllRanges();
    }catch(e){ui.load([],null,e instanceof RangeError?'large':'failed')}
  });
})();
