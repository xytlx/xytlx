'use strict';
const Shelf = (() => {
  const MAX = 8 * 1024 * 1024, LIMIT = 2500;
  function folderId(input) {
    const match = /^(?:(?:chrome:\/\/bookmarks|edge:\/\/favorites)\/?\?id=)?([1-9]\d{0,18})$/i.exec(input.trim());
    return match ? match[1] : null;
  }
  function link({title, url, color, symbol}, index) {
    if (!url || url.length > 4096 || !/^https?:\/\/[^/\\]/i.test(url) || /[\s\x00-\x1f\\]/.test(url)) return null;
    let u;
    try { u = new URL(url); } catch { return null; }
    if (u.username || u.password || title?.length > 512) return null;
    return {title:title || u.hostname, url, host:u.host, index,
      color:Number.isInteger(color) && color>=0 && color<6 ? color : [0,1,2,3,4,5,2,1,3,4,0,5,1,2,0,4,5][index%17],
      symbol:Number.isInteger(symbol) && symbol>=0 && symbol<24 ? symbol : index%24};
  }
  function number(items) {
    const totals=new Map(), seen=new Map();
    for(const i of items) totals.set(i.title,(totals.get(i.title)||0)+1);
    for(const i of items) {
      i.total=totals.get(i.title);
      i.ordinal=(seen.get(i.title)||0)+1;
      seen.set(i.title,i.ordinal);
    }
    return items;
  }
  function view(items, sort, query) {
    const q=query.trim().toLowerCase();
    const list=items.filter(i=>(i.title+' '+i.url).toLowerCase().includes(q));
    if(sort==='title'||sort==='host') list.sort((a,b)=>a[sort].localeCompare(b[sort],'en'));
    if(sort==='source') list.sort((a,b)=>a.index-b.index);
    return list;
  }
  const names={amp:'&',quot:'"',apos:"'",lt:'<',gt:'>',nbsp:'\u00a0'};
  function decode(s) {
    return s.replace(/&(amp|quot|apos|lt|gt|nbsp|#x[\da-f]{1,6}|#\d{1,7});/gi,(_,key)=>{
      if(key[0]!=='#')return names[key.toLowerCase()];
      const n=Number(key.slice(1).replace(/^x/i,'0x'));
      return n>0&&n<=0x10ffff && !(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):'\ufffd';
    });
  }
  function parse(html) {
    if(html.length>MAX) throw Error('size');
    const folders=[], stack=[];
    const add=name=>{
      if(folders.length>=1000 || name.length>2048)throw Error('size');
      const folder={name,items:[],skipped:0};
      folders.push(folder);return folder;
    };
    let current=add(''), next=null, active='', attrs={}, value='', count=0, pos=0;
    function finish() {
      const title=decode(value);
      if(active==='h3') next=add((current.name?current.name+' / ':'')+(title||'—'));
      if(active==='a') {
        if(++count>LIMIT)throw Error('size');
        const item=link({title,url:attrs.href,color:Number(attrs['data-color']),symbol:Number(attrs['data-symbol'])},current.items.length);
        if(item)current.items.push(item);else current.skipped++;
      }
      active='';value='';
    }
    // Read just the Netscape structure as text. Never parse this file as a live document.
    while(pos<html.length) {
      const left=html.indexOf('<',pos);
      if(left<0)break;
      if(active)value+=html.slice(pos,left);
      if(html.startsWith('<!--',left)) {
        const end=html.indexOf('-->',left+4);
        if(end<0)break;
        pos=end+3; continue;
      }
      let right=left+1, quote='';
      for(;right<html.length;right++) {
        const ch=html[right];
        if(quote){if(ch===quote)quote='';}
        else if(ch==='"'||ch==="'")quote=ch;
        else if(ch==='>')break;
      }
      pos=right+1;
      const tag=html.slice(left+1,right), token=/^(\/?(?:a|dl|h3|dt))(?=\s|$)/i.exec(tag);
      if(!token)continue;
      finish();
      switch(token[1].toLowerCase()) {
        case 'h3':active='h3';break;
        case 'dl':
          if(stack.length>=64)throw Error('size');
          stack.push(current);current=next||current;next=null;break;
        case '/dl':current=stack.pop()||folders[0];next=null;break;
        case 'a':
          active='a';attrs=Object.create(null);
          for(const m of tag.slice(1).matchAll(/\s+([^\s"'=<>]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'<>]+))/gy)) attrs[m[1].toLowerCase()]=decode(m[2]??m[3]??m[4]);
          break;
      }
    }
    finish();
    if(!folders.some(f=>f.items.length))throw Error('empty');
    folders.forEach(f=>number(f.items));
    return folders;
  }
  return {MAX,LIMIT,parse,link,view,number,folderId};
})();
if(typeof module!=='undefined')module.exports=Shelf;
