// Injected only by a toolbar action in the main frame's isolated world.
(async()=>{
  const key='__lxDimGentian';
  if(globalThis[key]){globalThis[key]();return}
  const core=globalThis.LXDimGentianCore;
  const host=document.createElement('div');
  host.dataset.lxdgPanel='';
  const shadow=host.attachShadow({mode:'open'});
  const words={
    en:['Dim images','Choose a background on the page. Text stays unchanged.','Images','Selected backgrounds','Exempt image','Pick background','Show original on image hover','View original','View dimmed','Scan again','Undo & close','Move panel','Minimize','Dimmer','Choose an image to toggle its exemption.','Choose a background to toggle it.','Click or use arrows and Enter. Esc cancels.','No images found. Try a page with photos or pick a background.','Images','exempt','backgrounds','No matching item here. Try another or press Esc.','English','Select language','Open the controls to dim images in this tab.','Use an ordinary web page. Reload if the page changed.','Use one opaque background layer. Transparent areas can turn gray.'],
    'zh-CN':['调暗图片','点选页面背景，文字亮度不变。','图片','选中的背景','豁免图片','点选背景','悬停图片时显示原图','查看原图','查看调暗效果','重新扫描','撤销并关闭','移动面板','收起','亮度调节','点选图片，设置或取消豁免。','点选背景，加入或移出调暗范围。','点击或用方向键和回车选择，Esc 取消。','没有找到图片。可点选背景，或换有照片的网页。','图片','已豁免','背景','此处没有可选对象。请换一个位置或按 Esc。','简体中文','选择语言','在当前标签页调暗图片，保留页面文字。','请打开普通网页。页面有变化时请刷新。','请选单层不透明背景图。透明区域可能变灰。']
  };
  let lang='en', active=false, comparing=false, pick='', left=false;
  let photos=[], excluded=new Set(), backgrounds=new Set(), marked=[], current, candidates, index;
  const sheet=new CSSStyleSheet();
  const attr='data-dg-'+Array.from(crypto.getRandomValues(new Uint32Array(3))).join('');
  const $=id=>shadow.getElementById(id), t=n=>words[lang][n];
  // Only fixed markup is inserted. Page strings never enter the controls.
  shadow.innerHTML=`<style>
    *{box-sizing:border-box} [hidden]{display:none!important}
    section,button,input{font:inherit;color:inherit;letter-spacing:normal;text-transform:none}
    section{background:#171529;color:#f6f6ff;border:1px solid #534c76;box-shadow:0 18px 60px #06052255;border-radius:18px;padding:20px;width:min(364px,92vw);max-height:90vh;overflow:auto;line-height:1.5;font-size:14px;font-family:"Segoe UI","Microsoft YaHei",sans-serif;text-align:left;color-scheme:dark}
    header,nav,label,.row{display:flex;align-items:center;gap:8px}header{font-weight:700;font-size:18px;letter-spacing:-.45px;margin-bottom:14px}
    header b{background:#9373ff;border-radius:10px;width:31px;text-align:center;font:24px/31px "Segoe UI Symbol",sans-serif}
    button{background:#2a2743;border:1px solid #514c76;padding:9px 8px;border-radius:9px;cursor:pointer;font-size:14px;font-weight:600;line-height:20px}
    button:hover{background:#40395c}button:focus-visible,input:focus-visible{outline:3px solid #75f3e5;outline-offset:2px}
    #start,#compare{background:#bba8ff;color:#171332;border:0}#start:hover,#compare:hover{background:#d2c4ff}
    #move{margin-left:auto}header button,nav button{padding:5px 9px;font-size:14px}
    nav{margin-bottom:16px;border-bottom:1px solid #403853;padding-bottom:15px}
    nav button{font-size:13px;background:none;border-color:transparent;color:#c1bdda}
    button[aria-pressed=true],#compare[aria-pressed=true]{background:#3d3262;border-color:#ad99ff;color:white}
    .row>*{flex:1}#start,#undo{width:100%}#undo{margin-top:12px;background:transparent;color:#ded7ff}
    output{margin-left:auto;font:600 16px Consolas,monospace;color:#89f0df}label{font-weight:600}
    input{accent-color:#bca3ff;cursor:pointer}input[type=range]{width:100%;display:block;margin:7px 0 15px;height:22px}
    input[type=checkbox]{width:17px;height:17px;margin:0}p{margin:10px 0 14px;color:#d6d2ec}
    .check{margin:15px 0;font-weight:400}#status{font-size:13px;color:#8fe5de;overflow-wrap:anywhere;margin:5px 0 13px}
    #peek{background:#231e40;box-shadow:0 8px 30px #0005;padding:10px 18px}
    #hint{font-size:13px;color:#c1bddb;margin:0 0 12px}
    aside{pointer-events:none;position:fixed;outline:3px solid #27edcb;box-shadow:0 0 0 5px #382389;z-index:-1}
  </style><aside hidden></aside><button hidden id="peek" data-t="13"></button><section role="region" aria-label="LXDimGentian">
  <header><b aria-hidden="true">◔</b>LXDimGentian<button id="move">↔</button><button id="minimize">−</button></header>
  <nav><button id="en" lang="en">English</button><button id="zh" lang="zh-CN">简体中文</button></nav>
  <p id="status" role="status"></p>
  <button id="start" data-t="0"></button>
  <div id="work" hidden>
    <label for="images"><span data-t="2"></span><output id="ip"></output></label><input id="images" type="range" min="10" max="100" value="60">
    <label for="backs"><span data-t="3"></span><output id="bp"></output></label><input id="backs" type="range" min="10" max="100" value="45">
    <p id="hint" data-t="26"></p>
    <div class="row"><button id="exclude" data-t="4"></button><button id="selectBg" data-t="5"></button></div>
    <label class="check"><input type="checkbox" id="hover"><span data-t="6"></span></label>
    <div class="row"><button id="compare"></button><button id="rescan" data-t="9"></button></div>
  </div><button id="undo" data-t="10"></button></section>`;
  const box=shadow.querySelector('section'), outline=shadow.querySelector('aside');
  function position(){
    host.style.cssText='all:initial!important;display:block!important;position:fixed!important;top:24px!important;z-index:2147483647!important;color:white!important;direction:ltr!important;'+(left?'left':'right')+':24px!important';
  }
  function status(){
    $('status').textContent=!active?t(24):pick?t(pick==='exclude'?14:15)+' '+t(16):
      !photos.length&&!backgrounds.size?t(17):t(18)+' '+photos.length+'   ·   '+t(19)+' '+excluded.size+'   ·   '+t(20)+' '+backgrounds.size;
    $('compare').textContent=t(comparing?8:7);
    for(const id of ['exclude','selectBg','compare','en','zh']){
      $(id).setAttribute('aria-pressed',String(id===pick||(id==='compare'&&comparing)||(id==='zh'&&lang==='zh-CN')||(id==='en'&&lang==='en')));
    }
    $('ip').textContent=$('images').value+'%';$('bp').textContent=$('backs').value+'%';
  }
  function translate(code){
    lang=code==='zh-CN'?'zh-CN':'en';host.lang=lang;
    for(const el of shadow.querySelectorAll('[data-t]'))el.textContent=t(+el.dataset.t);
    for(const [id,n] of [['move',11],['minimize',12]]){
      $(id).title=t(n);$(id).setAttribute('aria-label',t(n));
    }
    shadow.querySelector('nav').setAttribute('aria-label',t(23));
    status();
  }
  // A live site can copy a marker with cloneNode. Sweep those copies on
  // rescan and teardown even if they were never in the original image list.
  function sweep(){
    for(const el of document.querySelectorAll('['+attr+']'))el.removeAttribute(attr);
  }
  function clearRules(){
    sheet.replaceSync('');
    for(const [el,token] of marked)if(el.getAttribute(attr)===token)el.removeAttribute(attr);
    marked=[];
  }
  function bind(el,hover){
    const token=String(marked.length);
    el.setAttribute(attr,token);marked.push([el,token]);
    const selector='['+attr+'="'+token+'"]:not(#'+attr+'):not(#'+attr+'x)'+(hover?':not(:hover)':'');
    const i=sheet.insertRule(selector+'{}',sheet.cssRules.length);
    return sheet.cssRules[i].style;
  }
  function apply(){
    clearRules();
    status();
    if(!active||comparing)return;
    const n=+$('images').value, v=Math.round(255*(+$('backs').value)/100);
    if(n<100)for(const {el,filter} of photos){
      if(el.isConnected&&!excluded.has(el))bind(el,$('hover').checked).setProperty('filter',core.filter(filter,n),'important');
    }
    if(v<255)for(const el of backgrounds){
      if(!el.isConnected)continue;
      const style=bind(el,false);
      style.setProperty('background-color','rgb('+v+' '+v+' '+v+')','important');
      style.setProperty('background-blend-mode','multiply','important');
    }
  }
  function scan(){
    cancel();clearRules();sweep();comparing=false;
    photos=Array.from(document.images).filter(el=>el.isConnected&&!el.style.getPropertyPriority('filter')).map(el=>({el,filter:getComputedStyle(el).filter}));
    excluded=new Set(photos.filter(x=>excluded.has(x.el)).map(x=>x.el));
    backgrounds=new Set([...backgrounds].filter(isBackground));
    active=true;$('start').hidden=true;$('work').hidden=false;
    apply();
  }
  function isBackground(el){
    if(!el?.isConnected||el===host||el.localName==='img'||!(el instanceof HTMLElement))return false;
    const style=getComputedStyle(el);
    return style.backgroundImage!=='none'&&!style.backgroundClip.includes('text')&&
      !el.style.getPropertyPriority('background-color')&&!el.style.getPropertyPriority('background-blend-mode');
  }
  function highlight(el){
    current=el;outline.hidden=!el;if(!el)return;
    const r=el.getBoundingClientRect();
    Object.assign(outline.style,{top:r.y+'px',left:r.x+'px',width:r.width+'px',height:r.height+'px'});
  }
  function cancel(){
    pick='';highlight(null);candidates=null;
    for(const type of ['pointermove','click','keydown','pointerdown','pointerup','mousedown','mouseup'])window.removeEventListener(type,select,true);
    status();
  }
  function match(e){
    for(const el of e.composedPath()){
      if(pick==='exclude'?photos.some(x=>x.el===el):isBackground(el))return el;
    }
  }
  function select(e){
    if(!e.isTrusted)return;
    if(e.type==='keydown'){
      if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();cancel();return}
      if(e.key.startsWith('Arrow')){
        e.preventDefault();e.stopImmediatePropagation();
        if(!candidates)candidates=(pick==='exclude'?photos.map(x=>x.el):Array.from(document.querySelectorAll('*')).filter(isBackground)).filter(el=>el.getClientRects().length);
        if(!candidates.length){$('status').textContent=t(21);return}
        const step=['ArrowLeft','ArrowUp'].includes(e.key)?-1:1;
        if(index<0&&step===-1)index=0;
        index=(index+step+candidates.length)%candidates.length;
        const el=candidates[index];el.scrollIntoView({block:'nearest',behavior:'instant'});highlight(el);return;
      }
      if(e.key!=='Enter'||!current)return;
    }else if(e.composedPath().includes(host))return;
    if(e.type==='pointermove'){highlight(match(e));return}
    e.preventDefault();e.stopImmediatePropagation();
    if(e.type!=='click'&&e.type!=='keydown')return;
    const el=e.type==='click'?match(e):current;
    if(!el){$('status').textContent=t(21);return}
    const set=pick==='exclude'?excluded:backgrounds;
    if(set.has(el))set.delete(el);else set.add(el);
    cancel();comparing=false;apply();
  }
  function choose(id){
    const same=pick===id;cancel();if(same)return;
    pick=id;index=-1;status();
    for(const type of ['pointermove','click','keydown','pointerdown','pointerup','mousedown','mouseup'])window.addEventListener(type,select,true);
  }
  function show(small){
    cancel();box.hidden=small;$('peek').hidden=!small;
    (small?$('peek'):active?$('images'):$('start')).focus({preventScroll:true});
  }
  function onLanguage(changes,area){
    if(area==='local'&&changes.lang)translate(changes.lang.newValue);
  }
  function destroy(){
    cancel();clearRules();sweep();document.adoptedStyleSheets=document.adoptedStyleSheets.filter(s=>s!==sheet);
    host.remove();delete globalThis[key];window.removeEventListener('pagehide',destroy);
    try{chrome.storage.onChanged.removeListener(onLanguage)}catch{}
  }
  shadow.addEventListener('click',async e=>{
    if(!e.isTrusted)return;
    const id=e.target.closest('button')?.id;
    if(id==='undo')destroy();
    else if(id==='start'||id==='rescan')scan();
    else if(id==='move'){left=!left;position()}
    else if(id==='minimize'||id==='peek')show(id==='minimize');
    else if(id==='compare'){cancel();comparing=!comparing;apply()}
    else if(id==='exclude'||id==='selectBg')choose(id);
    else if(id==='en'||id==='zh'){
      translate(id==='en'?'en':'zh-CN');
      try{await chrome.storage.local.set({lang})}catch{}
    }
  });
  for(const id of ['images','backs','hover'])$(id).addEventListener('input',e=>{
    if(e.isTrusted){comparing=false;apply()}
  });
  globalThis[key]=()=>{if(!host.isConnected)document.documentElement.append(host);show(false)};
  position();
  translate(await core.language(async()=>(await chrome.storage.local.get('lang')).lang));
  try{chrome.storage.onChanged.addListener(onLanguage)}catch{}
  document.adoptedStyleSheets=[...document.adoptedStyleSheets,sheet];
  document.documentElement.append(host);
  window.addEventListener('pagehide',destroy);
  show(false);
})();
