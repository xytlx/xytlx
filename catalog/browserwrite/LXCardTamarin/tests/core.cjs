'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const {existsSync}=require('node:fs');
const {jpeg}=require('./fixtures.cjs');
const src='../extension/core.js';
const lib=existsSync(__dirname+'/'+src)?require(src):{};
const read=bytes=>{assert.equal(typeof lib.inspect,'function','missing bounded JPEG reader');return lib.inspect(bytes).sources};
const a=270,x=0x9c9c;
for(const le of [true,false]){
  test('IFD0 and UTF-16LE XPComment, endian '+le,()=>{
    assert.deepEqual(read(jpeg([[a,'A pier.'],[x,'蓝色的海 🌊']],le)),[
      {tag:'ImageDescription',text:'A pier.'},{tag:'XPComment',text:'蓝色的海 🌊'}]);
    assert.deepEqual(read(jpeg([[a,'Hi']],le)),[{tag:'ImageDescription',text:'Hi'}]);
  });
}
test('unknown metadata ignored, including pointers',()=>{
  assert.deepEqual(read(jpeg([[0x8825,'private'],[0x110,'camera'],[0x8769,'pointer',{offset:0xffffffff}]])),[]);
  assert.deepEqual(read(Buffer.from([255,216,255,217])),[]);
});
test('wrong offsets, excessive counts, wrong types, missing terminator never become a draft',()=>{
  for(const opt of [{offset:7},{offset:0xfffffffa},{offset:23},{count:0xffffffff},{type:5}]){
    assert.deepEqual(read(jpeg([[a,'Hello world',opt]])),[]);
  }
  for(const bytes of [Buffer.from([255,239,0]), Buffer.from('abc\0secret'),Buffer.from('abcde')])
    assert.deepEqual(read(jpeg([[a,bytes]])),[]);
  assert.deepEqual(read(jpeg([[x,Buffer.from([98,0,0])]])),[]);
});
test('markup remains literal and invalid control characters are rejected',()=>{
  const text='<svg onload="bad()"> & 你好';
  assert.equal(read(jpeg([[a,text]]))[0].text,text);
  for(const str of ['   ','\u202etest','\x01x'])assert.deepEqual(read(jpeg([[a,str]])),[]);
});
test('damaged headers, nested lengths and signatures',()=>{
  assert.equal(typeof lib.inspect,'function');
  for (const bytes of [Buffer.from('png'),Buffer.from([255,216,255,225,0,1]),jpeg().subarray(0,17)])
    assert.throws(()=>read(bytes),/jpeg/);
  const damaged=jpeg([[a,'Title']]);damaged.writeUInt32LE(0xffffffff,16);
  assert.deepEqual(read(damaged),[]);
  const raw=jpeg([[a,'A photo']]);raw.writeUInt16BE(8,4);
  assert.throws(()=>read(raw),/jpeg/);
});
test('only approved pairs exported, in selection order',()=>{
  assert.equal(typeof lib.pairs,'function','missing review gate');
  assert.deepEqual(lib.pairs([{name:'x',draft:'skip'},{name:'y',draft:'hello',approved:true,other:'secret'}]),[{file:'y',alt:'hello'}]);
});
