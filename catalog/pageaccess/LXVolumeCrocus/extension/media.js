// Runs only in the extension's isolated world. No listeners or timers on the page.
function pageMixer(request){
 const origin=location.origin;
 if(!/^https?:$/.test(location.protocol))return {error:'restricted'};
 const state=globalThis.__lxVolumeCrocus??={index:new WeakMap(),next:0,token:crypto.getRandomValues(new Uint32Array(4)).join('-')};
 const rows=[],elements=new Map(),roots=[document];
 let blocked=0;
 for(let i=0;i<roots.length;i++){
  for(const el of roots[i].querySelectorAll('*')){
   if(el.shadowRoot)roots.push(el.shadowRoot);
   if(el.localName==='iframe'||el.localName==='frame'){
    try{if(el.contentDocument)roots.push(el.contentDocument);else blocked++}catch{blocked++}
   }
   if(!['audio','video'].includes(el.localName)||typeof el.volume!=='number')continue;
   let info=state.index.get(el);
   const source=el.currentSrc||el.src;
   if(!info||info.source!==source||info.stream!==el.srcObject){
    info={id:++state.next,source,stream:el.srcObject,fresh:!!state.scanned};
    state.index.set(el,info);
   }
   elements.set(info.id,{el,info});
   rows.push({id:info.id,fresh:info.fresh,type:el.localName,volume:el.volume,original:info.original??el.volume,
    muted:el.muted,paused:el.paused,frame:i>0});
  }
 }
 state.scanned=true;
 const result={rows,origin,token:state.token,blocked};
 if(!request)return result;
 // Reject stale previews, including navigation, player replacement and site-side level changes.
 if(request.token!==state.token||origin!==request.origin||
    request.changes.some(c=>!elements.has(c.id)||elements.get(c.id).el.volume!==c.from||
    !Number.isFinite(c.target)||c.target<0||c.target>1||(!request.allow&&c.target>c.from)))
  return {...result,error:'stale'};
 for(const c of request.changes){
  const {el,info}=elements.get(c.id);
  if(c.target===c.from){info.fresh=false;continue}
  try{
   info.original??=el.volume;
   el.volume=c.target;
   if(el.volume!==c.target)result.error='denied';
   else info.fresh=false;
  }catch{result.error='denied'}
 }
 for(const row of rows){
  const {el,info}=elements.get(row.id);
  row.volume=el.volume;row.fresh=info.fresh;
  row.original=info.original??el.volume;
 }
 return result;
}
