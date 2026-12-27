'use strict';
// Runs once per action, in the isolated world of the top document only.
function markCaret(ticket) {
  const field=document.activeElement;
  delete globalThis.ingotCaret;
  if(!['http:','https:'].includes(location.protocol)) return {error:'restricted'};
  if(!(field instanceof HTMLTextAreaElement) || field.matches(':disabled,[readonly]') ||
      field.closest('[inert],[hidden]') || !field.checkVisibility({opacityProperty:true,visibilityProperty:true}) ||
      !['','on','off'].includes(field.autocomplete)) return {error:'noTarget'};
  const pos=field.selectionStart;
  if(pos!==field.selectionEnd) return {error:'selection'};
  const ref=new WeakRef(field);
  const size=field.textLength;
  const created=Date.now();
  const address=location.href;
  // Keep only a short-lived reference and positions. No note content leaves the page.
  globalThis.ingotCaret=(token,text)=>{
    if(token!==ticket) return 'stale';
    const el=ref.deref();
    if(!el || Date.now()-created>900000 || address!==location.href ||
       el!==document.activeElement || !el.isConnected || el.matches(':disabled,[readonly]') ||
       el.closest('[inert],[hidden]') || !el.checkVisibility({opacityProperty:true,visibilityProperty:true}) ||
       !['','on','off'].includes(el.autocomplete) || el.selectionStart!==pos || el.selectionEnd!==pos ||
       el.textLength!==size || document.visibilityState!=='visible') return 'stale';
    const box=el.getBoundingClientRect();
    if(box.width<20 || box.height<16 || box.bottom<=0 || box.top>=innerHeight || box.right<=0 || box.left>=innerWidth) return 'stale';
    const insertion=(pos?'\n\n':'')+text+(pos<size?'\n\n':'');
    if(el.maxLength>=0 && size+insertion.length>el.maxLength) return 'full';
    delete globalThis.ingotCaret;
    el.setRangeText(insertion,pos,pos,'end');
    el.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:insertion}));
    return 'inserted';
  };
  field.addEventListener('input',()=>{
    if(globalThis.ingotTicket===ticket) delete globalThis.ingotCaret;
  },{once:true});
  globalThis.ingotTicket=ticket;
  return {origin:location.origin};
}

chrome.action.onClicked.addListener(async tab=>{
  const ticket=crypto.randomUUID();
  let info;
  try {
    const current=await chrome.tabs.get(tab.id);
    if(!current.active || current.windowId!==tab.windowId) throw new Error();
    const [hit]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:markCaret,args:[ticket]});
    if(!hit.documentId || !hit.result) throw new Error();
    info=hit.result.error ? hit.result : {...hit.result,tabId:tab.id,windowId:tab.windowId,doc:hit.documentId,ticket};
  } catch { info={error:'restricted'}; }
  const url=chrome.runtime.getURL('workbench.html')+'#'+encodeURIComponent(JSON.stringify(info));
  try {await chrome.windows.create({type:'popup',url,width:1190,height:860});}
  catch { await chrome.tabs.create({url:chrome.runtime.getURL('workbench.html')}); }
});
