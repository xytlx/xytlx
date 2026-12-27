'use strict';
// Runs only in the top document's extension-isolated world. Never serialize the
// element, originating URL, or field contents into the editor URL or storage.
function fieldOperation(action,key,expected,replacement) {
  const safe = el => {
    if (!(el instanceof HTMLTextAreaElement) || !el.isConnected ||
        el.ownerDocument!==document || el.readOnly || el.matches(':disabled') ||
        el.closest('[hidden],[inert],[aria-hidden="true"],[aria-disabled="true"],[aria-readonly="true"]') ||
        /password|one-time-code|cc-|username/i.test(el.autocomplete) ||
        /pass(word|code)|secret|token|api[-_ ]?key|验证码|密码/i.test([el.name,el.id,el.placeholder,el.getAttribute('aria-label')].join(' ')) ||
        getComputedStyle(el).webkitTextSecurity!=='none' ||
        !el.checkVisibility({opacityProperty:true,visibilityProperty:true,contentVisibilityAuto:true})) return false;
    const r=el.getBoundingClientRect();
    const x=(Math.max(0,r.left)+Math.min(innerWidth,r.right))/2;
    const y=(Math.max(0,r.top)+Math.min(innerHeight,r.bottom))/2;
    return r.width>4 && r.height>4 && document.elementFromPoint(x,y)===el;
  };
  if (window.top!==window || !/^https?:$/.test(location.protocol)) return 'restricted';
  const identity = el => JSON.stringify([el.id,el.name,el.placeholder,el.getAttribute('aria-label'),
    el.getAttribute('aria-labelledby'),el.form?.action,el.form?.id]);
  if (action==='lock') {
    const el=document.activeElement;
    if (!safe(el)) return 'noField';
    const lock={key,element:new WeakRef(el),url:location.href,identity:identity(el)};
    globalThis.__lxFurl=lock;
    addEventListener('pagehide',()=>{ if(globalThis.__lxFurl===lock) delete globalThis.__lxFurl; },{once:true});
    return 'ok';
  }
  const lock=globalThis.__lxFurl, el=lock?.element.deref();
  if (!lock || key!==lock.key || lock.url!==location.href || !safe(el) ||
      lock.identity!==identity(el)) return {code:'stale'};
  if (action==='read') {
    if(lock.opened) return {code:'stale'};
    lock.opened=true;
    return {code:'ok',text:el.value,host:location.host,
      label:(el.getAttribute('aria-label')||el.name||el.id||'textarea').slice(0,90)};
  }
  if (action!=='write' || !lock.opened || typeof replacement!=='string' || el.value!==expected) return {code:'stale'};
  if (el.maxLength>=0 && replacement.length>el.maxLength) return {code:'limit'};
  el.value=replacement;
  el.dispatchEvent(new Event('input',{bubbles:true,composed:true}));
  if (!safe(el) || el.value!==replacement || location.href!==lock.url ||
      identity(el)!==lock.identity) return {code:'rejected'};
  return {code:'ok',text:el.value};
}
