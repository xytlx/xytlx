function loomCore() {
  const actions=['up','down','top','end','back'];
  function defaults(){
    return {version:1,modifier:'Alt',threshold:32,map:{up:'U',down:'D',top:'RU',end:'RD',back:'L'}};
  }
  function exact(o,keys){
    return o && typeof o==='object' && !Array.isArray(o) &&
      Object.keys(o).length===keys.length && keys.every(k=>Object.hasOwn(o,k));
  }
  function check(value) {
    if(!exact(value,['version','modifier','threshold','map']) || value.version!==1 ||
       !['Alt','Shift'].includes(value.modifier) || !Number.isInteger(value.threshold) ||
       value.threshold<12 || value.threshold>96 || !exact(value.map,actions)) throw Error('invalid');
    const seq=actions.map(k=>value.map[k]);
    if(seq.some(s=>typeof s!=='string'||!/^[UDLR]{1,4}$/.test(s)||/(.)\1/.test(s))) throw Error('invalid');
    if(new Set(seq).size!==actions.length) throw Error('duplicate');
    return {...value,map:{...value.map}};
  }
  // Measure from the last accepted point. Track the furthest point along
  // a continuing stroke so short overshoots cannot create a false turn.
  function stroke(x,y,limit) {
    let seq='';
    return (a,b)=>{
      if(seq==='!') return seq;
      const dx=a-x,dy=b-y,w=Math.abs(dx),h=Math.abs(dy);
      const direction=w>1.22*h?(dx>0?'R':'L'):h>1.22*w?(dy>0?'D':'U'):'';
      if(!direction) return seq;
      if(direction===seq.at(-1)) {
        x=a;y=b;
      } else if(Math.max(w,h)>=limit) {
        seq=seq.length===4?'!':seq+direction;
        x=a;y=b;
      }
      return seq;
    };
  }
  function navigator(read,max,height,write) {
    const stack=[];
    return action=>{
      if(!actions.includes(action)) return 'unknown';
      const y=read(), bottom=Math.max(0,max()), step=Math.round(height()*.8);
      if(action==='back' && !stack.length) return 'empty';
      const target={up:y-step,down:y+step,top:0,end:bottom,back:stack.at(-1)}[action];
      const next=Math.max(0, Math.min(bottom,target));
      if(action==='back') stack.pop();
      if(Math.abs(next-y)<0.5) return 'edge';
      write(next);
      if(Math.abs(read()-y)<0.5) return 'edge';
      if(action!=='back') {
        stack.push(y);
        if(stack.length>32) stack.shift();
      }
      return action;
    };
  }
  return {defaults,actions,check,stroke,navigator,match:(cfg,s)=>actions.find(a=>cfg.map[a]===s),
    arrows:s=>Array.from(s,d=>({L:'←',R:'→',U:'↑',D:'↓','!':'×'})[d]).join(' ')};
}
if(typeof module!=='undefined') module.exports=loomCore;
