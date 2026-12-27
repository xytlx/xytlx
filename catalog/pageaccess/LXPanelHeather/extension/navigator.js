(() => {
  'use strict';
  if(globalThis.LXPanelSession)return;
  const core=globalThis.LXPanelCore;
  const editors='input,textarea,select,iframe,frame,object,embed,[contenteditable]:not([contenteditable="false"]),[role="textbox"],[role="searchbox"],[role="combobox"],[role="spinbutton"],[role="slider"],[role="listbox"],[role="tree"],[role="grid"],.monaco-editor,.CodeMirror,.cm-editor,.ace_editor,.ProseMirror';
  function editing(el){
    return document.designMode==='on'||el?.isContentEditable||el?.closest?.(editors)||el?.shadowRoot?.activeElement;
  }
  // Clip a candidate to both the viewport and the scrollports of its ancestors.
  function visible(el){
    if(!el.isConnected||!el.checkVisibility({opacityProperty:true,visibilityProperty:true,contentVisibilityAuto:true}))return null;
    const r=el.getBoundingClientRect();
    let x=Math.max(0,r.left),y=Math.max(0,r.top),end=Math.min(innerWidth,r.right),bottom=Math.min(innerHeight,r.bottom);
    for(let p=el.parentElement;p&&p!==document.documentElement;p=p.parentElement){
      const s=getComputedStyle(p);
      if(s.overflowX==='visible'&&s.overflowY==='visible')continue;
      const b=p.getBoundingClientRect();
      if(s.overflowX!=='visible'){x=Math.max(x,b.left+p.clientLeft);end=Math.min(end,b.left+p.clientLeft+p.clientWidth);}
      if(s.overflowY!=='visible'){y=Math.max(y,b.top+p.clientTop);bottom=Math.min(bottom,b.top+p.clientTop+p.clientHeight);}
    }
    if(end<=x||bottom<=y)return null;
    const w=end-x,h=bottom-y;
    const hit=[[.5,.5],[.1,.1],[.9,.9],[.9,.1],[.1,.9]].some(([u,v])=>el.contains(document.elementFromPoint(x+w*u,y+h*v)));
    return hit?{x,y,w,h}:null;
  }
  function scan(){
    const items=[];
    if(!document.body)return items;
    const walk=document.createTreeWalker(document.body,NodeFilter.SHOW_ELEMENT,{
      acceptNode:el=>el.matches(editors+', [inert], [hidden], [aria-hidden="true"], [data-lxpanelheather]')?
        NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT
    });
    for(let el=walk.nextNode();el;el=walk.nextNode()){
      if(!(el instanceof HTMLElement)||el===document.scrollingElement||el.isContentEditable)continue;
      if(el.scrollHeight<=el.clientHeight&&el.scrollWidth<=el.clientWidth)continue;
      const {x,y}=core.dimensions(el);
      if(!x&&!y)continue;
      const rect=visible(el);
      if(rect)items.push({el,rect});
    }
    return items.sort((a,b)=>Math.round(a.rect.y)-Math.round(b.rect.y)||a.rect.x-b.rect.x);
  }

  let live=null;
  function launch(locale){
    live?.end();
    if(!['http:','https:'].includes(location.protocol))return 'blocked';
    const original=document.activeElement;
    if(editing(original))return 'edit';
    let items=scan();
    if(!items.length)return 'empty';
    let zh=locale==='zh-CN',current=null,added=false,changing=false,frame=0;
    const listeners=new AbortController(),signal=listeners.signal;
    const host=document.createElement('div');
    host.setAttribute('data-lxpanelheather','');
    const root=host.attachShadow({mode:'open'});
    const css=new CSSStyleSheet();
    css.replaceSync(`
      :host{all:initial!important;position:fixed!important;inset:0!important;pointer-events:none!important;z-index:2147483647!important;display:block!important;direction:ltr!important}
      *{box-sizing:border-box;font:600 14px/1.4 "Segoe UI","Microsoft YaHei",system-ui,sans-serif;color:#172023;letter-spacing:normal}
      .tag{position:absolute;background:#ffda36;padding:3px 8px;border:1px solid #202628;border-radius:5px;box-shadow:0 2px 5px #17262e30;font-weight:750;white-space:nowrap}
      .tag[data-active]{background:#202628;color:#ffdf35;outline:2px solid #ffda36}
      .ring{position:absolute;border:3px solid #ffda36;box-shadow:0 0 0 1px #34372a,inset 0 0 0 1px #34372a;border-radius:6px}
      .bar{position:absolute;left:50%;transform:translateX(-50%);width:max-content;max-width:98%;background:#202628;color:white;padding:10px 16px;border-radius:9px;display:flex;align-items:center;gap:10px 17px;flex-wrap:wrap;box-shadow:0 5px 20px #18282d35;font-variant-numeric:tabular-nums}
      b{color:#ffdf3d;font-weight:750}span{color:#edf1f1;white-space:pre-wrap}kbd{color:white;padding:1px 5px;border:1px solid #889390;border-radius:4px}
      [hidden]{display:none}
    `);
    root.adoptedStyleSheets=[css];
    function make(tag,parent,cls){
      const el=document.createElement(tag);
      if(cls)el.className=cls;
      parent.append(el);
      return el;
    }
    const ring=make('div',root,'ring'),bar=make('div',root,'bar');
    bar.setAttribute('role','status');bar.setAttribute('aria-live','polite');
    const count=make('b',bar),meter=make('span',bar);
    const help=[['1–9 / Tab','Switch','切换'],['R','Rescan','重扫'],['Esc','Exit','退出']];
    const hints=help.map(item=>{
      const parent=make('span',bar);
      make('kbd',parent).textContent=item[0];
      return make('span',parent);
    });
    document.documentElement.append(host);
    const observer=new ResizeObserver(schedule);
    function label(){
      for(const item of items){item.tag=make('div',root,'tag');item.tag.setAttribute('aria-hidden','true');}
    }
    function schedule(){
      if(!frame&&!signal.aborted)frame=requestAnimationFrame(draw);
    }
    function draw(){
      frame=0;
      if(signal.aborted)return;
      if(!host.isConnected||!current?.el.isConnected){end();return;}
      const coords=items.map(({el})=>visible(el));
      const at=items.indexOf(current),r=coords[at];
      if(!r){end();return;}
      const readout=core.meter(current.el,zh);
      const occupied=[];
      items.forEach(({tag,el},i)=>{
        const b=coords[i];
        tag.hidden=!b;
        if(!b)return;
        const d=core.dimensions(el);
        const label=(i+1)+'  '+(d.y?'↕':'')+(d.x?'↔':'');
        if(tag.textContent!==label)tag.textContent=label;
        tag.toggleAttribute('data-active',i===at);
        let left=Math.min(innerWidth-72,Math.max(3,b.x+6)),top=Math.max(3,b.y-12);
        while(occupied.some(p=>Math.abs(p[0]-left)<68&&Math.abs(p[1]-top)<28))top+=29;
        occupied.push([left,top]);
        tag.style.left=left+'px';tag.style.top=Math.min(innerHeight-29,top)+'px';
      });
      Object.assign(ring.style,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px'});
      host.lang=zh?'zh-CN':'en';
      const text=(zh?'区域 ':'Panel ')+(at+1)+' / '+items.length;
      if(count.textContent!==text)count.textContent=text;
      if(meter.textContent!==readout)meter.textContent=readout;
      hints.forEach((hint,i)=>{
        const value=' '+help[i][zh?2:1];
        if(hint.textContent!==value)hint.textContent=value;
      });
      const up=r.y+r.h>innerHeight-65&&r.y>80;
      bar.style.top=up?'14px':'auto';bar.style.bottom=up?'auto':'14px';
    }
    function release(){
      if(added&&current?.el.getAttribute('tabindex')==='-1')current.el.removeAttribute('tabindex');
      added=false;
      current=null;
    }
    function end(restore=true){
      if(signal.aborted)return;
      listeners.abort();observer.disconnect();cancelAnimationFrame(frame);
      const selected=current?.el;
      release();host.remove();live=null;
      if(!restore)return;
      if(original?.isConnected&&original!==document.body)original.focus({preventScroll:true});
      else if(document.activeElement===selected)selected.blur();
    }
    function select(index,step=1){
      changing=true;
      try{
        for(let k=0;k<items.length;k++){
          const item=items[(index+k*step+items.length)%items.length];
          const el=item.el;
          if(!visible(el)||editing(el))continue;
          const size=core.dimensions(el);
          if(!size.x&&!size.y)continue;
          release();
          current=item;added=!el.hasAttribute('tabindex');
          if(added)el.setAttribute('tabindex','-1');
          el.focus({preventScroll:true});
          if(document.activeElement===el){schedule();return true;}
          if(editing(document.activeElement)){end(false);return false;}
        }
        end();return false;
      }finally{changing=false;}
    }
    function keydown(e){
      if(changing||e.defaultPrevented||editing(e.composedPath()[0]))return;
      const cmd=core.command(e);
      if(!cmd)return;
      if(typeof cmd==='number'&&cmd>items.length)return;
      e.preventDefault();e.stopImmediatePropagation();
      if(cmd==='exit'){end();return;}
      if(cmd==='rescan'){launch(zh?'zh-CN':'en');return;}
      if(typeof cmd==='number'){select(cmd-1);return;}
      if(cmd==='next'||cmd==='previous'){
        const step=cmd==='next'?1:-1;
        select(items.indexOf(current)+step,step);
        return;
      }
      if(!current?.el.isConnected||document.activeElement!==current.el){end(false);return;}
      core.scroll(current.el,cmd);
      schedule();
    }
    live={end,language:value=>{zh=value==='zh-CN';schedule();}};
    label();
    if(!select(0))return 'empty';
    for(const {el} of items)observer.observe(el);
    window.addEventListener('keydown',keydown,{capture:true,signal});
    window.addEventListener('scroll',schedule,{capture:true,passive:true,signal});
    window.addEventListener('resize',schedule,{signal});
    window.addEventListener('focusin',e=>{if(!changing&&e.target!==current?.el)end(false);},{capture:true,signal});
    window.addEventListener('pointerdown',()=>end(false),{capture:true,signal});
    window.addEventListener('pagehide',()=>end(false),{signal});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)end();},{signal});
    return 'active';
  }
  globalThis.LXPanelSession=(verb,locale)=>{
    if(verb==='start')return launch(locale);
    if(verb==='stop')live?.end();
    if(verb==='language')live?.language(locale);
    return live?'active':'ready';
  };
})();
