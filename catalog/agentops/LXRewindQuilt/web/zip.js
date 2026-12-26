'use strict';
// Stored (uncompressed) entries. All names come from the validated recovery map.
function recoveryZip(files){
  const crcTable=Uint32Array.from({length:256},(_,i)=>{
    for(let k=0;k<8;k++) i=(i>>>1)^((i&1)?0xedb88320:0);
    return i>>>0;
  });
  const local=[], directory=[];
  let offset=0, central=0;
  for(const [path,data] of files){
    const name=new TextEncoder().encode(path);
    let crc=-1;
    for(const byte of data)crc=(crc>>>8)^crcTable[(crc^byte)&255];
    const common=new Uint8Array(26);
    const h=new DataView(common.buffer);
    h.setUint16(0,20,true);h.setUint16(2,0x800,true);
    h.setUint16(8,33,true); // fixed DOS date 1980-01-01
    h.setUint32(10,~crc,true);
    h.setUint32(14,data.length,true);h.setUint32(18,data.length,true);
    h.setUint16(22,name.length,true);
    const header=new Uint8Array(30);
    new DataView(header.buffer).setUint32(0,0x04034b50,true);
    header.set(common,4);
    local.push(header,name,data);
    const cd=new Uint8Array(46), view=new DataView(cd.buffer);
    view.setUint32(0,0x02014b50,true);view.setUint16(4,20,true);
    cd.set(common,6);view.setUint32(42,offset,true);
    directory.push(cd,name);
    offset+=30+name.length+data.length;central+=46+name.length;
  }
  const end=new Uint8Array(22), view=new DataView(end.buffer);
  view.setUint32(0,0x06054b50,true);
  view.setUint16(8,files.size,true);view.setUint16(10,files.size,true);
  view.setUint32(12,central,true);view.setUint32(16,offset,true);
  const out=new Uint8Array(offset+central+22);
  let i=0;
  for(const chunk of [...local,...directory,end]){out.set(chunk,i);i+=chunk.length}
  return out;
}
if(typeof module==='object')module.exports=recoveryZip;
