(async()=>{
  'use strict';
  if(globalThis.fernSession?.reopen())return;
  const F=FernLayout;
  const strings={
    pick:['Pick column','点选对话栏'],parent:['Select parent','选择父级'],cancel:['Cancel pick','取消选择'],
    dock:['Switch side','移至另一侧'],collapse:['Collapse','收起'],expand:['Expand','展开'],
    save:['Save for site','本站保存'],apply:['Apply saved','手动套用'],forget:['Forget','删除设置'],
    restore:['Restore & close','恢复并关闭'],ready:['Click inside a conversation. Use ↑ ↓ to cycle through visible blocks, Enter to select or Esc to cancel.','点击对话内容。也可按 ↑ ↓ 切换可见区块，回车选择，Esc 取消。'],
    idle:['Choose a column to start.','请选择要调整的对话栏。'],
    active:['Drag the edges or change a slider. Choose the parent if only one reply changed.','拖动边界或调整滑块。若只有一条回复改变，请选择父级。'],
    note:['The smaller limit wins. Code and tables keep their line height.','行长和宽度取较小值。代码和表格保留原行距。'],
    saved:['Saved these three numbers for this site.','已为本站保存这三个参数。'],
    applied:['Applied the saved layout.','已套用本站参数。'],forgot:['Removed this site’s settings.','已移除本站参数。'],
    invalid:['Choose a text block outside forms, code and tables.','请选择表单、代码、表格以外的正文区域。'],
    tooLarge:['Choose a smaller block with fewer elements.','此区域元素过多。请选择较小的区块。'],
    lost:['The site replaced this column. Pick again.','网站已替换此栏，请重新点选。'],
    noSite:['No saved layout','本站未保存参数'],hasSite:['Saved layout available','本站有已存参数'],
    site:['Settings for this site','本站排版参数'],name:['Column inspector','对话栏调节面板']
  };
  const key='layout:'+location.origin;
  let lang='en',t,profile=null,status='ready',available=true,picking=false,chosen=null,hover=null,changed=[],clean=false;
  let frame=0,step=-1,compact=false;
  const host=document.createElement('lx-measure-fern');
  const root=host.attachShadow({mode:'open'});
  const make=(tag,parent,id,text)=>{
    const el=document.createElement(tag);
    if(id)el.id=id;
    if(text!==undefined)el.textContent=text;
    parent.append(el);return el;
  };
  const el=id=>root.getElementById(id);
  const btn=(where,id)=>make('button',where,id);
  const row=(where,id)=>{const e=make('div',where,id);e.className='row';return e};
  const css=new CSSStyleSheet();
  css.replaceSync(`
    :host{all:initial!important;display:block!important;position:fixed!important;inset:0!important;pointer-events:none!important;z-index:2147483647!important;direction:ltr!important}
    *{box-sizing:border-box} [hidden]{display:none!important}
    #panel{pointer-events:auto;position:absolute;right:18px;top:18px;width:min(330px,95vw);max-height:calc(100vh - 36px);overflow:auto;border:1px solid #c5cdea;box-shadow:0 10px 42px #1a255433;border-radius:16px;background:white;color:#172040;font:14px/1.45 "Segoe UI","Microsoft YaHei",sans-serif;padding:17px;color-scheme:light}
    #panel.start{right:auto;left:18px}
    b{font-size:17px;letter-spacing:-.4px}
    .row,#presets{display:flex;align-items:center;justify-content:space-between;gap:6px}
    button,input{font:inherit;color:inherit;cursor:pointer;accent-color:#453ddd;margin:0}
    button{font-weight:600;font-size:13px;border:1px solid #d4dcef;border-radius:7px;padding:7px 8px;background:white;min-height:34px}
    button:hover,button[aria-pressed=true]{color:#342bbf;background:#efefff;border-color:#7671df}
    button:disabled{color:#62718c;background:#f0f3fa;border-color:transparent;cursor:default}
    :focus-visible{outline:3px solid #343adb;outline-offset:2px}
    #restore,#pick{color:white;border-color:#453ddd;background:#453ddd}
    #pick:hover,#restore:hover{background:#322aba}
    #top{margin-bottom:9px}#top button{display:flex;align-items:center;padding:6px;border-color:transparent;color:#424d73}
    #lang{justify-content:flex-start;margin-bottom:15px}#lang button{padding:3px 9px;min-height:29px}
    #actions button,#presets button,#saved button{flex:1}
    #info{background:#f2f4ff;border-radius:9px;color:#342dbd;margin:13px 0;padding:10px 12px}
    #meter{font-weight:700;font-size:19px}
    #status{font-size:13px;color:#485782;padding:8px 1px;overflow-wrap:anywhere}
    #body{border:0;padding:0;margin:0;min-width:0}
    label{font-weight:600}.value{font-weight:650;font-variant-numeric:tabular-nums;color:#342dbd}
    input{display:block;width:100%;margin:4px 0 8px;height:22px}
    #presets{margin-bottom:13px}
    #note{font-size:13px;color:#086656;margin:4px 0 12px}
    #domain{border-top:1px solid #dce1f0;color:#526080;padding:11px 0 6px;font-size:13px}
    #saved{display:grid;grid-template-columns:1fr 1fr auto}
    #bottom{margin-top:13px}#restore{flex:1}
    #box{position:fixed;outline:2px solid #5347f6;background:transparent;border-radius:5px}
    #box.watch{background:#4848ff14;outline:2px dashed #453ddd}
    .edge{pointer-events:auto;background:#453ddd;color:white;display:grid;place-items:center;position:absolute;width:24px;height:42px;cursor:ew-resize;border-radius:7px;touch-action:none;box-shadow:0 3px 8px #151a4b36}
    .edge:before{content:"";border-inline:2px solid white;width:3px;height:17px}
    #left{left:-26px}#right{right:-26px}
    #box.watch .edge{display:none}
  `);
  root.adoptedStyleSheets=[css];
  const box=make('div',root,'box');box.hidden=true;
  for(const k of ['left','right']){
    const h=make('div',box,k);h.className='edge';h.tabIndex=0;
    h.setAttribute('role','slider');h.setAttribute('aria-valuemin','0');h.setAttribute('aria-valuemax','1600');
  }
  const panel=make('section',root,'panel');panel.setAttribute('role','region');
  const top=row(panel,'top');make('b',top,'','LXMeasureFern');
  function iconButton(id,path){
    const b=btn(top,id),ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
    svg.setAttribute('width','19');svg.setAttribute('height','19');svg.setAttribute('viewBox','0 0 24 24');
    p.setAttribute('d',path);p.setAttribute('fill','none');p.setAttribute('stroke','currentColor');p.setAttribute('stroke-width','2');
    svg.append(p);b.append(svg);return b;
  }
  iconButton('dock','M3 12h18M8 7l-5 5 5 5m8-10 5 5-5 5').style.marginLeft='auto';
  iconButton('collapse','M4 12h16');
  const content=make('div',panel,'content');
  const langRow=row(content,'lang');
  btn(langRow,'en').lang='en';btn(langRow,'zh').lang='zh-CN';
  const actions=row(content,'actions');btn(actions,'pick');btn(actions,'parent');
  const feedback=make('div',content,'status');feedback.setAttribute('role','status');
  const info=row(content,'info');make('span',info,'target');make('span',info,'meter');
  const body=make('fieldset',content,'body');
  const choices=row(body,'presets');
  for(const k of Object.keys(F.presets))btn(choices,k);
  for(const k of Object.keys(F.ranges)){
    const group=row(body);
    make('label',group,k+'Text').htmlFor=k;
    make('span',group,k+'Value').className='value';
    make('input',body,k).type='range';
  }
  make('div',content,'note');make('div',content,'domain');
  const saved=row(content,'saved');for(const k of ['save','apply','forget'])btn(saved,k);
  const bottom=row(panel,'bottom');btn(bottom,'reset');btn(bottom,'restore');
  const ctl=F.setup(root,()=>{if(chosen){status='active';apply();refresh()}});
  const previous=document.activeElement;
  const abort=new AbortController();
  const protectedSelector='pre,code,kbd,samp,table,textarea,input,select,button,[contenteditable]:not([contenteditable=false]),svg,canvas,video,iframe';
  const avoid=protectedSelector+',form,nav,header,footer,aside,dialog';
  const selector='main,section,article,div,blockquote,ul,ol,[role="log"],[role="main"]';
  const valid=node=>node instanceof HTMLElement&&node!==host&&node.matches(selector)&&!node.closest(avoid)&&
    node.getBoundingClientRect().width>=80&&node.getBoundingClientRect().height>0;
  function target(node){
    for(let n=node;n&&n!==document.body;n=n.parentElement)if(valid(n))return n;
    return null;
  }
  function refresh(){
    panel.lang=lang;t=F.translator(strings,lang);
    panel.setAttribute('aria-label',t('name'));
    for(const k of ['en','zh','parent','reset','restore','focus','balanced','wide','save','apply','forget','note'])el(k).textContent=t(k);
    el('pick').textContent=t(picking?'cancel':'pick');
    for(const k of ['dock','collapse','left','right']){
      const label=t(k==='collapse'&&compact?'expand':k);
      el(k).title=label;el(k).setAttribute('aria-label',label);
    }
    for(const k of Object.keys(F.ranges))el(k+'Text').textContent=t(k);
    el('en').setAttribute('aria-pressed',lang==='en');el('zh').setAttribute('aria-pressed',lang==='zh-CN');
    body.disabled=el('reset').disabled=!chosen||picking;
    el('parent').disabled=!chosen||picking||!target(chosen.parentElement);
    el('save').disabled=!chosen||picking||!available;
    el('apply').disabled=!chosen||picking||!profile;
    el('forget').disabled=!profile;
    el('domain').textContent=t(profile?'hasSite':'noSite');
    el('domain').title=t('site');
    feedback.textContent=t(status)+(available||status==='blocked'?'':' '+t('blocked'));
    info.hidden=!chosen;
    el('target').textContent=t('actual')+(chosen?' · '+chosen.localName:'');
    el('collapse').querySelector('path').setAttribute('d',compact?'M4 12h16M12 4v16':'M4 12h16');
    content.hidden=compact;
    paint();
  }
  // Track touched properties individually so a site's unrelated live updates survive restore.
  function modify(node,props){
    const original=node.getAttribute('style');
    const old={},written={};
    for(const [k,v] of Object.entries(props)){
      old[k]=[node.style.getPropertyValue(k),node.style.getPropertyPriority(k)];
      node.style.setProperty(k,v,'important');
      written[k]=node.style.getPropertyValue(k);
    }
    changed.push({node,original,after:node.getAttribute('style'),old,written});
  }
  const observer=new ResizeObserver(schedule);
  function revert(){
    observer.disconnect();
    for(const {node,original,after,old,written} of changed.reverse()){
      if(node.getAttribute('style')===after){
        if(original===null)node.removeAttribute('style');else node.setAttribute('style',original);
      }else for(const k in old){
        if(node.style.getPropertyValue(k)===written[k]&&node.style.getPropertyPriority(k)==='important')
          node.style.setProperty(k,...old[k]);
      }
    }
    changed=[];chosen=null;
  }
  function select(node){
    if(!valid(node)){status='invalid';refresh();return}
    const count=node.getElementsByTagName('*').length;
    if(count>16000){status='tooLarge';refresh();return}
    revert();picking=false;hover=null;chosen=node;step=-1;
    apply();observer.observe(chosen);status='active';refresh();
  }
  function metrics(node){
    const s=getComputedStyle(node),r=node.getBoundingClientRect();
    const left=parseFloat(s.paddingLeft)+parseFloat(s.borderLeftWidth);
    const right=parseFloat(s.paddingRight)+parseFloat(s.borderRightWidth);
    return {x:r.left+left,y:r.top,w:Math.max(0,r.width-left-right),h:r.height,extra:left+right};
  }
  function apply(){
    if(!chosen)return;
    const node=chosen;
    // Rebuild from original styles, never from the previous slider setting.
    revert();chosen=node;
    const {length,cap,spacing}=ctl.get();
    const {extra}=metrics(node);
    const keep=[...node.querySelectorAll(protectedSelector)].map(n=>[n,getComputedStyle(n).lineHeight]);
    const bodyText=[...node.querySelectorAll('p,li,blockquote,dd,dt,div,section,article,span')]
      .filter(n=>!n.closest(avoid)&&!n.closest('a[role="button"]'));
    for(const [n,height] of keep){
      const props={'line-height':height};
      if(n.matches('pre,table')){
        Object.assign(props,{'max-width':'100%','box-sizing':'border-box','overflow-x':'auto'});
        if(n.matches('table')&&n.scrollWidth>Math.min(cap,node.clientWidth))props.display='block';
      }
      modify(n,props);
    }
    modify(node,{'box-sizing':'content-box',width:'min(calc(100% - '+extra+'px), '+length+'ch, '+cap+'px)',
      'max-width':'none','min-width':'0','margin-left':'auto','margin-right':'auto','line-height':String(spacing),'overflow-x':'auto'});
    for(const n of bodyText)modify(n,{'line-height':String(spacing)});
    observer.observe(node);paint();
  }
  function paint(){
    const n=picking?hover:chosen;
    if(chosen&&!chosen.isConnected){
      revert();status='lost';refresh();return;
    }
    if(chosen){
      const w=Math.round(metrics(chosen).w);
      el('meter').textContent=w+' px';
      for(const id of ['left','right']){
        el(id).setAttribute('aria-valuenow',w);el(id).setAttribute('aria-valuetext',w+' px');
      }
    }
    box.hidden=!n||!n.isConnected||compact;
    if(box.hidden)return;
    const r=metrics(n);box.classList.toggle('watch',picking);
    Object.assign(box.style,{top:r.y+'px',left:r.x+'px',width:r.w+'px',height:r.h+'px'});
    // Keep both grips outside the text. On flush edges the inspector sliders remain available.
    el('left').hidden=r.x<26;
    el('right').hidden=r.x+r.w>innerWidth-26;
    const top=Math.max(0,Math.min(r.h-43,Math.max(12,75-r.y)));
    el('left').style.top=el('right').style.top=top+'px';
  }
  function schedule(){
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint()});
  }
  function zeroWidth(){
    if(!chosen)return 9;
    const ctx=document.createElement('canvas').getContext('2d'),s=getComputedStyle(chosen);
    ctx.font=s.fontSize+' '+s.fontFamily;
    return ctx.measureText('0').width||9;
  }
  F.bindEdges(root,ctl,()=>chosen?metrics(chosen).w:0,zeroWidth);
  function togglePick(on){
    picking=on;hover=null;step=-1;status=on?'ready':chosen?'active':'idle';compact=false;refresh();
  }
  el('pick').onclick=()=>togglePick(!picking);
  el('parent').onclick=()=>select(target(chosen.parentElement));
  el('dock').onclick=()=>panel.classList.toggle('start');
  el('collapse').onclick=()=>{compact=!compact;if(compact&&picking){picking=false;status=chosen?'active':'idle'}refresh()};
  for(const id of ['en','zh'])el(id).onclick=async()=>{
    lang=id==='zh'?'zh-CN':'en';refresh();
    try{await chrome.storage.local.set({lang})}catch{available=false;refresh()}
  };
  async function store(saved){
    try{
      if(saved)await chrome.storage.local.set({[key]:saved});else await chrome.storage.local.remove(key);
      profile=saved;status=saved?'saved':'forgot';
    }catch{status='blocked';available=false}
    refresh();
  }
  el('save').onclick=()=>store(ctl.get());
  el('forget').onclick=()=>store(null);
  el('apply').onclick=()=>{if(profile){ctl.set(profile);status='applied';refresh()}};
  function sync(changes,area){
    if(area!=='local'||clean)return;
    if(changes.lang)lang=F.locale(changes.lang.newValue);
    if(changes[key]){try{profile=F.settings(changes[key].newValue)}catch{profile=null}}
    refresh();
  }
  function close(){
    clean=true;abort.abort();cancelAnimationFrame(frame);revert();host.remove();
    try{chrome.storage.onChanged.removeListener(sync)}catch{}
    delete globalThis.fernSession;
    if(previous?.isConnected)previous.focus({preventScroll:true});
  }
  el('restore').onclick=close;
  const listen=(event,fn)=>window.addEventListener(event,fn,{capture:true,signal:abort.signal});
  function inside(e){return e.composedPath().includes(host)}
  listen('pointermove',e=>{
    if(picking&&!inside(e)){
      hover=e.target.closest?.(avoid)?null:target(e.target);schedule();
    }
  });
  for(const type of ['pointerdown','mousedown','click'])listen(type,e=>{
    if(!picking||inside(e)||!e.isTrusted)return;
    e.preventDefault();e.stopImmediatePropagation();
    if(type==='click')select(e.target.closest?.(avoid)?null:target(e.target));
  });
  listen('keydown',e=>{
    if(!e.isTrusted)return;
    if(e.key==='Escape'&&(picking||inside(e))){
      e.preventDefault();e.stopImmediatePropagation();
      if(picking)togglePick(false);else close();return;
    }
    if(!picking||!['ArrowUp','ArrowDown','Enter'].includes(e.key)||e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='Enter'&&inside(e)&&!hover)return;
    e.preventDefault();e.stopImmediatePropagation();
    if(e.key==='Enter'){select(hover);return}
    const list=[...document.querySelectorAll(selector)].slice(0,1600).filter(n=>{
      const r=n.getBoundingClientRect();
      return r.top<innerHeight&&r.bottom>0&&valid(n);
    });
    if(list.length){
      step=(step+(e.key==='ArrowUp'?-1:1)+list.length)%list.length;
      hover=list[step];paint();
    }
  });
  listen('resize',schedule);listen('scroll',schedule);
  for(const event of ['click','input','keydown','pointerdown'])root.addEventListener(event,e=>{
    if(!e.isTrusted)e.stopImmediatePropagation();
  },true);
  try{
    const data=await chrome.storage.local.get(['lang',key]);lang=F.locale(data.lang);
    try{profile=F.settings(data[key])}catch{}
    chrome.storage.onChanged.addListener(sync);
  }catch{available=false}
  document.documentElement.append(host);
  globalThis.fernSession={reopen(){
    if(!host.isConnected){close();return false}
    compact=false;refresh();el('pick').focus();return true;
  }};
  togglePick(true);
  el('pick').focus({preventScroll:true});
})();
