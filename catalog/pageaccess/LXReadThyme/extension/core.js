'use strict';
var Thyme = (() => {
  const fresh = () => ({version:1,items:[],pace:{han:320,words:220,budget:15}});
  function requireValid(ok) {
    if (!ok) throw Error('invalid');
  }
  function count(text) {
    requireValid(typeof text === 'string' && text.length <= 1000000);
    let han = 0;
    const other = text.replace(/\p{Script=Han}/gu, () => { han++; return ' '; });
    const words = other.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*(?:['’-][\p{L}\p{N}][\p{L}\p{N}\p{M}]*)*/gu);
    return {han,words:words?.length || 0};
  }
  function address(value) {
    if (value === '') return '';
    requireValid(typeof value === 'string' && /^https?:\/\//i.test(value) && value.length <= 4096);
    const u = new URL(value);
    requireValid(!u.username && !u.password);
    for (const k of u.searchParams.keys()) {
      requireValid(!/token|auth|secret|password|session|signature|^code$|^key$|api.?key|^sig$/i.test(k));
    }
    u.hash = '';
    requireValid(u.href.length <= 4096);
    return u.href;
  }
  const status = p => p === 100 ? 'read' : p === 0 ? 'unread' : 'reading';
  function minutes({han,words,progress}, pace) {
    // Integer factors avoid rounding an exact minute up twice.
    return Math.ceil((han * pace.words + words * pace.han) * (100-progress) /
      (100 * pace.han * pace.words));
  }
  function plan(items,pace) {
    let left = pace.budget;
    return items.filter(i=>i.progress<100)
      .sort((a,b)=>minutes(a,pace)-minutes(b,pace)).filter(item=>{
        const time = minutes(item,pace);
        if (time > left) return false;
        left -= time;
        return true;
      });
  }
  function fields(o, names) {
    requireValid(o && typeof o === 'object' && !Array.isArray(o) &&
      Object.keys(o).sort().join('|') === names && Object.keys(o).every(k=>!k.includes('|')));
  }
  const integer = (x,min,max) => Number.isInteger(x) && x >= min && x <= max;
  const label = (s,max) => typeof s==='string' && s.length<=max && !/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/.test(s);
  function check(list) {
    fields(list,'items|pace|version');
    const {items,pace}=list;
    requireValid(list.version===1 && Array.isArray(items) && items.length<=500);
    fields(pace,'budget|han|words');
    requireValid(integer(pace.han,1,5000) && integer(pace.words,1,5000) && integer(pace.budget,1,1440));
    const ids=new Set(), urls=new Set();
    for (const i of items) {
      fields(i,'group|han|id|progress|title|url|words');
      requireValid(typeof i.id==='string' && /^[a-zA-Z0-9-]{1,64}$/.test(i.id) && !ids.has(i.id));
      requireValid(label(i.title,240) && i.title.trim() && label(i.group,48));
      requireValid(integer(i.han,0,1000000) && integer(i.words,0,1000000) && i.han+i.words>0 && i.han+i.words<=1000000);
      requireValid(integer(i.progress,0,100) && address(i.url)===i.url && (!i.url || !urls.has(i.url)));
      ids.add(i.id);
      urls.add(i.url);
    }
    return list;
  }
  function merge(local,incoming,update=false) {
    check(local); check(incoming);
    const items = local.items.slice();
    for (const row of incoming.items) {
      const at=items.findIndex(i=>row.url ? i.url===row.url : (!i.url && i.id===row.id));
      if (at>=0) {
        if(update) items[at]={...items[at],progress:row.progress,group:row.group};
      } else if (!items.some(i=>i.id===row.id)) items.push(row);
    }
    return check({version:1,items,pace:local.items.length && !update ? local.pace : incoming.pace});
  }
  return {fresh,count,address,minutes,status,plan,check,merge};
})();
if (typeof module !== 'undefined') module.exports = Thyme;
