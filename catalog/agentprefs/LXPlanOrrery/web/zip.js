// Small STORE archives. UTF-8, no user paths or extended fields.
function archive(files) {
  const encode=s=>new TextEncoder().encode(s)
  const local=[], central=[]
  let offset=0, directory=0
  function header(n,fields) {
    const bytes=new Uint8Array(n)
    const v=new DataView(bytes.buffer)
    for(const [at,value,len=2] of fields) {
      if(len===4)v.setUint32(at,value,true)
      else v.setUint16(at,value,true)
    }
    return bytes
  }
  for (const file of files) {
    const name=encode(file.name), data=encode(file.content)
    let crc=-1
    for(const b of data){
      crc^=b
      for(let i=0;i<8;i++) crc=(crc>>>1)^((crc&1)?0xedb88320:0)
    }
    const meta=[[4,20],[6,2048],[12,33],[14,~crc,4],[18,data.length,4],[22,data.length,4],[26,name.length]]
    local.push(header(30,[[0,0x04034b50,4],...meta]),name,data)
    central.push(header(46,[[0,0x02014b50,4],[4,20],...meta.map(([p,v,l])=>[p+2,v,l]),[42,offset,4]]),name)
    offset+=30+name.length+data.length
    directory+=46+name.length
  }
  return new Blob([...local,...central,header(22,[[0,0x06054b50,4],[8,files.length],[10,files.length],[12,directory,4],[16,offset,4]])],{type:'application/zip'})
}
