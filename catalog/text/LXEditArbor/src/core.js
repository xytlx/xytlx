'use strict';

const Arbor = (() => {
  const opens = {'{++':'add','{--':'del','{~~':'sub','{>>':'note','{==':'mark'};
  const closes = {add:'++}',del:'--}',sub:'~~}',note:'<<}',mark:'==}'};

  function escaped(text, i) {
    let n = 0;
    while (text[--i] === '\\') n++;
    return n % 2 === 1;
  }

  // These ranges are never interpreted as revisions. An unmatched code
  // delimiter protects the remainder rather than exposing sample edits.
  function codeSpans(text) {
    const blocks = [];
    const lines = /[^\r\n]*(?:\r\n?|\n|$)/g;
    let fence, line;
    while ((line = lines.exec(text)) && line[0]) {
      const s = line[0].replace(/^\uFEFF/, '').replace(/[\r\n]+$/, '').replace(/^(?: {0,3}>[ \t]?)+/, '');
      const start = line.index, end = start + line[0].length;
      if (fence) {
        const m = /^\s*(`+|~+)\s*$/.exec(s);
        if (m && m[1][0] === fence.char && m[1].length >= fence.width) {
          blocks.push({start:fence.start, end});
          fence = null;
        }
      } else {
        const m = /^(?: {0,3}(?:[-*+]|\d+[.)])[ \t]+)? {0,3}(`{3,}|~{3,})/.exec(s);
        if (m) fence = {start, char:m[1][0], width:m[1].length};
        else if (/^(?: {4}| {0,3}\t)/.test(s)) blocks.push({start,end});
      }
    }
    if (fence) blocks.push({start:fence.start,end:text.length,issue:'openCode'});

    const spans = [];
    let pos = 0;
    for (const block of [...blocks,{start:text.length}]) {
      const body = text.slice(pos,block.start);
      const inline = /`+|<(code|pre)\b[^>]*>/gi;
      let m;
      while ((m = inline.exec(body))) {
        if (escaped(body,m.index)) continue;
        let end = -1;
        const tail = m[1] ? new RegExp('</'+m[1]+'\\s*>','ig') : /`+/g;
        tail.lastIndex = inline.lastIndex;
        let match;
        while ((match = tail.exec(body))) {
          if (m[1] || match[0] === m[0]) { end = tail.lastIndex; break; }
        }
        if (end < 0) {
          spans.push({start:pos+m.index,end:text.length,issue:'openCode'});
          return spans;
        }
        spans.push({start:pos+m.index,end:pos+end});
        inline.lastIndex = end;
      }
      if (block.end) spans.push(block);
      pos = block.end;
    }
    return spans;
  }

  function parse(raw, name) {
    const parts = [], items = [], warnings = [];
    const lines = [0];
    for (const m of raw.matchAll(/\r\n?|\n/g)) lines.push(m.index+m[0].length);
    let line = 1, cursor = 0;
    function emit(start,end,extra) {
      if (cursor < start) parts.push({raw:raw.slice(cursor,start)});
      while (line < lines.length && lines[line] <= start) line++;
      const p = {raw:raw.slice(start,end),line,start,...extra};
      parts.push(p);
      if (p.kind) { p.id=items.length; p.decision='pending'; items.push(p); }
      if (p.issue) { p.warning=warnings.length; warnings.push(p); }
      cursor=end;
    }

    // A single outer range owns every token inside it. An inner pair can
    // never be offered independently, even if the outer pair is broken.
    const stack = [];
    let start, kind, issue, split;
    const token = /\{(?:\+\+|--|~~|>>|==|[+~>=-])|(?:\+\+|--|~~|<<|==|[+~<=-])\}|~>/g;
    let offset=0;
    for (const span of [...codeSpans(raw),{start:raw.length}]) {
      const text=raw.slice(offset,span.start);
      for (const m of text.matchAll(token)) {
        const at = offset+m.index, key = m[0], open = opens[key], end=at+key.length;
        if (key[0]==='{') {
          if (!stack.length) {
            start=at; kind=open; split=-1;
            issue=escaped(raw,at)?'escaped':!open||raw[end]===key[1]?'syntax':'';
          } else issue='nested';
          stack.push(open);
        } else if (!stack.length) {
          emit(at,end,{issue:'stray'});
        } else if (key === '~>') {
          if (split >= 0 || kind !== 'sub' || escaped(raw,at)) issue ||= 'syntax';
          split=at;
        } else {
          if (closes[stack.pop()] !== key || escaped(raw,at) || raw[at-1]===key[0]) issue ||= 'syntax';
          if (stack.length) continue;
          const content=raw.slice(start+3,at);
          if (!content || (kind==='sub' && (split<=start+3 || split+2>=at))) issue ||= 'syntax';
          let before=content, after=content;
          if (kind==='add' || kind==='note') before='';
          if (kind==='del' || kind==='note') after='';
          if (kind==='sub' && !issue) {
            before=raw.slice(start+3,split); after=raw.slice(split+2,at);
          }
          emit(start,end,issue?{issue}:{kind,before,after});
        }
      }
      if (span.end) {
        if (stack.length) issue ||= 'mixedCode';
        else emit(span.start,span.end,span.issue?{issue:span.issue}:{code:true});
        offset=span.end;
      }
    }
    if (stack.length) emit(start,raw.length,{issue:issue||'unfinished'});
    if (cursor<raw.length) parts.push({raw:raw.slice(cursor)});
    return {raw,name,parts,items,warnings,index:0,past:[],future:[]};
  }

  const pending = d => d.items.reduce((n,p)=>n+Number(p.decision==='pending'),0);
  const result = p => !p.kind ? p.raw : p.decision==='accept' ? p.after : p.before;
  const preview = d => d.parts.map(result).join('');
  function clean(d) {
    if (pending(d)) throw Error('pending');
    return preview(d);
  }
  function decide(d,i,value) {
    const p=d.items[i];
    if (!p || !['accept','reject'].includes(value) || p.decision===value) return;
    d.past.push({i,from:p.decision,to:value});
    d.future.length=0;
    p.decision=value;
  }
  function move(d,from,to,field) {
    const op=d[from].pop();
    if (!op) return;
    d.index=op.i;
    d.items[op.i].decision=op[field];
    d[to].push(op);
  }
  const undo=d=>move(d,'past','future','from');
  const redo=d=>move(d,'future','past','to');
  function record(d) {
    return {
      format:'LXEditArbor/1',file:d.name,
      changes:d.items.map(({line,kind,raw,before,after,decision},i)=>
        ({number:i+1,line,kind,raw,before,after,decision})),
      warnings:d.warnings.map(({line,issue,raw})=>({line,issue,raw}))
    };
  }

  function entries(docs, logOnly=false) {
    const names=new Set();
    return docs.flatMap(d=>{
      const name=d.name.split(/[\\/]/).pop().normalize('NFC');
      const ext=(name.match(/\.(?:txt|md|markdown|mdown|mkd|text)$/i)||['.txt'])[0];
      let stem=Array.from(name.replace(/\.[^.]*$/,'').replace(/[<>:"|?*\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,'_'))
        .slice(0,54).join('').replace(/^[. ]+|[. ]+$/g,'') || 'draft';
      if (/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(stem)) stem='_'+stem;
      let key=stem, i=1;
      while (names.has(key.toLowerCase())) key=stem+'-'+(++i);
      names.add(key.toLowerCase());
      const log={name:key+'.review.json',text:JSON.stringify(record(d),null,2)+'\n'};
      return logOnly ? [log] : [{name:key+'.clean'+ext,text:clean(d)},log];
    });
  }

  // Classic ZIP, stored entries, UTF-8 filenames, fixed 1980-01-01 date.
  const crcTable=Uint32Array.from({length:256},(_,n)=>{
    for(let bit=0;bit<8;bit++) n=(n>>>1)^((n&1)?0xedb88320:0);
    return n;
  });
  function zip(files) {
    const enc=new TextEncoder();
    const parts=[], central=[];
    let offset=0, directory=0;
    for (const file of files) {
      const name=enc.encode(file.name), data=enc.encode(file.text);
      let crc=0xffffffff;
      for(const b of data) crc=crcTable[(crc^b)&255]^(crc>>>8);
      const local=new Uint8Array(30), h=new DataView(local.buffer);
      h.setUint32(0,0x04034b50,true);
      h.setUint16(4,20,true); h.setUint16(6,0x800,true); h.setUint16(12,33,true);
      h.setUint32(14,crc^0xffffffff,true);
      h.setUint32(18,data.length,true); h.setUint32(22,data.length,true);
      h.setUint16(26,name.length,true);
      const item=new Uint8Array(46), view=new DataView(item.buffer);
      view.setUint32(0,0x02014b50,true); view.setUint16(4,20,true);
      item.set(local.subarray(4),6); view.setUint32(42,offset,true);
      central.push(item,name); directory+=46+name.length;
      parts.push(local,name,data); offset+=30+name.length+data.length;
    }
    const bytes=new Uint8Array(offset+directory+22);
    let n=0;
    for(const part of parts.concat(central)) { bytes.set(part,n); n+=part.length; }
    const end=new DataView(bytes.buffer,n);
    end.setUint32(0,0x06054b50,true);
    end.setUint16(8,files.length,true); end.setUint16(10,files.length,true);
    end.setUint32(12,directory,true); end.setUint32(16,offset,true);
    return bytes;
  }
  return {parse,decide,undo,redo,pending,preview,result,clean,entries,record,zip};
})();
if (typeof module !== 'undefined') module.exports=Arbor;
