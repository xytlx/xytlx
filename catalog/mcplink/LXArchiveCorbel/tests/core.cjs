'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const zip=require('./fixture.cjs');
const fs=require('node:fs');
function open(data) {
  assert.ok(fs.existsSync(__dirname+'/../adapter/core.js'),'ZIP reader must be available');
  return require('../adapter/core.js').open(data);
}
const name='notes/日志.TXT';
test('real Deflate with descriptor, Store, UTF-8, partial range and exact paths',async()=>{
  const a=open(zip([{name:'notes/',method:0},{name,flags:2056,data:'a\r\n山\r水\nend\n'},
    {name:'test.txt',method:0,data:'123456789'}]));
  assert.deepEqual(a.list({query:'日志',suffix:'.txt'}).entries.map(x=>x.name),[name]);
  assert.equal(a.list({limit:1,offset:1}).entries[0].name,name);
  assert.equal(a.list({}).total,3);
  assert.equal((await a.load('test.txt')).excerpt().text,'123456789');
  assert.deepEqual((await a.load(name)).excerpt(2,3),
    {name,start:2,end:3,totalLines:4,text:'山\r水',truncated:true,clipped:false});
  for(const path of ['notes/','NOTES/日志.TXT','../test.txt']) await assert.rejects(a.load(path),/missing/);
});
test('empty zip, empty entry, no synthetic final line or mutable path conversion',async()=>{
  assert.equal(open(zip([])).entries.length,0);
  const a=open(zip([{name:'e\u0301'},{name,data:'foo\r\nbar\r\n'}]));
  assert.equal(a.entries[0].name,'e\u0301');
  assert.equal((await a.load('e\u0301')).excerpt().totalLines,0);
  const x=(await a.load(name)).excerpt();
  assert.equal(x.text,'foo\r\nbar');
  assert.equal(x.truncated,false);
});
test('refuse invalid paths, alternate names, collisions and special types',()=>{
  for(const path of ['a/./b','../x','a//b','/root','C:/x','x\\y','x:ads','a.\x20','a\0b',
    'CON.txt','a/\u202Ex',Buffer.of(255),'x'.repeat(513)]) {
    assert.throws(()=>open(zip([{name:path}])),/path|encoding/);
  }
  for(const pair of [['x','x'],['a','A'],['é','e\u0301'],['foo','foo/x'],['z/a','z'],['a/b','A/c']])
    assert.throws(()=>open(zip(pair.map(name=>({name})))),/collision/);
  assert.throws(()=>open(zip([{name,attr:0xa1ff0000}])),/path/);
});
test('reject encryption, unsupported methods, ZIP64 and split archives',()=>{
  for(const item of [{flags:1},{flags:64},{method:12},{extra:Buffer.from([1,0,0,0])},
    {extra:Buffer.from([0x75,0x70,0,0])},{size:0xffffffff}])
    assert.throws(()=>open(zip([{name,...item}])),/unsupported/);
  const b=zip([{name}]); b[b.length-18]=1;
  assert.throws(()=>open(b),/unsupported/);
});
test('reject damaged headers, descriptors, malformed data and CRC at the correct stage',async()=>{
  const good=zip([{name:'x',data:'good',flags:8}]);
  for(const i of [0,6,30,good.length-22-47-1,good.length-22-47,good.length-6]){
    const b=Buffer.from(good); b[i]^=1;
    assert.throws(()=>open(b));
  }
  assert.throws(()=>open(good.subarray(0,-1)),/invalid/);
  for(const item of [{packed:Buffer.of(7)},{crc:1,data:'hi'},{size:6,data:'abc'}])
    await assert.rejects(open(zip([{name,...item}])).load(name),/invalid|crc/);
});
test('block binary and nested archives while other files stay readable',async()=>{
  const a=open(zip([{name,data:'ok'},{name:'x',data:'a\0b'},{name:'raw',data:Buffer.of(254)},
    {name:'a.zip',data:zip([])}]));
  for(const x of ['x','raw','a.zip']) await assert.rejects(a.load(x),/binary/);
  assert.equal((await a.load(name)).excerpt().text,'ok');
});
test('reject oversize inputs, entries, cumulative claims and forged small output size',async()=>{
  assert.throws(()=>open(Buffer.alloc(32*1024**2+1)),/limit/);
  for(const [count,size] of [[1,4194305],[17,4194304],[4097,0]])
    assert.throws(()=>open(zip(Array.from({length:count},(_,i)=>({name:String(i),size})))),/limit/);
  const bomb=zip([{name,data:Buffer.alloc(8*1024**2,65),size:4}]);
  await assert.rejects(open(bomb).load(name),/invalid|limit/);
});
test('line limits, Unicode-safe clipping, invalid ranges, dense newlines',async()=>{
  const a=open(zip([{name,data:'😀'.repeat(9000)},{name:'z',data:'\n'.repeat(1000000)}]));
  const x=(await a.load(name)).excerpt();
  assert.equal(x.text,'😀'.repeat(8192));
  assert.ok(x.truncated && x.clipped);
  const rows=await a.load('z');
  assert.equal(rows.excerpt(1,300).end,200);
  assert.equal(rows.excerpt(999999).totalLines,1000000);
  for(const args of [[2,1],[0],['1'],[1.1],[1000001]])assert.throws(()=>rows.excerpt(...args),/range/);
});
test('bound implicit directories and reject invisible line breaks in names',()=>{
  const items=Array.from({length:300},(_,i)=>({name:i+'/'+'d/'.repeat(30)+'file',method:0}));
  assert.throws(()=>open(zip(items)),/limit/);
  assert.throws(()=>open(zip([{name:'demo\u2028path.txt'}])),/path/);
});
