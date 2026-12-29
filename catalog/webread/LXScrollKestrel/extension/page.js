// Executes only after Enable. The isolated world owns this document's session.
(() => {
  if(globalThis.lxsk)return;
  const K=globalThis.ScrollKestrel;
  const host=document.createElement('div');
  host.style.cssText='all:initial!important;position:fixed!important;inset:24px 24px auto auto!important;z-index:2147483647!important;width:min(340px,92vw)!important;display:block!important;color-scheme:light!important';
  const shadow=host.attachShadow({mode:'closed'});
  // Static, authored markup. No host content or user strings enter this template.
  const template=document.createElement('template');
  template.innerHTML=`<style>
   section{font:14px/1.45 "Segoe UI",Arial,sans-serif;color:#193551;background:white;border:1px solid #b3cddd;border-radius:18px;box-shadow:0 12px 40px #132e4b24;overflow:auto;max-height:85vh;direction:ltr}
   .row{display:flex;align-items:center;justify-content:space-between;gap:8px}
   header{padding:13px 17px;border-bottom:1px solid #dce7ef;font-weight:bold}
   main{padding:18px 20px;background:linear-gradient(165deg,#dff4ff,white)}
   button{font:inherit;font-weight:600;background:white;color:#153b58;border:1px solid #a7bfce;border-radius:9px;padding:8px 14px;cursor:pointer}
   button:hover{background:#e0f5ff}button:focus-visible,input:focus-visible{outline:3px solid #1470af}
   #hide{font-size:18px;padding:0 7px}#pause{background:#153b58;color:white}
   input{width:100%;margin:7px 0 18px;accent-color:#8a4ad5;cursor:pointer}
   output{font:bold 34px/1.2 "Segoe UI",sans-serif;font-variant-numeric:tabular-nums}
   #status{color:#08604d;font-weight:600} #status:before{content:"";display:inline-block;background:currentColor;width:7px;height:7px;border-radius:50%;margin-right:7px}
   #value{font:600 17px/1.6 Consolas,monospace;margin:3px 0 16px}
   #hint{font-size:12px;color:#3f5970;margin:14px 0 0}
  </style><section aria-label="LXScrollKestrel"><header class="row"><span>LXScrollKestrel</span><button id="hide">×</button></header>
  <main><div class="row"><output id="speed"></output><span id="status" role="status"></span></div>
  <input id="slider" type="range" min="0.25" max="4" step="0.25">
  <div id="label"></div><div id="value"></div><div class="row"><button id="pause"></button><button id="remove"></button></div><p id="hint"></p></main></section>`;
  shadow.append(template.content.cloneNode(true));
  const $=id=>shadow.getElementById(id);
  const state={p:{...K.defaults},paused:false,lang:'en',shown:true};
  let recent;
  const t=(a,b)=>state.lang==='en'?a:b;
  function reading(){
    const units=['px',t('lines','行'),t('pages','页')];
    $('value').textContent=recent ? Number(recent.dy.toFixed(3))+' '+units[recent.mode]+' → '+Number(recent.by.toFixed(2))+' px':t('Scroll to measure','滚动以测量');
  }
  function draw(){
    shadow.querySelector('section').lang=state.lang;
    $('hide').title=t('Hide until reopened from the toolbar','隐藏，点击工具栏扩展可重新显示');
    $('hide').setAttribute('aria-label',$('hide').title);
    $('status').textContent=state.paused?t('Paused','已暂停'):t('Active','已启用');
    $('pause').textContent=state.paused?t('Resume','恢复'):t('Pause','暂停');
    $('remove').textContent=t('Turn off','关闭调速');
    $('slider').setAttribute('aria-label',t('Wheel speed','滚动倍率'));
    $('slider').value=state.p.speed;
    $('speed').textContent=state.p.speed.toFixed(2)+'×';
    $('label').textContent=t('Last input → requested travel','最近输入 → 目标距离');
    $('hint').textContent=t('This page only. Open the extension for line height and smoothing.','仅当前页面有效。打开扩展可调整行高和平滑时间。');
    reading();
    if(state.shown && !host.isConnected)document.documentElement.append(host);
    if(!state.shown)host.remove();
  }
  const engine=K.scroller(window,()=>state.paused?null:state.p,e=>{
    recent={dy:e.dy,mode:e.mode,by:e.by};reading();
  },host);
  const lifetime=new AbortController();
  function remove(){
    lifetime.abort();engine.destroy();host.remove();delete globalThis.lxsk;
  }
  function update(patch){
    if(patch?.off){remove();return null}
    if(patch){engine.stop();Object.assign(state,patch);draw()}
    return state;
  }
  $('hide').onclick=()=>update({shown:false});
  $('pause').onclick=()=>update({paused:!state.paused});
  $('remove').onclick=remove;
  $('slider').oninput=()=>update({p:{...state.p,speed:Number($('slider').value)}});
  const opts={signal:lifetime.signal};
  for(const type of ['pagehide','popstate','hashchange'])window.addEventListener(type,remove,opts);
  window.navigation?.addEventListener('currententrychange',remove,opts);
  globalThis.lxsk=update;
})();
