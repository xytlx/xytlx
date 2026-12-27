'use strict';
const Archive = (() => {
  const colors = ['grey','blue','red','yellow','green','pink','purple','cyan','orange'];
  const bytes = 1024 * 1024;
  const check = (ok, code='invalid') => { if (!ok) throw new Error(code); };
  const shape = (o,keys) => check(o && typeof o==='object' && !Array.isArray(o) &&
    Object.keys(o).length===keys.length && keys.every(k=>Object.hasOwn(o,k)));
  const safe = s => typeof s==='string' && !/[\p{Cs}\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(s);
  function address(s) {
    check(safe(s) && s.length<=4096 && /^https?:\/\/[^/?#]+/i.test(s) &&
      !/[\s\\]/u.test(s) && !/^https?:\/\/[^/?#]*@/i.test(s),'url');
    let u;
    try { u=new URL(s); } catch { throw new Error('url'); }
    check(u.hostname && !u.username && !u.password && ['http:','https:'].includes(u.protocol),'url');
    return u;
  }
  function validate(groups) {
    check(Array.isArray(groups) && groups.length);
    check(groups.length<=20,'limit');
    let n=0;
    for(const g of groups) {
      shape(g,['title','collapsed','color','tabs']);
      check(safe(g.title) && g.title.length<=256 && colors.includes(g.color) && typeof g.collapsed==='boolean');
      check(Array.isArray(g.tabs) && g.tabs.length);
      n+=g.tabs.length;
      check(n<=100,'limit');
      for(const tab of g.tabs) {
        shape(tab,['title','url']);
        check(safe(tab.title) && tab.title.length<=1024);
        address(tab.url);
      }
    }
    return groups;
  }
  function size(s) {
    check(typeof s==='string');
    check(s.length<=bytes && new TextEncoder().encode(s).length<=bytes,'limit');
  }
  function parse(s) {
    size(s);
    let obj;
    try { obj=JSON.parse(s); } catch { throw new Error('invalid'); }
    // JSON.parse keeps only the last duplicate key. Check decoded keys per object.
    const stack=[];
    for(const [token] of s.matchAll(/"(?:[^"\\]|\\.)*"\s*:?|[{}]/g)) {
      if(token==='{') stack.push(new Set());
      else if(token==='}') stack.pop();
      else if(token.endsWith(':')) {
        const key=JSON.parse(token.slice(0,-1));
        check(!stack.at(-1).has(key));
        stack.at(-1).add(key);
      }
      check(stack.length<=4);
    }
    shape(obj,['format','version','groups']);
    check(obj.format==='LXStashMural' && obj.version===1,'version');
    return validate(obj.groups);
  }
  function stringify(groups) {
    const s=JSON.stringify({format:'LXStashMural',version:1,groups:validate(groups)},null,2)+'\n';
    size(s);
    return s;
  }
  const strip = url => url.replace(/^([^?#]*)\?[^#]*/,'$1');
  const project = (groups,remove) => groups.map(g=>({...g,tabs:g.tabs.map(t=>({...t,url:remove?strip(t.url):t.url}))}));
  function unique(groups) {
    const seen=new Set();
    return groups.map(g=>({...g,tabs:g.tabs.filter(tab=>{
      const key=address(tab.url).href;
      if(seen.has(key)) return false;
      seen.add(key);
      return true;
    })})).filter(g=>g.tabs.length);
  }
  return {colors,bytes,validate,parse,stringify,strip,address,project,unique};
})();
if(typeof module!=='undefined') module.exports=Archive;
