'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const core=require('../adapter/core.cjs');
const GiB = 1073741824;
const base = {name:'Lake',unit:'GiB',mode:'gpu',budget:8,fixed:1,reserve:1,
  weights:{bytes:4294967296},cache:{bytesPerToken:131072},context:4096,sessions:2,uncertainty:0};
function calc(changes={}) {
  assert.equal(typeof core.compare,'function','Compare a user scenario');
  return core.compare({cases:[{...base,...changes}]}).results[0];
}
test('weights once, cache per session, reserve protected separately',()=>{
  const r=calc(), p=r.pools[0];
  assert.equal(r.status,'within');
  assert.equal(r.maxContext,8192);
  assert.equal(p.nominal.weightBytes,4*GiB);
  assert.equal(p.nominal.cacheBytes,GiB);
  assert.equal(p.nominal.usedBytes,6*GiB);
  assert.equal(p.nominal.plannedBytes,7*GiB);
  assert.equal(r.remainingBytes,GiB);
  assert.equal(calc({sessions:4}).remainingBytes,0);
  assert.equal(calc({context:8192}).status,'edge');
  assert.equal(calc({context:8193}).pools[0].nominal.shortfallBytes,262144);
});
test('GB and GiB differ, decimal bits and measured total are converted once',()=>{
  const r=calc({unit:'GB',mode:'unified',weights:{parameters:8e9,bits:4.5},
    cache:{measuredBytes:3000000,tokens:1000,sessions:3}});
  assert.equal(r.pools[0].pool,'unified');
  assert.equal(r.weightBytes,4500000000);
  assert.equal(r.bytesPerToken,1000);
  assert.equal(r.maxContext,750000);
  assert.equal(calc({unit:'GB'}).remainingBytes,631290880);
  assert.equal(calc({mode:'cpu',weights:{size:4}}).pools[0].pool,'cpu');
});
test('one byte below threshold and measured non-integer rate',()=>{
  const c={unit:'GB',fixed:0,reserve:0,budget:0.3,weights:{size:0.1},
    cache:{measuredBytes:2,tokens:3,sessions:1},sessions:1,context:300000000};
  assert.equal(calc(c).maxContext,300000000);
  assert.equal(calc(c).remainingBytes,0);
  const r=calc({...c,weights:{bytes:100000001}});
  assert.equal(r.status,'over');
  assert.equal(r.maxContext,299999998);
  assert.equal(r.remainingBytes,-1);
});
test('separate GPU and CPU budgets never cancel each other out',()=>{
  const cpu={budget:3,fixed:0.5,reserve:0.5,weightPercent:50,cachePercent:25};
  const r=calc({mode:'split',cpu});
  assert.equal(r.pools[0].nominal.remainingBytes,3.25*GiB);
  assert.equal(r.pools[1].nominal.remainingBytes,-GiB/4);
  assert.equal(r.maxContext,0);
  assert.equal(r.limitingPool,'cpu');
  assert.equal(r.status,'over');
  assert.equal(calc({mode:'split',cpu:{...cpu,cachePercent:0}}).maxContext,16384);
  assert.equal(calc({mode:'split',cpu:{...cpu,budget:2,cachePercent:0}}).maxContext,0);
  assert.equal(calc({mode:'split',cpu:{...cpu,budget:8,cachePercent:100}}).maxContext,20480);
});
test('stress bounds move weights and KV only, test current and maximum contexts',()=>{
  const r=calc({uncertainty:25});
  assert.equal(r.status,'uncertain');
  assert.equal(r.remainingLowBytes,-GiB/4);
  assert.equal(r.remainingHighBytes,2.25*GiB);
  assert.equal(r.maxContextLow,3276);
  assert.equal(r.maxContextHigh,16384);
  assert.equal(calc({uncertainty:25,context:18000}).status,'over');
  assert.equal(calc({fixed:8}).maxContext,0);
  assert.equal(calc({budget:1000,cache:{bytesPerToken:1}}).maxContext,2147483647);
});
test('invalid, excessive and ambiguous inputs fail closed',()=>{
  assert.equal(typeof core.compare,'function');
  for (const c of [{sessions:0},{sessions:1.5},{budget:null},{unit:'GB '},{name:'  '},{name:'x\ny'},
    {context:'4096'},{weights:{size:1,bytes:2}},{cache:{bytesPerToken:0}},{mode:'split'},
    {cpu:{}},{uncertainty:100},{weights:{parameters:1}},{fixed:-1},{reserve:Infinity},
    {cache:{measuredBytes:2,tokens:3}},{path:'anything'},{weights:{bytes:2**54}}])
    assert.throws(()=>calc(c),RangeError);
  for(const b of [null,[],{cases:[]},{cases:Array(33).fill(base)},{cases:[null]},{cases:[base],other:0}])
    assert.throws(()=>core.compare(b),RangeError);
});
test('batch is independent and bilingual, labels are data',()=>{
  assert.equal(typeof core.compare,'function');
  const b={cases:[base,{...base,name:'<Lake> 测试',budget:1}]};
  const copy=structuredClone(b),r=core.compare(b,'zh-CN');
  assert.deepEqual(b,copy);
  assert.deepEqual(r.results.map(x=>x.status),['within','over']);
  assert.equal(r.results[1].name,'<Lake> 测试');
  assert.match(r.assumptions.join(''),/缓存/);
  assert.match(core.compare(b).assumptions.join(''),/cache/i);
});
