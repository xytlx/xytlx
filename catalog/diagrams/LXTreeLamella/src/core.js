'use strict';
const Tree = (() => {
  function fail(code, line=1, detail='') {
    throw Object.assign(new Error(code), {code, line, detail});
  }

  function fields(line, sep, number) {
    const row=[];
    let value='', quoted=false, closed=false;
    for (let i=0; i<line.length; i++) {
      const ch=line[i];
      if (quoted) {
        if (ch!=='"') value+=ch;
        else if (line[i+1]==='"') {value+='"'; i++}
        else {quoted=false; closed=true}
      } else if (ch===sep) {
        row.push(value); value=''; closed=false;
      } else if (ch==='"' && !value && !closed) quoted=true;
      else if (closed || ch==='"') fail('quote',number);
      else value+=ch;
    }
    if (quoted) fail('quote',number);
    return [...row,value];
  }

  function records(text,format) {
    if (format==='json') {
      let data;
      try { data=JSON.parse(text) } catch { fail('json') }
      if (!Array.isArray(data)) fail('json');
      return data.map((item,i)=>({id:item?.id,parent:item?.parent??'',label:item?.label,line:i+1}));
    }
    const rows=[], stack=[];
    let order, sep, unit;
    text.split(/\r\n?|\n/).forEach((line,index)=>{
      const no=index+1;
      if (!line.trim()) return;
      if (rows.length>=1000) fail('size',no);
      if (format==='table') {
        if (!order) {
          sep=line.includes('\t')?'\t':',';
          const header=fields(line,sep,no).map(x=>x.trim().toLowerCase());
          order=['id','parent','label'].map(key=>header.indexOf(key));
          if (order.includes(-1) || header.length!==3) fail('header',no);
        } else {
          const cells=fields(line,sep,no);
          if (cells.length!==3) fail('row',no);
          const [id,parent,label]=order.map(i=>cells[i]);
          rows.push({id,parent,label,line:no});
        }
        return;
      }
      const prefix=line.match(/^[ \t]*/)[0];
      if (prefix && !unit) unit=prefix.includes('\t')?'\t':prefix;
      const depth=prefix.length/(unit?.length||1);
      if (!Number.isInteger(depth) || depth>stack.length || (prefix && prefix!==unit.repeat(depth))) fail('indent',no);
      const id='n'+(rows.length+1);
      rows.push({id,parent:stack[depth-1]||'',label:line.slice(prefix.length),line:no});
      stack.length=depth;
      stack.push(id);
    });
    return rows;
  }

  function index(data) {
    const groups=new Map([['',[]]]);
    for (const node of data) groups.set(node.id,[]);
    for (const node of data) groups.get(node.parent).push(node);
    return groups;
  }
  function flatten(groups) {
    const ordered=[];
    function visit(parent,level) {
      for (const node of groups.get(parent)) {
        if (level>100) fail('depth',node.line,node.id);
        ordered.push(node);
        visit(node.id,level+1);
      }
    }
    visit('',1);
    return ordered;
  }
  function parse(text,format='outline') {
    if (new TextEncoder().encode(text).length>1048576) fail('size');
    const rows=records(text.replace(/^\uFEFF/,''),format);
    if (!rows.length) fail('empty');
    if (rows.length>1000) fail('size');
    const byId=new Map();
    for (const row of rows) {
      const {line}=row;
      for (const key of ['id','parent','label']) {
        const value=row[key];
        if (typeof value!=='string' || /[\u0000-\u001f\uFFFE\uFFFF]|\p{Cs}/u.test(value)) fail('row',line);
        if ([...value].length>160) fail('long',line);
      }
      if (!row.id.trim() || !row.label.trim() || row.id!==row.id.trim() || row.parent!==row.parent.trim()) fail('row',line);
      if (byId.has(row.id)) fail('duplicate',line,row.id);
      byId.set(row.id,row);
    }
    // Follow incoming links even in components with no roots. A root walk alone misses cycles.
    const done=new Set();
    for (const row of rows) {
      const seen=new Set();
      let cursor=row;
      while(cursor && !done.has(cursor.id)) {
        if (seen.has(cursor.id)) {
          const ids=[...seen];
          fail('cycle',cursor.line,[...ids.slice(ids.indexOf(cursor.id)),cursor.id].join(' → '));
        }
        seen.add(cursor.id);
        if (cursor.parent && !byId.has(cursor.parent)) fail('missing',cursor.line,cursor.parent);
        cursor=byId.get(cursor.parent);
      }
      for (const id of seen) done.add(id);
    }
    const data=flatten(index(rows)).map(({id,parent,label})=>({id,parent,label}));
    // Any accepted document must fit back through the file importer after export.
    if(new TextEncoder().encode(serialize(data)).length>1048576)fail('size');
    return data;
  }
  function serialize(data){return JSON.stringify(data,null,2)+'\n'}

  function table(data) {
    const quote=value=>/[",\t]/.test(value)?'"'+value.replaceAll('"','""')+'"':value;
    return ['id,parent,label',...data.map(n=>[n.id,n.parent,n.label].map(quote).join(','))].join('\n');
  }
  function move(data,id,step) {
    const groups=index(data);
    const list=groups.get(data.find(n=>n.id===id).parent);
    const i=list.findIndex(n=>n.id===id);
    if (!list[i+step]) return data;
    [list[i],list[i+step]]=[list[i+step],list[i]];
    return flatten(groups);
  }

  function layout(data,options={},measure=()=>({w:140,h:42})) {
    const {dir='lr',levels=0,folded=new Set(),scope='',selected='',spacing=1}=options;
    const horizontal=dir==='lr'||dir==='rl';
    const reverse=dir==='bt'||dir==='rl';
    const gap=spacing*(horizontal?16:24), between=spacing*(horizontal?100:80), pad=36;
    const groups=index(data), lookup=new Map(data.map(n=>[n.id,n]));
    const ranks=[],nodes=[],path=[];
    const roots=scope?[lookup.get(scope)]:groups.get('');
    let maxDepth=0;
    function depth(n,d){
      maxDepth=Math.max(maxDepth,d+1);
      groups.get(n.id).forEach(child=>depth(child,d+1));
    }
    // Each subtree owns a disjoint cross-axis interval. Each rank reserves
    // the thickest box at that depth along the direction of growth.
    function size(n,d) {
      const children=groups.get(n.id);
      const box={...n,...measure(n,d,children.length),d,has:children.length>0};
      nodes.push(box);
      if (n.id===selected) {
        for(let current=n;current;current=lookup.get(current.parent)){
          path.unshift(current.id);
          if (current.id===scope) break;
        }
      }
      ranks[d]=Math.max(ranks[d]||0,horizontal?box.w:box.h);
      box.closed=box.has && (folded.has(n.id)||(levels>0 && d+1>=levels));
      box.children=box.closed?[]:children.map(child=>size(child,d+1));
      box.space=gap*(d===0?2:1);
      box.inner=box.children.reduce((a,b)=>a+b.span,0)+Math.max(0,box.children.length-1)*box.space;
      box.span=Math.max(box.inner,horizontal?box.h:box.w);
      return box;
    }
    roots.forEach(n=>depth(n,0));
    const forest=roots.map(n=>size(n,0));
    let length=pad;
    const offsets=ranks.map(r=>{const pos=length+r/2;length+=r+between;return pos});
    length+=pad-between;
    function place(box,start) {
      const center=start+box.span/2;
      const along=reverse?length-offsets[box.d]:offsets[box.d];
      box.x=(horizontal?along:center)-box.w/2;
      box.y=(horizontal?center:along)-box.h/2;
      let pos=center-box.inner/2;
      for (const child of box.children) {
        place(child,pos); pos+=child.span+box.space;
      }
    }
    let cross=pad;
    for(const root of forest) {place(root,cross);cross+=root.span+gap*3}
    cross+=pad-gap*3;
    return {nodes,path,maxDepth,width:horizontal?length:cross,height:horizontal?cross:length,roots:roots.length};
  }
  return {parse,table,move,layout,index,serialize};
})();
if(typeof module!=='undefined') module.exports=Tree;
