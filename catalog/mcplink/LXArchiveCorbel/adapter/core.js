'use strict';
// Shared by the offline document and the stdio process. No filesystem access.
const Archive = (() => {
  const limits = {input:32*1024**2, entry:4*1024**2, total:64*1024**2, count:4096, lines:200, chars:8192};
  const check = (ok, code='invalid') => { if (!ok) throw new Error(code); };
  const decoder = new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
  function decode(bytes,code) {
    try { return decoder.decode(bytes); } catch { throw new Error(code); }
  }
  const table = Uint32Array.from({length:256},(_,n)=>{
    for(let k=0;k<8;k++) n=(n&1 ? 0xedb88320 : 0) ^ (n>>>1);
    return n;
  });
  function crc(bytes) {
    let n=-1;
    for (const b of bytes) n=table[(n^b)&255] ^ (n>>>8);
    return (~n)>>>0;
  }
  // A trie checks implicit parents too. Only comparison keys are folded.
  function register(root,name,dir) {
    let created=0;
    const parts=(dir ? name.slice(0,-1) : name).split('/');
    check(parts.length<=32,'path');
    for (const [i,part] of parts.entries()) {
      check(part && !/[. ]$|[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\\:*?"<>|]/u.test(part) &&
        !/^(con|nul|aux|prn|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part),'path');
      const key=part.normalize('NFC').toUpperCase();
      const last=i===parts.length-1, folder=!last||dir;
      if (!root.has(key)) {
        root.set(key,{part,folder,children:new Map()});
        created++;
      }
      const node=root.get(key);
      check(node.part===part && node.folder===folder && !(last && node.explicit),'collision');
      if (last) node.explicit=true;
      root=node.children;
    }
    return created;
  }
  function open(bytes) {
    check(bytes instanceof Uint8Array);
    const n=bytes.length;
    check(n<=limits.input,'limit');
    const view=new DataView(bytes.buffer,bytes.byteOffset,n);
    const u16=i=>view.getUint16(i,true), u32=i=>view.getUint32(i,true);
    let end=n-22;
    while(end>=Math.max(0,n-65557) && (u32(end)!==0x06054b50 || end+22+u16(end+20)!==n)) end--;
    check(end>=Math.max(0,n-65557));
    const count=u16(end+10), cd=u32(end+16);
    check(!u32(end+4) && u16(end+8)===count && count!==65535 &&
      cd!==0xffffffff && u32(end+12)!==0xffffffff &&
      (end<20 || u32(end-20)!==0x07064b50),'unsupported');
    check(count<=limits.count,'limit');
    check(cd+u32(end+12)===end);
    function extras(at,len) {
      const stop=at+len;
      while(at<stop) {
        check(at+4<=stop);
        check(![1,0x7075,0x9901,0x17].includes(u16(at)),'unsupported');
        at+=4+u16(at+2);
        check(at<=stop);
      }
    }
    const entries=[], records=new Map(), paths=new Map();
    let at=cd,total=0,nodes=0;
    for(let i=0;i<count;i++) {
      check(at+46<=end && u32(at)===0x02014b50);
      const flags=u16(at+8),method=u16(at+10),sum=u32(at+16);
      const packed=u32(at+20),size=u32(at+24),len=u16(at+28),more=u16(at+30);
      const header=u32(at+42),attr=u32(at+38);
      check(!u16(at+34) && (method===0 || method===8) &&
        !(flags & ~(method===8 ? 0x80e : 0x808)) && u16(at+6)<45 &&
        ![header,packed,size].includes(0xffffffff),'unsupported');
      total+=size;
      check(size<=limits.entry && total<=limits.total,'limit');
      check(len>0 && len<=512,'path');
      const next=at+46+len+more+u16(at+32);
      check(next<=end);
      const name=decode(bytes.subarray(at+46,at+46+len),'encoding');
      const dir=name.endsWith('/'),type=attr>>>28;
      check((!type || type===(dir?4:8)) && (!(attr&16)||dir),'path');
      nodes+=register(paths,name,dir);
      check(nodes<=8192,'limit');
      extras(at+46+len,more);
      check(header+30<=cd && u32(header)===0x04034b50);
      check(u16(header+4)===u16(at+6) && u16(header+6)===flags &&
        u16(header+8)===method && u16(header+26)===len);
      const extra=u16(header+28),data=header+30+len+extra;
      let stop=data+packed;
      check(stop<=cd && (method!==0 || size===packed));
      check(decode(bytes.subarray(header+30,header+30+len),'encoding')===name);
      extras(header+30+len,extra);
      const descriptor=!!(flags&8);
      for (const [j,v] of [sum,packed,size].entries()) {
        const local=u32(header+14+j*4);
        check(local===v || (descriptor && local===0));
      }
      if(descriptor) {
        check(stop+12<=cd);
        if(u32(stop)===0x08074b50 && stop+16<=cd && u32(stop+4)===sum) stop+=4;
        check(u32(stop)===sum && u32(stop+4)===packed && u32(stop+8)===size);
        stop+=12;
      }
      if(dir) check(!size && !sum && (!method || (packed===2 && u16(data)===3)));
      const entry={name,dir,size,packed,method};
      entries.push(entry);
      records.set(name,{entry,header,data,sum,stop});
      at=next;
    }
    check(at===end);
    // Require a single contiguous sequence, so aliased payloads and SFX stubs fail.
    let cursor=0;
    for(const record of [...records.values()].sort((a,b)=>a.header-b.header)) {
      check(record.header===cursor);
      cursor=record.stop;
    }
    check(cursor===cd);
    function list({query='',suffix='',offset=0,limit=50}={}) {
      check(typeof query==='string' && typeof suffix==='string' && query.length<=512 &&
        suffix.length<=512 && Number.isInteger(offset) && offset>=0 && offset<=4096 &&
        Number.isInteger(limit) && limit>=1 && limit<=100,'range');
      const match=query.toLowerCase(),tail=suffix.toLowerCase();
      const found=entries.filter(({name})=>{
        const s=name.toLowerCase();
        return s.includes(match) && s.endsWith(tail);
      });
      return {entries:found.slice(offset,offset+limit),total:found.length,
        next:offset+limit<found.length ? offset+limit : null};
    }
    async function load(name) {
      const r=records.get(name);
      check(r && !r.entry.dir,'missing');
      const {packed,size,method}=r.entry;
      const src=bytes.subarray(r.data,r.data+packed);
      const raw=method===0 ? src : await inflate(src,size);
      check(raw.length===size);
      check(crc(raw)===r.sum,'crc');
      const text=decode(raw,'binary');
      check(!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/.test(text),'binary');
      return reader(name,text);
    }
    return {entries,total,list,load};
  }
  async function inflate(src,size) {
    if(typeof module!=='undefined' && module.exports) {
      try {
        const {buffer,engine}=require('node:zlib').inflateRawSync(src,{maxOutputLength:Math.max(size,1),info:true});
        check(engine.bytesWritten===src.length);
        return buffer;
      } catch (e) {
        throw new Error(e.code==='ERR_BUFFER_TOO_LARGE' ? 'limit' : 'invalid');
      }
    }
    let transform;
    try {transform=new DecompressionStream('deflate-raw');} catch {throw new Error('browser');}
    // Feed small chunks so even a false size cannot inflate an entire bomb in one transform.
    let sent=0,used=0;
    const stream=new ReadableStream({pull(c) {
      if(sent>=src.length) return c.close();
      c.enqueue(src.subarray(sent,sent+1024));
      sent+=1024;
    }});
    const reader=stream.pipeThrough(transform).getReader();
    const out=new Uint8Array(size);
    try {
      for(;;) {
        const {done,value}=await reader.read();
        if(done) break;
        if(used+value.length>size) {
          await reader.cancel();
          throw new Error('invalid');
        }
        out.set(value,used);
        used+=value.length;
      }
    } catch {throw new Error('invalid');}
    check(used===size);
    return out;
  }
  // Sparse checkpoints keep a million empty lines from creating a million strings.
  function reader(name,text) {
    const offsets=[];
    function next(i) {
      while(i<text.length && text[i]!=='\r' && text[i]!=='\n') i++;
      if(i===text.length) return i;
      return i+(text[i]==='\r' && text[i+1]==='\n' ? 2 : 1);
    }
    let totalLines=0;
    for(let i=0;i<text.length;i=next(i)) {
      if(totalLines%256===0) offsets.push(i);
      totalLines++;
    }
    function excerpt(start=1,end=start+limits.lines-1) {
      check(Number.isSafeInteger(start) && Number.isSafeInteger(end) &&
        start>=1 && start<=Math.max(1,totalLines) && end>=start,'range');
      if(!totalLines) return {name,start:0,end:0,totalLines,text:'',truncated:false,clipped:false};
      const block=Math.floor((start-1)/256);
      let at=offsets[block];
      for(let line=block*256+1;line<start;line++) at=next(at);
      let stop=at;
      end=Math.min(end,totalLines,start+limits.lines-1);
      for(let line=start;line<=end;line++) stop=next(stop);
      if(stop>at && text[stop-1]==='\n') stop--;
      if(stop>at && text[stop-1]==='\r') stop--;
      let pos=at,used=0,last=start;
      while(pos<stop && used<limits.chars) {
        const cp=text.codePointAt(pos);
        if(cp===13 && text[pos+1]==='\n' && used+2>limits.chars) break;
        if(cp===10 || (cp===13 && text[pos+1]!=='\n')) last++;
        pos+=cp>65535 ? 2 : 1;
        used++;
      }
      const clipped=pos<stop;
      return {name,start,end:last,totalLines,text:text.slice(at,pos),
        truncated:start>1 || last<totalLines || clipped,clipped};
    }
    return {totalLines,excerpt};
  }
  return {open,limits};
})();
if(typeof module!=='undefined' && module.exports) module.exports=Archive;
