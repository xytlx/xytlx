'use strict';

// Shared by the offline page and stdio adapter. Never interpret configuration as code.
const Floret = (() => {
  const MAX = 262144;
  const identifier = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
  const quoted = /"(?:[^"\\\x00-\x1f]|\\(?:["\\/bfnrt]|u[\da-fA-F]{4}))*"/y;
  const number = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
  const quote = s => JSON.stringify(s).replace(/[\u2028\u2029\u202a-\u202e\u2066-\u2069]/g,
    c => '\\u'+c.charCodeAt(0).toString(16));
  const keyText = k => identifier.test(k) ? k : quote(k);
  const prop = k => identifier.test(k) ? '.'+k : '['+quote(k)+']';

  function fail(code, source='', index=0) {
    const lines = source.slice(0,index).split(/\r\n?|\n/);
    throw Object.assign(new Error(code), {code,index,line:lines.length,column:lines.at(-1).length+1});
  }
  // Canonical decimal significand and scale. Compare the token before any rounding.
  function decimal(s) {
    const [mantissa, exponent='0'] = s.toLowerCase().split('e');
    const [whole, fraction=''] = mantissa.split('.');
    const digits = (whole+fraction).replace(/^-/,'').replace(/^0+/,'');
    if (!digits) return '0';
    let end = digits.length;
    while (digits[end-1]==='0') end--;
    const significant = digits.slice(0,end);
    return significant+'e'+(Number(exponent)-fraction.length+digits.length-significant.length);
  }

  function parse(text) {
    if (typeof text !== 'string') fail('params');
    if (text.length>MAX) fail('limit');
    let i=0, nodes=0;
    const error = (code='syntax',at=i) => fail(code,text,at);
    function skip() { while (i<text.length && /[ \t\r\n]/.test(text[i])) i++; }
    function token(re) {
      re.lastIndex=i;
      const m=re.exec(text);
      if (!m) error();
      i=re.lastIndex;
      return m[0];
    }
    function read(depth) {
      skip();
      if (++nodes>10000) error('limit');
      const start=i, c=text[i];
      if (c==='[' || c==='{') {
        if (depth>=40) error('depth');
        const array=c==='[', close=array?']':'}', data=array?[]:Object.create(null);
        i++; skip();
        if (text[i]!==close) {
          while (true) {
            if (array) data.push(read(depth+1));
            else {
              const pos=i, k=JSON.parse(token(quoted));
              if (Object.hasOwn(data,k)) error('duplicate',pos);
              skip();
              if (text[i]!==':') error();
              i++;
              data[k]=read(depth+1);
            }
            skip();
            if (text[i]===close) break;
            if (text[i]!==',') error();
            i++; skip();
          }
        }
        i++;
        return data;
      }
      if (c==='"') return JSON.parse(token(quoted));
      for (const word of ['true','false','null']) {
        if (text.startsWith(word,i)) { i+=word.length; return JSON.parse(word); }
      }
      const raw=token(number), n=Number(raw);
      if (!Number.isFinite(n) || (Number.isInteger(n) && !Number.isSafeInteger(n)) ||
          decimal(raw)!==decimal(String(n))) error('precision',start);
      return n;
    }
    const result=read(0);
    skip();
    if (i!==text.length) error();
    return result;
  }

  const isRecord = v => v!==null && typeof v==='object' && !Array.isArray(v);
  function fields(objects) {
    const groups=new Map();
    for (const obj of objects) {
      for (const k of Object.keys(obj)) {
        if (!groups.has(k)) groups.set(k,[]);
        groups.get(k).push(obj[k]);
      }
    }
    return groups;
  }
  function select(root,path) {
    if (typeof path!=='string' || path[0]!=='$' || path.length>2048) fail('path');
    let items=[root], i=1;
    const segment=/\.([A-Za-z_$][A-Za-z0-9_$]*)|\[(\*|0|[1-9]\d*)\]/y;
    while (i<path.length) {
      let key, step;
      if (path.startsWith('["',i)) {
        quoted.lastIndex=i+1;
        const match=quoted.exec(path);
        if (!match || path[quoted.lastIndex]!==']') fail('path');
        key=JSON.parse(match[0]);
        i=quoted.lastIndex+1;
      } else {
        segment.lastIndex=i;
        const match=segment.exec(path);
        if (!match) fail('path');
        [,key,step]=match;
        i=segment.lastIndex;
      }
      if (step==='*') {
        const arrays=items.filter(Array.isArray);
        if (!arrays.length) fail('path');
        items=arrays.flat();
      } else {
        const k=key??step;
        items=items.filter(v=>(step===undefined?isRecord(v):Array.isArray(v)) && Object.hasOwn(v,k)).map(v=>v[k]);
        if (!items.length) fail('path');
      }
    }
    return items;
  }

  function listPaths(root) {
    const paths=[];
    function visit(items,path,label,depth,optional) {
      if (path.length>2048) return;
      const arrays=items.filter(Array.isArray), records=items.filter(isRecord);
      const group=arrays.length?'array':records.length?'object':'value';
      paths.push({path,label,depth,optional,group,count:items.length});
      if (arrays.length) visit(arrays.flat(),path+'[*]','[*]',depth+1,false);
      for (const [k,values] of fields(records))
        visit(values,path+prop(k),keyText(k),depth+1,values.length!==records.length);
    }
    visit([root],'$','$',0,false);
    return paths;
  }

  function describe(values,mode,broad,level=0) {
    const types=new Set(), objects=[], arrays=[];
    const indent='  '.repeat(level), child=indent+'  ';
    const nested=items=>describe(items,mode,broad,level+1);
    for (const v of values) {
      if (isRecord(v)) objects.push(v);
      else if (Array.isArray(v)) arrays.push(v);
      else types.add(v===null?'null':broad?typeof v:quote(v));
    }
    if (objects.length) {
      const lines=[];
      for (const [k,vs] of fields(objects)) {
        const opt=vs.length<objects.length?'?':'';
        lines.push(child+'readonly '+keyText(k)+opt+': '+nested(vs)+';');
      }
      // The empty object type {} also accepts non-null primitives.
      types.add(lines.length?'{\n'+lines.join('\n')+'\n'+indent+'}':'{ readonly [key: string]: never }');
    }
    if (arrays.length && mode==='array') {
      types.add('ReadonlyArray<'+describe(arrays.flat(),mode,broad,level)+'>');
    } else {
      for (const list of arrays) {
        const parts=list.map(v=>nested([v]));
        const flat=parts.join(', ');
        types.add('readonly ['+(flat.includes('\n') || flat.length>60 ?
          '\n'+child+parts.join(',\n'+child)+'\n'+indent : flat)+']');
      }
    }
    return [...types].join(' | ') || 'never';
  }

  function generate(options) {
    if (!isRecord(options) || Object.keys(options).some(k=>!['json','mode','name','path'].includes(k))) fail('params');
    const {json,mode='tuple',name='Config',path='$'}=options;
    if (mode!=='tuple' && mode!=='array') fail('params');
    if (typeof name!=='string' || !/^[A-Z][A-Za-z0-9_]{0,63}$/.test(name) ||
        ['ReadonlyArray','SelectedValue'].includes(name)) fail('name');
    const data=parse(json);
    const items=select(data,path);
    const root='export type '+name+' = '+describe([data],mode,false)+';';
    const broad='export type '+name+' = '+describe([data],mode,true)+';';
    const literal=describe(items,mode,false);
    const wide=describe(items,mode,true);
    return {root,broad,literal,wide,count:items.length,selected:'export type SelectedValue = '+literal+';'};
  }
  return {parse,generate,listPaths,select,MAX};
})();
if (typeof module!=='undefined') module.exports=Floret;
