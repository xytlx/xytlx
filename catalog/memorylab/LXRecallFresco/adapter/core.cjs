'use strict';
// Shared by the single-file reader and the stdio server. No filesystem access.
const Recall = (() => {
  const maxBytes = 4194304;
  const encode = s => new TextEncoder().encode(s);
  const bytes = s => encode(s).length;
  function check(ok, code='invalid') {
    if (!ok) throw new Error(code);
  }
  const validString = (s, max) => typeof s === 'string' && s.length <= max &&
    !!s.trim() && !/[\0\uD800-\uDFFF]/u.test(s);
  const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const exact = (x,keys) => object(x) && Object.keys(x).length === keys.length &&
    keys.every(k => Object.hasOwn(x,k));
  const integer = (n,lo,hi) => Number.isSafeInteger(n) && n>=lo && n<=hi;
  function readText(s, format) {
    check(typeof s==='string' && bytes(s)<=maxBytes,'size');
    if(format!=='text') {
      let rows;
      try {
        if(format==='jsonl') rows=s.split(/\r?\n/).filter(x=>x.trim()).map(x=>JSON.parse(x));
        else {
          const json=JSON.parse(s);
          rows=Array.isArray(json) ? json : json?.messages;
        }
      } catch { throw new Error('chat'); }
      check(['json','jsonl'].includes(format) && Array.isArray(rows) && rows.length>0,'chat');
      s=rows.map(row=>{
        const msg=row?.message ?? row;
        check(validString(msg?.role,80) && !/[\r\n]/.test(msg.role),'chat');
        let body=msg.content;
        if(Array.isArray(body)) body=body.map(block=>{
          check(block?.type==='text' && typeof block.text==='string','chat');
          return block.text;
        }).join('\n');
        check(validString(body,300000),'chat');
        return msg.role+': '+body;
      }).join('\n\n');
    }
    check(s.length<=300000,'size');
    check(validString(s,300000),'source');
    return s;
  }
  function validate(source,notes) {
    readText(source,'text');
    check(Array.isArray(notes) && notes.length<=200,'limit');
    const seen=new Set();
    for(const note of notes) {
      check(exact(note,['id','text','refs']) && typeof note.id==='string' &&
        /^n[1-9]\d{0,8}$/.test(note.id) && !seen.has(note.id) && validString(note.text,500));
      seen.add(note.id);
      check(Array.isArray(note.refs) && integer(note.refs.length,1,12),'limit');
      const ranges=new Set();
      for(const ref of note.refs) {
        check(exact(ref,['start','end','quote']));
        const {start,end,quote}=ref;
        check(integer(start,0,source.length-1) && integer(end,start+1,source.length) &&
          validString(quote,4096) && source.slice(start,end)===quote,'mismatch');
        const key=start+':'+end;
        check(!ranges.has(key),'duplicate');
        ranges.add(key);
      }
    }
    check(bytes(JSON.stringify({source,notes}))+150<=maxBytes,'size');
  }
  // Include positions in the fingerprint, even if another occurrence has identical text.
  async function seal(source,notes) {
    validate(source,notes);
    const format='LXRecallFresco/1';
    const values=notes.map(n=>[n.id,n.text,n.refs.map(r=>[r.start,r.end,r.quote])]);
    const hash=await globalThis.crypto.subtle.digest('SHA-256',encode(JSON.stringify([format,source,values])));
    const digest=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
    return {format,source,notes,digest};
  }
  async function verify(a) {
    check(exact(a,['format','source','notes','digest']) && a.format==='LXRecallFresco/1','archive');
    const clean=await seal(a.source,a.notes);
    check(clean.digest===a.digest,'mismatch');
    return clean;
  }
  const share=a=>a.notes.map(n=>n.text).join('\n\n');
  function list(a) {
    return {sourceBytes:bytes(a.source),summaryBytes:bytes(share(a)),
      notes:a.notes.map(n=>({id:n.id,text:n.text,passages:n.refs.length}))};
  }
  function recall(a,id,passage,context=0) {
    const note=a.notes.find(n=>n.id===id);
    check(note,'missing');
    check(integer(context,0,500) && (passage===undefined || integer(passage,1,note.refs.length)),'bounds');
    const {source}=a;
    const passages=[];
    note.refs.forEach(({start,end,quote},i)=>{
      if(passage!==undefined && passage!==i+1) return;
      let l=Math.max(0,start-context), r=Math.min(source.length,end+context);
      // Shrink context at a split surrogate rather than returning broken Unicode.
      if(/[\uDC00-\uDFFF]/.test(source.charAt(l))) ++l;
      if(/[\uDC00-\uDFFF]/.test(source.charAt(r))) --r;
      passages.push({passage:i+1,start,end,quote,before:source.slice(l,start),after:source.slice(end,r)});
    });
    return {id,text:note.text,passages};
  }
  return {readText,validate,seal,verify,list,share,recall,bytes,maxBytes};
})();
if (typeof module !== 'undefined') module.exports = Recall;
