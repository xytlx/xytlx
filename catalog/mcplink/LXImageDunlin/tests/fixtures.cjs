'use strict';
const z = require('node:zlib');
function chunk(key, data) {
  const hdr=Buffer.alloc(8), tail=Buffer.alloc(4);
  hdr.writeUInt32BE(data.length);
  hdr.write(key,4);
  tail.writeUInt32BE(z.crc32(Buffer.concat([hdr.subarray(4), data])));
  return Buffer.concat([hdr,data,tail]);
}
function png(w=3,h=2,broken=false) {
  const header=Buffer.alloc(13);
  header.writeUInt32BE(w);
  header.writeUInt32BE(h,4);
  header[8]=8; header[9]=2;
  const rows=Buffer.alloc(broken?1:Math.min(200000,(1+3*w)*h));
  for(let i=1;i<rows.length;i++) if(i%(1+3*w)) rows[i]=i*37%256;
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),
    chunk('IDAT',z.deflateSync(rows)),chunk('IEND',Buffer.alloc(0))]);
}
const encode=()=>png().toString('base64');
const image=(data=encode(),mimeType='image/png')=>({type:'image',mimeType,data});
const result=(...content)=>({content});
module.exports={png,encode,image,result};
