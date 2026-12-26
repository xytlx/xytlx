// This controller is shared verbatim by the document and practice board.
function bindMotion(core, area, surface, settings, report, finish, protectedNode) {
  const abort=new AbortController();
  const on=(el,event,fn)=>el.addEventListener(event,fn,{capture:true,signal:abort.signal});
  let active=null, suppress=null, timer;
  function blockClick(e) {
    if(e.pointerId===suppress && e.button===0) {
      e.preventDefault(); e.stopImmediatePropagation(); suppress=null;
    }
  }
  function stop(cancel) {
    if(!active) return;
    const {id,canvas,seq,options}=active;
    active=null;
    if(canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    canvas.remove();
    clearTimeout(timer);
    timer=setTimeout(()=>{suppress=null},300);
    const key=cancel?'cancel':!seq?'short':core.match(options,seq)||'unknown';
    finish(key,seq);
  }
  function update(e) {
    if(!active || e.pointerId!==active.id) return;
    const a=active;
    if(!held(e,a.options) || (e.type==='pointermove' && e.buttons!==1)) return stop(true);
    e.preventDefault();
    e.stopImmediatePropagation();
    const x=e.clientX,y=e.clientY;
    if(x===a.x && y===a.y) return;
    const g=a.context;
    const color=g.createLinearGradient(a.x,a.y,x,y);
    a.distance+=Math.hypot(x-a.x,y-a.y);
    const tone='hsl('+Math.min(325,186+a.distance*.24)+' 100% 76%)';
    color.addColorStop(0,a.tone);
    color.addColorStop(1,tone);
    g.shadowColor=tone;g.shadowBlur=11;g.strokeStyle=color;
    g.beginPath();g.moveTo(a.x,a.y);g.lineTo(x,y);g.stroke();
    a.x=x;a.y=y;a.tone=tone;
    const seq=a.add(x,y);
    if(a.seq!==seq) {
      a.seq=seq; report(seq);
    }
  }
  function held(e,opt) {
    return !e.ctrlKey && !e.metaKey &&
      (opt.modifier==='Alt'?e.altKey&&!e.shiftKey:e.shiftKey&&!e.altKey);
  }
  on(window,'pointerdown',()=>{if(!active) suppress=null});
  on(area,'pointerdown',e=>{
    if(active) return stop(true);
    if(!e.isTrusted || !e.isPrimary || !['mouse','pen'].includes(e.pointerType) ||
       e.button!==0 || e.buttons!==1 || !held(e,settings())) return;
    if(e.composedPath().some(el=>el===protectedNode || el.isContentEditable ||
      el.matches?.('a,button,input,textarea,select,option,label,summary,video,audio,iframe,object,embed,[draggable=true],[role=button],[role=textbox],[role=link],[role=slider],[role=combobox],[role=searchbox],[role=spinbutton]'))) return;
    const canvas=document.createElement('canvas');
    canvas.setAttribute('aria-hidden','true');
    canvas.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:2147483647;width:100vw;height:100vh';
    const scale=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.round(innerWidth*scale);canvas.height=Math.round(innerHeight*scale);
    const g=canvas.getContext('2d');
    if(!g) return;
    g.scale(scale,scale);g.lineWidth=5;g.lineCap='round';
    surface.append(canvas);
    try {canvas.setPointerCapture(e.pointerId)} catch {canvas.remove();return}
    e.preventDefault();e.stopImmediatePropagation();
    const options=settings(),x=e.clientX,y=e.clientY;
    clearTimeout(timer);
    suppress=e.pointerId;
    active={options,canvas,id:e.pointerId,context:g,x,y,distance:0,tone:'#78f1ff',add:core.stroke(x,y,options.threshold),seq:''};
    report('');
  });
  on(window,'click',blockClick);
  on(window,'pointermove',update);
  on(window,'pointerup',e=>{
    if(!active || e.pointerId!==active.id) return;
    update(e);
    stop(e.button!==0);
  });
  for(const type of ['pointercancel','lostpointercapture']) on(window,type,e=>{
    if(active && active.id===e.pointerId) stop(true);
  });
  on(window,'keydown',e=>{
    if(active && e.key==='Escape') {e.preventDefault();e.stopImmediatePropagation();stop(true)}
  });
  on(window,'keyup',e=>{if(active && e.key===active.options.modifier) stop(true)});
  for(const event of ['blur','resize','pagehide']) on(window,event,()=>stop(true));
  on(document,'visibilitychange',()=>{if(document.hidden) stop(true)});
  return ()=>{abort.abort();stop(true);clearTimeout(timer)};
}
