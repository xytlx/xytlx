'use strict';
// The same module runs in the single-page tool and in Node. No I/O.
const Linen = (() => {
  const maxText = 50000;
  const marker = /\[(?:NAME|EMAIL|PHONE|HOME)_\d+\]/g;
  function check(ok, code='invalid') {
    if (!ok) throw new Error(code);
  }
  function valid(text) {
    check(typeof text === 'string' && text.length <= maxText && !text.includes('\0'));
    check(text.trim(), 'empty');
  }
  function scan(input, start={}) {
    check(input && typeof input === 'object' && !Array.isArray(input));
    check(Object.keys(input).every(k => k === 'text' || k === 'terms'));
    const {text,terms=[]} = input;
    valid(text);
    check(Array.isArray(terms) && terms.length <= 100, 'terms');
    const spans=[];
    function add(at, value, type) {
      check(spans.length < 12000, 'many');
      spans.push({at,end:at+value.length,type});
    }
    const email = /(?<![a-z0-9.!#$%&'*+/=?^_\x60{|}~-])[a-z0-9.!#$%&'*+/=?^_\x60{|}~-]{1,64}@[a-z0-9-]{1,63}(?:\.[a-z0-9-]{1,63})*\.[a-z]{2,63}(?![a-z0-9-])/gi;
    for(const m of text.matchAll(email)) add(m.index,m[0],'email');
    // Mask the home prefix, leaving relative filenames available for review.
    // Quotes or a line containing only a path make a spaced final component clear.
    const spaced = /(?:(?<=["'“‘])|^[ \t]*(?=[a-z]:))([a-z]:[\\/]users[\\/]|\/(?:users|home)\/)([^\r\n\\/"'“”‘’<>|:;,!?，。：；！？、()[\]{}]{1,255})(?=["'”’]|$)/gim;
    for(const m of text.matchAll(spaced)) {
      const value=(m[1]+m[2]).trimEnd().replace(/\.+$/,'');
      if(value.length>m[1].length) add(m.index+m[0].length-m[1].length-m[2].length,value,'home');
    }
    const home = /(?:[a-z]:[\\/]users[\\/]|\/(?:users|home)\/)(?:[^\s\\/"'“”‘’<>|:;,!?，。：；！？、()[\]{}]{1,128}(?: [^\s\\/"'“”‘’<>|:;,!?，。：；！？、()[\]{}]{1,64}){1,4}(?=[\\/])|[^\s\\/"'“”‘’<>|:;,!?，。：；！？、()[\]{}]+)/gi;
    for(const m of text.matchAll(home)) add(m.index,m[0].replace(/\.+$/,''),'home');
    const phones=/(?<![\d+])(?:\+\d{1,3}[-. ]?)?(?:\(\d{2,5}\)[- .]?|\d{2,5}[- .])?\d{2,5}[- .]?\d{3,8}(?:[- .]\d{2,4})?(?!\d)/g;
    for(const m of text.matchAll(phones)) {
      const n=m[0].replace(/\D/g,'').length;
      if(n>=7 && n<=15 && !/^\d{4}[-. ]\d{1,2}[-. ]\d{1,2}$/.test(m[0])) add(m.index,m[0],'phone');
    }
    for(const term of new Set(terms)) {
      check(typeof term==='string' && term.trim() && term.length<=120 && !/[\r\n\0]/.test(term),'terms');
      let at=-1;
      while((at=text.indexOf(term,at+1))!==-1) add(at,term,'name');
    }
    // The union of intersecting spans is safer than dropping a shorter match.
    spans.sort((a,b)=>a.at-b.at || b.end-a.end);
    const items=[];
    for(const s of spans) {
      const prev=items.at(-1);
      if(prev && prev.end>s.at) {
        prev.end=Math.max(prev.end,s.end);
        if(prev.type==='name') prev.type=s.type;
      } else items.push(s);
    }
    check(items.length<=1000,'many');
    const taken=new Set(text.match(marker));
    const next={name:1,email:1,phone:1,home:1,...start};
    const known=new Map();
    for(const s of items) {
      s.value=text.slice(s.at,s.end);
      if(!known.has(s.value)) {
        let tag;
        do {
          tag='['+s.type.toUpperCase()+'_'+String(next[s.type]++).padStart(2,'0')+']';
        } while(taken.has(tag));
        known.set(s.value,tag);
      }
      s.alias=known.get(s.value);
    }
    return {text,items,next};
  }
  function render(draft, keep=new Set()) {
    const counts={name:0,email:0,phone:0,home:0};
    let index=0, text='';
    draft.items.forEach((s,i)=>{
      text+=draft.text.slice(index,s.at)+(keep.has(i)?s.value:s.alias);
      if(!keep.has(i)) counts[s.type]++;
      index=s.end;
    });
    return {text:text+draft.text.slice(index),counts};
  }
  function restore(draft, reply, keep=new Set()) {
    valid(reply);
    const active=new Map();
    draft.items.forEach((s,i)=>{if(!keep.has(i)) active.set(s.alias,s.value);});
    let size=reply.length;
    return reply.replace(marker,tag=>{
      const original=active.get(tag) ?? tag;
      size+=original.length-tag.length;
      check(size<=200000,'many');
      return original;
    });
  }
  return {scan,render,restore,mask:input=>render(scan(input))};
})();
if(typeof module!=='undefined') module.exports=Linen;
