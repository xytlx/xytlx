'use strict'
const u = (n,len=4) => { const b=Buffer.alloc(len); b.writeUIntLE(n,0,Math.min(6,len)); return b }
const str = s => Buffer.concat([u(Buffer.byteLength(s),8), Buffer.from(s)])
const kv = (k,t,b) => Buffer.concat([str(k),u(t),b])
function header(no=0,count=2,version='r1',extra=[],format=3) {
  const fields = [
    ...extra, kv('general.name',8,str('Northbank')), kv('general.version',8,str(version)),
    kv('split.no',2,u(no,2)), kv('split.count',2,u(count,2))
  ]
  return Buffer.concat([Buffer.from('GGUF'),u(format),u(0,8),u(fields.length,8),...fields])
}
module.exports={header,kv,str,u}
