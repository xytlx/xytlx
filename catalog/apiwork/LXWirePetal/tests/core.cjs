'use strict';
const { test } = require('node:test');
const a = require('node:assert/strict');
const w = require('../src/core.js');
const schema = (fields, tail='') => w.compile('syntax = "proto3"; message M {'+fields+'} '+tail).get('M');
const encode = (m,v) => w.hex(w.encode(m,v)).replaceAll(' ','').toLowerCase();
const decode = (m,s) => w.decode(m,w.unhex(s));
const plain = v => JSON.parse(JSON.stringify(v));
const err = code => e => e.code===code && !!e.en && !!e.zh;
function vector(fields, data, bytes) {
  const m=schema(fields);
  a.equal(encode(m,data),bytes);
  a.deepEqual(plain(decode(m,bytes).value),data);
}

test('wire guide, integer / text / embedded / packed payloads',()=>{
  vector('int32 n=1;', {n:150}, '089601');
  vector('string s=2;', {s:'testing'}, '120774657374696e67');
  vector('message N{int32 n=1;} N child=3;', {child:{n:150}}, '1a03089601');
  vector('repeated int32 x=5;', {x:[1,2,3]}, '2a03010203');
  vector('repeated int32 x=6;', {x:[3,270,86942]}, '3206038e029ea705');
});
test('signed boundaries, 64-bit decimal strings, exact ZigZag',()=>{
  vector('int32 i=1;', {i:-1},'08ffffffffffffffffff01');
  vector('uint32 i=1;', {i:4294967295},'08ffffffff0f');
  vector('int64 i=1;', {i:'-9223372036854775808'},'0880808080808080808001');
  vector('uint64 i=1;', {i:'18446744073709551615'},'08ffffffffffffffffff01');
  vector('sint64 i=1;', {i:'-9223372036854775808'},'08ffffffffffffffffff01');
  vector('repeated sint32 i=1;', {i:[-1,0,1,-2,2147483647,-2147483648]},'0a0e01000203feffffff0fffffffff0f');
});
test('fixed width little endian, finite float and double',()=>{
  vector('fixed32 i=1; sfixed64 j=2;', {i:305419896,j:'-2'}, '0d7856341211feffffffffffffff');
  vector('float f=1; double d=2;', {f:1.5,d:-2}, '0d0000c03f1100000000000000c0');
  vector('repeated sfixed32 s=1;', {s:[-1,0]}, '0a08ffffffff00000000');
  vector('fixed64 z=2;', {z:'18446744073709551615'}, '11ffffffffffffffff');
});
test('binary and strict UTF-8 including leading BOM, scalar defaults, repeated elements',()=>{
  vector('bytes b=1;string t=2;bool on=3;', {b:'AP8=',t:'花',on:true}, '0a0200ff1203e88ab11801');
  vector('repeated string s=1;', {s:['','\ufeff','🌸']},'0a000a03efbbbf0a04f09f8cb8');
  const m=schema('bool b=1; uint64 c=2; string s=3; bytes d=4; repeated int32 n=5; M child=6;');
  a.equal(encode(m,{b:false,c:'0',s:'',d:'',n:[],child:{}}),'3200');
  a.deepEqual(plain(decode(m,'').value),{});
});
test('packed/unpacked blocks concatenate even with explicit false',()=>{
  const m=schema('repeated bool b=1 [packed=false];');
  a.equal(encode(m,{b:[true,false]}),'08010800');
  a.deepEqual(decode(m,'0a02000108000a0101').value.b,[false,true,false,true]);
  a.deepEqual(decode(schema('repeated uint32 i=1;'),'08010802').value.i,[1,2]);
});
test('scope resolution, multiple roots, full tag span, nested offsets and repeated index',()=>{
  const types=w.compile("syntax='proto3'; /* note */ package space.lab; message A { repeated B item=16; } // scoped\nmessage B { uint32 id=1; }");
  const m=types.get('A');
  a.equal(encode(m,{item:[{id:1},{}]}),'8201020801820100');
  const {rows}=decode(m,'8201020801820100');
  a.deepEqual(rows.map(r=>[r.path,r.start,r.tagEnd,r.end]),[['item[0]',0,2,5],['item[0].id',3,4,5],['item[1]',5,7,8]]);
  vector('message N { string z=1; } N child=2;',{child:{z:'x'}},'12030a0178');
  vector('uint32 n=536870911;', {n:1}, 'f8ffffff0f01');
});
test('unknown wire 0/1/2/5 kept in trace, duplicate singular messages merge',()=>{
  const m=schema('M sub=1; uint32 n=2; repeated int32 r=3;');
  const res=decode(m,'2001 290000000000000000 3201ff 3d00000000 0a0410011802 0a021803 10011002');
  a.deepEqual(plain(res.value),{sub:{n:1,r:[2,3]},n:2});
  a.equal(res.rows.filter(r=>r.unknown).length,4);
  a.equal(res.unknown,4);
  a.equal(res.duplicates,2);
});
test('schema rejects unsupported constructs and ambiguity instead of guessing',()=>{
  for(const f of ['oneof x {int32 i=1;}','map<string,string> f=2;','optional bool b=1;', 'enum E{}','Missing x=1;', 'int32 n=1; bool n=2;', 'int32 n=1; bool m=1;', 'int32 n=0;', 'int32 n=19000;','int32 n=536870912;', 'int32 n=01;', 'string n=1[packed=true];','repeated string s=1[packed=false];','int32 a=1','/*']){
    a.throws(()=>schema(f),err('schema'),f);
  }
  for(const s of ['message M{}','syntax="proto2"; message M{}','syntax="proto3"; import "x"; message M{}','syntax="proto3"; message M{} message M{}','syntax="proto3"; message M{} ?']){
    a.throws(()=>w.compile(s),err('schema'));
  }
});
test('invalid JSON, duplicate names, ranges, base64 and wrong shape',()=>{
  const m=schema('uint32 a=1;int64 b=2;uint64 c=3;bool d=4;bytes e=5;string s=6;repeated int32 i=7;');
  for(const bad of [{a:-1},{a:1.5},{a:2**32},{b:123},{b:'9223372036854775808'},{c:'-1'},{c:'18446744073709551616'},{d:1},{e:'!!!!'},{e:'AB=='},{s:'\ud800'},{i:1},{i:[2147483648]},{bad:1},null,[]]){
    a.throws(()=>w.encode(m,bad),err('value'));
  }
  for (const s of ['{"a":1,"\\u0061":2}', '{','{"x":1,}', '[1,]', '{"a":NaN}']) a.throws(()=>w.json(s),err('json'));
  const safe=schema('string constructor=1; string toString=2;');
  a.equal(encode(safe,w.json('{"constructor":"a","toString":"b"}')),'0a0161120162');
  a.throws(()=>w.encode(m,w.json('{"__proto__": {}}')),err('value'));
});
test('truncation, overflow, groups, bad tags, bad strings, packed boundary',()=>{
  const m=schema('uint32 i=1; string s=2; repeated fixed32 n=3; repeated int32 v=4; bool b=5; float f=6;');
  for(const s of ['00','80','08','0b','0f','0a0101','08ffffffffffffffffff02','08ffffffff1f','ffffffff1001','120261','1201ff','1a0100','2201800801','2802','350000807f','391122','4208ff','4dff']){
    a.throws(()=>decode(m,s),e=>err('wire')(e)&&Number.isInteger(e.offset),s);
  }
  for(const s of ['aa0','zz','01:x']) a.throws(()=>w.unhex(s),err('hex'));
});
test('size, nesting, field and packed element budgets fail explicitly',()=>{
  const m=schema('M sub=1; repeated int32 r=2; string t=3;');
  a.throws(()=>w.compile(' '.repeat(65537)),err('limit'));
  a.throws(()=>w.json('['.repeat(5000)),err('limit'));
  a.throws(()=>w.json(' '.repeat(1048577)),err('limit'));
  a.throws(()=>w.encode(m,{t:'a'.repeat(65536)}),err('limit'));
  a.throws(()=>w.decode(m,new Uint8Array(65537)),err('limit'));
  a.throws(()=>decode(m,'1000'.repeat(4097)),err('limit'));
  a.throws(()=>decode(m,'12818001'+'00'.repeat(16385)),err('limit'));
  let v={},s='';
  for(let i=0;i<20;i++){v={sub:v};s='0a'+(s.length/2).toString(16).padStart(2,'0')+s;}
  a.throws(()=>w.encode(m,v),err('limit'));
  a.throws(()=>decode(m,s),err('limit'));
});
test('numeric tokens cannot silently round into an integral value or underflow',()=>{
  const m=schema('int32 n=1; repeated uint32 a=2; double value=3; float sample=4;');
  for(const s of ['{"n":1.0000000000000000000001}','{"a":[1.0]}','{"n":1e-900}','{"value":1e999}','{"sample":1e-60}']){
    a.throws(()=>w.encode(m,w.json(s)),e=>['json','value'].includes(e.code),s);
  }
  a.equal(encode(m,w.json('{"value":2.5e0,"sample":1.5}')),'190000000000000440250000c03f');
});
test('strict declaration and wire boundaries',()=>{
  const m=schema('uint32 n=1;');
  for(const s of ['088100','088000','8a800000','12'+ '80'.repeat(5)+'00']){
    a.throws(()=>decode(m,s),err('wire'),s);
  }
  a.throws(()=>schema('message X { } X X=1;'),err('schema'));
  a.throws(()=>schema('message A{}','message Empty { optional bool b = 1; }'),err('schema'));
});
test('deterministic malformed data never escapes as an unhandled exception',()=>{
  const m=schema('int32 i=1;string s=2;repeated uint32 r=3; M child=4;');
  let state=591;
  function next(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state>>>24;}
  for(let i=0;i<2000;i++){
    const bytes=Uint8Array.from({length:next()%80},next);
    try{
      const {rows}=w.decode(m,bytes);
      for(const r of rows) a.ok(r.start<r.tagEnd&&r.tagEnd<=r.end&&r.end<=bytes.length);
    }catch(e){a.ok(e.code==='wire'||e.code==='limit',String(e));}
  }
});
