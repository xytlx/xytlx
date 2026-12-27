'use strict';
// This function is also serialized by chrome.scripting. Keep it self-contained.
function scanTables(fragment) {
  const live = !fragment;
  const root = fragment || document;
  const excluded = 'input,select,option,textarea,button,script,style,noscript,template,iframe,object,embed,svg,canvas,[contenteditable]:not([contenteditable="false"])';
  const styles = new WeakMap();
  function hidden(el) {
    if (el.hidden || el.getAttribute('aria-hidden') === 'true') return true;
    if (!styles.has(el)) styles.set(el,live ? getComputedStyle(el) : el.style);
    const s=styles.get(el);
    return !!s && (s.display==='none'||s.visibility==='hidden'||s.visibility==='collapse'||
      s.contentVisibility==='hidden'||s.opacity==='0'||s.webkitTextSecurity==='disc');
  }
  function blocked(el,stop) {
    for(let p=el;p&&p!==stop;p=p.parentElement) if(p.matches(excluded)||hidden(p)) return true;
    return false;
  }
  function textOf(el) {
    if(!el || blocked(el,el.parentElement)) return '';
    const pieces=[];
    const walker = el.ownerDocument.createTreeWalker(el,5,{acceptNode(n){
      if(n.nodeType===3) return 1;
      if(n.matches('table,'+excluded)||hidden(n)) return 2;
      return 1;
    }});
    for(let n=walker.nextNode();n;n=walker.nextNode()){
      if(n.nodeType===3) pieces.push(n.data.replace(/[\t\n\r ]+/g,' '));
      else if(n.localName==='br'||(pieces.length&&n.matches('p,div,li'))) pieces.push('\n');
    }
    return pieces.join('').replace(/ +/g,' ').replace(/ *\n */g,'\n').trim();
  }
  const tables=[];
  let size=0,count=0,skipped=0;
  const list=root.querySelectorAll('table');
  if(list.length>100) return {error:'large'};
  for(const table of list) {
    if(blocked(table,null) || (live&&!table.getClientRects().length)) continue;
    const source=Array.from(table.rows);
    const n=Number(table.getAttribute('aria-rowcount'));
    const m=Number(table.getAttribute('aria-colcount'));
    if(n===-1 || n>source.length || m===-1 || table.querySelector(':scope > tbody > tr[aria-rowindex]') && source.some(tr=>Number(tr.getAttribute('aria-rowindex'))>source.length)){
      skipped++;continue;
    }
    if(source.length>5000) {skipped++;continue}
    const rows=[], groups=[];
    let depth=0, group=0, previous;
    for(const tr of source){
      if(blocked(tr,table)) continue;
      if(previous!==tr.parentElement){previous=tr.parentElement;group++}
      const row=[];
      let heading=true;
      for(const cell of tr.cells){
        if(++count>20000) return {error:'large'};
        if(cell.hidden||stylesFor(cell).display==='none') continue;
        if(cell.localName!=='th'||cell.scope==='row'||cell.scope==='rowgroup') heading=false;
        const text=textOf(cell);
        size+=text.length;
        if(size>2000000) return {error:'large'};
        row.push({text,rs:cell.rowSpan,cs:cell.colSpan});
      }
      if(!row.length&&!rows.length) continue;
      if(rows.length===depth && (previous.localName==='thead'||(row.length&&heading))) depth++;
      rows.push(row);groups.push(group);
    }
    if(!rows.length)continue;
    if(m>0 && rows.every(row=>row.reduce((total,x)=>total+x.cs,0)<m)){skipped++;continue}
    tables.push({rows,groups,depth:depth===rows.length?0:depth,title:textOf(table.caption).slice(0,100)});
  }
  function stylesFor(el){return live ? getComputedStyle(el) : el.style}
  return {tables,skipped};
}
