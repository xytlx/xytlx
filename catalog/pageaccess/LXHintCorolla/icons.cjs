// Optional Node 22+ rasterizer. Each primitive corresponds to a path in icon.svg.
const {deflateSync,crc32} = require('node:zlib')
const fs=require('node:fs')
function bytes(n){const b=Buffer.alloc(4);b.writeUInt32BE(n>>>0);return b}
function chunk(name,body){
  const raw=Buffer.concat([Buffer.from(name),body])
  return Buffer.concat([bytes(body.length),raw,bytes(crc32(raw))])
}
function pixel(x,y){
  if(Math.max(Math.abs(x-64)-38,0)**2+Math.max(Math.abs(y-64)-38,0)**2>676)return [0,0,0,0]
  if(x>=19 && Math.abs(y-64)<(41-x)*18/22)return [255,105,31,255]
  if(x<103 && ((x>=25 && ((y>=27&&y<39)||(y>=89&&y<101)))||(x>=49&&y>=58&&y<70)))return [255,253,245,255]
  return [25,26,24,255]
}
for(const n of [16,32,48,128]){
  const data=[]
  for(let y=0;y<n;y++){
    data.push(0)
    for(let x=0;x<n;x++){
      const c=[0,0,0,0]
      for(let j=0;j<8;j++)for(let i=0;i<8;i++)pixel((8*x+i+.5)*16/n,(8*y+j+.5)*16/n).forEach((v,k)=>c[k]+=v)
      data.push(...c.map(v=>Math.round(v/64)))
    }
  }
  fs.writeFileSync(__dirname+'/extension/'+n+'.png',Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR',Buffer.concat([bytes(n),bytes(n),Buffer.from([8,6,0,0,0])])),
    chunk('IDAT',deflateSync(Buffer.from(data))),chunk('IEND',Buffer.alloc(0))]))
}
