'use strict';
const Ingot = (() => {
  const limits = {count:12, file:8*1024**2, total:32*1024**2, encoded:64*1024**2};
  const encoder = new TextEncoder();
  const reject = code => { throw new Error(code); };
  const key = name => name.normalize('NFC').toUpperCase().normalize('NFC');
  const allowed = /^[\p{L}\p{N}\p{M}._ -]+$/u;
  function directory(path) {
    const parts = path.split('/');
    if (!path || path.length>80 || encoder.encode(path).length>160 || parts.length>6 ||
        parts.some(p=>!allowed.test(p) || !/^[\p{L}\p{N}_-]/u.test(p) || /[ .]$/.test(p)
          || /^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³]) *(?:\.|$)/i.test(p)
          || /^links\.md$/i.test(p) || encoder.encode(p).length>120)) reject('folder');
    return path;
  }
  function plan({title, date, start, folder, used}, captions) {
    if (captions.length>limits.count) reject('limit');
    const stem = title.normalize('NFC').replace(/[^\p{L}\p{M}\p{N}_-]+/gu,'-').replace(/^-+|-+$/g,'');
    if (!/[\p{L}\p{N}]/u.test(stem) || title.length>60 || encoder.encode(stem).length>180) reject('title');
    if (!/^[1-9]\d{3}-\d\d-\d\d$/.test(date) || !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0,10)!==date) reject('date');
    if (!/^\d{1,4}$/.test(start) || Number(start)<1) reject('start');
    directory(folder);
    if (used.length>16000) reject('used');
    const taken = new Set(used.split(/\r?\n/).map(s=>key(s.trim().split(/[\\/]/).pop())));
    const skipped=[];
    let next = Number(start);
    const rows=captions.map(caption=>{
      if (caption.length>120 || /[\p{Cc}\p{Zl}\p{Zp}\u202a-\u202e\u2066-\u2069]/u.test(caption)) reject('caption');
      let name, number;
      do {
        if (next>9999) reject('start');
        number=String(next++).padStart(3,'0');
        name=stem+'-'+date+'-'+number+'.png';
        if (!taken.has(key(name))) break;
        skipped.push(name);
      } while (true);
      const alt=caption.trim() || stem+' '+number;
      const path=folder+'/'+name;
      const link='!['+alt.replace(/[!-/:-@[-\x60{-~]/g,'\\$&')+']('+path.replaceAll(' ','%20')+')';
      return {name,number,path,link,alt};
    });
    return {rows, skipped, stem, markdown:rows.map(r=>r.link).join('\n\n')};
  }

  // Validate the declared format and bound raster dimensions before native decoding.
  function inspect(bytes, name, mime) {
    if (bytes.length<24 || bytes.length>limits.file) reject('image');
    const data = new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
    const u32 = i=>data.getUint32(i);
    const u16 = i=>data.getUint16(i);
    let width=0,height=0;
    if (u32(0)===0x89504e47 && u32(4)===0x0d0a1a0a) {
      if (!/\.png$/i.test(name) || (mime && mime!=='image/png') || u32(8)!==13 || u32(12)!==0x49484452) reject('image');
      width=u32(16);
      height=u32(20);
      let done=false;
      for(let i=8;i+12<=bytes.length;){
        const len=u32(i), type=u32(i+4);
        if (type===0x6163544c || (i!==8 && type===0x49484452) || i+len+12>bytes.length ||
            crc(bytes.subarray(i+4,i+8+len))!==u32(i+len+8)) reject('image');
        i+=len+12;
        if(type===0x49454e44){ done=i===bytes.length && !len; break; }
      }
      if(!done) reject('image');
    } else if (u16(0)===0xffd8) {
      if (!/\.jpe?g$/i.test(name) || (mime && mime!=='image/jpeg') || u16(bytes.length-2)!==0xffd9) reject('image');
      let i=2;
      while(i+4<=bytes.length){
        if(bytes[i++]!==255) reject('image');
        while(bytes[i]===255) i++;
        const marker=bytes[i++];
        if(i+2>bytes.length) reject('image');
        const len=u16(i);
        if(len<2 || i+len>bytes.length) reject('image');
        if([192,193,194].includes(marker)){
          if(len<8 || width) reject('image');
          height=u16(i+3);
          width=u16(i+5);
        }
        if(marker===218) break;
        i+=len;
      }
    } else reject('image');
    if(!width || !height || width>8192 || height>8192 || width*height>16000000) reject('image');
    return {width,height};
  }

  // ZIP32 store mode. No compression or platform-specific extra fields.
  const table=Uint32Array.from({length:256},(_,i)=>{
    for(let n=0;n<8;n++) i=(i>>>1)^((i&1)?0xedb88320:0);
    return i;
  });
  function crc(data) {
    let c=0xffffffff;
    for(let i=0;i<data.length;i++) c=(c>>>8)^table[(c^data[i])&255];
    return (c^0xffffffff)>>>0;
  }
  function zip(entries) {
    const parts=[], central=[];
    let size=0, indexSize=0;
    const word = (view,i,n)=>view.setUint16(i,n,true);
    const dword = (view,i,n)=>view.setUint32(i,n,true);
    for(const [path,data] of entries) {
      if(path!=='links.md'){
        const cut=path.lastIndexOf('/');
        if(cut<1 || !/^[\p{L}\p{M}\p{N}_-]+\.png$/u.test(path.slice(cut+1))) reject('folder');
        directory(path.slice(0,cut));
      }
      const name=encoder.encode(path);
      const head=new Uint8Array(30+name.length), item=new Uint8Array(46+name.length);
      const a=new DataView(head.buffer), b=new DataView(item.buffer);
      dword(a,0,0x04034b50); word(a,4,20); word(a,6,2048); word(a,12,33);
      dword(a,14,crc(data)); dword(a,18,data.length); dword(a,22,data.length);
      word(a,26,name.length); head.set(name,30);
      dword(b,0,0x02014b50); word(b,4,20); item.set(head.subarray(4,30),6);
      dword(b,42,size); item.set(name,46);
      parts.push(head,data);
      central.push(item);
      size+=head.length+data.length;
      indexSize+=item.length;
    }
    const result=new Uint8Array(size+indexSize+22);
    let at=0;
    for(const part of [...parts,...central]) {result.set(part,at);at+=part.length;}
    const end=new DataView(result.buffer,at);
    dword(end,0,0x06054b50); word(end,8,entries.length); word(end,10,entries.length);
    dword(end,12,indexSize); dword(end,16,size);
    return result;
  }
  return {limits, plan, inspect, zip, crc};
})();
if (typeof module!=='undefined') module.exports=Ingot;
