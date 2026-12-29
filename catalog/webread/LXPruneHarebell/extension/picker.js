// Only the extension action can start this isolated-world session.
(async()=>{
  if(!/^https?:$/.test(location.protocol)||!document.body || document.contentType!=='text/html')return false;
  if(globalThis.harebellSession)globalThis.harebellSession.close();
  const host=document.createElement('div');
  host.setAttribute('data-lx-harebell','');
  const root=host.attachShadow({mode:'open'});
  const controller=new AbortController();
  const options={signal:controller.signal};
  const hidden=new Map();
  let chinese=false,temporary=false,preview=false,chain=[],current=null,hover=null,left=false,warning='';
  const t=(en,zh)=>chinese?zh:en;
  const key='language';
  try{chinese=(await chrome.storage.local.get(key)).language==='zh-CN'}catch{temporary=true}
  function el(tag,parent,id='',text=''){
    const node=document.createElement(tag);
    if(id)node.id=id;
    node.textContent=text;
    parent.append(node);
    return node;
  }
  function button(parent,id,action){
    const b=el('button',parent,id);
    b.type='button';
    b.addEventListener('click',e=>{if(e.isTrusted)action()});
    return b;
  }
  const css=el('style',root);
  css.textContent=`
    :host{all:initial!important;display:block!important;position:fixed!important;inset:0!important;z-index:2147483647!important;pointer-events:none!important;visibility:visible!important;direction:ltr!important;color-scheme:light!important}
    *{box-sizing:border-box} [hidden]{display:none!important}
    #shield{position:fixed;inset:0;cursor:crosshair;pointer-events:auto}
    #frame{position:fixed;border:2px solid #5641e8;background:#775cfc15;box-shadow:0 0 0 1px white;pointer-events:none}
    #frame:before,#frame:after{content:"";position:absolute;width:9px;height:9px;background:white;border:2px solid #5541da}
    #frame:before{top:-6px;left:-6px}#frame:after{bottom:-6px;right:-6px}
    #panel{pointer-events:auto;position:fixed;right:24px;top:30px;width:min(342px,92vw);max-height:calc(100vh - 60px);overflow:auto;overscroll-behavior:contain;
      color:#13223f;background:#fff;font:14px/1.5 "Segoe UI","Microsoft YaHei",sans-serif;border:1px solid #c7d5f0;border-radius:16px;box-shadow:0 18px 48px #10265a26}
    #panel.left{left:24px;right:auto}
    #top,#bottom,#line,#locale{display:flex;align-items:center;gap:8px}
    #top{padding:13px 16px 12px;background:#172955;color:white}
    #brand{font-size:16px;letter-spacing:-.3px;flex:1}
    button{appearance:none;cursor:pointer;background:white;color:#233766;font:600 14px/1.25 "Segoe UI","Microsoft YaHei",sans-serif;min-height:35px;border:1px solid #c7d3e8;border-radius:7px;padding:7px 11px}
    button:hover{background:#edf4ff}button:focus-visible{outline:3px solid #00a286;outline-offset:2px}
    button:disabled{color:#62718c;background:#edf1f7;cursor:default;border-color:transparent}
    #side,#close{background:transparent;color:white;font-size:19px;min-width:32px;padding:3px;border-color:#5d7095}
    #top button:hover{background:#355399}
    #body{padding:16px 19px 0}
    #locale{gap:4px}#locale button,#restore{border:0;font-size:13px;min-height:30px;padding:6px 10px}
    #locale [aria-pressed=true]{background:#e8efff;color:#183fb7}
    h2{font-size:21px;letter-spacing:-.5px;margin:16px 0 5px}
    p{margin:0 0 14px;color:#4f607d}
    #path{display:flex;gap:4px;flex-wrap:wrap;align-items:center;margin-bottom:14px}
    #path button{font:13px Consolas,monospace;max-width:100%;overflow-wrap:anywhere;padding:5px 8px}
    #path [aria-pressed=true]{background:#ebe9ff;color:#4627ac;border-color:#7865e2}
    #hide{width:100%;min-height:41px}
    #hide:enabled{background:#5443cf;border-color:#5443cf;color:white}
    #line{justify-content:space-between;border-top:1px solid #dce4f2;margin:18px 0 4px;padding:12px 0 2px}
    #restore{color:#234cbf}
    #hiddenList{max-height:26vh;overflow:auto}
    #hiddenList button{display:flex;align-items:center;justify-content:space-between;width:100%;margin:4px 0;min-height:39px;text-align:left}
    #hiddenList span{color:#3650bd;font-size:13px}
    #bottom{padding:16px 19px}
    #bottom button{flex:1;min-height:40px}
    #print{background:#204ed5;color:#fff;border-color:#204ed5}
    #print:hover,#hide:enabled:hover{filter:brightness(.9)}
    #foot{font-size:12px;margin:0 19px 15px;color:#4a5d7c}
    #notice:empty{display:none}
    #notice{margin:9px 0;font-size:13px;color:#423490}
    @media print{:host,#panel,#frame,#shield{display:none!important}}
  `;
  const shield=el('div',root,'shield');
  const frame=el('div',root,'frame');
  const panel=el('aside',root,'panel');
  const top=el('div',panel,'top');
  el('strong',top,'brand','LXPruneHarebell');
  const side=button(top,'side',()=>{left=!left;panel.classList.toggle('left',left)});
  side.textContent='⇄';
  const x=button(top,'close',close);x.textContent='×';
  const body=el('div',panel,'body');
  const locale=el('div',body,'locale');
  const en=button(locale,'en',()=>choose(false));en.textContent='English';en.lang='en';
  const zh=button(locale,'zh',()=>choose(true));zh.textContent='简体中文';zh.lang='zh-CN';
  const heading=el('h2',body), hint=el('p',body), path=el('div',body,'path');
  const hide=button(body,'hide',exclude);
  const notice=el('div',body,'notice');notice.setAttribute('role','status');
  const line=el('div',body,'line');
  const count=el('strong',line);count.setAttribute('aria-live','polite');
  const restore=button(line,'restore',()=>{restoreAll();clearSelection();render()});
  const list=el('div',body,'hiddenList');
  const bottom=el('div',panel,'bottom');
  const review=button(bottom,'preview',()=>mode(true));
  const edit=button(bottom,'edit',()=>mode(false));
  const print=button(bottom,'print',()=>window.print());
  const foot=el('p',panel,'foot');
  function mode(state){
    preview=state;hover=null;render();
    (preview?edit:review).focus();
  }
  function label(b,name){b.title=name;b.setAttribute('aria-label',name)}
  function render(){
    host.lang=panel.lang=chinese?'zh-CN':'en';
    panel.setAttribute('aria-label','LXPruneHarebell');
    for(const [b,value] of [[en,!chinese],[zh,chinese]])b.setAttribute('aria-pressed',String(value));
    label(side,t('Move to the opposite side','移到另一侧'));
    label(x,t('Restore and close (Esc)','还原并关闭（Esc）'));
    body.hidden=review.hidden=shield.hidden=preview;edit.hidden=!preview;
    heading.textContent=current?t('Choose a level','选择隐藏层级'):t('Pick a section','点选区块');
    hint.textContent=current?t('Choose a tag to adjust the outline, then hide the section.','点击标签调整边框范围，再隐藏区块。'):t('Click the page to select a block. Or focus a link with Tab and press Alt + Enter.','点击页面选择区块。也可用 Tab 聚焦链接，再按 Alt + Enter。');
    path.replaceChildren();
    for(const node of chain){
      if(path.childElementCount)el('span',path,'','›');
      const b=button(path,'',()=>{current=node;hover=null;render();hide.focus()});
      b.dataset.tag=b.textContent=node.localName;
      b.setAttribute('aria-pressed',String(node===current));
    }
    path.hidden=!current;
    hide.disabled=!current;
    hide.textContent=t('Hide selection','隐藏选中区块');
    notice.textContent=warning?t('Page changed. Please pick the block again.','页面已变化，请重新点选。'):temporary?t('Language applies to this session only.','语言选择仅在本次生效。'):'';
    restore.textContent=t('Restore all','全部还原');restore.disabled=!hidden.size;
    count.textContent=t('Hidden','已隐藏')+'  ·  '+hidden.size;
    list.replaceChildren();
    for(const [node,rec] of hidden){
      const b=button(list,'',()=>{show(node);clearSelection();render();(list.querySelector('button')||review).focus()});
      b.textContent=rec.name;
      el('span',b,'',t('↶ Restore','↶ 还原'));
      label(b,t('Restore ','还原 ')+rec.name);
    }
    review.textContent=t('Preview','预览');edit.textContent=t('Back to editing','返回编辑');print.textContent=t('Print…','打印…');
    foot.textContent=preview?t('Check final page breaks in the print dialog.','请在打印对话框核对最终分页。'):t('Esc restores the page and closes the tool.','按 Esc 还原页面并关闭工具。');
    mark();
  }
  async function choose(value){
    chinese=value;render();
    try{await chrome.storage.local.set({language:chinese?'zh-CN':'en'})}catch{temporary=true;render()}
  }
  function changed(changes,area){
    if(area==='local'&&changes.language){chinese=changes.language.newValue==='zh-CN';render()}
  }
  function clearSelection(){current=hover=null;chain=[];warning=''}
  function eligible(node){return node instanceof HTMLElement && ![host,document.body,document.documentElement].includes(node)}
  function select(node){
    clearSelection();
    if(eligible(node)){
      current=node;
      while(eligible(node)){chain.unshift(node);node=node.parentElement}
    }
    render();
  }
  function mark(){
    const node=current||hover;
    frame.hidden=preview||!node?.isConnected;
    if(frame.hidden)return;
    const {x,y,width,height}=node.getBoundingClientRect();
    Object.assign(frame.style,{left:x+'px',top:y+'px',width:width+'px',height:height+'px'});
  }
  function beneath(e){
    const node=document.elementsFromPoint(e.clientX,e.clientY).find(n=>n!==host && n instanceof HTMLElement);
    return eligible(node)?node:null;
  }
  let serial=0;
  function exclude(){
    const node=current;
    if(!node?.isConnected || !node.getClientRects().length || !eligible(node)){
      clearSelection();warning='stale';render();return;
    }
    const record={original:node.getAttribute('style'),value:node.style.getPropertyValue('display'),
      priority:node.style.getPropertyPriority('display'),name:'<'+node.localName.slice(0,22)+'>  ·  '+(++serial)};
    node.style.setProperty('display','none','important');
    record.applied=node.getAttribute('style');
    hidden.set(node,record);
    clearSelection();render();
  }
  function show(node){
    const record=hidden.get(node);
    // Preserve later edits the site made while a block was hidden.
    if(node.getAttribute('style')===record.applied){
      if(record.original===null)node.removeAttribute('style');
      else node.setAttribute('style',record.original);
    }else if(node.style.display==='none' && node.style.getPropertyPriority('display')==='important'){
      node.style.setProperty('display',record.value,record.priority);
    }
    hidden.delete(node);
  }
  function restoreAll(){for(const node of hidden.keys())show(node)}
  function close(){
    controller.abort();restoreAll();host.remove();
    try{chrome.storage.onChanged.removeListener(changed)}catch{}
    delete globalThis.harebellSession;
  }
  shield.addEventListener('pointermove',e=>{
    if(!current){hover=beneath(e);mark()}
  });
  shield.addEventListener('pointerleave',()=>{hover=null;mark()});
  shield.addEventListener('click',e=>{
    e.preventDefault();e.stopPropagation();
    if(e.isTrusted)select(beneath(e));
  });
  window.addEventListener('keydown',e=>{
    if(!e.isTrusted)return;
    if(e.key==='Escape'){e.stopImmediatePropagation();e.preventDefault();close()}
    else if(!preview && e.altKey && e.key==='Enter' && eligible(e.target)){
      e.preventDefault();e.stopImmediatePropagation();select(e.target);hide.focus();
    }
  },{...options,capture:true});
  window.addEventListener('scroll',mark,{...options,capture:true,passive:true});
  window.addEventListener('resize',mark,options);
  window.addEventListener('pagehide',close,options);
  try{chrome.storage.onChanged.addListener(changed)}catch{temporary=true}
  globalThis.harebellSession={close};
  document.documentElement.append(host);
  render();
  return true;
})()
