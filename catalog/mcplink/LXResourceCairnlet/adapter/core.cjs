'use strict';
// Shared by the offline editor and the stdio adapter. URIs never become paths.
const Cairn = (() => {
  const mimes = ['text/plain','text/markdown','application/json','text/csv',
    'text/tab-separated-values','application/yaml','application/xml','text/x-log'];
  const maxFile = 262144, maxPack = 8388608, maxCount = 1024, maxRange = 8192;
  const bytes = s => new TextEncoder().encode(s).length;
  const object = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const only = (x, keys) => object(x) && Object.keys(x).every(k=>keys.includes(k));
  function check(ok, code, index) {
    if (!ok) throw Object.assign(new Error(code), {index});
  }
  function decode(buf) {
    try { return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(buf); }
    catch { throw new Error('text'); }
  }
  function uriFor(name, i) {
    check(typeof name === 'string' && name.trim() === name && name && [...name].length <= 120 &&
      !/^(?:\.|\.\.)$|[\/\\:\p{Cc}\p{Cs}\p{Cf}]/u.test(name),'name',i);
    return 'cairn://catalog/' + encodeURIComponent(name.normalize('NFC'))
      .replace(/[!'()*]/g, c=>'%' + c.charCodeAt(0).toString(16).toUpperCase());
  }
  function validate(r,i) {
    check(only(r,['name','mimeType','text']),'schema',i);
    const uri = uriFor(r.name,i);
    check(mimes.includes(r.mimeType),'mime',i);
    check(typeof r.text === 'string' && !/[\x00-\x08\x0b\x0e-\x1f\p{Cs}]/u.test(r.text),'text',i);
    const size=bytes(r.text);
    check(size <= maxFile,'large',i);
    return {uri,name:r.name,mimeType:r.mimeType,size};
  }
  function create(pack) {
    check(only(pack,['version','resources']) && pack.version === 1 && Array.isArray(pack.resources),'schema');
    const rows = pack.resources;
    check(rows.length && rows.length <= maxCount,'count');
    const byUri=new Map(), seen=new Map(), repeats=new Set();
    let total=0;
    const metadata=rows.map((r,i)=>{
      const meta=validate(r,i);
      check(!byUri.has(meta.uri),'duplicate',i);
      total+=meta.size;
      check(total<=maxPack,'large',i);
      byUri.set(meta.uri,{uri:meta.uri,mimeType:meta.mimeType,text:r.text});
      if(seen.has(r.text)) repeats.add(seen.get(r.text)).add(i);
      else seen.set(r.text,i);
      return Object.freeze(meta);
    });
    check(bytes(JSON.stringify(pack))<=maxPack,'large');
    const offsets=new Map(), tokens=new Map();
    for (let i=32;i<rows.length;i+=32) {
      const token=Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)),
        n=>n.toString(16).padStart(2,'0')).join('');
      offsets.set(token,i);
      tokens.set(i,token);
    }
    function list(params={}) {
      check(only(params,['cursor']),'params');
      const start='cursor' in params ? offsets.get(params.cursor) : 0;
      check(start!==undefined,'cursor');
      const out={resources:metadata.slice(start,start+32)};
      if(tokens.has(start+32)) out.nextCursor=tokens.get(start+32);
      return out;
    }
    function read(params) {
      check(only(params,['uri','offset','limit']) && typeof params.uri === 'string','params');
      const item=byUri.get(params.uri);
      check(item,'unknown');
      if (!('offset' in params || 'limit' in params)) return {contents:[{...item}]};
      const {offset=0,limit=maxRange}=params;
      const points=Array.from(item.text);
      check(Number.isSafeInteger(offset) && offset>=0 && offset<=points.length &&
        Number.isInteger(limit) && limit>=1 && limit<=maxRange,'range');
      return {contents:[{...item,text:points.slice(offset,offset+limit).join('')}]};
    }
    return {list,read,duplicates:[...repeats]};
  }
  return {create,validate,uriFor,decode,bytes,only,object,mimes,maxFile,maxPack,maxCount,maxRange};
})();
if (typeof module !== 'undefined') module.exports=Cairn;
