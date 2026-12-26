// Shared by the offline reader and an isolated extension world.
globalThis.ScrollKestrel = (() => {
  const defaults=Object.freeze({speed:1.5,line:24,smooth:120});
  const locale=value=>value==='zh-CN'?value:'en';
  const code=p=>'SK1/'+[p.speed,p.line,p.smooth].join('/');
  function parse(text) {
    const m=/^SK1\/(\d(?:\.\d{1,2})?)\/(\d{1,2})\/(\d{1,3})$/.exec(String(text).trim());
    if(!m)return null;
    const [speed,line,smooth]=m.slice(1).map(Number);
    return speed>=.25 && speed<=4 && Number.isInteger(speed*4) &&
      line>=8 && line<=64 && smooth<=400 && smooth%10===0 ? {speed,line,smooth}:null;
  }
  function ordinary(e) {
    return e.cancelable && !e.defaultPrevented && !e.deltaX && !e.deltaZ &&
      Number.isFinite(e.deltaY) && !!e.deltaY && [0,1,2].includes(e.deltaMode) &&
      !e.ctrlKey && !e.shiftKey && !e.metaKey && !e.altKey;
  }
  function distance(delta,mode,p,height) {
    return delta*[1,p.line,height][mode]*p.speed;
  }
  function target(pos,goal,by,max) {
    // Keep subpixel error across events but abandon queued travel on reversal.
    const origin=(goal-pos)*by<0 && Math.abs(goal-pos)>.51 ? pos:goal;
    return Math.max(0,Math.min(max,origin+by));
  }
  function scroller(root,profile,report=()=>{},exclude=null) {
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    let node=null,frame=0,goal=0,last=0,sign=0,previous=0,end=0,position=0;
    const stop=()=>{cancelAnimationFrame(frame);frame=0;node=null};
    function find(path,dy) {
      const page=document.scrollingElement;
      for(const n of path) {
        if(!(n instanceof Element))continue;
        const isPage=n===page;
        const style=getComputedStyle(n);
        if(isPage && (['hidden','clip'].includes(style.overflowY) ||
           (style.overflowY==='visible' && ['hidden','clip'].includes(getComputedStyle(document.body).overflowY))))return;
        const box=isPage || /^(scroll|auto|overlay)$/.test(style.overflowY);
        if(box){
          const max=n.scrollHeight-n.clientHeight;
          if(max>0 && (dy>0?n.scrollTop<max-.01:n.scrollTop>0))return n;
          if(style.overscrollBehaviorY!=='auto')return;
        }
        if(n===root)break;
      }
    }
    function move(n,dy,mode,p) {
      const pos=n.scrollTop, max=n.scrollHeight-n.clientHeight;
      const by=distance(dy,mode,p,n.clientHeight);
      if(node!==n || sign!==Math.sign(by) || Math.abs(last-pos)>.01){
        stop();goal=pos;
      }
      node=n;sign=Math.sign(by);last=pos;
      goal=target(pos,goal,by,max);
      const ms=motion.matches?0:p.smooth;
      const now=performance.now();
      if(!frame){previous=now;position=pos}
      end=now+ms;
      // A burst extends the deadline. It must not postpone the next frame.
      function paint(time) {
        if(!n.isConnected || Math.abs(n.scrollTop-last)>.01){stop();return}
        const t=time>=end || motion.matches?1:Math.max(0,(time-previous)/(end-previous));
        position+=(goal-position)*(1-(1-t)**3);
        n.scrollTo({top:position,behavior:'instant'});
        previous=Math.max(previous,time);
        last=n.scrollTop;
        frame=t<1?requestAnimationFrame(paint):0;
      }
      if(!ms){cancelAnimationFrame(frame);paint(now)}
      else if(!frame)frame=requestAnimationFrame(paint);
      report({dy,mode,by,node:n,ms});
    }
    function handle(e) {
      const p=profile();
      if(!p || !ordinary(e))return;
      const path=e.composedPath();
      if(path.some(n=>n===exclude || n instanceof Element && (n.isContentEditable ||
         n.matches('input,textarea,select,button,option,video,audio,canvas,[role="textbox"],[role="slider"],[role="spinbutton"],[role="combobox"]'))))return;
      const n=find(path,e.deltaY);
      if(!n){stop();return}
      e.preventDefault();
      if(e.defaultPrevented)move(n,e.deltaY,e.deltaMode,p);
    }
    root.addEventListener('wheel',handle,{passive:false});
    motion.addEventListener('change',stop);
    return {stop,move,destroy(){
      stop();root.removeEventListener('wheel',handle);motion.removeEventListener('change',stop);
    }};
  }
  return {defaults,parse,code,locale,ordinary,distance,target,scroller};
})();
if(typeof module!=='undefined')module.exports=globalThis.ScrollKestrel;
