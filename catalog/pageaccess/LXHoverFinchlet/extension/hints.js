'use strict';
(async()=>{
  const C=globalThis.finchCore;
  globalThis.stopFinch?.();
  const life=new AbortController();
  const listen=(obj,type,fn)=>obj.addEventListener(type,fn,{capture:true,signal:life.signal});
  let lang='en',page=0,targets=[],groups=[],selected=null,frame=0,saved=true;
  let observer,resize;
  const host=document.createElement('div');
  host.setAttribute('data-lx-finch','');
  host.style.cssText='all:initial!important;position:fixed!important;inset:0!important;z-index:2147483647!important;pointer-events:none!important;display:block!important';
  const root=host.attachShadow({mode:'open'});
  function el(tag,parent,cls='',text=''){
    const n=document.createElement(tag);
    n.className=cls;n.textContent=text;parent.append(n);return n;
  }
  const style=el('style',root);
  style.textContent=`
    *{box-sizing:border-box;font:500 15px/1.4 "Segoe UI",Arial,"Microsoft YaHei",sans-serif;letter-spacing:normal;text-align:left;color:#fafbff;direction:ltr}
    .bar,.note{position:absolute;background:#101d3d;border:1px solid #41537a;border-radius:16px;box-shadow:0 8px 28px #06173536;pointer-events:auto}
    .bar{bottom:16px;left:50%;transform:translateX(-50%);width:max-content;max-width:calc(100% - 16px);display:flex;align-items:center;justify-content:center;gap:6px;padding:10px 12px;flex-wrap:wrap}
    .brand{font-weight:700;padding:0 9px;color:#bbf3f9}
    .status{color:#e1e8ff;padding:0 12px}
    button{background:#233455;padding:8px 11px;cursor:pointer;border:1px solid #455780;border-radius:8px;min-height:39px}
    button:focus-visible{outline:3px solid #bbf3f9;outline-offset:2px}
    button:hover{background:#3c507b}button:disabled{opacity:.55;cursor:default}
    button[aria-pressed=true]{color:#101d3d;background:#ecf0ff}
    .cap,.chosen{background:#bbf3f9;color:#101a36;border-radius:7px;font:800 18px/26px Consolas,monospace;text-align:center}
    .cap{position:absolute;border:2px solid #101d3d;box-shadow:0 2px 4px #17203738;width:32px;height:30px}
    .cap.active{background:#142348;color:#bbf3f9;outline:2px solid #bbf3f9}
    .ring{position:absolute;border:3px solid #91ecf5;outline:2px solid #102044;border-radius:7px}
    .wire{position:absolute;height:0;transform-origin:left;border-top:2px dotted #21305b}
    .note{padding:20px 22px;width:min(390px,calc(100% - 16px));overflow:auto;overflow-wrap:anywhere}
    .note[hidden]{display:none}
    .chosen{display:inline-block;vertical-align:middle;width:30px;margin-right:11px}
    .heading{color:#bbf3f9;font-weight:650}.copy{font-size:21px;font-weight:600;line-height:1.38;margin-top:13px;white-space:pre-wrap;unicode-bidi:plaintext}
    .foot{font-size:14px;color:#c4cfea;margin-top:14px}
    @media(max-height:420px){.bar{bottom:5px;padding:5px}.note{padding:10px}.copy{font-size:17px}}
  `;
  const paint=el('div',root),note=el('div',root,'note');
  note.hidden=true;note.setAttribute('role','status');note.setAttribute('aria-atomic','true');
  const bar=el('div',root,'bar');
  el('span',bar,'brand','LXHoverFinchlet');
  const status=el('span',bar,'status');status.setAttribute('role','status');
  function button(label,fn){
    const b=el('button',bar,'',label);b.type='button';
    listen(b,'click',e=>{if(e.isTrusted){e.stopPropagation();fn()}});
    return b;
  }
  const prev=button('←',()=>move(-1)),next=button('→',()=>move(1));
  const en=button('English',()=>choose('en')),zh=button('简体中文',()=>choose('zh-CN'));
  const exit=button('Esc',stop);
  const tr=(a,b)=>lang==='zh-CN'?b:a;
  const edit='input,textarea,select,[contenteditable]:not([contenteditable=false]),[role=textbox],[role=searchbox],[role=combobox],[role=spinbutton]';
  const skip=edit+',form,option,iframe,object,embed,script,style,template,noscript,[disabled],[inert],[hidden],[aria-disabled=true],[aria-hidden=true],[download],[type=submit],[type=reset]';
  const candidates='a[href],button,summary,[role=button],[role=link],[role=tab],[role=menuitem],[aria-haspopup],[title],[aria-describedby],[aria-description],[tabindex="0"]';
  const tidy=t=>(t||'').replace(/\s+/g,' ').trim();
  function safe(n){
    if(!(n instanceof HTMLElement)||!n.isConnected||n.closest(skip)||n.isContentEditable||n.matches('button')&&n.form)return false;
    if(n.querySelector('input,textarea,select,[contenteditable]'))return false;
    const a=n.closest('a');
    if(a&&!/^https?:$/.test(a.protocol))return false;
    const label=tidy(n.getAttribute('aria-label')||n.innerText).slice(0,120);
    return !/(delete|erase|remove|sign ?out|log ?out|checkout|pay now|buy now|uninstall|submit|删除|付款|退出登录|提交|注销|购买|卸载)/i.test(label);
  }
  function visible(n){
    const r=n.getBoundingClientRect();
    if(r.width<2||r.height<2||r.bottom<1||r.top>=innerHeight||r.right<1||r.left>=innerWidth)return false;
    if(!n.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))return false;
    const x=(Math.max(0,r.left)+Math.min(innerWidth,r.right))/2;
    const y=(Math.max(0,r.top)+Math.min(innerHeight,r.bottom))/2;
    return n.contains(document.elementsFromPoint(x,y).find(hit=>hit!==host));
  }
  function description(n){
    const refs=tidy(n.getAttribute('aria-describedby')).split(' ').slice(0,8)
      .map(id=>id&&document.getElementById(id))
      .filter(t=>t&&!t.closest(edit+',form,script,style,template,noscript')&&!t.querySelector(edit+',script,style,form'))
      .map(t=>tidy(t.textContent.slice(0,1600)));
    const tips=[tidy(n.title),tidy(n.getAttribute('aria-description')),...refs].filter(Boolean);
    const text=[...new Set(tips)].join('\n')||tidy(n.getAttribute('aria-label'))||tidy(n.innerText);
    return text.length>1600?text.slice(0,1599)+'…':text;
  }
  function send(n,enter){
    const rect=n.getBoundingClientRect();
    for(const name of enter?['pointerover','pointerenter','mouseover','mouseenter']:['pointerout','pointerleave','mouseout','mouseleave']){
      const EventType=name.startsWith('pointer')?PointerEvent:MouseEvent;
      n.dispatchEvent(new EventType(name,{bubbles:/over|out/.test(name),pointerType:'mouse',view:window,
        clientX:rect.left+rect.width/2,clientY:rect.top+rect.height/2,buttons:0}));
    }
  }
  function leave(){
    const old=selected;selected=null;note.hidden=true;note.replaceChildren();
    if(old)send(old.item,false);
  }
  function stop(){
    if(life.signal.aborted)return;
    life.abort();cancelAnimationFrame(frame);observer?.disconnect();resize?.disconnect();
    try{chrome.storage.onChanged.removeListener(sync)}catch{}
    leave();host.remove();
    if(globalThis.stopFinch===stop)delete globalThis.stopFinch;
  }
  function move(delta){
    if(groups.length<2)return;
    leave();page=(page+delta+groups.length)%groups.length;render();
  }
  function onKey(e){
    if(!e.isTrusted)return;
    const editing=e.composedPath().some(n=>n instanceof Element&&(n.matches(edit)||n.isContentEditable));
    const cmd=C.command(e);
    if(!cmd)return;
    if(editing){if(cmd==='Escape')stop();return}
    const match=groups[page]?.find(t=>t.key===cmd);
    if(!match&&cmd!=='Escape'&&(!cmd.startsWith('Arrow')||groups.length<2))return;
    e.preventDefault();e.stopImmediatePropagation();
    if(cmd==='Escape')return stop();
    if(!match)return move(cmd==='ArrowLeft'?-1:1);
    if(selected?.item===match.item){leave();render();return}
    leave();
    const ok=safe(match.item)&&visible(match.item);
    if(!ok){scan();return}
    selected=match;
    send(match.item,true);render();
  }
  function sync(changes,area){
    if(area==='local'&&changes.lang){lang=C.language(changes.lang.newValue);render()}
  }
  async function choose(value){
    lang=value;saved=true;render();
    try{await chrome.storage.local.set({lang})}catch{saved=false;render()}
  }
  function position(n,x,y){n.style.left=x+'px';n.style.top=y+'px'}
  function box(n){const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}}
  function render(){
    if(life.signal.aborted)return;
    host.lang=lang;bar.lang=lang;note.lang=lang;
    en.lang='en';zh.lang='zh-CN';
    en.setAttribute('aria-pressed',String(lang==='en'));zh.setAttribute('aria-pressed',String(lang==='zh-CN'));
    prev.disabled=next.disabled=groups.length<2;
    prev.hidden=next.hidden=groups.length<2;
    prev.setAttribute('aria-label',tr('Previous group','上一组'));next.setAttribute('aria-label',tr('Next group','下一组'));
    exit.textContent=tr('Exit · Esc','退出 · Esc');
    const count=groups.length>1?'  ·  '+(page+1)+' / '+groups.length:'';
    const editing=document.activeElement?.matches(edit);
    status.textContent=(!saved?tr('Language for this session only','语言仅本次生效'):editing?tr('Leave the editor to use hints','离开输入区后可按提示键'):
      !targets.length?tr('No targets here. Try scrolling.','没有可用目标，请滚动页面。'):tr('Type a yellow letter','按黄色字母键'))+count;
    paint.replaceChildren();
    const toolbar=box(bar),used=[toolbar];
    if(selected){
      const r=selected.item.getBoundingClientRect(),ring=el('div',paint,'ring');
      position(ring,r.left-5,r.top-5);ring.style.width=r.width+10+'px';ring.style.height=r.height+10+'px';
      note.hidden=false;note.replaceChildren();
      const heading=el('div',note,'heading');
      el('span',heading,'chosen',selected.key);
      heading.append(tr('Hover preview','悬停预览'));
      el('div',note,'copy',description(selected.item)||tr('No text hint on this item.','该目标没有文字提示。'));
      el('div',note,'foot',tr('Simulated hover · CSS-only menus may stay closed.','模拟悬停。仅由 CSS 控制的菜单可能不会展开。'));
      note.style.maxHeight=Math.max(70,toolbar.y-24)+'px';
      const w=note.offsetWidth,h=note.offsetHeight;
      const left=r.left>w+32?r.left-w-22:r.right+w+28<innerWidth?r.right+22:Math.max(8,Math.min(innerWidth-w-8,r.left));
      const y=r.left>w+32||r.right+w+28<innerWidth?r.top:r.bottom+h+28<toolbar.y?r.bottom+16:r.top-h-16;
      position(note,left,Math.max(8,Math.min(toolbar.y-h-10,y)));
      used.push(box(note));
    }
    for(const {key,item} of groups[page]||[]){
      const r=item.getBoundingClientRect(),p=C.place(r,used,innerWidth,innerHeight);
      if(!p)continue;
      used.push(p);
      const dx=r.left-p.x-16,dy=r.top-p.y-15;
      if(Math.hypot(dx,dy)>24){
        const line=el('div',paint,'wire');position(line,p.x+16,p.y+15);
        line.style.width=Math.hypot(dx,dy)+'px';line.style.transform='rotate('+Math.atan2(dy,dx)+'rad)';
      }
      const cap=el('div',paint,'cap'+(item===selected?.item?' active':''),key);
      cap.dataset.key=key;position(cap,p.x,p.y);
    }
  }
  function scan(){
    frame=0;
    if(!host.isConnected||life.signal.aborted)return stop();
    const found=[];
    for(const n of document.querySelectorAll(candidates)){
      if(visible(n)&&safe(n))found.push(n);
      if(found.length===600)break;
    }
    targets=found;
    groups=C.pages(found,12);
    if(selected){
      const i=found.indexOf(selected.item);
      if(i<0)leave();
      else{page=Math.floor(i/12);selected=groups[page][i%12]}
    }
    page=Math.min(page,Math.max(0,groups.length-1));render();
  }
  function queue(){if(!frame)frame=requestAnimationFrame(scan)}
  globalThis.stopFinch=stop;
  try{lang=C.language((await chrome.storage.local.get('lang')).lang)}catch{saved=false}
  if(life.signal.aborted)return;
  try{chrome.storage.onChanged.addListener(sync)}catch{}
  document.documentElement.append(host);
  listen(window,'keydown',onKey);
  listen(window,'pagehide',stop);
  listen(window,'scroll',queue);listen(window,'resize',queue);
  listen(document,'focusin',queue);listen(document,'focusout',queue);
  listen(document,'visibilitychange',()=>{if(document.hidden)stop()});
  observer=new MutationObserver(records=>{if(records.some(r=>r.target!==host))queue()});
  observer.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','disabled','title','aria-describedby','aria-hidden','aria-disabled','class','style','href','role','contenteditable','aria-description']});
  resize=new ResizeObserver(queue);resize.observe(document.documentElement);
  scan();
})();
