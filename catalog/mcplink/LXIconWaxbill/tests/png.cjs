const {deflateSync,crc32}=require('node:zlib')
function int(n){const b=Buffer.alloc(4);b.writeUInt32BE(n);return b}
function chunk(type,b){
  const payload=Buffer.concat([Buffer.from(type),b])
  return Buffer.concat([int(b.length),payload,int(crc32(payload))])
}
function png(w=32,h=w,options={}){
  const {color=0x53,filter=0,data}=options
  const line=Buffer.concat([Buffer.from([filter]),Buffer.alloc(w*4,color)])
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR',Buffer.concat([int(w),int(h),Buffer.from([8,6,0,0,0])])),
    chunk('IDAT',data||deflateSync(Buffer.concat(Array(h).fill(line)))),
    chunk('IEND',Buffer.alloc(0))])
}
const uri=b=>'data:image/png;base64,'+b.toString('base64')
module.exports={png,uri,chunk}
