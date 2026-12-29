'use strict';

// The reader keeps token spans and original key order. Never parse a JSON number as a double.
const OrderSorrel = (() => {
  const limit = 262144;
  const quote = JSON.stringify;
  const lexical = (x,y) => x < y ? -1 : x > y ? 1 : 0;
  const escape = s => s.replaceAll('~','~0').replaceAll('/','~1');
  function fail(code,side='',at=0,rule=-1) {
    throw Object.assign(new Error(code),{code,side,at,rule});
  }

  function decimal(raw,side,at) {
    const [mantissa,exp='0'] = raw.split(/[eE]/);
    if (exp.length > 128) fail('exponent',side,at);
    const sign = mantissa.startsWith('-') ? '-' : '';
    const [whole,frac=''] = mantissa.slice(sign.length).split('.');
    const all = (whole+frac).replace(/^0+/,'');
    if (!all) return '0';
    let end=all.length;
    while (all[end-1]==='0') --end;
    const digits=all.slice(0,end);
    const point=BigInt(exp)+BigInt(all.length-frac.length);
    if (point > BigInt(end+16) || point < -6n) {
      return sign+digits[0]+(end>1?'.'+digits.slice(1):'')+'e'+(point-1n);
    }
    const n=Number(point);
    if (n<=0) return sign+'0.'+'0'.repeat(-n)+digits;
    if (n>=end) return sign+digits+'0'.repeat(n-end);
    return sign+digits.slice(0,n)+'.'+digits.slice(n);
  }

  function parse(text,side) {
    if (typeof text!=='string' || text.length>limit) fail('size',side);
    const string=/"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[\da-fA-F]{4}))*"/y;
    const number=/-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[Ee][+-]?\d+)?/y;
    const literal=/true|false|null/y;
    let pos=0,count=0,paths=0;
    const arrays=new Set();
    function bad(code='syntax') { fail(code,side,pos); }
    function space() { while (pos<text.length && /[ \t\r\n]/.test(text[pos])) pos++; }
    function read(re) {
      re.lastIndex=pos;
      const m=re.exec(text);
      if(!m) bad();
      pos=re.lastIndex;
      return m[0];
    }
    function value(pointer,depth) {
      if(depth>64 || ++count>12000 || (paths+=pointer.length)>1048576) bad('complexity');
      space();
      const start=pos, ch=text[pos];
      let type,canonical,children;
      if(ch==='{' || ch==='[') {
        const obj=ch==='{', close=obj?'}':']';
        type=obj?'object':'array';
        if(!obj) arrays.add(pointer);
        children=new Map();
        pos++;
        space();
        if(text[pos]!==close) {
          while(true) {
            let key=String(children.size);
            if(obj) {
              const keyStart=pos;
              key=JSON.parse(read(string));
              if(children.has(key)) fail('duplicate',side,keyStart);
              space();
              if(text[pos]!==':') bad();
              pos++;
            }
            const path=pointer+'/'+escape(key);
            children.set(key,value(path,depth+1));
            space();
            if(text[pos]===close) break;
            if(text[pos]!==',') bad();
            pos++;
            space();
          }
        }
        pos++;
      } else if(ch==='"') {
        type='string';
        canonical=quote(JSON.parse(read(string)));
      } else if(ch==='t'||ch==='f'||ch==='n') {
        canonical=read(literal);
        type=canonical==='null'?'null':'boolean';
      } else {
        type='number';
        canonical=decimal(read(number),side,start);
      }
      return {type,start,end:pos,pointer,children,canonical};
    }
    space();
    if(pos===text.length) bad('empty');
    const root=value('',0);
    space();
    if(pos!==text.length) bad();
    return {root,arrays};
  }

  function arrays(left,right) {
    const a=parse(left,'left'), b=parse(right,'right');
    return [...a.arrays].filter(p=>b.arrays.has(p)).sort(lexical);
  }
  function normalize(node,bag) {
    if(!node.children) return node.canonical;
    const items=[...node.children];
    if(node.type==='object'){
      items.sort(([x],[y])=>lexical(x,y));
      node.canonical='{'+items.map(([k,v])=>quote(k)+':'+normalize(v,bag)).join(',')+'}';
    } else {
      const values=items.map(([,v])=>normalize(v,bag));
      if(bag.has(node.pointer)) values.sort(lexical);
      node.canonical='['+values.join(',')+']';
    }
    return node.canonical;
  }
  function compare(left,right,unordered=[]) {
    const a=parse(left,'left'), b=parse(right,'right');
    if(!Array.isArray(unordered)||unordered.length>128) fail('rules');
    const bag=new Set();
    for(const [i,p] of unordered.entries()){
      if(typeof p!=='string'||p.length>4096||(p!==''&&!p.startsWith('/'))||/~(?![01])/.test(p))
        fail('pointer','',0,i);
      if(!a.arrays.has(p)||!b.arrays.has(p)) fail('target','',0,i);
      for(const q of bag) if(p===q||p.startsWith(q+'/')||q.startsWith(p+'/')) fail('overlap','',0,i);
      bag.add(p);
    }
    const normalized={left:normalize(a.root,bag),right:normalize(b.root,bag)};
    const differences=[],ignored=[];
    let budget=0;
    function record(list,kind,x,y,l,r) {
      const leftValue=l??(x?left.slice(x.start,x.end):null);
      const rightValue=r??(y?right.slice(y.start,y.end):null);
      budget+= (leftValue?.length||0)+(rightValue?.length||0);
      if(budget>2097152) fail('complexity');
      list.push({kind,pointer:x?.pointer??y.pointer,leftPointer:x?.pointer??null,rightPointer:y?.pointer??null,
        left:leftValue,right:rightValue,leftOffset:x?.start??null,rightOffset:y?.start??null});
    }

    // Match exact canonical values FIFO, cancelling one occurrence at a time.
    // Only an inversion of the shared subsequence is an ignored order change.
    function multiset(x,y){
      const queues=new Map(),pairs=[],extra=[],used=new Set();
      for(const [i,v] of y.children){
        if(!queues.has(v.canonical)) queues.set(v.canonical,{at:0,items:[]});
        queues.get(v.canonical).items.push([Number(i),v]);
      }
      let previous=-1,changed=false;
      for(const u of x.children.values()){
        const q=queues.get(u.canonical);
        if(!q || q.at===q.items.length) { extra.push(u); continue; }
        const [index,v]=q.items[q.at++];
        if(index<previous) changed=true;
        previous=index;
        used.add(v);
        pairs.push([u,v]);
      }
      if(changed) record(ignored,'order',x,y);
      for(const [u,v] of pairs) walk(u,v);
      for(const u of extra) walk(u,undefined);
      for(const v of y.children.values()) if(!used.has(v)) walk(undefined,v);
    }
    function walk(x,y) {
      if(!x||!y) return record(differences,x?'removed':'added',x,y);
      if(x.type!==y.type) return record(differences,'type',x,y);
      if(x.type==='object'){
        const xs=[...x.children.keys()], ys=[...y.children.keys()];
        const common=xs.filter(k=>y.children.has(k)),other=ys.filter(k=>x.children.has(k));
        if(common.some((k,i)=>k!==other[i])) record(ignored,'keys',x,y,quote(common),quote(other));
        const keys=[...new Set([...xs,...ys])].sort(lexical);
        for(const k of keys) walk(x.children.get(k),y.children.get(k));
      } else if(x.type==='array'){
        if(bag.has(x.pointer)) return multiset(x,y);
        for(let i=0;i<Math.max(x.children.size,y.children.size);i++)
          walk(x.children.get(String(i)),y.children.get(String(i)));
      } else if(x.canonical!==y.canonical) {
        record(differences,'value',x,y);
      } else if(x.type==='number' && left.slice(x.start,x.end)!==right.slice(y.start,y.end)) {
        record(ignored,'number',x,y);
      }
    }
    walk(a.root,b.root);
    return {equivalent:differences.length===0,rules:{objectKeys:'unordered',arrayDefault:'ordered',
      unordered:[...bag].sort(lexical),duplicates:'retain',numbers:'exact-decimal'},
      normalized,differences,ignored};
  }
  return {compare,arrays,limit};
})();
if(typeof module!=='undefined') module.exports=OrderSorrel;
