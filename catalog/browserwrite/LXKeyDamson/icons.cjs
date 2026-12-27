// Rasterize our few geometric primitives with area sampling. No external renderer.
const fs = require('node:fs'), zlib = require('node:zlib');
function u32(n) { const b=Buffer.alloc(4); b.writeUInt32BE(n>>>0); return b; }
function chunk(name,data) {
  const body=Buffer.concat([Buffer.from(name),data]);
  let crc=-1;
  for(const byte of body) {
    crc ^= byte;
    for(let n=0;n<8;n++) crc=(crc>>>1) ^ ((crc&1)?0xedb88320:0);
  }
  return Buffer.concat([u32(data.length),body,u32(~crc)]);
}
function pixel(x,y) {
  function inside(l,t,r,b,d) {
    return Math.hypot(Math.max(0,l+d-x,x-r+d),Math.max(0,t+d-y,y-b+d))<=d;
  }
  const dot=Math.hypot(x-96,y-97);
  if(dot<=13) return [138,235,189];
  if(dot<=19) return [71,52,84];
  if((x>=83&&x<=99&&y>=28&&y<=72)||(x>=57&&x<=83&&y>=56&&y<=72)||
     (x<=57&&Math.abs(y-64)<=(x-26)*24/31)) return [255,255,255];
  if(inside(10,9,118,107,25)) return [118,84,140];
  if(inside(4,5,124,123,30)) return [71,52,84];
}
for(const n of [16,32,48,128]) {
  const raw=[];
  for(let y=0;y<n;y++) {
    raw.push(0);
    for(let x=0;x<n;x++) {
      let count=0; const sum=[0,0,0];
      for(let j=0;j<8;j++) for(let i=0;i<8;i++) {
        const rgb=pixel((x+(i+.5)/8)*128/n,(y+(j+.5)/8)*128/n);
        if(rgb) { count++; for(let k=0;k<3;k++) sum[k]+=rgb[k]; }
      }
      raw.push(...sum.map(v=>Math.round(v/(count||1))),Math.round(255*count/64));
    }
  }
  fs.writeFileSync(__dirname+'/extension/'+n+'.png',Buffer.concat([
    Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR',Buffer.concat([u32(n),u32(n),Buffer.from([8,6,0,0,0])])),
    chunk('IDAT',zlib.deflateSync(Buffer.from(raw))),chunk('IEND',Buffer.alloc(0))
  ]));
}
