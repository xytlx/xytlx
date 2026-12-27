'use strict';
// All paths are opaque labels. This module does no I/O.
const Cove = (() => {
  const fail = (reason='invalid') => { throw new Error(reason); };
  const record = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const bounded = (v,min=0) => Number.isSafeInteger(v) && v >= min && v <= 2147483647;
  const isFile = v => typeof v === 'string' && v.trim() && v.length <= 2048 && !/[\x00-\x1f\x7f]/.test(v);
  const clean = s => s.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g,'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g,'');
  const breaks = /\r\n?|\n/;
  function indexSource(source) {
    if (source === undefined) return;
    if (!record(source) || !isFile(source.file) || typeof source.text !== 'string' ||
        Object.keys(source).some(k=>!['file','text'].includes(k))) fail('source');
    if (source.text.length > 524288) fail('limit');
    const starts=[0];
    for (const m of source.text.matchAll(/\r\n?|\n/g)) starts.push(m.index+m[0].length);
    return {file:source.file, lines:source.text.split(breaks), point(offset) {
      if (offset > source.text.length) return;
      let i=0, top=starts.length;
      while (i+1<top) {
        const mid=(i+top)>>1;
        if (starts[mid]<=offset) i=mid; else top=mid;
      }
      return [i+1,offset-starts[i]+1];
    }};
  }

  function location(d,src) {
    const loc={};
    const file=d.fileName ?? (record(d.file)?d.file.fileName:d.file);
    if (file !== undefined) {
      if (!isFile(file)) fail('source');
      loc.file=file;
    }
    for (const k of ['start','length','line','column','endLine','endColumn']) {
      if (d[k] === undefined) continue;
      if (!bounded(d[k],k==='start'||k==='length'?0:1)) fail();
      loc[k]=d[k];
    }
    if (src && file===src.file && loc.start!==undefined) {
      const p=src.point(loc.start);
      if (p) {
        loc.line ??= p[0]; loc.column ??= p[1];
        const end=loc.length===undefined?undefined:src.point(loc.start+loc.length);
        if (loc.length!==undefined && end) {
          loc.endLine ??= end[0]; loc.endColumn ??= end[1];
        }
      }
    }
    return loc;
  }

  function parse(input,source) {
    const src=indexSource(source);
    let data, raw;
    if (typeof input === 'string') {
      raw=input;
      if (!raw.trim()) fail('empty');
      if (raw.length>262144) fail('limit');
      if (/^\s*(?:\{|\[\s*[\]{"[])/.test(raw)) {
        try { data=JSON.parse(raw); } catch { fail('json'); }
      }
    } else {
      if (!record(input) && !Array.isArray(input)) fail();
      data=input;
      raw=JSON.stringify(input);
      if (raw.length>262144) fail('limit');
    }
    const roots=[];
    let count=0;
    function add(parent,fields,related=false) {
      const list=parent ? (related?parent.related:parent.children) : roots;
      const id=(parent?parent.id+(related?'.r':'.'):'')+(list.length+1);
      if (++count>2000 || id.split('.').length>48) fail('limit');
      const node={id,...fields,children:[],related:[]};
      list.push(node);
      return node;
    }
    function read(d,parent,related=false) {
      if (!record(d)) fail('json');
      const chain=record(d.messageText)?d.messageText:d;
      if (typeof chain.messageText!=='string') fail('json');
      const code=d.code ?? chain.code, category=d.category ?? chain.category;
      if (code!==undefined && !bounded(code)) fail('json');
      if (category!==undefined && !bounded(category) &&
          !(typeof category==='string' && category.length<=60)) fail('json');
      const fields={...location(d,src),message:chain.messageText};
      if (code!==undefined) fields.code=code;
      if (category!==undefined) fields.category=category;
      if (chain!==d && chain.code!==undefined && chain.code!==code) {
        if (!bounded(chain.code)) fail('json');
        fields.messageCode=chain.code;
      }
      const item=add(parent,fields,related);
      for (const [list,rel] of [[chain.next,false],[d.relatedInformation,true]]) {
        if (list===undefined) continue;
        if (!Array.isArray(list)) fail('json');
        for(const next of list) read(next,item,rel);
      }
    }
    if (data !== undefined) {
      const list=Array.isArray(data)?data:(data.diagnostics ?? [data]);
      if (!Array.isArray(list)||!list.length) fail('json');
      for (const d of list) read(d);
    } else {
      parseLines(raw,add);
    }
    // The source index is private to this call and never serialized with the report.
    return Object.defineProperty({raw,roots},'src',{value:src});
  }

  function position(label) {
    const m=/^(.+)\((\d{1,10}),\s*(\d{1,10})\)$/.exec(label) ||
            /^(.+):(\d{1,10}):(\d{1,10})$/.exec(label);
    if (m && isFile(m[1]) && bounded(+m[2],1) && bounded(+m[3],1))
      return {file:m[1],line:+m[2],column:+m[3]};
  }
  function header(line) {
    const m=/(?:^|: | - )(error|warning|message|suggestion|错误|警告|消息|建议)\s+TS(\d{1,9})\s*[:：]\s*(.*)$/i.exec(line);
    if (!m) return;
    const prefix=line.slice(0,m.index).trim();
    const loc=prefix?position(prefix):{};
    if (loc) return {...loc,category:m[1],code:+m[2],message:m[3]};
  }
  function parseLines(raw,add) {
    let root, related, frame=false, stack=[], loose=[], frameLine;
    function flush() {
      const message=loose.join('\n');
      if (message.trim()) add(null,{message,unknown:true});
      loose=[];
    }
    for (const line of clean(raw).split(breaks)) {
      const text=line.trim();
      const h=header(text);
      if (h) {
        flush();
        root=add(null,h);
        stack=[{indent:0,node:root}]; related=null; frame=false;
        continue;
      }
      if (root && /^Found \d+ errors?\b/.test(line)) { root=null; continue; }
      if (!root) { loose.push(line); continue; }
      if (!text) continue;
      const indent=line.slice(0,line.length-line.trimStart().length).replaceAll('\t','    ').length;
      const row=/^\s*(\d{1,9})\s/.exec(line);
      const link=indent && position(text.replace(/:$/,''));
      if (link) {
        related=add(root,{...link,message:''},true);
        frame=false;
      } else if (row && (related||root).file && (+row[1]===(related||root).line||frame)) {
        frame=true; frameLine=+row[1];
      } else if (frame && /^[~^]+$/.test(text)) {
        const note=related||root;
        if (frameLine===note.line) {
          note.length=text.length;
          note.endColumn=note.column+text.length;
        } else {
          delete note.length;
          note.endColumn=text.length+1;
        }
        note.endLine=frameLine;
      } else if (!indent) {
        // Keep detached compiler summaries and unstructured fragments out of the path.
        root=null; loose.push(line);
      } else if (related) {
        related.message+=(related.message?'\n':'')+text;
      } else if (!frame) {
        while (stack.at(-1).indent>=indent) stack.pop();
        stack.push({indent,node:add(stack.at(-1).node,{message:text})});
      }
    }
    flush();
  }

  const detail = ({children,related,...fields})=>fields;
  function focus(report,id,radius=2) {
    if (typeof id!=='string'||id.length>240||!/^[1-9]\d*(?:\.[1-9]\d*)*$/.test(id)) fail('selection');
    if (!bounded(radius)||radius>8) fail('radius');
    const path=[];
    let nodes=report.roots, anchor;
    for(const part of id.split('.')) {
      const item=nodes[Number(part)-1];
      if (!item || !item.id) fail('selection');
      path.push(detail(item));
      if (item.file) anchor=item;
      nodes=item.children;
    }
    const excerpt=[], src=report.src;
    if (src && anchor?.file===src.file && anchor.line<=src.lines.length &&
        (!anchor.column || anchor.column<=src.lines[anchor.line-1].length+1)) {
      for (let i=Math.max(1,anchor.line-radius);i<=Math.min(src.lines.length,anchor.line+radius);i++)
        excerpt.push({line:i,text:src.lines[i-1]});
    }
    return {path,excerpt};
  }
  function matches(n,q) {
    return [n.file,n.message,n.code===undefined?'':'TS'+n.code].some(s=>s&&s.toLowerCase().includes(q)) ||
      n.children.some(v=>matches(v,q)) || n.related.some(v=>matches(v,q));
  }
  function group(roots,by='file',query='') {
    const groups=new Map(), needle=query.trim().toLowerCase();
    for(const root of roots) {
      const key=(by==='code'? (root.code===undefined?'':'TS'+root.code):root.file)||'';
      const signature=JSON.stringify(root,(k,v)=>k==='id'?undefined:v);
      if (needle && !matches(root,needle)) continue;
      if (!groups.has(key)) groups.set(key,new Map());
      const map=groups.get(key);
      if (map.has(signature)) map.get(signature).count++;
      else map.set(signature,{root,count:1});
    }
    return Array.from(groups,([key,map])=>({key,items:[...map.values()]}));
  }
  return {parse,focus,group,clean};
})();
if (typeof module!=='undefined') module.exports=Cove;
