(() => {
  'use strict';
  if(globalThis.orielPanel) {globalThis.orielPanel.show();return}
  const C=OrielCore, U=OrielUI;
  const host=document.createElement('lx-channel-oriel');
  const panel=host.attachShadow({mode:'open'});
  const previous=document.activeElement;
  let lang='en', t=U.translator(lang), f=C.defaults(), small=false, left=false, unsaved=false;
  let frame=0, stopped=false, records=new Map(), active=false, clicked=false;
  let lastMarkup='';
  const marker='data-lx-'+crypto.getRandomValues(new Uint32Array(2)).join('-');
  const sheet=new CSSStyleSheet();
  sheet.replaceSync('['+marker+']{display:none!important}');
  document.adoptedStyleSheets=[...document.adoptedStyleSheets,sheet];
  const css=U.css+`
    :host{all:initial!important;position:fixed!important;top:18px!important;right:22px!important;z-index:2147483647!important;direction:ltr!important}
    :host([data-left]){left:22px!important;right:auto!important}
    aside{background:white;color:#14223a;font:15px/1.5 "Segoe UI",Arial,"Microsoft YaHei",sans-serif;width:min(324px,94vw);max-height:calc(100vh - 36px);overflow:auto;border-radius:14px;padding:17px 19px;box-shadow:0 8px 46px #0b254333,0 1px 8px #0b25431a}
    header,footer,.summary,.buttons{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap}
    header{padding-bottom:11px;border-bottom:2px solid #1e4ec7}
    header strong{font:700 19px Georgia,serif;display:flex;align-items:center;gap:6px}
    header strong svg{color:#1648c6}
    header button{width:32px;min-height:32px;color:#284875;border-radius:6px}
    .summary{font-size:14px;margin:14px 0 6px}
    .summary b{color:#1643b3}
    .buttons{margin-top:12px}
    .buttons button{font-size:13px}
    .buttons .outline{background:#173fa9;color:white;border:none}
    .buttons .outline:hover{background:#123283}
    .choice{min-height:40px;padding-top:9px;padding-bottom:9px}
    .choice i{bottom:1px}
    .mode{margin:14px 0 8px}
    h3{margin-top:16px;padding-top:12px}
    footer{margin-top:16px;padding-top:14px;border-top:1px solid #d1d9e8;font-size:12px;color:#516079}
    .pair button{padding:4px 8px}
    .mini{background:#153faa;color:white;border-radius:8px;padding:9px 14px;box-shadow:0 3px 18px #16325f42}
    .mini:hover{background:#0e318f;color:white}
    .warn{font-size:13px;color:#732dc3}
  `;
  const rowStyle=`:host{all:initial!important;display:block!important;direction:ltr!important}
    button{display:flex;align-items:center;gap:9px;width:100%;background:#f1f5fc;color:#1c3f95;box-sizing:border-box;padding:11px 16px;font:600 14px/1.4 "Segoe UI",Arial,sans-serif;border:1px solid #cedaf1;border-radius:6px;cursor:pointer;text-align:left}
    button span{margin-left:auto;overflow-wrap:anywhere}button:hover{background:#e2ecfc}button:focus-visible{outline:3px solid #1847bb;outline-offset:1px}svg{flex:none}`;
  const observer=new MutationObserver(schedule);
  function schedule(){
    if(!frame && !stopped) frame=requestAnimationFrame(scan);
  }
  function restore(el,r){
    el.removeAttribute(marker);
    r.bar?.remove();
    r.bar=null;
  }
  function update(el,r){
    const show=r.open || C.keep(r.post,f);
    if(show){
      if(r.bar) restore(el,r);
      return true;
    }
    if(!el.hasAttribute(marker)) el.setAttribute(marker,'');
    if(!r.bar){
      r.bar=document.createElement('lx-oriel-row');
      const root=r.bar.attachShadow({mode:'open'});
      root.innerHTML=`<style>${rowStyle}</style><button type="button">${U.icon('plus')}<b></b><span></span></button>`;
      root.querySelector('button').addEventListener('click',e=>{
        if(!e.isTrusted) return;
        r.open=true;
        paint();
        el.scrollIntoView({block:'nearest'});
        const focusable=el.querySelector('a[href],button,[tabindex]');
        if(focusable) focusable.focus({preventScroll:true});
        else panel.querySelector('#reset,.mini')?.focus({preventScroll:true});
      });
    }
    if(r.bar.lang!==lang) r.bar.lang=lang;
    r.bar.shadowRoot.querySelector('b').textContent=t('open');
    r.bar.shadowRoot.querySelector('span').textContent=U.label(r.post,t)+' · '+U.source(r.post,t);
    if(el.previousElementSibling!==r.bar) el.before(r.bar);
    return false;
  }
  function paint(focusKey){
    if(stopped) return;
    const scroll=panel.querySelector('aside')?.scrollTop||0;
    const previousButton=panel.activeElement;
    const focus=focusKey||previousButton?.id;
    let n=0;
    const posts=[];
    for(const [el,r] of records){
      if(update(el,r)) n++;
      posts.push(r.post);
    }
    if(host.lang!==lang) host.lang=lang;
    host.toggleAttribute('data-left',left);
    const item=key=>`<button id="${key}" title="${t(key)}" aria-label="${t(key)}">${U.icon(key==='side'?'move':'minus')}</button>`;
    const summary=`<div class="summary" role="status"><b>${t('count',n)}</b>${t('folded',posts.length-n)}</div>`;
    const markup=small?`<button id="max" class="mini" title="${t('max')}">${U.icon('book')} LXChannelOriel · ${n}/${posts.length}</button>`:
    `<aside lang="${lang}" aria-label="LXChannelOriel">
      <header><strong>${U.icon('book')} LXChannelOriel</strong><div>${item('side')}${item('min')}</div></header>
      ${summary}${posts.length?'':`<p class="tip">${t('waiting')}</p>`}
      ${U.filters(posts,f,lang,t)}
      <div class="buttons"><button id="reset" class="text">${U.icon('reset')}${t('reset')}</button>
      <button id="stop" class="outline">${t('stop')}</button></div>
      <footer>${t('live')}${U.languages(lang,t)}</footer>
      ${unsaved?`<div class="warn" role="status">${t('unsaved')}</div>`:''}
    </aside>`;
    if(lastMarkup!==markup){
      panel.innerHTML=`<style>${css}</style>`+markup;
      lastMarkup=markup;
    }
    const aside=panel.querySelector('aside');
    if(aside) aside.scrollTop=scroll;
    if(focus) panel.getElementById(focus)?.focus({preventScroll:true});
    else if(previousButton) focusChoice(previousButton);
  }
  function focusChoice(button){
    for(const key of ['mode','kind','value']) if(key in button.dataset) {
      const selector='[data-'+key+'="'+CSS.escape(button.dataset[key])+'"]';
      const target=panel.querySelector(selector)||panel.querySelector('[data-value=""]');
      target?.focus({preventScroll:true});
      return;
    }
  }
  function scan(){
    frame=0;
    if(stopped) return;
    if(!host.isConnected){stop();return}
    const next=new Map();
    for(const el of C.roots(document)){
      if(el.hidden || el.getAttribute('aria-hidden')==='true') continue;
      const post=C.inspect(el);
      const rec=records.get(el)||{};
      if(rec.post && (rec.post.kind!==post.kind || rec.post.tags.join()!==post.tags.join())) rec.open=false;
      rec.post=post;
      next.set(el,rec);
    }
    for(const [el,r] of records) if(!next.has(el)) restore(el,r);
    records=next;
    paint();
  }
  function stop(){
    stopped=true;
    observer.disconnect();
    cancelAnimationFrame(frame);
    for(const [el,r] of records) restore(el,r);
    document.adoptedStyleSheets=document.adoptedStyleSheets.filter(s=>s!==sheet);
    records.clear();
    host.remove();
    try {chrome.storage.onChanged.removeListener(sync)} catch {}
    delete globalThis.orielPanel;
    if(previous?.isConnected) previous.focus?.({preventScroll:true});
  }
  function language(code){
    lang=code==='zh-CN'?code:'en';
    t=U.translator(lang);
  }
  function sync(diff,area){
    if(area==='local' && diff.ui && diff.ui.newValue!==lang){
      language(diff.ui.newValue);paint();
    }
  }
  panel.addEventListener('click',async e=>{
    const b=e.target.closest('button');
    if(!b || !e.isTrusted) return;
    const id=b.id;
    if(id==='stop'){stop();return}
    if(id==='min'||id==='max') small=id==='min';
    else if(id==='side') left=!left;
    else if(id==='en'||id==='zh'){
      clicked=true;
      language(id==='en'?'en':'zh-CN');
      unsaved=false;
      paint(id);
      try {await chrome.storage.local.set({ui:lang})} catch {unsaved=true;paint(id)}
      return;
    } else {
      if(id==='reset') f=C.defaults();
      else if(!U.change(b,f)) return;
      for(const r of records.values()) r.open=false;
    }
    paint(id==='min'?'max':id==='max'?'min':id);
    if(!id) focusChoice(b);
  });
  globalThis.orielPanel={show(){small=false;if(active) paint('min')}};
  async function start(){
    try {
      const saved=await chrome.storage.local.get('ui');
      if(!clicked) language(saved.ui);
      chrome.storage.onChanged.addListener(sync);
    } catch {unsaved=true}
    document.documentElement.append(host);
    active=true;
    scan();
    observer.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,
      attributeFilter:['lang','hidden','aria-hidden','role','data-post','data-post-body']});
  }
  void start();
})();
