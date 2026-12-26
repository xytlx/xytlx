// Uncompressed ZIP. Only application-defined ASCII names are written.
function zip(files) {
  const names=Object.keys(files);
  if(names.length>65535) Batch.fail('limit');
  const table=Array.from({length:256},(_,n)=>{
    for(let i=0;i<8;i++) n=(n>>>1)^((n&1)?0xedb88320:0);
    return n;
  });
  const chunks=[],directory=[],encoder=new TextEncoder();
  let cursor=0,dirSize=0;
  for(const name of names) {
    const data=encoder.encode(files[name]),key=encoder.encode(name);
    let crc=0xffffffff;
    for(const byte of data) crc=(crc>>>8)^table[(crc^byte)&255];
    const local=new Uint8Array(30+key.length),v=new DataView(local.buffer);
    v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(12,33,true);
    v.setUint32(14,~crc,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);
    v.setUint16(26,key.length,true);local.set(key,30);
    const central=new Uint8Array(46+key.length),c=new DataView(central.buffer);
    c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);central.set(local.subarray(4,30),6);
    c.setUint32(42,cursor,true);central.set(key,46);
    chunks.push(local,data);directory.push(central);
    dirSize+=central.length;cursor+=local.length+data.length;
    if(cursor+dirSize>0xffffffff) Batch.fail('limit');
  }
  const tail=new Uint8Array(22),v=new DataView(tail.buffer);
  v.setUint32(0,0x06054b50,true);v.setUint16(8,names.length,true);v.setUint16(10,names.length,true);
  v.setUint32(12,dirSize,true);v.setUint32(16,cursor,true);
  return new Blob([...chunks,...directory,tail],{type:'application/zip'});
}
