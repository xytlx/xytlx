'use strict';
const {deflateRawSync} = require('node:zlib');
function crc(bytes) {
  let v = -1;
  for (const b of bytes) {
    v ^= b;
    for (let i=0;i<8;i++) v = (v >>> 1) ^ (v&1 ? 0xedb88320 : 0);
  }
  return ~v >>> 0;
}
// Construct local headers and the central directory independently of the reader.
module.exports = function zip(items) {
  const local=[], central=[];
  let pos=0;
  for(const item of items) {
    const {name, data='', method=8, flags=2048, extra=Buffer.alloc(0), attr=0} = item;
    const raw=Buffer.from(data), key=Buffer.from(name);
    const packed=item.packed ?? (method===8 ? deflateRawSync(raw) : raw);
    const h=Buffer.alloc(30), c=Buffer.alloc(46), d=Buffer.alloc(flags&8 ? 16 : 0);
    h.writeUInt32LE(0x04034b50);
    h.writeUInt16LE(20,4);
    h.writeUInt16LE(flags,6);
    h.writeUInt16LE(method,8);
    h.writeUInt16LE(33,12);
    h.writeUInt32LE(item.crc ?? crc(raw),14);
    h.writeUInt32LE(packed.length,18);
    h.writeUInt32LE(item.size ?? raw.length,22);
    h.writeUInt16LE(key.length,26);
    h.writeUInt16LE(extra.length,28);
    c.writeUInt32LE(0x02014b50);
    c.writeUInt16LE(0x0314,4);
    h.copy(c,6,4);
    c.writeUInt32LE(attr>>>0,38);
    c.writeUInt32LE(pos,42);
    if (d.length) {
      d.writeUInt32LE(0x08074b50);
      h.copy(d,4,14,26);
      h.fill(0,14,26);
    }
    local.push(h,key,extra,packed,d);
    central.push(c,key,extra);
    pos+=30+key.length+extra.length+packed.length+d.length;
  }
  const cd=Buffer.concat(central), end=Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(items.length,8);
  end.writeUInt16LE(items.length,10);
  end.writeUInt32LE(cd.length,12);
  end.writeUInt32LE(pos,16);
  return Buffer.concat([...local,cd,end]);
};
