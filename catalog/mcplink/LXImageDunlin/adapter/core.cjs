'use strict';
// Shared as plain JavaScript by the local page and stdio process.
const Dunlin = (() => {
  const MiB = 1024 * 1024;
  const limits = Object.freeze({input:16*MiB, file:8*MiB, records:4096, blocks:100,
    edge:8192, pixels:16000000, total:48000000});
  const types = new Map([['image/png','png'],['image/jpeg','jpg'],['image/webp','webp']]);
  function requireValid(ok, code='invalid') {
    if (!ok) throw new Error(code);
  }
  const table = Uint32Array.from({length:256}, (_,i)=>{
    for (let k=0;k<8;k++) i=(i>>>1)^((i&1)?0xedb88320:0);
    return i;
  });
  function crc32(bytes) {
    let c=0xffffffff;
    for (const byte of bytes) c=table[(c^byte)&255]^(c>>>8);
    return (c^0xffffffff)>>>0;
  }
  function unpack(block) {
    const {data,mimeType}=block;
    requireValid(typeof data==='string' && data.length,'missing');
    requireValid(types.has(mimeType),'type');
    requireValid(data.length<=4*Math.ceil(limits.file/3),'size');
    requireValid(data.length%4===0 && !/[^A-Za-z0-9+/=]/.test(data),'base64');
    const pad=data.endsWith('==')?2:data.endsWith('=')?1:0;
    requireValid(data.slice(0,data.length-pad).indexOf('=')===-1,'base64');
    requireValid(data.length/4*3-pad<=limits.file,'size');
    const raw=atob(data);
    requireValid(btoa(raw)===data,'base64');
    const bytes=new Uint8Array(raw.length);
    for (let i=0;i<raw.length;i++) bytes[i]=raw.charCodeAt(i);
    return bytes;
  }
  const str=(b,i,n)=>String.fromCharCode(...b.subarray(i,i+n));
  function dimensions(w,h,budget) {
    requireValid(w>0 && h>0 && w<=limits.edge && h<=limits.edge && w*h<=limits.pixels,'dimensions');
    requireValid(w*h<=budget.remaining,'pixels');
    budget.remaining-=w*h;
    return {width:w,height:h};
  }
  // Validate the PNG chunk stream, including the inflated scanline layout.
  async function png(b,v,budget) {
    let p=8, dims, depth, color, interlace, palette=false, ended=false, closed=false;
    const chunks=[];
    while (p+12<=b.length) {
      const len=v.getUint32(p), name=str(b,p+4,4), start=p+8, end=start+len;
      requireValid(end+4<=b.length && /^[a-zA-Z]{2}[A-Z][a-zA-Z]$/.test(name));
      requireValid(crc32(b.subarray(p+4,end))===v.getUint32(end));
      if (p===8) {
        requireValid(name==='IHDR' && len===13);
        dims=dimensions(v.getUint32(start),v.getUint32(start+4),budget);
        depth=b[start+8]; color=b[start+9]; interlace=b[start+12];
        requireValid(({0:[1,2,4,8,16],2:[8,16],3:[1,2,4,8],4:[8,16],6:[8,16]})[color]?.includes(depth));
        requireValid(!b[start+10] && !b[start+11] && interlace<=1);
      } else if (name==='IDAT') {
        requireValid(!closed && (color!==3 || palette) && chunks.length<16384);
        chunks.push(b.subarray(start,end));
      } else if (name==='IEND') {
        requireValid(len===0 && chunks.length && end+4===b.length);
        ended=true;
        break;
      } else if (name==='PLTE') {
        requireValid(!chunks.length && !palette && len>0 && len%3===0 && len<=768 &&
          color!==0 && color!==4 && (color!==3 || len<=3*(1<<depth)));
        palette=true;
      } else {
        requireValid(/^[a-z]/.test(name) && !['acTL','fcTL','fdAT'].includes(name));
        if (chunks.length) closed=true;
      }
      p=end+4;
    }
    requireValid(ended);
    const passes=interlace?[[0,0,8,8],[4,0,8,8],[0,4,4,8],[2,0,4,4],[0,2,2,4],[1,0,2,2],[0,1,1,2]]:[[0,0,1,1]];
    const offsets=[];
    let expected=0;
    for (const [x,y,dx,dy] of passes) {
      const w=Math.ceil((dims.width-x)/dx);
      if (w<=0) continue;
      const stride=1+Math.ceil(w*[1,0,3,1,2,0,4][color]*depth/8);
      for (let j=y;j<dims.height;j+=dy) { offsets.push(expected); expected+=stride; }
    }
    const reader=new Blob(chunks).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
    let pos=0,row=0;
    try {
      for (;;) {
        const {done,value}=await reader.read();
        if (done) break;
        requireValid(pos+value.length<=expected);
        while (offsets[row]<pos+value.length) requireValid(value[offsets[row++]-pos]<=4);
        pos+=value.length;
      }
      requireValid(pos===expected);
    } finally { await reader.cancel().catch(()=>{}); }
    return dims;
  }
  function jpeg(b,v,budget) {
    let p=2,dims,scans=0,components,quant=false,huffman=false;
    while (p<b.length) {
      requireValid(b[p++]===255);
      while (b[p]===255) p++;
      const m=b[p++];
      if (m===217) {
        requireValid(scans && quant && huffman && p===b.length);
        return dims;
      }
      const len=v.getUint16(p), end=p+len;
      requireValid(len>=2 && end<=b.length);
      if ([192,193,194].includes(m)) {
        components=b[p+7];
        requireValid(!dims && b[p+2]===8 && [1,3,4].includes(components) && len===8+3*components);
        dims=dimensions(v.getUint16(p+5),v.getUint16(p+3),budget);
      } else if (m===218) {
        requireValid(dims && b[p+2]>=1 && b[p+2]<=components && len===6+2*b[p+2] && ++scans<=256);
        p=end;
        while (p<b.length) {
          if (b[p]!==255) { p++; continue; }
          if (b[p+1]===0 || (b[p+1]>=208 && b[p+1]<=215)) p+=2;
          else break;
        }
        requireValid(p>end);
        continue;
      } else if (m===219) { requireValid(len>=67); quant=true; }
      else if (m===196) { requireValid(len>=20); huffman=true; }
      else requireValid(m===221 || m===254 || (m>=224 && m<=239));
      p=end;
    }
    throw new Error('invalid');
  }
  function webp(b,v,budget) {
    requireValid(v.getUint32(4,true)===b.length-8);
    let frame,canvas,p=12;
    while (p+8<=b.length) {
      const kind=str(b,p,4), n=v.getUint32(p+4,true);
      p+=8;
      requireValid(p+n<=b.length && (!(n&1) || b[p+n]===0));
      if (kind==='VP8X') {
        requireValid(p===20 && n===10 && !(b[p]&0xc3));
        canvas=[1+(v.getUint32(p+4,true)&0xffffff),1+(v.getUint32(p+6,true)>>>8)];
      } else if (kind==='VP8 ') {
        requireValid(!frame && n>10 && !(b[p]&1) && str(b,p+3,3)==='\x9d\x01\x2a');
        requireValid(((v.getUint32(p,true)&0xffffff)>>>5)<n-10);
        frame=dimensions(v.getUint16(p+6,true)&16383,v.getUint16(p+8,true)&16383,budget);
      } else if (kind==='VP8L') {
        requireValid(!frame && n>5 && b[p]===47 && b[p+4]<32);
        const a=v.getUint32(p+1,true);
        frame=dimensions((a&16383)+1,((a>>>14)&16383)+1,budget);
      } else requireValid(canvas && ['ALPH','ICCP','EXIF','XMP '].includes(kind));
      p+=n+(n&1);
    }
    requireValid(p===b.length && frame && (!canvas || (canvas[0]===frame.width && canvas[1]===frame.height)));
    return frame;
  }
  async function inspect(block,budget) {
    const bytes=unpack(block), v=new DataView(bytes.buffer);
    const type=str(bytes,0,8)==='\x89PNG\r\n\x1a\n'?'image/png':
      str(bytes,0,3)==='\xff\xd8\xff'?'image/jpeg':
      str(bytes,0,4)==='RIFF' && str(bytes,8,4)==='WEBP'?'image/webp':null;
    requireValid(type);
    requireValid(type===block.mimeType,'mismatch');
    const fn=type==='image/png'?png:type==='image/jpeg'?jpeg:webp;
    const dims=await fn(bytes,v,budget);
    return {bytes,size:bytes.length,mimeType:type,...dims};
  }
  function records(source) {
    requireValid(typeof source==='string' && source.length<=limits.input &&
      new TextEncoder().encode(source).length<=limits.input,'limit');
    const text=source.replace(/^\uFEFF/,'');
    if (!text.trim()) return [];
    let whole;
    try { whole=JSON.parse(text); }
    catch {
      const lines=[];
      let i=0,line=1;
      while (i<text.length) {
        let end=text.indexOf('\n',i);
        if (end<0) end=text.length;
        const raw=text.slice(i,end).trim();
        if (raw) {
          requireValid(lines.length<limits.records,'limit');
          try { lines.push({value:JSON.parse(raw),line}); }
          catch { lines.push({broken:true,line}); }
        }
        i=end+1; line++;
      }
      return lines;
    }
    if (!Array.isArray(whole)) {
      let line=1;
      if (text.trim().includes('\n')) line=null;
      else {
        const first=text.search(/\S/);
        for(let i=0;i<first;i++) if(text[i]==='\n') line++;
      }
      return [{value:whole,line}];
    }
    requireValid(whole.length<=limits.records,'limit');
    return whole.map(value=>({value,line:null}));
  }
  async function scan(source,verify) {
    const list=records(source), images=[],issues=[],budget={remaining:limits.total};
    let index=0;
    if (!list.length) issues.push({code:'empty'});
    for (const [r,{value,line,broken}] of list.entries()) {
      const origin={record:r+1,line};
      if (broken) { issues.push({...origin,code:'json'}); continue; }
      const content=value && !('method' in Object(value)) && (value.result??value).content;
      if (!Array.isArray(content)) { issues.push({...origin,code:'shape'}); continue; }
      for (let i=0;i<content.length;i++) {
        const block=content[i];
        if (block?.type!=='image') continue;
        requireValid(++index<=limits.blocks,'limit');
        const loc={...origin,block:i+1,index};
        try {
          const data=await inspect(block,budget);
          const image={...loc,...data,file:'image-'+String(index).padStart(3,'0')+'.'+types.get(data.mimeType)};
          if (verify) await verify(image);
          images.push(image);
        } catch (e) {
          const known=['missing','size','base64','type','mismatch','dimensions','pixels','decode'];
          issues.push({...loc,code:known.includes(e.message)?e.message:'invalid'});
        }
      }
    }
    if (list.length && !index && !issues.length) issues.push({code:'none'});
    return {records:list.length,candidates:index,images,issues};
  }
  function manifest(s) {
    return {records:s.records,candidates:s.candidates,images:s.images.map(({bytes,...meta})=>meta),issues:s.issues};
  }
  return {scan,manifest,limits,crc32};
})();
if (typeof module!=='undefined') module.exports=Dunlin;
