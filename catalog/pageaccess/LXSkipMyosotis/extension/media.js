/* Shared by the isolated content world and the private file player. */
(() => {
  'use strict';
  if(globalThis.LXMedia) return;
  const {parse,session}=LXSkip;
  const duration=v=>Math.round(v.duration*1000);
  const usable=v=>v.isConnected && !v.error && !v.srcObject && !v.mediaKeys &&
    v.readyState>=1 && duration(v)>0 && duration(v)<36e9;
  const position=v=>Math.min(duration(v),Math.round(v.currentTime*1000));

  function connect(v) {
    const src=v.currentSrc, length=duration(v);
    let rows=[], run=session([]),closed=false, fault='', timer,rev=0;
    run.enable(false);
    const signal=new AbortController();
    const valid=()=>!closed&&usable(v)&&src===v.currentSrc&&length===duration(v);
    function seek(t) {
      const target=t/1000;
      try{
        for(let i=0;i<v.seekable.length;i++){
          if(target>=v.seekable.start(i) && target<=v.seekable.end(i)+0.0005){
            v.currentTime=Math.min(v.duration,target);
            fault='';
            return true;
          }
        }
      }catch{ /* Site or decoder rejected the seek. */ }
      fault='blocked';
      run.enable(false);
      stopTimer();
      return false;
    }
    function stopTimer(){clearInterval(timer);timer=undefined}
    function close(){
      closed=true;signal.abort();stopTimer();rows=[];run=session([]);
    }
    function check(){
      if(!valid()){close();return}
      if(!v.paused && !v.seeking && !v.ended && run.state().on) run.at(position(v),seek);
    }
    function sync(){
      if(v.paused || !run.state().on || closed) stopTimer();
      else if(!timer) timer=setInterval(check,45);
      check();
    }
    for(const event of ['playing','pause','timeupdate','seeked','ended'])
      v.addEventListener(event,sync,{signal:signal.signal});
    for(const event of ['emptied','encrypted','error','loadstart'])
      v.addEventListener(event,close,{signal:signal.signal});
    window.addEventListener('pagehide',close,{signal:signal.signal});
    function command(msg={}) {
      if(!valid()){close();return {error:'lost'}}
      if(msg.rev!=null&&msg.rev!==rev) return {error:'changed'};
      if(msg.type==='apply'){
        const parsed=parse(msg.text,length);
        rows=parsed;run=session(rows);run.enable(false);rev++;fault='';
        sync();
      }
      if(msg.type==='toggle'){
        fault='';run.enable(msg.on && rows.length>0);sync();
      }
      if(msg.type==='restore')run.restore(seek);
      if(msg.type==='seek')seek(msg.at);
      if(msg.type==='detach'){close();return {error:'detached'}}
      return {rev,length,current:position(v),paused:v.paused,rows,fault,...run.state()};
    }
    return {valid,command,close,element:v};
  }
  let current=null, serial=0;
  const ids=new WeakMap();
  function id(v){if(!ids.has(v)) ids.set(v,++serial);return ids.get(v)}
  function dispatch(msg){
    if(msg.type==='scan'||msg.type==='select'){
      const videos=[...document.querySelectorAll('video')].filter(usable);
      if(!videos.length){current?.close();current=null;return {error:'noVideo'}}
      const v=msg.type==='select'?videos.find(v=>id(v)===msg.id):
        current?.valid()?current.element:videos.find(v=>!v.paused)||videos[0];
      if(!v)return {error:'lost'};
      if(!current?.valid()||current.element!==v){
        current?.close();
        current=connect(v);
      }
      return {...current.command(),id:id(v),videos:videos.map(el=>({id:id(el),length:duration(el),width:el.videoWidth,height:el.videoHeight}))};
    }
    if(!current||id(current.element)!==msg.id)return {error:'lost'};
    return current.command(msg);
  }
  globalThis.LXMedia={connect,dispatch};
})();
