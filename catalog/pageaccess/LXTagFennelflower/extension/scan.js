'use strict';
// Executed by scripting in the main frame's isolated world, never in page JS.
function readPage(target) {
  if (!/^https?:$/.test(location.protocol)) return {error:'denied'};
  const api=topicTools();
  const selected=window.getSelection();
  const range=selected?.rangeCount && !selected.isCollapsed ? selected.getRangeAt(0) : null;
  const selector='article,[role="article"]';
  const excluded='script,style,template,noscript,iframe,canvas,svg,code,pre,kbd,samp,nav,form,input,textarea,select,button,[hidden],[inert],[aria-hidden="true"],[contenteditable],[role="textbox"],[role="searchbox"],a[href^="#"]:not([rel~="tag"])';
  const cache=new WeakMap();
  function visible(el){
    if(!el || el.closest(excluded)) return false;
    if(cache.has(el))return cache.get(el);
    const ok=el.checkVisibility({opacityProperty:true,visibilityProperty:true,checkOpacity:true,checkVisibilityCSS:true}) ||
      (getComputedStyle(el).display==='contents' && visible(el.parentElement));
    cache.set(el,ok);
    return ok;
  }
  let budget=500000, visits=0;
  const guard=ok=>{if(!ok)throw new RangeError('limit')};
  // Re-read text nodes for positioning. References contain no body or link.
  function textOf(el,selection){
    const walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);
    let text='', previous=null;
    for(let node=walk.nextNode();node;node=walk.nextNode()){
      guard(++visits<=75000);
      if(node.nodeType===1){
        if(node.matches('br,hr,'+excluded))previous=null;
        continue;
      }
      const parent=node.parentElement;
      if(selection && !selection.intersectsNode(node))continue;
      if(!selection && parent.closest(selector)!==el)continue;
      if(!visible(parent))continue;
      const start=selection?.startContainer===node ? selection.startOffset : 0;
      const end=selection?.endContainer===node ? selection.endOffset : node.length;
      guard((budget-=end-start)>=0);
      const block=parent.closest('p,div,article,section,li,td,header,footer,blockquote,h1,h2,h3,h4,h5,h6,[role="article"]') || el;
      if(text && block!==previous)text+=' ';
      text+=node.data.slice(start,end);
      previous=block;
    }
    return text.replace(/\s+/gu,' ').trim();
  }
  const nodes=globalThis.lxFennelNodes ||= new WeakMap();
  function signature(el,text){
    if(!nodes.has(el)) nodes.set(el,crypto.getRandomValues(new Uint32Array(1))[0]);
    let value=17;
    for(let i=0;i<text.length;i++)value=(Math.imul(value,31)+text.charCodeAt(i))>>>0;
    return nodes.get(el)+'-'+text.length+'-'+value;
  }
  try{
    const rows=[];
    const common=range?.commonAncestorContainer;
    const candidates=range ? [common.nodeType===1?common:common.parentElement] : document.querySelectorAll(selector);
    guard(candidates.length<=5000);
    for(let i=0;i<candidates.length;i++){
      if(target && (target.slot!==i || target.selection!==!!range)) continue;
      const el=candidates[i];
      if(!el || el.closest(excluded) || (!range && !visible(el)))continue;
      const text=textOf(el,range);
      if(!text)continue;
      const stamp=signature(el,text);
      if(target){
        if(stamp!==target.stamp)return {error:'stale'};
        const focus=range ? (range.startContainer.parentElement?.closest(selector) || el) : el;
        focus.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
        const border={outline:'4px solid #6445bf',outlineOffset:'4px',backgroundColor:'#cff7fa',color:'#201c39'};
        focus.animate([border,border],{duration:6500});
        return {ok:true};
      }
      const labels=api.extract(text);
      const excerpt=labels.length ? [...text].slice(0,110).join('') : '';
      rows.push({labels,excerpt:excerpt+(text.length>excerpt.length?'…':''),ref:{slot:i,stamp,selection:!!range}});
      guard(rows.length<=1000);
    }
    return target ? {error:'stale'} : {rows,selection:!!range};
  }catch(e){return {error:e.message==='limit'?'limit':'denied'}}
}

let tabId, documentId;
async function scanPage(ref){
  if(!ref){
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    tabId=tab.id;
    const [main]=await chrome.scripting.executeScript({target:{tabId},files:['core.js']});
    documentId=main.documentId;
  }
  const [injection]=await chrome.scripting.executeScript({
    target:{tabId,documentIds:[documentId]},func:readPage,args:[ref||null]
  });
  return injection.result;
}
