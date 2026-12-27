// Executed in the isolated world of the top document. No page text enters the popup.
function directBlock(action, language) {
  if (!/^https?:$/.test(location.protocol) || window !== top || !(document.body instanceof HTMLBodyElement)) {
    return {state:'restricted', count:0};
  }
  const memory = globalThis.__lxScriptKalmia ??= {edits:new Map()};
  const edits = memory.edits;
  memory.clear?.();
  for (const [el, record] of edits) {
    if (!el.isConnected || el.ownerDocument !== document || el.getAttribute('dir') !== record.last) edits.delete(el);
  }
  const unsafe = 'code,pre,kbd,samp,script,style,noscript,iframe,object,embed,[hidden],[inert],[aria-hidden="true" i],'+
    '[data-sensitive],[data-private],[data-secret],[role="code"],[contenteditable="false"],[dirname]';
  const restricted = /passw|passcode|one.?time|otp\b|token|secret|credential|payment|checkout|billing|credit.?card|card.?num|card.?holder|cvc|cvv|cc[-_ ]|ccnum|ccname|ccexp|ccmonth|ccyear|cccode|ccsecurity|cccv|card.?no|debit|routing.?number|creditcard|cardholder|card.?verification|\bpan\b|\bcsc\b|card.?exp|card.?security|iban|bank.?account|pin\b|security.?code|private|sensitive|密码|密钥|验证码|银行卡|信用卡|支付/i;
  const formHazard = 'input[type="password" i],[autocomplete*="cc-" i],[autocomplete*="password" i],[autocomplete*="one-time-code" i]';
  const excluded = 'input,textarea,select,button,form,iframe,video,pre,code,object,embed,[data-sensitive],[data-private],[data-secret]';
  function allowed(el) {
    if (!el || !(el instanceof HTMLElement) || el===document.body || el===document.documentElement ||
        el.getRootNode()!==document || el.closest(unsafe) || el.matches(':disabled') ||
        el.querySelector(excluded) || el.closest('form')?.querySelector(formHazard)) return false;
    for(let n=el; n; n=n.parentElement) {
      for(const k of ['name','id','class','autocomplete','aria-label','data-testid','placeholder']) {
        if(restricted.test(n.getAttribute(k) || ''))return false;
      }
      const css=getComputedStyle(n);
      if(css.display==='none' || css.visibility!=='visible' || css.opacity==='0' || css.contentVisibility==='hidden' ||
         css.webkitTextSecurity && css.webkitTextSecurity!=='none')return false;
    }
    const box=el.getBoundingClientRect();
    return box.width>1 && box.height>1 && box.bottom>0 && box.right>0 && box.left<innerWidth && box.top<innerHeight;
  }
  function locate() {
    const focus=document.activeElement;
    if(focus?.matches('textarea,input')) {
      return focus.matches('textarea') || ['text','search'].includes(focus.type) ? {el:focus,kind:'field'} : {};
    }
    if(focus?.matches('iframe,object,embed,select') || focus?.shadowRoot)return {};
    if(focus?.isContentEditable) return {el:focus,kind:'editor'};
    const selection=getSelection();
    if(!selection || selection.isCollapsed || selection.rangeCount!==1)return {state:'empty'};
    const element=node=>node.nodeType===1 ? node : node.parentElement;
    const block=node=>element(node)?.closest('p,li,blockquote,figcaption,dd,dt,h1,h2,h3,h4,h5,h6,div,article,section,[role="comment"]');
    const first=block(selection.anchorNode), last=block(selection.focusNode);
    if(!first || first!==last || first.querySelector('p,li,article,section,div,blockquote,[contenteditable]') ||
        [selection.anchorNode,selection.focusNode].some(node=>element(node)?.closest(unsafe)))return {};
    return {el:first,kind:'paragraph'};
  }
  function restore(el){
    const record=edits.get(el);
    if(!record)return;
    if(el.getAttribute('dir')===record.last){
      if(record.original===null)el.removeAttribute('dir');
      else el.setAttribute('dir',record.original);
    }
    edits.delete(el);
  }
  // Brief, noninteractive confirmation. The transparent outline never wraps or replaces page text.
  function mark(el, mode){
    const box=el.getBoundingClientRect();
    const host=document.createElement('div');
    host.setAttribute('aria-hidden','true');
    host.style.cssText='all:initial!important;position:fixed!important;display:block!important;inset:0!important;pointer-events:none!important;z-index:2147483647!important;';
    const root=host.attachShadow({mode:'closed'});
    const edge=document.createElement('div'), tag=document.createElement('div');
    const rtl=getComputedStyle(el).direction==='rtl';
    const direction=language==='zh-CN' ? (rtl?'从右到左':'从左到右') : (rtl?'Right to left':'Left to right');
    tag.textContent='LXScriptKalmia   /   '+(mode==='auto'?(language==='zh-CN'?'自动 · ':'Auto · '):'')+direction;
    const left=Math.max(2,box.left-4), width=Math.min(innerWidth-left-3,box.width+8);
    edge.style.cssText='position:absolute;box-sizing:border-box;border:2px solid #416c36;border-radius:8px;left:'+left+'px;top:'+(box.top-3)+'px;width:'+width+'px;height:'+(box.height+6)+'px';
    tag.style.cssText='position:absolute;direction:ltr;background:#153e34;color:#ddffa6;padding:6px 13px;border-radius:6px;font:600 14px/20px system-ui;white-space:pre;left:'+Math.max(2,Math.min(innerWidth-284,left+width/2-124))+'px;top:'+(box.top>44?box.top-40:box.bottom+6)+'px';
    for(const side of ['left','right']){
      const arrow=document.createElement('span');
      arrow.textContent=rtl?'←':'→';
      arrow.style.cssText='position:absolute;top:50%;transform:translateY(-50%);'+side+':-32px;border-radius:50%;background:#d6f597;color:#153e34;font:600 24px/33px system-ui;width:33px;text-align:center';
      edge.append(arrow);
    }
    root.append(edge,tag);
    document.documentElement.append(host);
    const clear=()=>{
      host.remove();
      window.removeEventListener('scroll',clear,true);
      window.removeEventListener('resize',clear);
      clearTimeout(timer);
      delete memory.clear;
    };
    const timer=setTimeout(clear,3200);
    memory.clear=clear;
    window.addEventListener('scroll',clear,true);
    window.addEventListener('resize',clear);
  }
  const {el,kind,state}=locate();
  const safe=allowed(el);
  const reply=status=>({state:status,count:edits.size,kind:safe?kind:null,
    mode:safe?edits.get(el)?.last:null,actual:safe?getComputedStyle(el).direction:null});
  if(action==='inspect')memory.current=safe?new WeakRef(el):null;
  if(action==='all'){
    for(const item of edits.keys())restore(item);
    return reply('cleared');
  }
  if(!safe)return reply(state || 'blocked');
  if(el!==memory.current?.deref())return reply('changed');
  if(action==='restore'){restore(el);return reply('restored')}
  if(!['ltr','rtl','auto'].includes(action))return reply('ready');
  if(!edits.has(el) && edits.size>=500)return reply('limit');
  if(!edits.has(el))edits.set(el,{original:el.getAttribute('dir')});
  el.setAttribute('dir',action);
  edits.get(el).last=action;
  if(action!=='auto' && getComputedStyle(el).direction!==action)return reply('overridden');
  mark(el,action);
  return reply('applied');
}
