(async()=>{
  'use strict';
  if(!/^https?:$/.test(location.protocol)||!(document.body instanceof HTMLElement))return 'blocked';
  if(globalThis.DunlinActive){globalThis.DunlinActive();return 'ok'}
  const {element:el,ui}=DunlinUI;
  let lang='en',canStore=true;
  try{if((await chrome.storage.local.get('language')).language==='zh-CN')lang='zh-CN'}
  catch{canStore=false}
  if(globalThis.DunlinActive){globalThis.DunlinActive();return 'ok'}
  const {t,translate,button}=ui(lang);
  const host=el('div');host.dataset.lxDunlin='';host.lang=lang;host.dir='ltr';
  const root=host.attachShadow({mode:'open'});
  const sheet=new CSSStyleSheet();
  sheet.replaceSync(`:host{all:initial;position:fixed!important;top:16px!important;right:16px!important;
    z-index:2147483647!important;width:min(345px,calc(100vw - 32px))!important;
    height:min(870px,calc(100vh - 32px))!important;display:flex!important;flex-direction:column!important;
    box-shadow:0 10px 38px #102d4330;border-radius:10px;overflow:hidden!important;direction:ltr}
    :host([data-left]){right:auto!important;left:16px!important}
    :host([data-small]){height:auto!important;width:auto!important}
    #restore{border-radius:0;padding:12px 16px}
    .inside{display:flex;flex-direction:column;min-height:0;flex:1;overflow:auto;overscroll-behavior:contain}
    `+DunlinStyle);
  root.adoptedStyleSheets=[sheet];
  // Only physical gestures may start an export or write an extension preference.
  root.addEventListener('click',e=>{if(!e.isTrusted)e.stopImmediatePropagation()},true);
  root.addEventListener('keydown',e=>{if(!e.isTrusted)e.stopImmediatePropagation()},true);
  for(const kind of ['keydown','keyup','keypress','input','click','copy'])root.addEventListener(kind,e=>e.stopPropagation());
  const lastFocus=document.activeElement;
  const frame=el('div','inside'),bar=el('div','bar'),languages=el('div','languages');
  const restore=button('restore','outline','list',true,()=>shrink(false));restore.classList.add('primary');restore.hidden=true;
  const languageGroup=el('div','lang');
  for(const [code,name] of [['en','English'],['zh-CN','简体中文']]){
    const b=el('button','',name);b.id=code==='en'?'en':'zh';b.lang=b.dataset.lang=code;
    b.addEventListener('click',async()=>{
      choose(code);
      try{await chrome.storage.local.set({language:code})}catch{panel.tell('temporary')}
    });
    languageGroup.append(b);
  }
  bar.append(el('strong','','LXHeadingDunlin'),button('minimize','hide','minimize',false,()=>shrink(true)),button('close','close','x',false,close));
  languages.append(languageGroup,button('dock','dock','dock',false,()=>host.toggleAttribute('data-left')));
  frame.append(bar,languages);root.append(frame,restore);
  let items=[],disposed=false,raf=0,scanVersion=0,lockedAt=null;
  const panel=DunlinPanel(frame,{language:lang,scan:()=>scan(true),jump,links,hide:()=>shrink(true)});
  const aborter=new AbortController();
  const ignore='[hidden],[aria-hidden="true" i],[inert],script,style,template,pre,textarea,select,input,[role="textbox"],[contenteditable]:not([contenteditable="false"])';
  function visible(node){
    if(!node.isConnected || node.closest(ignore) || node.closest('code') || node.isContentEditable)return false;
    if(!node.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))return false;
    const r=node.getBoundingClientRect();
    return r.width>0&&r.height>0;
  }
  function titleOf(node){
    const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT);
    const parts=[];let size=0,steps=0;
    for(let text=walker.nextNode();text&&steps++<512;text=walker.nextNode()){
      const p=text.parentElement;
      if(!p||p.closest(ignore)||getComputedStyle(p).visibility!=='visible')continue;
      if(p!==node&&!p.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&getComputedStyle(p).display!=='contents')continue;
      const str=text.data.slice(0,2001);
      parts.push(str);size+=str.length;if(size>2000)break;
    }
    return parts.join('').replace(/\s+/g,' ').trim();
  }
  function links(rows){
    const counts=new Map();
    const ids=document.querySelectorAll('[id],a[name]');
    if(ids.length>50000)return [];
    for(const item of ids){
      for(const id of new Set([item.id,item.tagName==='A'?item.getAttribute('name'):''])){
        if(id)counts.set(id,(counts.get(id)||0)+1);
      }
    }
    return rows.map(({node,title})=>visible(node)&&titleOf(node)===title?
      DunlinCore.link(location.href,node.id,counts.get(node.id)):'');
  }
  function locationIndex(){
    let chosen=0;
    for(let i=0;i<items.length;i++){
      const node=items[i].node;
      if(node.isConnected&&node.getBoundingClientRect().top<=Math.min(165,innerHeight*.27))chosen=i;
    }
    return chosen;
  }
  function jump({node,title}){
    if(!visible(node)||titleOf(node)!==title)return false;
    node.scrollIntoView({behavior:'instant',block:'start',inline:'nearest'});
    const margin=Math.min(110,innerHeight*.19);
    const shift=node.getBoundingClientRect().top-margin;
    if(shift<0)window.scrollBy({top:shift,behavior:'instant'});
    lockedAt={node,top:node.getBoundingClientRect().top};return true;
  }
  async function scan(again){
    const token=++scanVersion;
    panel.tell('busy');
    try{
      const nodes=document.querySelectorAll('h1,h2,h3,h4,h5,h6,[role="heading" i]');
      const found=[];let limited=nodes.length>5000;
      for(let i=0;i<Math.min(5000,nodes.length);i++){
        if(i&&i%80===0)await new Promise(requestAnimationFrame);
        if(disposed||scanVersion!==token)return;
        const node=nodes[i];
        const level=/^H[1-6]$/.test(node.tagName)?Number(node.tagName[1]):Number(node.getAttribute('aria-level'));
        if(!Number.isInteger(level)||level<1||level>6||!visible(node))continue;
        const title=titleOf(node);
        if(!title)continue;
        if(found.length>=500){limited=true;break}
        if(title.length>2000){limited=true;continue}
        found.push({node,title,level});
      }
      items=found;lockedAt=null;
      panel.set(found,locationIndex(),again,limited);
      if(!canStore)panel.tell('temporary');
    }catch{panel.tell('error')}
  }
  function moved(e){
    if(e.target===host||disposed||raf)return;
    raf=requestAnimationFrame(()=>{
      raf=0;
      if(lockedAt && Math.abs(lockedAt.node.getBoundingClientRect().top-lockedAt.top)<1)return;
      lockedAt=null;
      const index=locationIndex();
      if(index!==panel.current)panel.mark(index,true);
    });
  }
  function shrink(small){
    frame.hidden=small;restore.hidden=!small;host.toggleAttribute('data-small',small);
    if(small)restore.focus();else panel.focus();
  }
  function choose(value){
    lang=value==='zh-CN'?value:'en';
    host.lang=lang;translate(root,lang);panel.language(lang);
  }
  function change(changes,area){
    if(area==='local'&&changes.language)choose(changes.language.newValue);
  }
  const observer=new MutationObserver(()=>{if(!host.isConnected)close()});
  function close(){
    if(disposed)return;
    disposed=true;observer.disconnect();aborter.abort();cancelAnimationFrame(raf);
    try{chrome.storage.onChanged.removeListener(change)}catch{}
    const refocus=document.activeElement===host;
    host.remove();delete globalThis.DunlinActive;items=[];
    if(refocus&&lastFocus?.isConnected)lastFocus.focus({preventScroll:true});
  }
  document.documentElement.append(host);
  observer.observe(document.documentElement,{childList:true});
  globalThis.DunlinActive=close;
  for(const type of ['scroll','resize'])window.addEventListener(type,moved,{capture:true,passive:true,signal:aborter.signal});
  window.addEventListener('pagehide',close,{signal:aborter.signal});
  try{chrome.storage.onChanged.addListener(change)}catch{canStore=false}
  choose(lang);await scan(false);
  return 'ok';
})();
