function silent(){
  const b=Buffer.alloc(44+8000*4);
  b.write('RIFF'); b.writeUInt32LE(b.length-8,4); b.write('WAVEfmt ',8);
  b.writeUInt32LE(16,16); b.writeUInt16LE(1,20); b.writeUInt16LE(1,22);
  b.writeUInt32LE(8000,24);b.writeUInt32LE(8000,28);b.writeUInt16LE(1,32);b.writeUInt16LE(8,34);
  b.write('data',36); b.writeUInt32LE(b.length-44,40); b.fill(128,44);
  return b;
}
module.exports=silent;
