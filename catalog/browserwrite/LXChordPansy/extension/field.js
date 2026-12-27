(() => {
  'use strict';
  // Only inspect field metadata before deciding whether to access the text.
  const risk = /(?:^|[\s_-])(?:user|pwd|uid|pan|cvn|vpa|2fa|mfa|idnum|totp|key)(?:$|[\s_-])|密码|密码确认|帐户|收款码|动态口令|登陆|密保|卡片|银行卡|用户名|登录名|password|passcode|passphrase|passwd|secret|token|login|log[ -]?in|sign[ -]?in|username|user[ _-]?id|account|auth|otp|one[ _-]?time|pin\b|2fa|mfa|security|captcha|verif|confirm.?code|code\b|payment|billing|card|credit|debit|cash|checkout|iban|bank|cc[-_]|cvv|cvc|expir|routing|wallet|e-?mail|telephone|phone|ssn|凭据|口令|密[码钥]|登录|账号|帐号|账户|用户名|验证|校验|动态码|短信|支付|卡号|银行|收款|信用卡|持卡|有效期|安全码|手机|邮箱|身份证|令牌/i;
  function safe(el) {
    if(!(el instanceof HTMLTextAreaElement ||
      (el instanceof HTMLInputElement && el.getAttribute('type')?.toLowerCase()==='text'))) return false;
    if(!el.isConnected || el.getRootNode()!==document || el.matches(':disabled,[readonly]') ||
      el.closest('[inert],[hidden],[contenteditable],[aria-hidden=true]') || !el.getClientRects().length ||
      !['','on','off'].includes(el.autocomplete) ||
      !['','text'].includes(el.inputMode) || getComputedStyle(el).webkitTextSecurity!=='none') return false;
    const attrs = node => ['id','name','title','placeholder','aria-label','autocomplete','class','data-testid','action']
      .map(k=>node.getAttribute(k) || '').join(' ');
    const ids = (el.getAttribute('aria-labelledby')||'').split(/\s+/).filter(Boolean);
    if(risk.test([attrs(el), ...Array.from(el.labels||[],l=>l.textContent),
      ...ids.map(id=>document.getElementById(id)?.textContent)].join(' '))) return false;
    const form = el.form;
    if(form && (risk.test(attrs(form)) || Array.from(form.elements).some(node =>
      node.matches('input[type=password],input[type=email],input[type=tel]') ||
      (node.matches('input:not([type=hidden]),textarea') && risk.test(attrs(node)))))) return false;
    return true;
  }
  globalThis.lxStart = locale => {
    if(!['http:','https:'].includes(location.protocol)) return 'blocked';
    const prior=globalThis.lxOpen;
    if(prior && prior.owns()) {
      prior.language(locale);
      prior.focus();
      return 'ok';
    }
    prior?.close();
    const field=document.activeElement;
    if(!safe(field)) return 'field';
    const form=field.form;
    const controller=new AbortController();
    const {signal}=controller;
    const host=document.createElement('div');
    host.setAttribute('data-lx-chord','');
    host.style.cssText='all:initial!important;position:fixed!important;z-index:2147483647!important;left:50%!important;transform:translateX(-50%)!important;width:min(1130px,96vw)!important;display:block!important';
    const shadow=host.attachShadow({mode:'closed'});
    function add(parent,tag,cls=''){
      const node=document.createElement(tag);
      node.className=cls;
      parent.append(node);
      return node;
    }
    add(shadow,'style').textContent=`
      *{box-sizing:border-box}div{font:15px/1.4 "Segoe UI","Microsoft YaHei",sans-serif;direction:ltr}
      .bar{background:#113f45;border:1px solid #386065;color:#f7fffa;border-radius:14px;
        box-shadow:0 10px 38px #12283538;padding:14px 18px 16px;max-height:45vh;overflow:auto}
      .head,.row,.meta{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
      .brand{font-weight:680;font-size:17px;display:flex;align-items:center;gap:9px}
      .brand:before{content:'≡';color:#153b40;font:bold 24px/24px Consolas;background:#ffcd81;padding:1px 5px;border-radius:6px}
      .meta{margin-right:auto;color:#c3e3df;font-size:14px}
      .row{display:grid;grid-template-columns:1fr 1fr 1.16fr 1fr 1fr 1fr 1fr .84fr;margin-top:13px;gap:8px}
      .row[hidden]{display:none}
      button{cursor:pointer;min-height:34px;border:1px solid #73989b;background:#204e54;color:white;
        padding:6px 10px;font:600 14px/1.35 "Segoe UI","Microsoft YaHei",sans-serif;border-radius:7px}
      button:hover{background:#37656a}button:focus-visible{outline:3px solid #ffd690;outline-offset:3px}
      .mode{background:#ffd28d;color:#203e3e;border:1px solid #ffd28d}.mode:hover{background:#ffe0ae}
      .row button{min-height:48px;display:flex;justify-content:center;align-items:center;gap:7px;padding:6px;font-weight:500}
      kbd{background:#e0efeb;color:#103f44;padding:3px 7px;box-shadow:0 2px #82a9a5;border-radius:4px;font:bold 15px Consolas,monospace}
      .hot{color:#ffdb9f}
      @media(max-width:1150px){.row{grid-template-columns:repeat(4,1fr)}}
      @media(max-width:630px){.row{grid-template-columns:repeat(2,1fr)}}
    `;
    const bar=add(shadow,'div','bar');
    bar.setAttribute('role','group');
    bar.setAttribute('aria-label','LXChordPansy');
    const head=add(bar,'div','head');
    add(head,'strong','brand').textContent='LXChordPansy';
    const meta=add(head,'div','meta');
    const line=add(meta,'span');
    const status=add(meta,'span','hot');
    status.setAttribute('role','status');
    function button(parent,cls,fn){
      const btn=add(parent,'button',cls);
      btn.type='button';
      btn.addEventListener('mousedown',e=>{if(e.isTrusted)e.preventDefault()});
      btn.addEventListener('click',e=>{
        if(e.isTrusted && e.button===0 && !signal.aborted) fn();
      });
      return btn;
    }
    const mode=button(head,'mode',()=>{
      if(session.busy()) return;
      if(document.activeElement===host)field.focus({preventScroll:true});
      else mode.focus();
    });
    const toggle=button(head,'',()=>{row.hidden=!row.hidden;render()});
    const exit=button(head,'',()=>close(true));
    const row=add(bar,'div','row');
    const labels={};
    for(const key of 'aebfkwyu'){
      const btn=button(row,'',()=>session.act(key));
      add(btn,'kbd').textContent=key.toUpperCase();
      labels[key]=add(btn,'span');
    }
    let t=lxWords(locale), state={};
    const owns=()=>[field,host].includes(document.activeElement);
    function close(returnFocus=false){
      if(signal.aborted) return;
      controller.abort();
      observer.disconnect();
      host.remove();
      delete globalThis.lxOpen;
      if(returnFocus && field.isConnected) field.focus({preventScroll:true});
    }
    function valid(){
      if(signal.aborted) return false;
      if(!safe(field) || form!==field.form || !host.isConnected) {close();return false}
      return true;
    }
    function position(){
      const box=field.getBoundingClientRect();
      const atTop=box.bottom>innerHeight-bar.offsetHeight-36 && box.top>innerHeight-box.bottom;
      host.style.setProperty('top',atTop?'16px':'auto','important');
      host.style.setProperty('bottom',atTop?'auto':'16px','important');
    }
    function render(){
      if(!valid()) return;
      const {message,last,hasClip}=state;
      bar.lang=locale;
      const pos=field.selectionDirection==='backward'?field.selectionStart:field.selectionEnd;
      const before=field.value.slice(0,pos);
      const col=lxChord.count(before.slice(before.lastIndexOf('\n')+1))+1;
      line.textContent=t.line+' '+before.split('\n').length+' · '+t.column+' '+col;
      const alert=['edge','noClip','noUndo','ime','limit','changed','blocked'].includes(message);
      status.textContent=alert?t[message]:[last?t.last+' · '+t[last]:t.local,hasClip?t.fragment:''].filter(Boolean).join('  /  ');
      mode.textContent=document.activeElement===host?t.resume:t.commands;
      toggle.textContent=row.hidden?t.expand:t.collapse;
      toggle.setAttribute('aria-expanded',String(!row.hidden));
      exit.textContent=t.exit;
      for(const [k,label] of Object.entries(labels)){
        label.textContent='kw'.includes(k) && field.selectionStart!==field.selectionEnd?t.selected:t[k];
      }
      position();
    }
    document.documentElement.append(host);
    const observer=new MutationObserver(()=>{valid()});
    observer.observe(document.documentElement,{childList:true,subtree:true});
    observer.observe(field,{attributes:true});
    const session=lxChord.attach(field,valid,s=>{state=s;render()},signal);
    const focus=()=>{if(valid()){mode.focus({preventScroll:true});render()}};
    globalThis.lxOpen={close,owns,focus,language:l=>{locale=l;t=lxWords(l);render()}};
    shadow.addEventListener('keydown',e=>lxChord.commands(e,session.act,()=>field.focus({preventScroll:true})),{signal});
    field.addEventListener('keydown',e=>{
      if(e.isTrusted && e.key==='Escape' && !session.busy() && !e.isComposing && !e.defaultPrevented) close();
    },{signal});
    for(const type of ['focusin','focusout']) document.addEventListener(type,()=>{
      queueMicrotask(()=>{if(!owns()) close();else if(!signal.aborted) render()});
    },{signal,capture:true});
    field.addEventListener('selectionchange',render,{signal});
    window.addEventListener('resize',position,{signal});
    window.addEventListener('scroll',position,{signal,capture:true,passive:true});
    window.addEventListener('pagehide',()=>close(),{signal});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)close()},{signal});
    focus();
    return 'ok';
  };
})();
