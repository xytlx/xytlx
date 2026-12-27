'use strict';
// Executed in the isolated main frame. No field text leaves this context.
function editField(command, key, text) {
  const el=document.activeElement;
  const slot='__lxDraftChicoryTarget';
  const old=globalThis[slot];
  const writable=()=>el instanceof HTMLTextAreaElement && el.isConnected &&
    !el.readOnly && !el.matches(':disabled') && !el.closest('[inert],[aria-disabled="true"],[aria-readonly="true"]') &&
    el.getClientRects().length>0 && getComputedStyle(el).visibility==='visible';
  function snapshot() {
    return {value:el.value,start:el.selectionStart,end:el.selectionEnd,direction:el.selectionDirection};
  }
  if(command==='arm') {
    if(old) old.dispose();
    if(!['http:','https:'].includes(location.protocol)) return {state:'restricted'};
    if(!writable() || el.textLength>100000) return {state:'missing'};
    const before=snapshot();
    const timer=setTimeout(dispose,900000);
    function dispose(){
      clearTimeout(timer);
      removeEventListener('pagehide',dispose);
      if(globalThis[slot]?.key===key) delete globalThis[slot];
    }
    addEventListener('pagehide',dispose,{once:true});
    globalThis[slot]={key,el,before,dispose};
    return {state:'ready',selected:before.end-before.start};
  }
  if(!old || key!==old.key) return {state:'stale'};
  if(command==='release'){old.dispose();return {state:'closed'};}
  const undo=command==='undo';
  const from=undo?old.after:old.before;
  if(!from || (!undo && old.after) || el!==old.el || document.visibilityState!=='visible' ||
      !writable() || el.selectionStart!==from.start || el.selectionEnd!==from.end ||
      el.selectionDirection!==from.direction || el.value!==from.value) {
    old.dispose();
    return {state:'stale'};
  }
  const b=old.before;
  const replacement=undo?b.value.slice(b.start,b.end):text;
  const end=undo?from.start:b.end;
  const expected=from.value.slice(0,b.start)+replacement+from.value.slice(end);
  if(!undo && el.maxLength>=0 && expected.length>el.maxLength) return {state:'length'};
  el.setRangeText(replacement,b.start,end,'end');
  if(undo) el.setSelectionRange(b.start,b.end,b.direction);
  else old.after=snapshot();
  el.dispatchEvent(new Event('input',{bubbles:true,composed:true}));
  if(el.value!==expected || !el.isConnected) {old.dispose();return {state:'changed'};}
  if(undo) delete old.after;
  return {state:undo?'ready':'inserted', selected:b.end-b.start};
}
