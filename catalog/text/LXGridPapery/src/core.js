'use strict';

// Dimensions and line centers are in millimeters throughout the shared model.
const Grid = (() => {
  const mm = (value,unit) => unit === 'in' ? value*25.4 : unit === 'px' ? value/96*25.4 : value;
  const units = (value,unit) => unit === 'in' ? value/25.4 : unit === 'px' ? value/25.4*96 : value;
  const between = (n,a,b) => Number.isFinite(n) && n>=a && n<=b;

  function layout(settings) {
    const {w,h,gap,margin,every,minor,major,light,bold} = settings;
    for (const [key,min,max] of [['w',8,1200],['h',8,1200],['gap',0.5,300],
      ['margin',0,600],['minor',0.05,2.5],['major',0.05,2.5],['every',0,100]]) {
      if (!between(settings[key],min,max)) throw new RangeError(key);
    }
    if (!Number.isInteger(every)) throw new RangeError('every');
    if (![light,bold].every(c => /^#[0-9a-f]{6}$/i.test(c))) throw new RangeError('ink');
    if (Math.max(minor, every ? major : 0) >= gap/2) throw new RangeError('thick');
    // Absorb unit conversion noise when the usable span is exactly divisible.
    const count = length => Math.floor((length-2*margin)/gap+1e-9);
    const cols = count(w), rows = count(h);
    if (cols<1 || rows<1) throw new RangeError('room');
    return {...settings,cols,rows,x:Math.max(0,(w-cols*gap)/2),y:Math.max(0,(h-rows*gap)/2)};
  }

  function lines({cols,rows,w,h,x,y,gap,every}) {
    const result = [];
    const heavy = i => every>0 && i%every===0;
    for (let i=0;i<=cols;i++) result.push([x+i*gap,y,x+i*gap,h-y,heavy(i)]);
    for (let i=0;i<=rows;i++) result.push([x,y+i*gap,w-x,y+i*gap,heavy(i)]);
    return result;
  }

  function raster({w,h},ppi) {
    const a = Math.round(w*ppi/25.4), b = Math.round(h*ppi/25.4);
    if (!between(a,1,8192) || !between(b,1,8192) || a*b>24000000) throw new RangeError('pixels');
    return [a,b];
  }

  function pdf(sheet) {
    const decimal = n => String(+n.toFixed(6));
    const pt = n => decimal(n*72/25.4);
    // Round the page inward by less than a millionth of a point so that
    // ceil-based renderers do not add a blank pixel to an exact page size.
    const edge = n => Math.floor(n*72e6/25.4+1e-6)/1e6;
    const path = lines(sheet);
    let stream = '';
    for (const heavy of [false,true]) {
      const rgb = (heavy ? sheet.bold : sheet.light).slice(1).match(/../g);
      stream += rgb.map(v=>decimal(parseInt(v,16)/255)).join(' ')+' RG\n';
      stream += pt(heavy ? sheet.major : sheet.minor)+' w\n';
      for (const [a,b,c,d,strong] of path) {
        if (strong===heavy) stream += pt(a)+' '+pt(sheet.h-b)+' m '+pt(c)+' '+pt(sheet.h-d)+' l\n';
      }
      stream += 'S\n';
    }
    // The file is entirely ASCII. String offsets here are byte offsets.
    const objects = [
      '<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /Resources << >> /MediaBox [0 0 '+edge(sheet.w)+' '+edge(sheet.h)+'] /Contents 4 0 R >>',
      '<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream'
    ];
    let file = '%PDF-1.7\n', table = 'xref\n0 5\n0000000000 65535 f \n';
    objects.forEach((obj,i) => {
      table += String(file.length).padStart(10,'0')+' 00000 n \n';
      file += (i+1)+' 0 obj\n'+obj+'\nendobj\n';
    });
    return new TextEncoder().encode(file+table+'trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n'+file.length+'\n%%EOF\n');
  }

  // Stored entries avoid recompressing PNGs. Filenames are generated ASCII.
  function zip(entries) {
    const crcTable = Uint32Array.from({length:256}, (_,n) => {
      for (let bit=0;bit<8;bit++) n = (n>>>1) ^ (n&1 ? 0xedb88320 : 0);
      return n;
    });
    const names = entries.map(([name]) => new TextEncoder().encode(name));
    const size = entries.reduce((sum,[,data],i)=>sum+76+2*names[i].length+data.length,22);
    const out = new Uint8Array(size);
    const view = new DataView(out.buffer);
    let pos = 0;
    const u16 = v => {view.setUint16(pos,v,true); pos+=2;};
    const u32 = v => {view.setUint32(pos,v,true); pos+=4;};
    const put = data => {out.set(data,pos); pos+=data.length;};
    const headers = entries.map(([,data],i) => {
      let crc = -1;
      for (let j=0;j<data.length;j++) crc = (crc>>>8)^crcTable[(crc^data[j])&255];
      const header = () => {
        u16(20); u16(0); u16(0); u16(0); u16(33);
        u32(~crc); u32(data.length); u32(data.length); u16(names[i].length); u16(0);
      };
      const offset = pos;
      u32(0x04034b50); header(); put(names[i]); put(data);
      return () => {
        u32(0x02014b50); u16(20); header(); u16(0); u16(0); u16(0); u32(0); u32(offset); put(names[i]);
      };
    });
    const start = pos;
    for (const write of headers) write();
    const length = pos-start;
    u32(0x06054b50); u16(0); u16(0); u16(entries.length); u16(entries.length);
    u32(length); u32(start); u16(0);
    return out;
  }
  return {mm,units,layout,lines,raster,pdf,zip};
})();
if (typeof module !== 'undefined') module.exports = Grid;
