'use strict';
// In the extension this module lives in Chrome's isolated world, for one document.
(function(root){
  if(root.RosePlayer)return;
  const {validate,unpack}=root.RoseCore;
  const states=new WeakMap();
  const ms=v=>Math.round(v*1000);
  const length=v=>Number.isFinite(v.duration)?ms(v.duration):0;
  function available(v){
    return v && v.isConnected && !v.error && !v.mediaKeys && !v.srcObject &&
      length(v)>=250 && v.readyState>=1 && v.seekable.length>0;
  }
  function canSeek(v,a,b){
    const r=v.seekable;
    for(let i=0;i<r.length;i++)if(ms(r.start(i))<=a && ms(r.end(i))>=b)return true;
    return false;
  }
  let choices=[],selected,serial=0;
  function make(v,example){
    const d=length(v);
    const s={v,id:++serial,a:0,b:d,marks:[],loops:0,active:false,issue:'',rev:0,undo:null};
    if(example){
      s.marks=example;
      s.a=example[0].a;s.b=example[0].b;
    }
    function stop(pause=false){
      s.active=false;
      cancelAnimationFrame(s.frame);clearInterval(s.timer);
      v.removeEventListener('ended',tick);v.removeEventListener('timeupdate',tick);
      if(pause)v.pause();
    }
    async function play(){
      try{await v.play()}catch{stop();s.issue='cannotPlay'}
    }
    function tick(){
      if(!s.active)return;
      if(!available(v)||validate(s.a,s.b,length(v))||!canSeek(v,s.a,s.b)){
        stop();s.issue='unavailable';return;
      }
      if(v.seeking||v.paused&&!v.ended)return;
      const at=ms(v.currentTime);
      if(at>=s.b||at<s.a-2||v.ended){
        const ended=v.ended;
        try{v.currentTime=s.a/1000;s.loops++;if(ended)void play()}
        catch{stop();s.issue='unavailable'}
      }
    }
    function frame(){tick();if(s.active)s.frame=requestAnimationFrame(frame)}
    async function start(){
      if(!canSeek(v,s.a,s.b)){s.issue='unavailable';return}
      v.currentTime=s.a/1000;s.active=true;s.loops=0;
      v.addEventListener('ended',tick);v.addEventListener('timeupdate',tick);
      s.timer=setInterval(tick,60);s.frame=requestAnimationFrame(frame);
      await play();
    }
    function detach(){
      stop();states.delete(v);s.stale=true;
      v.removeEventListener('emptied',detach);
      v.removeEventListener('encrypted',detach);
      v.removeEventListener('error',detach);
    }
    v.addEventListener('emptied',detach);
    v.addEventListener('encrypted',detach);
    v.addEventListener('error',detach);
    Object.assign(s,{stop,start,play,detach});
    states.set(v,s);return s;
  }
  function snapshot(s,full,issue){
    const ok=s && !s.stale && available(s.v);
    if(!ok && s?.active)s.stop();
    const data={id:s?.id,ok:!!ok,d:ok?length(s.v):0,t:ok?ms(s.v.currentTime):0,
      playing:!!(ok&&!s.v.paused),active:!!s?.active,loops:s?.loops||0,
      issue:issue||s?.issue||(!ok?(choices.length?'unavailable':'empty'):'')};
    if(full)Object.assign(data,{a:s?.a||0,b:s?.b||0,marks:s?.marks||[],undo:!!s?.undo,
      options:choices.map(({id,v})=>({id,kind:v.localName,d:length(v),w:v.videoWidth||0,h:v.videoHeight||0}))});
    return data;
  }
  function use(next){
    if(selected && selected!==next && selected.active)selected.stop(true);
    selected=next;
  }
  function scan(){
    choices=Array.from(document.querySelectorAll('video,audio'),v=>states.get(v)||make(v));
    if(!choices.includes(selected))use(choices.find(s=>available(s.v)&&!s.v.paused)||choices.find(s=>available(s.v))||choices[0]);
    for(const s of choices)if(!s.b && available(s.v))s.b=length(s.v);
    return snapshot(selected,true);
  }
  function local(v,example){
    if(selected)selected.detach();
    use(make(v,example));choices=[selected];return snapshot(selected,true);
  }
  async function command(op,data={}){
    if(op==='scan')return scan();
    if(op==='select')use(choices.find(s=>s.id===data.id));
    const s=selected;
    if(op==='poll'||!s)return snapshot(s,false);
    if(op==='select')return snapshot(s,true);
    if(s.id!==data.id||s.stale)return snapshot(s,true,'unavailable');
    const {v}=s,d=length(v);
    s.issue='';
    if(op==='stop')s.stop(true);
    else if(op==='delete'){
      if(s.marks[data.index])s.undo={item:s.marks.splice(data.index,1)[0],index:data.index};
    }else if(op==='undo'&&s.undo&&s.marks.length<100){
      s.marks.splice(s.undo.index,0,s.undo.item);s.undo=null;
    }else if(!available(v))s.issue='unavailable';
    else if(op==='play'){
      if(v.paused)await s.play();else v.pause();
    }else if(op==='seek'){
      if(Number.isFinite(data.t)&&data.t>=0&&data.t<=d&&canSeek(v,data.t,data.t)){
        if(s.active&&(data.t<s.a||data.t>=s.b))s.stop();
        v.currentTime=data.t/1000;
      }else s.issue='unavailable';
    }else if(op==='load'){
      const m=s.marks[data.index];
      if(m && !validate(m.a,m.b,d)){
        s.stop(true);s.a=m.a;s.b=m.b;s.loops=0;
        if(canSeek(v,m.a,m.a))v.currentTime=m.a/1000;else s.issue='unavailable';
      }else s.issue='outside';
    }else if(op==='import'){
      try{s.marks.push(...unpack(data.text,d,s.marks.length))}
      catch{s.issue='badImport'}
    }else if(op==='change'||op==='start'||op==='save'){
      let {a,b}=data;
      if(data.capture==='a')a=ms(v.currentTime);
      if(data.capture==='b')b=ms(v.currentTime);
      if(op==='change'){
        s.stop();s.loops=0;
        if(Number.isSafeInteger(a)&&a>=0)s.a=a;
        if(Number.isSafeInteger(b)&&b>=0)s.b=b;
      }else{
        s.issue=validate(a,b,d);
        if(!s.issue){
          s.a=a;s.b=b;
          if(op==='start'){s.stop();await s.start()}
          if(op==='save'){
            if(s.marks.length>=100)s.issue='limit';
            else if(typeof data.name!=='string'||data.name.length>80||!data.name.trim())s.issue='invalid';
            else s.marks.push({name:data.name,a,b});
          }
        }
      }
    }
    return snapshot(s,true);
  }
  root.RosePlayer={command,local};
  if(typeof chrome!=='undefined'&&chrome.runtime?.id){
    window.addEventListener('pagehide',()=>selected?.stop());
  }
})(globalThis);
