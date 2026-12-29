// Stored ZIP entries preserve validated bytes. Entry names are generated ASCII only.
function archive(items) {
  const files=[], directory=[], encoder=new TextEncoder();
  let offset=0, total=0;
  for (const [file,bytes] of items) {
    const name=encoder.encode(file), crc=Dunlin.crc32(bytes);
    for (const central of [false,true]) {
      const h=new Uint8Array(central?46:30), v=new DataView(h.buffer);
      const word=(p,x)=>v.setUint16(p,x,true), dword=(p,x)=>v.setUint32(p,x,true);
      dword(0,central?0x02014b50:0x04034b50);
      const a=central?2:0;
      if (central) { word(4,20); dword(42,offset); }
      word(a+4,20); word(a+12,33);
      dword(a+14,crc); dword(a+18,bytes.length); dword(a+22,bytes.length);
      word(a+26,name.length);
      if (central) { directory.push(h,name); total+=h.length+name.length; }
      else files.push(h,name,bytes);
    }
    offset+=30+name.length+bytes.length;
  }
  const e=new DataView(new ArrayBuffer(22));
  e.setUint32(0,0x06054b50,true);
  e.setUint16(8,items.length,true); e.setUint16(10,items.length,true);
  e.setUint32(12,total,true); e.setUint32(16,offset,true);
  return new Blob([...files,...directory,e],{type:'application/zip'});
}
