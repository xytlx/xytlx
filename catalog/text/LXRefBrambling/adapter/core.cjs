'use strict';

// All offsets refer to the input, including both units of a CRLF.
const labels = {
  en: {fig:'Figure', tbl:'Table', sec:'Section'},
  'zh-CN': {fig:'图', tbl:'表', sec:'节'}
};
function label(kind, number, lang) {
  return kind === 'sec' && lang === 'zh-CN' ? '第 '+number+' 节' : labels[lang][kind]+' '+number;
}

function protection(ids,shortcuts) {
  let fence = '', ticks = 0, close = '', linkDepth=0;
  function destination(line,i) {
    while(i<line.length && linkDepth) {
      if(line[i]==='\\' && i+1<line.length) i++;
      else if(line[i]==='(') linkDepth++;
      else if(line[i]===')') linkDepth--;
      i++;
    }
    return i;
  }
  return function scan(line) {
    const n = line.length;
    const unquoted = line.replace(/^(?: {0,3}>[ \t]?)*/,'');
    const block = unquoted.replace(/^ {0,3}/,'');
    const f = /^(`{3,}|~{3,})(.*)$/.exec(block);
    if (fence) {
      if (f && f[1].startsWith(fence) && !f[2].trim()) fence = '';
      return null;
    }
    if (!linkDepth && !close && f && (f[1][0]==='~' || !f[2].includes('`'))) {
      fence = f[1]; ticks=0; return null;
    }
    if (!line.trim()) { ticks=0;linkDepth=0;return null; }
    if (!close && !ticks && !linkDepth) {
      if (/^(?: {4}| {0,3}\t)/.test(unquoted)) return null;
      const manual=/^\[([^\]]+)\]:/.exec(block);
      if (manual) {
        if(manual[1].startsWith('@')) shortcuts.add(manual[1].slice(1).toLowerCase());
        return null;
      }
    }
    // Track nested links as intervals. Repainting each nested label is quadratic.
    const hidden = new Int32Array(n+1), stack = [];
    const mask = (a,b) => { hidden[a]++; hidden[b]--; };
    const lower = line.toLowerCase();
    let i=linkDepth?destination(line,0):0;
    if(i) mask(0,i);
    while (i<n) {
      const at=i, c=line[i];
      if (close) {
        const end=lower.indexOf(close,i);
        if (end===-1) {mask(i,n); break;}
        i=end+close.length; close=''; mask(at,i); continue;
      }
      if (c==='`') {
        while(line[i]==='`') i++;
        if (!ticks || ticks===i-at) ticks=ticks ? 0 : i-at;
        mask(at,i); continue;
      }
      if (ticks) {mask(i,i+1);i++;continue;}
      if (c==='\\') {i=Math.min(n,i+2); mask(at,i);continue;}
      if (line.startsWith('<!--',i)) {close='-->';continue;}
      if (c==='<') {
        const tag = /^<(?:\/?[A-Za-z][\w:-]*\b[^<>]{0,4096})>/.exec(line.slice(i,i+4098));
        if (tag) {
          const raw=tag[0], name=/^<(a|code|pre|script|style|textarea)\b/i.exec(raw);
          for (const m of raw.matchAll(/\s(?:id|name)\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/gi))
            ids.add(m[1]||m[2]||m[3]);
          if (name && !raw.endsWith('/>')) close='</'+name[1].toLowerCase()+'>';
          i+=raw.length; mask(at,i);continue;
        }
      }
      if (line.startsWith('://',i) || line.startsWith('mailto:',i) || line.startsWith('www.',i)) {
        while (i<n && !/[\s<>"']/.test(line[i])) i++;
        mask(at,i); continue;
      }
      if (c==='[') stack.push(i);
      if (c===']' && stack.length) {
        const start=stack.pop();
        if (line[i+1]==='(') {
          linkDepth=1;
          i=destination(line,i+2);
          mask(start,i); continue;
        }
        if (line[i+1]==='[' && (line[i+2]!=='@' || line[start+1]!=='@')) {
          i+=2;
          while(i<n) {
            if(line[i]==='\\' && i+1<n) i++;
            else if(line[i]===']') {i++;break;}
            i++;
          }
          mask(start,i); continue;
        }
        if (line[start-1]==='!') mask(start,i+1);
      }
      i++;
    }
    for(let j=1;j<n;j++) hidden[j]+=hidden[j-1];
    for(const m of line.matchAll(/\{#((?:fig|tbl|sec)-[^{}\s]+)\}/g)) {
      if(!hidden[m.index]) ids.add(m[1]);
    }
    return hidden;
  };
}

function compile(markdown, language='en') {
  if (typeof markdown!=='string' || markdown.length>500000 || markdown.includes('\0') ||
      !['en','zh-CN'].includes(language)) throw new RangeError('input');
  const ids=new Set(),shortcuts=new Set(),scan=protection(ids,shortcuts),candidates=new Map();
  const definitions=[],mentions=[],issues=[],changes=[];
  const problem=(item,code)=>issues.push({code,key:item.key,line:item.line,column:item.column,start:item.start,end:item.end});
  let count=0, lineNo=0;
  for(const row of markdown.matchAll(/[^\r\n]+|[\r\n]+/g)) {
    if (/^[\r\n]/.test(row[0])) {
      const breaks=row[0].match(/\r\n?|\n/g).length;
      lineNo+=breaks;
      if (breaks>1) scan('');
      continue;
    }
    const line=row[0], hidden=scan(line);
    if (!hidden) continue;
    const defs=[];
    const tokens=/(?:\{#|\[@)(?:fig|tbl|sec):[^\[\]{}\r\n]{0,128}[\]}]?/gi;
    for(const token of line.matchAll(tokens)) {
      const pos=token.index;
      if (hidden[pos]) continue;
      if (++count>5000) throw new RangeError('markers');
      const raw=token[0], def=raw[0]==='{', ends=raw.endsWith(def?'}':']');
      const key=raw.slice(2,ends?-1:undefined);
      const item={key,kind:key.slice(0,3),line:lineNo+1,column:pos+1,
        start:row.index+pos,end:row.index+pos+raw.length};
      if (!ends || !/^(?:fig|tbl|sec):[\p{L}\p{N}][\p{L}\p{N}\p{M}_-]{0,63}$/u.test(key)) {
        problem(item,'invalid');continue;
      }
      if (def) defs.push(item);
      else mentions.push(item);
    }
    if (defs.length!==1) {
      for(const d of defs) problem(d,'position');
      continue;
    }
    const item=defs[0], pos=item.column-1;
    const before=line.slice(0,pos).trimEnd();
    const lead=/^\uFEFF? {0,3}(?:#{1,6}[ \t]+)?/.exec(before)[0];
    const heading=lead.includes('#');
    if (line.slice(item.end-row.index).trim() || !before.slice(lead.length).trim()) {
      problem(item,'position');continue;
    }
    if (heading!==(item.kind==='sec')) {problem(item,'heading');continue;}
    const caption=before.slice(lead.length);
    const title=caption.replace(/^!\[([^\]]+)\](?:\(.*\)|\[[^\]]*\])$/,'$1');
    const candidate={...item,id:item.kind+'-'+item.key.slice(4),title:title.slice(0,240),
      prefix:row.index+lead.length,removeFrom:row.index+before.length};
    if (!candidates.has(item.key)) candidates.set(item.key,[]);
    candidates.get(item.key).push(candidate);
  }
  const counters={fig:0,tbl:0,sec:0}, targets=new Map();
  for(const group of candidates.values()) {
    if(group.length>1) {for(const d of group) problem(d,'duplicate');continue;}
    const {prefix,removeFrom,...d}=group[0];
    if(ids.has(d.id)) {problem(d,'collision');continue;}
    d.number=++counters[d.kind]; d.label=label(d.kind,d.number,language); d.uses=0;
    definitions.push(d); targets.set(d.key,d);
    const number=d.kind==='sec' ? d.number+'. ' : '**'+d.label+(language==='en'?'.':'')+'** ';
    changes.push([prefix,prefix,'<a id="'+d.id+'"></a>'+number],[removeFrom,d.end,'']);
  }
  const references=mentions.filter(ref=>!shortcuts.has(ref.key.toLowerCase()));
  for(const ref of references) {
    const d=targets.get(ref.key);
    if (!d) {problem(ref,candidates.has(ref.key)?'ambiguous':'missing');continue;}
    d.uses++;ref.targetLine=d.line;ref.label=d.label;ref.id=d.id;
    changes.push([ref.start,ref.end,'['+d.label+'](#'+d.id+')']);
  }
  let out='',cursor=0;
  for(const [start,end,text] of changes.sort((a,b)=>a[0]-b[0])) {
    out+=markdown.slice(cursor,start)+text;cursor=end;
  }
  issues.sort((a,b)=>a.start-b.start);
  return {markdown:out+markdown.slice(cursor),index:{definitions,references},issues};
}
if (typeof module !== 'undefined') module.exports={compile};
