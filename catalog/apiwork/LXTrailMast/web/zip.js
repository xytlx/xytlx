'use strict'
// A deterministic, store-only archive. Nothing is extracted to the filesystem.
const Archive=(()=>{
  const table=Uint32Array.from({length:256},(_,i)=>{
    for(let b=0;b<8;b++) i=(i>>>1)^((i&1)?0xedb88320:0)
    return i
  })
  function crc(data) {
    let n=0xffffffff
    for(const b of data) n=(n>>>8)^table[(n^b)&255]
    return (n^0xffffffff)>>>0
  }
  function fields(...list) {
    const a=[]
    for(const [v,n] of list) for(let i=0;i<n;i++) a.push(v>>>(8*i)&255)
    return new Uint8Array(a)
  }
  function join(...blocks) {
    const a=new Uint8Array(blocks.reduce((n,b)=>n+b.length,0))
    let p=0
    for(const b of blocks){a.set(b,p);p+=b.length}
    return a
  }
  function pack(files) {
    const records=[],directory=[]
    let offset=0
    for(const [key,value] of files) {
      const name=Trail.bytes(key), data=typeof value==='string'?Trail.bytes(value):value
      const common=fields([20,2],[2048,2],[0,2],[0,2],[33,2],[crc(data),4],
        [data.length,4],[data.length,4],[name.length,2],[0,2])
      const local=join(fields([0x04034b50,4]),common,name,data)
      records.push(local)
      directory.push(join(fields([0x02014b50,4],[20,2]),common,fields([0,2],[0,2],[0,2],[0,4],[offset,4]),name))
      offset+=local.length
    }
    const central=join(...directory)
    return join(...records,central,fields([0x06054b50,4],[0,4],[files.size,2],[files.size,2],[central.length,4],[offset,4],[0,2]))
  }
  function open(data) {
    const view=new DataView(data.buffer,data.byteOffset,data.length), parts=new Map()
    let p=0
    while (p+30<=data.length && view.getUint32(p,true)===0x04034b50) {
      const size=view.getUint32(p+18,true),len=view.getUint16(p+26,true)
      const start=p+30+len
      if (parts.size>Trail.COUNT || start+size>data.length) Trail.fail('zip')
      const key=Trail.decode(data.slice(p+30,start))
      if ((key!=='index.json' && !Trail.validPath(key)) || parts.has(key)) Trail.fail('path')
      parts.set(key,Trail.decode(data.slice(start,start+size)))
      p=start+size
    }
    // Reject changed headers, CRCs, link attributes, extra entries or trailers.
    const canonical=pack(parts)
    if (canonical.length!==data.length || !canonical.every((b,i)=>b===data[i])) Trail.fail('zip')
    return parts
  }
  return {pack,open}
})()
if(typeof module!=='undefined') module.exports=Archive
