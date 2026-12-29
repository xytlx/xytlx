'use strict';
const Core=(()=>{
 const check=ok=>{if(!ok)throw new Error('invalid')};
 function site(text){
  let s=text.trim();
  check(s.length>0 && s.length<=2048 && !/[\s\\\x00-\x1f]/.test(s) && !s.startsWith('/'));
  if(!/^https?:\/\/[^/]/i.test(s)){
   check(!/^(?!localhost:)[a-z][a-z0-9+-]*:/i.test(s) && !s.includes('://'));
   s='https://'+s;
  }
  const u=new URL(s);
  check(!u.username && !u.password && !s.split('/')[2].includes('@') && u.origin.length<=280);
  return u.origin;
 }
 const valid=n=>Number.isInteger(n)&&n>=0&&n<=100;
 function validate(rows){
  check(Array.isArray(rows)&&rows.length<=200);
  const seen=new Set();
  for(const r of rows){
   check(r && Object.keys(r).length===2 && valid(r.volume) && site(r.site)===r.site && !seen.has(r.site));
   seen.add(r.site);
  }
  return rows;
 }
 function parse(raw){
  check(typeof raw==='string' && raw.length<=131072);
  const obj=JSON.parse(raw);
  check(obj && obj.version===1 && Object.keys(obj).length===2);
  return validate(obj.rules);
 }
 function merge(old,added){
  const all=new Map(validate(old).map(r=>[r.site,r]));
  for(const r of validate(added))all.set(r.site,r);
  return validate([...all.values()]);
 }
 function delta(rows,level){
  check(level===null||valid(level));
  return rows.map(r=>{
   const target=level===null?r.original:level/100;
   return {id:r.id,from:r.volume,target,raise:target>r.volume};
  });
 }
 return {site,parse,merge,delta,locale:v=>v==='zh-CN'?v:'en',pack:rows=>JSON.stringify({version:1,rules:validate(rows)},null,2)};
})();
if(typeof module!=='undefined')module.exports=Core;
