'use strict';
(() => {
  const alphabet='ASDFJKLQWERT';
  function pages(items,size) {
    if(!Number.isInteger(size)||size<1||size>alphabet.length)throw RangeError('size');
    const result=[];
    for(let i=0;i<items.length;i+=size)
      result.push(items.slice(i,i+size).map((item,j)=>({key:alphabet[j],item})));
    return result;
  }
  function command(e,editing=false) {
    if(editing||e.isComposing||e.keyCode===229||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||e.defaultPrevented||e.repeat)return null;
    if(['Escape','ArrowLeft','ArrowRight'].includes(e.key))return e.key;
    return /^[a-z]$/i.test(e.key)&&alphabet.includes(e.key.toUpperCase())?e.key.toUpperCase():null;
  }
  function parse(text){
    if(text.length>72000)return {error:'size'};
    const items=[],lines=text.split(/\r\n?|\n/);
    for(const [i,line] of lines.entries()){
      if(!line.trim())continue;
      const at=line.indexOf('|'),a=line.slice(0,at).trim(),b=line.slice(at+1).trim();
      if(at<1||!a||!b||a.length>80||b.length>600||/[\u0000-\u0008]/.test(line))return {error:'format',line:i+1};
      if(items.length>=100)return {error:'size'};
      items.push([a,b]);
    }
    return items.length?{items}:{error:'empty'};
  }
  // Prefer the upper left edge. Search the nearest free slot for dense controls.
  function place(rect,occupied,width,height) {
    const w=32,h=30;
    const x=Math.round(Math.max(4,Math.min(width-w-4,rect.left-12)));
    const y=Math.round(Math.max(4,Math.min(height-h-4,rect.top-30)));
    const clear=(a,b)=>a>=2&&b>=2&&a+w<=width-2&&b+h<=height-2&&
      occupied.every(o=>a+w+3<=o.x||a>=o.x+o.w+3||b+h+3<=o.y||b>=o.y+o.h+3);
    if(clear(x,y))return {x,y,w,h};
    let best=null,dist=Infinity;
    for(let b=4;b<=height-h-2;b+=h+4)for(let a=4;a<=width-w-2;a+=w+4){
      const d=(x-a)**2+(y-b)**2;
      if(d<dist&&clear(a,b)){dist=d;best={x:a,y:b,w,h}}
    }
    return best;
  }
  const core={pages,command,parse,place,language:v=>v==='zh-CN'?v:'en'};
  if(typeof module!=='undefined')module.exports=core;
  else globalThis.finchCore=core;
})();
