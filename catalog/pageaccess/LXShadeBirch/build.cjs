const fs = require('node:fs');
const {deflateSync} = require('node:zlib');
const read = name => fs.readFileSync(name,'utf8');
const encoded = name => fs.readFileSync(name).toString('base64');
const parts = {
  STYLE: read('src/app.css'),
  CORE: read('extension/core.js'),
  ICON: encoded('icon.svg'),
  APP: read('src/app.js').replace('@@SCENE@@',encoded('src/range.svg'))
    .replace('@@LOCALES@@',JSON.stringify(JSON.parse(read('src/messages.json'))))
};
fs.writeFileSync('LXShadeBirch.html',read('src/index.html').replace(/@@([A-Z]+)@@/g,(_,key)=>parts[key]));

// Draw the folded sheet in icon.svg's 128-unit coordinate system. Sample
// coverage inside each output pixel directly, without resizing a bitmap.
function toolbarIcon(svg) {
  const [ink,paper,copper] = Array.from(svg.matchAll(/fill="#([0-9a-f]{6})"/gi),
    match => Buffer.from(match[1],'hex'));
  function color(x,y) {
    const dx = Math.max(26-x,0,x-102), dy = Math.max(26-y,0,y-102);
    if (dx*dx + dy*dy > 26*26) return null;
    if (x >= 22 && y >= 23 && y < 53 && x < y+53) return x < 76 ? paper : copper;
    if (x >= 22 && ((x < 106 && Math.abs(y-69) < 6) ||
                    (x < 77 && Math.abs(y-94) < 6))) return copper;
    return ink;
  }
  const size=32, stride=1+4*size, samples=8;
  const rows=Buffer.alloc(stride*size); // filter byte 0 at each row start
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const rgb=[0,0,0], at=y*stride+1+4*x;
    let count=0;
    for(let j=0;j<samples;j++) for(let i=0;i<samples;i++) {
      const c=color(4*(x+(i+0.5)/samples),4*(y+(j+0.5)/samples));
      if (!c) continue;
      count++;
      for(let k=0;k<3;k++) rgb[k]+=c[k];
    }
    if (count) for(let k=0;k<3;k++) rows[at+k]=Math.round(rgb[k]/count);
    rows[at+3]=Math.round(255*count/(samples*samples));
  }
  const header=Buffer.alloc(13);
  header.writeUInt32BE(size,0);
  header.writeUInt32BE(size,4);
  header[8]=8;
  header[9]=6; // RGBA
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),
    chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))]);
}

// PNG chunk length and CRC-32, including on Node 20.
function chunk(type,data) {
  const bytes=Buffer.concat([Buffer.from(type,'ascii'),data]);
  let crc=0xffffffff;
  for(const byte of bytes) {
    crc^=byte;
    for(let bit=0;bit<8;bit++) crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  }
  const result=Buffer.alloc(12+data.length);
  result.writeUInt32BE(data.length,0);
  bytes.copy(result,4);
  result.writeUInt32BE((~crc)>>>0,result.length-4);
  return result;
}
fs.writeFileSync('extension/32.png',toolbarIcon(read('icon.svg')));
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXShadeBirch.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
