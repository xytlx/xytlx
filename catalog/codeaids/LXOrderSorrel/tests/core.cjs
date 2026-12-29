'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {compare, arrays} = require('../adapter/core.cjs');
test('default order, distinct types, missing vs null, literal paths', () => {
  const r = compare('{"b":true,"a/b~":[1,"1"],"n":null}', '{"a/b~":["1",1],"b":true,"x":null}');
  assert.equal(r.equivalent,false);
  assert.deepEqual(r.differences.map(d=>d.pointer), ['/a~1b~0/0','/a~1b~0/1','/n','/x']);
  assert.deepEqual(r.differences.map(d=>d.kind),['type','type','removed','added']);
  assert.equal(r.differences[2].left,'null');
  assert.equal(r.differences[2].right,null);
  assert.equal(r.ignored[0].kind,'keys');
  assert.equal(compare('false','0').differences[0].kind,'type');
});
test('only selected arrays, including escaped paths, compare as bags',()=>{
  const a='{"v":[1,2],"~/":[{"b":1,"a":2},2,2]}';
  const b='{"v":[2,1],"~/":[2,2,{"a":2,"b":1}]}';
  const r=compare(a,b,['/~0~1']);
  assert.deepEqual(r.differences.map(d=>d.pointer),['/v/0','/v/1']);
  assert.deepEqual(r.ignored.map(d=>d.kind),['order','keys']);
  assert.equal(r.ignored[1].leftPointer,'/~0~1/0');
  assert.equal(r.ignored[1].rightPointer,'/~0~1/2');
  assert.deepEqual(arrays(a,b),['/v','/~0~1']);
  const s=compare(a,b,['/~0~1','/v']);
  assert.equal(s.equivalent,true);
  assert.equal(s.normalized.left,s.normalized.right);
  assert.equal(compare('[[2,1]]','[[1,2]]',['']).equivalent,false);
  assert.equal(compare('[[2,1]]','[[1,2]]',['/0']).equivalent,true);
});
test('multiset cancellation preserves occurrences and original indices',()=>{
  const r=compare('[2,1,1]','[1,2]',['']);
  assert.deepEqual(r.differences.map(d=>[d.leftPointer,d.rightPointer,d.kind]),[['/2',null,'removed']]);
  assert.equal(r.ignored[0].kind,'order');
  assert.equal(compare('[1,1]','[1,"1"]',['']).differences.length,2);
  assert.equal(compare('{"":[3,4]}','{"":[4,3]}',['/']).equivalent,true);
});
test('numbers survive without binary floating point and avoid exponent inflation',()=>{
  for(const [a,b] of [['9007199254740992','9007199254740993'],['0.1234567890123456789001','0.1234567890123456789002'],['1e99999','2e99999'],['1e-500','0']]){
    const r=compare(a,b);
    assert.equal(r.equivalent,false);
    assert.equal(r.differences[0].left,a);
    assert.equal(r.normalized.right,b);
  }
  for (const [a,b] of [['1.000','1e0'],['-0','0'],['2100e-2','21'],['1e99999999999999999999','10e99999999999999999998']]){
    const r=compare(a,b);
    assert.ok(r.equivalent && r.normalized.left===r.normalized.right);
    assert.equal(r.ignored[0].kind,'number');
  }
});
test('object keys retain lexical order and are safe as data',()=>{
  const r=compare('{"2":2,"11":11,"__proto__":null}','{"__proto__":null,"11":11,"2":2}');
  assert.ok(r.equivalent);
  assert.equal(r.normalized.left,'{"11":11,"2":2,"__proto__":null}');
  assert.ok(compare('"\\u0041"','"A"').equivalent);
  assert.ok(!compare('"a"','"A"').equivalent);
});
test('malformed data, ambiguous keys and unsafe sizes fail closed',()=>{
  for(const a of ['', '00','1.', '1e+', '+1','1 2','[1,]','{"x":1,}','{"x":1,"\\u0078":2}','NaN','"\\x20"','"\t"','{}x','['.repeat(70)+']'.repeat(70), ' '.repeat(262145),'['+'0,'.repeat(12000)+'0]']){
    assert.throws(()=>compare(a,'1'), e=>!!e.code);
  }
  for(const rules of [['/a~'],['/bad'], ['/a/00'], ['a'],['/a','/a/0'],['/a','/a'],[3],'/a']){
    assert.throws(()=>compare('{"a":[[]]}','{"a":[[]]}',rules),e=>!!e.code);
  }
  assert.throws(()=>compare('{"a":[]}','{"a":1}',['/a']));
});
test('deterministic equivalence invariant across original permutations',()=>{
  for(let i=0;i<100;i++){
    const a = Array.from({length:i%17},(_,j)=>[null,1,false,'1',{a:[0,1]},2][(j*i)%6]);
    const b = a.slice().reverse();
    if(i%2) b.push(1);
    const r=compare(JSON.stringify(a),JSON.stringify(b),['']);
    assert.equal(r.equivalent,i%2===0);
    assert.equal(r.equivalent,r.normalized.left===r.normalized.right);
  }
});
