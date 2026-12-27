(() => {
  'use strict';
  const movement=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','PageDown','PageUp','Home','End'];
  const language=value=>value==='zh-CN'?'zh-CN':'en';
  const range=(mode,size,view)=>['auto','scroll','overlay'].includes(mode)&&view>0?Math.max(0,size-view):0;
  function command(e){
    if(e.isComposing||e.keyCode===229||e.altKey||e.metaKey||e.ctrlKey)return null;
    if(e.key==='Tab')return e.shiftKey?'previous':'next';
    if(e.shiftKey)return null;
    if(e.key==='Escape')return 'exit';
    if(e.key==='r'||e.key==='R')return 'rescan';
    if(/^[1-9]$/.test(e.key))return Number(e.key);
    return movement.includes(e.key)?e.key:null;
  }
  function dimensions(el){
    const s=getComputedStyle(el);
    const w=el.clientWidth,h=el.clientHeight;
    return {w,h,x:range(s.overflowX,el.scrollWidth,w),y:range(s.overflowY,el.scrollHeight,h),
      rtl:s.direction==='rtl',left:el.scrollLeft,top:el.scrollTop};
  }
  function move({x,y,left,top,w,h,rtl},key){
    const sign=rtl?-1:1;
    const clamp=(value,max)=>Math.max(0,Math.min(max,value));
    if(key==='ArrowUp')top-=48;
    if(key==='ArrowDown')top+=48;
    if(key==='ArrowLeft')left-=48;
    if(key==='ArrowRight')left+=48;
    const page=key==='PageDown'?1:key==='PageUp'?-1:0;
    if(y){
      top+=page*Math.max(1,Math.round(h*.9));
      if(key==='Home')top=0;
      if(key==='End')top=y;
    }else{
      left+=sign*page*Math.max(1,Math.round(w*.9));
      if(key==='Home')left=0;
      if(key==='End')left=sign*x;
    }
    return [sign*clamp(sign*left,x)||0,clamp(top,y)];
  }
  function scroll(el,key){
    const d=dimensions(el);
    const [left,top]=move(d,key);
    el.scrollTo({left:d.x?left:d.left,top:d.y?top:d.top,behavior:'instant'});
  }
  function meter(el,zh){
    const d=dimensions(el);
    const value=(n)=>Math.max(0,Math.round(n));
    const x=d.rtl?d.x+d.left:d.left;
    const parts=[];
    if(d.x)parts.push('← '+value(x)+'   '+value(d.x-x)+' →');
    if(d.y)parts.push('↑ '+value(d.top)+'   '+value(d.y-d.top)+' ↓');
    return parts.length?(zh?'剩余 ':'Remaining ')+parts.join('   ·   ')+' px':(zh?'内容已全部显示':'All content fits');
  }
  const api={language,range,command,move,dimensions,scroll,meter};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else globalThis.LXPanelCore=api;
})();
