'use strict';
// Keep source offsets in UTF-16 units, the indexing used by both JS and textareas.
const LIMIT = 1000000, MAX_MARKS = 20000, MAX_LINES = 50000;
function fail(code) { throw new RangeError(code); }
const definition = /^( {0,3})\[\^([^\s[\]`\\]{1,128})\]:[ \t]*/u;
const indented = /^(?: {4}| {0,3}\t)/;
function escaped(text, pos) {
  let n = 0;
  while (text[--pos] === '\\') n++;
  return n % 2 === 1;
}

// Pair equal-length backtick runs in a paragraph. An unmatched run is literal.
function paragraph(rows, put) {
  const events = [], next = new Map();
  for (const {text, start, line} of rows) {
    for (const m of text.matchAll(/`+|\[\^([^\s[\]`\\]{1,128})\]/gu)) {
      events.push({start:start+m.index, line, label:m[1], width:m[0].length,
        escaped:escaped(text,m.index)});
    }
  }
  for (let i=events.length-1; i>=0; i--) {
    const e = events[i];
    if (e.label) continue;
    e.close = next.get(e.width);
    next.set(e.width,i);
  }
  for (let i=0; i<events.length; i++) {
    const e=events[i];
    if (e.escaped) continue;
    if (e.label) put(e);
    else if (e.close !== undefined) i=e.close;
  }
}

function parse(markdown) {
  if (typeof markdown !== 'string' || markdown.includes('\0') ||
      !markdown.isWellFormed()) fail('text');
  if (markdown.length>LIMIT) fail('limit');
  const rows=[], notes=new Map(), marks=[], defs=[];
  let count=0, offset=markdown.startsWith('\uFEFF') ? 1 : 0;
  for (const m of markdown.slice(offset).matchAll(/([^\r\n]*)(\r\n|\n|\r|$)/g)) {
    const start=offset+m.index;
    rows.push({line:rows.length+1,text:m[1],start,end:start+m[0].length});
    if (rows.length>MAX_LINES) fail('limit');
  }
  function put(e) {
    if (marks.length>=MAX_MARKS) fail('limit');
    const {label,start,line,def=false}=e;
    if (!notes.has(label)) notes.set(label,{label,defs:[],refs:[]});
    const note=notes.get(label);
    marks.push({label,start,line,def});
    if (def) { note.defs.push(e); defs.push(e); }
    else { note.refs.push(e); count++; }
  }
  let pending=[], fence=null;
  function flush() {
    if (pending.length) paragraph(pending,put);
    pending=[];
  }
  function skipBlock(text) {
    const view=text.replace(/^(?: {0,3}>[ \t]?)+/,'');
    if (fence) {
      const close=/^ {0,3}(`+|~+)[ \t]*$/.exec(view);
      if (close && close[1][0]===fence[0] && close[1].length>=fence.length) fence=null;
      return true;
    }
    if (!view.trim() || indented.test(view)) return true;
    const open=/^ {0,3}(`{3,}|~{3,})(.*)$/.exec(view);
    if (!open || (open[1][0]==='`' && open[2].includes('`'))) return false;
    fence=open[1];
    return true;
  }
  for (let i=0; i<rows.length; i++) {
    const row=rows[i];
    if (skipBlock(row.text)) { flush(); continue; }
    const m=definition.exec(row.text);
    if (!m) { pending.push(row); continue; }
    flush();
    let end=i;
    for (let j=i+1; j<rows.length; j++) {
      if (!rows[j].text.trim()) continue;
      if (!indented.test(rows[j].text)) break;
      end=j;
    }
    const content=[row.text.slice(m[0].length)];
    for (let k=i+1;k<=end;k++) content.push(rows[k].text);
    put({label:m[2],line:row.line,start:row.start+m[1].length,def:true,
      body:content.join('\n'),begin:row.start,end:rows[end].end});
    for (let k=i;k<=end;k++) {
      const part=rows[k];
      const cut=k===i ? m[0].length : (indented.exec(part.text)?.[0].length || 0);
      const text=part.text.slice(cut);
      if (skipBlock(text)) flush();
      else pending.push({line:part.line,start:part.start+cut,text});
    }
    flush();
    fence=null;
    i=end;
  }
  flush();
  // Reserve every ambiguous or unreferenced identifier. No inference by proximity.
  const issues=[], equal=new Map();
  for (const note of notes.values()) {
    const {label,defs:ds,refs}=note;
    const problem=(kind,items)=>issues.push({kind,label,lines:items.map(x=>x.line)});
    if (!ds.length) problem('missing',refs);
    if (!refs.length) problem('orphan',ds);
    note.conflict=ds.some(x=>x.body!==ds[0].body);
    if (note.conflict) problem('conflict',ds);
    if (ds.length && !ds[0].body.trim()) problem('empty',ds);
    note.safe=Boolean(ds.length && refs.length && !note.conflict && ds[0].body.trim());
    if (!note.safe) continue;
    const key=ds[0].body;
    if (!equal.has(key)) equal.set(key,[]);
    equal.get(key).push(note);
  }
  const groups=[];
  for (const [body,items] of equal) {
    const lines=items.flatMap(x=>x.defs.map(d=>d.line)).sort((a,b)=>a-b);
    if (lines.length<2) continue;
    items.sort((a,b)=>a.refs[0].start-b.refs[0].start);
    groups.push({id:'L'+lines[0],labels:items.map(x=>x.label),lines,body});
  }
  groups.sort((a,b)=>a.lines[0]-b.lines[0]);
  return {notes,defs,marks,report:{references:count,definitions:defs.length,groups,issues}};
}
function analyze(markdown) { return parse(markdown).report; }

function apply(markdown, options={}) {
  if (!options || typeof options!=='object' || Array.isArray(options) ||
      Object.keys(options).some(k=>!['merge','renumber'].includes(k))) fail('options');
  const {merge=[],renumber=false}=options;
  if (typeof renumber!=='boolean' || (merge!=='all' &&
    (!Array.isArray(merge) || merge.length>MAX_MARKS))) fail('options');
  const {notes,defs,marks,report}=parse(markdown);
  const selected=new Set(merge==='all' ? report.groups.map(g=>g.id) : merge);
  const leader=new Map(), discard=new Set();
  for (const group of report.groups) {
    if (!selected.delete(group.id)) continue;
    for (const label of group.labels) leader.set(label,group.labels[0]);
    for (const line of group.lines.slice(1)) discard.add(line);
  }
  if (selected.size) fail('selection');
  const reserved=new Set(), numbers=new Map();
  for (const n of notes.values()) if (!n.safe) reserved.add(n.label);
  let counter=1;
  const target=key=>leader.get(key) || key;
  for (const m of marks) {
    if (m.def || !renumber) continue;
    const key=target(m.label);
    if (reserved.has(key) || numbers.has(key)) continue;
    while (reserved.has(String(counter))) counter++;
    numbers.set(key,String(counter++));
  }
  const final=label=>numbers.get(target(label)) || target(label);
  const mapping=Array.from(notes.values(),n=>({
    from:n.label,to:final(n.label),referenceLines:n.refs.map(r=>r.line),
    definitionLines:n.defs.map(d=>d.line),removedLines:n.defs.filter(d=>discard.has(d.line)).map(d=>d.line),
    merged:leader.has(n.label),protected:!n.safe
  }));
  const edits=defs.filter(d=>discard.has(d.line)).map(d=>[d.begin,d.end,'']);
  for (const m of marks) {
    const to=final(m.label);
    if (to!==m.label) edits.push([m.start+2,m.start+2+m.label.length,to]);
  }
  edits.sort((a,b)=>a[0]-b[0]);
  let pos=0;
  const chunks=[];
  for (const [start,end,to] of edits) {
    if (start<pos) continue; // This mark was inside an entire discarded definition.
    chunks.push(markdown.slice(pos,start),to);
    pos=end;
  }
  chunks.push(markdown.slice(pos));
  return {markdown:chunks.join(''),mapping,removed:discard.size,issues:report.issues};
}
module.exports={analyze,apply,parse,LIMIT,MAX_LINES,MAX_MARKS};
