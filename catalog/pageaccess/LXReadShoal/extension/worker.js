'use strict';
// Executed only in the active top frame, in the extension's isolated world.
function captureSelection() {
  if (!['http:','https:'].includes(location.protocol)) return {error:'denied'};
  const selection=window.getSelection();
  const excluded='input,textarea,select,option,script,style,noscript,template,[contenteditable],[role="textbox"],[hidden],[inert],[aria-hidden="true"]';
  if (!selection?.rangeCount || selection.isCollapsed || document.activeElement?.closest(excluded))
    return {error:'missing'};
  const range=selection.getRangeAt(0);
  const root=range.commonAncestorContainer;
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{
    acceptNode(node) {
      if(!range.intersectsNode(node)) return NodeFilter.FILTER_REJECT;
      if (node.nodeType===1 && node.matches(excluded)) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    }
  });
  let raw='', clean='', block=null, count=0;
  for(let node=root;node;node=walker.nextNode()) {
    if (++count>30000) return {error:'large'};
    if (node.nodeType===1) {
      if (node.tagName==='BR') { raw+='\n';clean+='\n'; }
      continue;
    }
    const parent=node.parentElement;
    if (!parent || parent.closest(excluded) || !parent.checkVisibility({visibilityProperty:true,opacityProperty:true})) continue;
    const from=node===range.startContainer ? range.startOffset : 0;
    const to=node===range.endContainer ? range.endOffset : node.length;
    if (to-from>60000) return {error:'large'};
    const part=node.substringData(from,to-from);
    if (!part) continue;
    const container=parent.closest('p,li,pre,blockquote,div,article,section,h1,h2,h3,h4,h5,h6,td,th');
    if (block && container!==block) { raw+='\n';clean+='\n'; }
    block=container;
    raw+=part;
    clean+=parent.closest('pre,code,samp,kbd')?' ':part;
    if(raw.length>60000 || clean.length>60000) return {error:'large'};
  }
  return raw.trim()?{raw,clean}:{error:'missing'};
}

// A one-shot in-memory handoff. Only a random ticket travels in the URL.
async function openReader(tab) {
  let result;
  try {
    const [frame]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:captureSelection});
    result=frame?.result || {error:'denied'};
  } catch { result={error:'denied'}; }
  const ticket=crypto.randomUUID();
  const url=chrome.runtime.getURL('reader.html');
  function finish() {
    chrome.runtime.onMessage.removeListener(deliver);
    clearTimeout(expiry);
    result=null;
  }
  function deliver(request,sender,reply) {
    if(sender.id!==chrome.runtime.id || sender.url?.split('#')[0]!==url || request?.ticket!==ticket) return;
    reply(result);
    finish();
  }
  const expiry=setTimeout(finish,15000);
  chrome.runtime.onMessage.addListener(deliver);
  try { await chrome.tabs.create({url:url+'#'+ticket,windowId:tab.windowId}); }
  catch { finish(); }
}
chrome.action.onClicked.addListener(openReader);
