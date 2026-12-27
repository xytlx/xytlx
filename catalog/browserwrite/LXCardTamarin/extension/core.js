'use strict';
const Card = (() => {
  const maxHeader=2*1024*1024;
  function descriptions(data) {
    const v=new DataView(data.buffer,data.byteOffset,data.byteLength);
    const mark=v.getUint16(0);
    if(mark!==0x4949 && mark!==0x4d4d) return [];
    const le=mark===0x4949, short=p=>v.getUint16(p,le), long=p=>v.getUint32(p,le);
    if(short(2)!==42) return [];
    const ifd=long(4);
    if(ifd<8 || ifd+2>data.length) return [];
    const count=short(ifd), floor=ifd+2+count*12+4;
    if(count>512 || floor>data.length) return [];
    const results=new Map();
    for(let i=0;i<count;i++) {
      const p=ifd+2+i*12, id=short(p);
      if(id!==270 && id!==0x9c9c) continue; // Never dereference another tag.
      const xp=id===0x9c9c;
      if(results.has(id) || short(p+2)!==(xp?1:2)) continue;
      const size=long(p+4);
      if(size<2 || size>8192 || (xp && size%2)) continue;
      const begin=size<=4?p+8:long(p+8);
      if((size>4 && begin<floor) || begin+size>data.length) continue;
      const bytes=data.subarray(begin,begin+size);
      if(bytes[size-1] || (xp && bytes[size-2])) continue;
      let text;
      try {
        text=new TextDecoder(xp?'utf-16le':'utf-8',{fatal:true}).decode(bytes).replace(/\0+$/,'');
      } catch {continue}
      if(!text.trim() || text.length>4096 || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/u.test(text)) continue;
      results.set(id,{tag:xp?'XPComment':'ImageDescription',text});
    }
    return [...results.values()];
  }
  function inspect(bytes) {
    const bad=()=>{throw Error('jpeg')};
    if(bytes[0]!==255 || bytes[1]!==216) bad();
    let p=2, found=false, sources=[], width=0,height=0;
    const spans=[[0,2]];
    for(let n=0;n<512 && p<Math.min(bytes.length,maxHeader);n++){
      const start=p;
      if(bytes[p++]!==255) bad();
      while(p<maxHeader && bytes[p]===255) p++;
      const m=bytes[p++];
      if(m===217 || m===218) {
        spans.push([start]);
        return {sources,spans,width,height};
      }
      if(!m || m===216 || p+2>bytes.length) bad();
      const length=bytes[p]*256+bytes[p+1], end=p+length;
      if(length<2 || end>Math.min(bytes.length,maxHeader)) bad();
      const body=p+2;
      if(m===225 && !found && length>=16 &&
        [69,120,105,102,0,0].every((b,i)=>bytes[body+i]===b)) {
        found=true;
        sources=descriptions(bytes.subarray(body+6,end));
      }
      if([192,193,194].includes(m) && length>=8) {
        height=bytes[body+1]*256+bytes[body+2];
        width=bytes[body+3]*256+bytes[body+4];
        if(!width || !height || width*height>64000000) bad();
      }
      // Discard APP and COM segments before decoding the preview.
      if(!(m>=224 && m<=239) && m!==254) spans.push([start,end]);
      p=end;
    }
    bad();
  }
  function pairs(items){
    return items.filter(i=>i.approved && i.draft.trim()).map(i=>({file:i.name,alt:i.draft}));
  }
  return {inspect,pairs,maxHeader};
})();
if(typeof module!=='undefined') module.exports=Card;
