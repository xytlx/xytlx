'use strict';
function jpeg(entries=[], le=true, base=Buffer.from([255,216,255,217])) {
  const start=14+12*entries.length;
  const chunks=[], header=Buffer.alloc(start), v=new DataView(header.buffer,header.byteOffset);
  header.write(le?'II':'MM');
  v.setUint16(2,42,le); v.setUint32(4,8,le); v.setUint16(8,entries.length,le);
  let tail=start;
  entries.forEach(([tag,str,options={}],i)=>{
    let n=10+i*12;
    const data=Buffer.isBuffer(str)?str:Buffer.from(str+'\0',tag===0x9c9c?'utf16le':'utf8');
    v.setUint16(n,tag,le); v.setUint16(n+2,options.type??(tag===0x9c9c?1:2),le);
    v.setUint32(n+4,options.count??data.length,le);
    if(data.length<=4) data.copy(header,n+8);
    else {v.setUint32(n+8,options.offset??tail,le); chunks.push(data);tail+=data.length}
  });
  const prefix=Buffer.from([255,216,255,225,0,0,69,120,105,102,0,0]);
  prefix.writeUInt16BE(tail+8,4);
  return Buffer.concat([prefix,header,...chunks,base.subarray(2)]);
}
module.exports={jpeg};
