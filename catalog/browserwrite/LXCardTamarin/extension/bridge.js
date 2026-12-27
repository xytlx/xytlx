'use strict';
// This entire function runs in the isolated world of the explicitly granted tab.
// Only the selected element's previous value is held there, never returned.
function pageField(command,key,arg) {
  if(!/^https?:$/.test(location.protocol)) return {error:'restricted'};
  function labelText(el){
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    let text='',node;
    while((node=walker.nextNode()) && text.length<108){
      if(!node.parentElement.closest('textarea,select,button,script,style,[hidden],[contenteditable]'))text+=node.data;
    }
    return text;
  }
  const label=e=>String(e.getAttribute('aria-label') ||
    Array.from(e.labels||[],labelText).join(' ').trim() ||
    e.getAttribute('placeholder') || e.name || e.id || '').replace(/\s+/g,' ').slice(0,108);
  function eligible(e) {
    if(!e?.isConnected || e.ownerDocument!==document ||
      !(e instanceof HTMLTextAreaElement || (e instanceof HTMLInputElement && e.type==='text')) ||
      e.readOnly || e.matches(':disabled') || e.closest('[inert],[hidden],[aria-hidden="true"],[aria-disabled="true"]') ||
      !e.checkVisibility({opacityProperty:true,visibilityProperty:true}) ||
      !e.offsetWidth || !e.offsetHeight) return false;
    const description=[label(e),e.id,e.name,e.autocomplete].join(' ');
    if(/passw|username|one.time|token|secret|credit.card|cc-|security.code|otp\b|密码|口令|验证码|密钥|密碼/i.test(description))return false;
    return e instanceof HTMLTextAreaElement || /\balt\b|alt[_ -]?text|alternative text|(?:photo|image|picture)[_ -]?(?:desc|caption|alt)|图像描述|图片描述|照片说明|替代文/i.test(description);
  }
  const stateKey='__lxCardField';
  const changed={error:'changed'};
  const identify=e=>[location.href,e.type,e.id,e.name,label(e),e.maxLength].join('\0');
  if(command==='scan') {
    const fields=Array.from(document.querySelectorAll('textarea,input[type=text],input:not([type])')).filter(eligible).slice(0,80);
    globalThis[stateKey]={key,fields,ids:fields.map(identify)};
    return {labels:fields.map(label),origin:location.origin};
  }
  const s=globalThis[stateKey];
  if(!s || s.key!==key) return changed;
  if(command==='select') {
    const e=s.fields[arg];
    if(!eligible(e) || identify(e)!==s.ids[arg]) return changed;
    s.selected={e,id:identify(e),before:e.value,form:e.form};
    return {occupied:e.value.length>0};
  }
  const snap=s.selected;
  if(!snap || !eligible(snap.e) || snap.form!==snap.e.form || identify(snap.e)!==snap.id) return changed;
  const e=snap.e, undo=command==='undo';
  if(undo ? (snap.written===undefined || e.value!==snap.written) :
    (command!=='fill' || snap.written!==undefined || e.value!==snap.before))return changed;
  const text=undo?snap.before:arg;
  if(!undo && (typeof text!=='string'||!text.trim()||text.length>4096 ||
    (e.maxLength>=0 && text.length>e.maxLength) ||
    (e instanceof HTMLInputElement && /[\r\n]/.test(text))))return {error:'limit'};
  e.value=text;
  e.dispatchEvent(new Event('input',{bubbles:true,composed:true}));
  if(!eligible(e) || e.value!==text || identify(e)!==snap.id) return {error:'rejected'};
  if(undo) delete s.selected;
  else snap.written=text;
  return {done:true};
}

function liveBridge() {
  const params=new URLSearchParams(location.search), tabId=Number(params.get('tab')), win=Number(params.get('win'));
  const key=crypto.randomUUID();
  let documentId;
  return async (cmd,arg=null)=>{
    try {
      const [active]=await chrome.tabs.query({windowId:win,active:true});
      if(active?.id!==tabId) return {error:'inactive'};
      const target=documentId?{tabId,documentIds:[documentId]}:{tabId};
      const [reply]=await chrome.scripting.executeScript({target,func:pageField,args:[cmd,key,arg]});
      if(!reply?.result)return {error:'restricted'};
      documentId=reply.documentId;
      return reply.result;
    } catch {return {error:'restricted'}}
  };
}
