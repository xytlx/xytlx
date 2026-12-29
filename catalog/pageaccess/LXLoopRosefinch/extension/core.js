'use strict';
(function(root){
  const two=n=>String(n).padStart(2,'0');
  function clock(ms){
    const h=Math.floor(ms/3600000);
    return (h?two(h)+':':'')+two(Math.floor(ms/60000)%60)+':'+two(Math.floor(ms/1000)%60)+'.'+String(ms%1000).padStart(3,'0');
  }
  function parseTime(input){
    const value=String(input).trim();
    if(!/^\d+(?::\d{1,2}){0,2}(?:\.\d{1,3})?$/.test(value))return null;
    const [whole,fraction='']=value.split('.');
    const parts=whole.split(':').map(Number);
    if(parts.slice(1).some(n=>n>59))return null;
    const result=parts.reduce((v,n)=>60*v+n,0)*1000+Number(fraction.padEnd(3,'0'));
    return Number.isSafeInteger(result)?result:null;
  }
  function validate(a,b,d){
    if(!Number.isSafeInteger(d)||d<250)return 'unsupported';
    if(![a,b].every(Number.isSafeInteger))return 'invalid';
    if(a<0||b>d||a>d||b<0)return 'outside';
    if(b-a<250)return 'order';
    return '';
  }
  const format='LXLoopRosefinch/1';
  function pack(list){
    return JSON.stringify({format,markers:list.map(({a,b,name})=>({a,b,name}))},null,2);
  }
  function unpack(text,duration,count){
    if(new TextEncoder().encode(text).length>131072)throw Error('size');
    const obj=JSON.parse(text);
    if(obj?.format!==format||!Array.isArray(obj.markers)||!obj.markers.length||obj.markers.length+count>100)throw Error('badImport');
    return obj.markers.map(({a,b,name})=>{
      if(typeof name!=='string'||!name.trim()||name.length>80||/[\x00-\x1f]/.test(name)||validate(a,b,duration))throw Error('badImport');
      return {name,a,b};
    });
  }
  const api={clock,parseTime,validate,pack,unpack};
  if(typeof module!=='undefined')module.exports=api;
  else root.RoseCore=api;
})(globalThis);
