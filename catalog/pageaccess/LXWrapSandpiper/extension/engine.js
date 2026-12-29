'use strict';
// Serialized by scripting.executeScript. All references stay in the isolated world.
async function wrapPage(request) {
  if (!/^https?:$/.test(location.protocol)) return {state:'restricted'};
  await new Promise(done=>requestAnimationFrame(()=>done()));
  const state = globalThis.lxWrapState ??= {
    marker:'data-lxw-'+crypto.randomUUID(), sheet:new CSSStyleSheet(),
    records:new Map(), next:1, tab:0, leading:0, paused:false
  };
  const records=state.records;
  const selector='pre,code,.highlight,.hljs,.code-block,.codehilite,.sourceCode,.log,.terminal,[role="log"],[data-code-block]';
  const avoid='form,button,input,select,textarea,[contenteditable]:not([contenteditable="false"]),[role="textbox"],[hidden],[inert],[aria-hidden="true"],.CodeMirror,.cm-editor,.monaco-editor,.ace_editor';
  const overflow=node=>Math.max(0,node.scrollWidth-node.clientWidth);
  const wraps=()=>[...records.values()].filter(r=>r.mode!=='original');
  const sheet=state.sheet;

  function removeMark(node) {
    if(node.hasAttribute(state.marker)) node.removeAttribute(state.marker);
  }
  function draw() {
    const rules=[];
    for (const [node,r] of records) {
      if(!node.isConnected || r.mode==='original' || state.paused) {
        removeMark(node);
        continue;
      }
      const key='['+state.marker+'="'+r.id+'"]';
      if(node.getAttribute(state.marker)!==String(r.id)) node.setAttribute(state.marker,r.id);
      const split=r.mode==='anywhere'?'anywhere':'normal';
      const props='white-space:pre-wrap!important;overflow-wrap:'+split+'!important;'+
        'word-break:normal!important;'+
        (state.tab?'tab-size:'+state.tab+'!important;':'')+
        (state.leading?'line-height:'+state.leading+'!important;':'');
      // Leave controls, authored gutters and original inline styles alone.
      rules.push(key+'{'+props+'min-width:0!important;max-width:100%!important;box-sizing:border-box!important}'+
        key+' :is(pre,code,span,samp,kbd,b,i,a,em,strong):not(:is(button,[role="button"],.linenumber,.line-number,.line-numbers-rows,.lineno,.ln,[data-line-number],[aria-hidden="true"]),:is(button,[role="button"],.line-numbers-rows,.lineno,[aria-hidden="true"]) *){'+props+'}');
    }
    sheet.replaceSync(rules.join('\n'));
    const installed=document.adoptedStyleSheets.includes(sheet);
    if(!rules.length && installed) document.adoptedStyleSheets=document.adoptedStyleSheets.filter(s=>s!==sheet);
    if(rules.length && !installed) document.adoptedStyleSheets=[...document.adoptedStyleSheets,sheet];
    toolbar();
  }
  function toolbar() {
    const active=wraps();
    state.host?.remove();
    if(!active.length || state.hide) return;
    const t=state.text;
    const bar=document.createElement('div');
    state.host=bar;
    const root=bar.attachShadow({mode:'open'});
    const style=new CSSStyleSheet();
    style.replaceSync(`
      :host{all:initial!important;position:fixed!important;left:14px!important;top:12px!important;z-index:2147483646!important;display:block!important;max-width:calc(100vw - 28px)!important;color-scheme:light!important}
      section{display:flex;align-items:center;gap:10px;flex-wrap:wrap;background:#25272b;padding:6px;border:1px solid #484d54;border-radius:12px;box-shadow:0 4px 14px #0a111b30;color:#f9fafd;font:600 14px/1.4 "Segoe UI",sans-serif;direction:ltr}
      button{background:#3a3e44;border:0;border-radius:7px;color:#fcfdfe;font:inherit;cursor:pointer;padding:7px 11px}
      button:hover{background:#4e545b}button:focus-visible{outline:2px solid #fff;outline-offset:1px}
      button:first-child{background:#adc6f7;color:#171e2b;font-size:18px;line-height:20px}
      span{font-variant-numeric:tabular-nums}small{color:#c2d5f9;font:14px Consolas,monospace}
      button:last-child{background:none;font-size:17px;padding:2px 6px}
    `);
    root.adoptedStyleSheets=[style];
    const row=document.createElement('section');
    row.lang=state.lang;
    row.setAttribute('aria-label','LXWrapSandpiper');
    root.append(row);
    function button(text,label,action) {
      const b=document.createElement('button');
      b.type='button'; b.title=label; b.setAttribute('aria-label',label); b.textContent=text;
      b.onclick=event=>{ if(event.isTrusted){ action(); draw(); } };
      row.append(b);
    }
    button(state.paused?'▶':'↩',state.paused?t.resume:t.pause,()=>{state.paused=!state.paused;});
    const count=document.createElement('span');
    count.textContent=t.active+' · '+(state.paused?0:active.length);
    row.append(count);
    const metric=document.createElement('small');
    metric.title=t.overflow;
    metric.textContent=active.reduce((n,r)=>n+r.before,0)+' → '+active.reduce((n,r)=>n+overflow(r.node),0)+' px';
    row.append(metric);
    button(t.original,t.originalAll,()=>{for(const r of active)r.mode='original';state.paused=false;});
    button('×',t.hide,()=>{state.hide=true;});
    document.documentElement.append(bar);
  }

  state.text=request.text;
  state.lang=request.lang;
  if(request.action==='scan') {
    // Measure the unwrapped layout and reapply before this frame is painted.
    sheet.replaceSync('');
    const selected=new Set();
    const next=new Map();
    for(const node of document.querySelectorAll(selector)) {
      if(node.closest(avoid) || node.isContentEditable || !node.clientWidth ||
         !node.checkVisibility({opacityProperty:true,visibilityProperty:true,contentVisibilityAuto:true}) ||
         node.querySelector('input,textarea,select,[contenteditable="true"],[role="textbox"]')) continue;
      // A nested code element may own the scrollbar even when the pre fits.
      if(node.matches('.highlight,.codehilite,.sourceCode,.code-block,[data-code-block]') &&
         node.querySelector('pre') && [...node.querySelectorAll('pre')].some(n=>n.clientWidth && overflow(n)>0)) continue;
      let parent=node.parentElement;
      while(parent && !selected.has(parent)) parent=parent.parentElement;
      if(parent) continue;
      const before=overflow(node);
      if(!before) continue;
      const r=records.get(node) || {node,id:state.next++,mode:'original'};
      r.before=before;
      selected.add(node);
      next.set(node,r);
    }
    for(const node of records.keys()) if(!next.has(node)) removeMark(node);
    records.clear();
    for(const [node,r] of next) records.set(node,r);
    if(!wraps().length) state.paused=false;
  }
  for(const [node,r] of records) {
    if(!node.isConnected) {removeMark(node);records.delete(node);continue;}
    if(request.id && request.id!==r.id) continue;
    if(request.action==='set') r.mode=request.mode;
    if(request.action==='jump') node.scrollIntoView({block:'center',behavior:'instant'});
  }
  if(request.action==='set') {state.paused=false;state.hide=false;}
  if(request.action==='settings') {state.tab=request.tab;state.leading=request.leading;}
  draw();
  const items=[...records.values()].map(r=>({id:r.id,before:r.before,after:overflow(r.node),mode:r.mode}));
  return {state:items.length?'ready':'empty',items,tab:state.tab,leading:state.leading,paused:state.paused};
}
