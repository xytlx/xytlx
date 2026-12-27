(async () => {
  'use strict';
  if(!/^https?:$/.test(location.protocol)||!document.body)throw Error('Restricted document');
  // The isolated world owns the handle. Never remove an arbitrary page element.
  globalThis.LXCCClose?.();
  const {extract,detect,validate,ui,reader}=LXCC;
  const host=document.createElement('div');
  host.setAttribute('data-lx-reader','');
  host.style.cssText='all:initial!important;position:fixed!important;inset:0 auto auto 0!important;z-index:2147483647!important;width:0!important;height:0!important';
  const root=host.attachShadow({mode:'open'});
  const style=document.createElement('style');style.textContent=LXStyle;
  root.append(style);
  const before=document.activeElement;
  let closed=false, prefs;
  const close=()=>{
    closed=true;
    if(document.activeElement===host&&before?.isConnected)before.focus({preventScroll:true});
    host.remove();
    try {chrome.storage.onChanged.removeListener(changed);}catch {}
    delete globalThis.LXCCClose;
  };
  globalThis.LXCCClose=close;
  try{prefs=(await chrome.storage.local.get('language')).language;}catch{}
  if(closed)return;
  const u=ui(prefs,async language=>{
    try{await chrome.storage.local.set({language});}catch{view.notify('noPref');}
  });
  function changed(delta,area){if(area==='local'&&delta.language)u.sync(delta.language.newValue);}
  try{chrome.storage.onChanged.addListener(changed);}catch{}
  const view=reader(u,root,{close});
  view.set([],'busy');u.sync(prefs);
  document.documentElement.append(host);
  root.querySelector('#close').focus({preventScroll:true});
  view.panel.addEventListener('keydown',e=>e.stopPropagation());
  const ignore='script,style,noscript,template,svg,canvas,iframe,object,embed,nav,form,input,textarea,select,button,[role=textbox],[hidden],[inert],[aria-hidden=true],[contenteditable]:not([contenteditable=false])';
  const highlighted='.hljs,.highlight,.shiki,.token,[class*="hljs-"],[data-highlighted],.prettyprint,.highlight-source';
  let buffer=[],used=0,lines=0,seen=0,total=0,partial=false;
  const blocks=[];
  function add(b){
    if(!b.text.trim())return;
    used+=b.text.length;lines+=b.text.split('\n').length;
    if(blocks.length>=40||used>120000||lines>4000){partial=true;return;}
    blocks.push(b);
  }
  function fenced(){
    if(!buffer.length)return;
    const text=buffer.join('');buffer=[];
    if(!text.includes('```')&&!text.includes('~~~'))return;
    try {for(const b of extract(text,true))add(b);}catch{partial=true;}
  }
  const skip=e=>{
    if(e.matches(ignore)||e.isContentEditable)return true;
    const cs=getComputedStyle(e);
    return cs.display==='none'||cs.visibility==='hidden'||cs.opacity==='0';
  };
  function plain(e){
    if(e.closest(highlighted)||e.querySelector(ignore+','+highlighted+',span[style*="color"]'))return;
    // CSS may collapse or transform innerText. Read actual text nodes and BRs.
    const walker=document.createTreeWalker(e,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);
    const pieces=[];
    let size=0;
    while(walker.nextNode()){
      const part=walker.currentNode;
      if(++seen>45000){partial=true;return;}
      if(part.nodeType===3){
        size+=part.length;
        if(size>120000){partial=true;return;}
        pieces.push(part.data);
      }else if(skip(part))return;
      else if(part.localName==='br')pieces.push('\n');
    }
    const text=pieces.join('').replace(/\r\n?/g,'\n');
    if(!text||!text.trim())return;
    try{
      validate(text);
      const nested=extract(text,true);
      if(nested.length){for(const b of nested)add(b);return;}
      const hint=[e,e.querySelector('code')].filter(Boolean).map(x=>
        x.getAttribute('data-language')||x.className.match(/(?:^|\s)lang(?:uage)?-([\w+-]+)/i)?.[1]).find(Boolean);
      add({text,lang:detect(text,hint)});
    }catch{partial=true;}
  }
  // Bound the snapshot and keep post boundaries separate even if a fence is missing.
  const stack=[{node:document.body}];
  while(stack.length&&!closed){
    if(++seen>45000||total>400000){partial=true;break;}
    if(seen%600===0)await new Promise(resolve=>setTimeout(resolve,0));
    const {node,end}=stack.pop();
    if(node.nodeType===3){
      total+=node.length;
      if(total<=400000)buffer.push(node.data);
      continue;
    }
    if(node.nodeType!==1)continue;
    const tag=node.localName;
    if(!end&&skip(node))continue;
    if(tag==='article'||node.getAttribute('role')==='article')fenced();
    if(tag==='pre'||tag==='code'){fenced();plain(node);continue;}
    if(tag==='br'){buffer.push('\n');continue;}
    if(/^(div|li|p|section|article|blockquote|h[1-6])$/.test(tag)&&buffer.length&&!buffer.at(-1).endsWith('\n'))buffer.push('\n');
    if(end)continue;
    stack.push({node,end:true});
    for(let child=node.lastChild;child;child=child.previousSibling){
      if(stack.length>=45000){partial=true;break;}
      stack.push({node:child});
    }
  }
  if(closed)return;
  fenced();
  view.set(blocks,partial?'truncated':'noCode');
  if(partial&&blocks.length)view.notify('truncated');
})();
