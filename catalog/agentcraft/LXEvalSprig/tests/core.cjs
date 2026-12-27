'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const engine = path.join(__dirname,'../adapter/core.cjs');
const evaluate = suite => {
  assert.ok(fs.existsSync(engine), 'shared evaluation engine required');
  return require(engine).evaluate(suite);
};
const a = {tool:'read',args:{opts:{cost:1.1,mode:'local'}},status:'ok'};
const b = {tool:'save',status:'ok'};
const c = {tool:'mail'};
const required = {kind:'require',tool:'read'};
const deny = {kind:'forbid',tool:'mail'};
const sequence = {kind:'order',tools:['read','save']};
const count = {kind:'count',tool:'save',min:1,max:1};
const cost = {kind:'arg',tool:'read',path:'opts.cost',value:1,tolerance:0.1};
const mode = {kind:'arg',tool:'read',path:'opts.mode',value:'local'};
const outcome = {kind:'status',tool:'save',status:'ok'};
const suite = (rules,events=[a,b])=>({cases:[{id:'x',rules}],baseline:{x:[a,b]},candidate:{x:events}});
const check = (rules,events)=>evaluate(suite(rules,events)).cases[0].candidate;
test('typed values and inclusive tolerance pass; order permits intervening calls',()=>{
  const r=check([required,deny,sequence,count,cost,mode,outcome],[a,{tool:'list'},b]);
  assert.equal(r.state,'pass'); assert.equal(r.checks.length,7);
  assert.equal(check([{kind:'arg',tool:'read',path:'opts.cost',value:'1.1'}],[a]).state,'fail');
});
test('first provable mismatch beats rule order; adjacent context is one-based',()=>{
  const row=evaluate(suite([sequence,count,deny,outcome],[a,c,{tool:'save',status:'error'},b])).cases[0];
  assert.equal(row.change,'regression');
  assert.equal(row.candidate.first.index,2);
  assert.equal(row.candidate.first.rule,3);
  assert.deepEqual(row.candidate.context.map(e=>e.tool),['read','mail','save']);
  assert.equal(row.candidate.checks[1].index,4);
  assert.equal(row.candidate.checks[3].actual,'error');
});
test('subsequence can repeat and cannot fail prematurely',()=>{
  const order={kind:'order',tools:['read','save','save']};
  assert.equal(check([order],[b,a,b,b]).state,'pass');
  assert.equal(check([order],[b,a,b]).first.index,4);
  assert.equal(check([required],[]).first.index,1);
  assert.equal(check([count],[a]).first.reason,'tooFew');
  assert.equal(check([deny],[]).state,'pass');
});
test('known missing field fails, unrecorded values stay missing, later explicit failure wins',()=>{
  assert.equal(check([mode],[{tool:'read',args:{}}]).state,'fail');
  assert.equal(check([outcome],[{tool:'save'}]).state,'missing');
  assert.equal(check([cost],[{tool:'read'}]).state,'missing');
  assert.equal(check([cost],[{tool:'read'},{tool:'read',args:{opts:{cost:1.11}}}]).first.index,2);
  assert.equal(check([mode],[]).first.reason,'required');
  assert.equal(check([{...mode,path:'constructor.name',value:'Object'}],[a]).state,'fail');
});
test('isolates invalid rules and missing cases, flags unmatched runs',()=>{
  const rows=[{id:'i',rules:[{...count,min:2}]},{id:'m',rules:[required]},{id:'b',rules:[required]}];
  const r=evaluate({cases:rows,baseline:{m:[a],b:[],extra:[]},candidate:{b:[a]}});
  assert.deepEqual(r.cases.map(x=>x.change),['invalid','missing','improved']);
  assert.equal(r.cases[1].candidate.state,'missing');
  assert.equal(r.cases[0].baseline.state,'invalid');
  assert.deepEqual(r.unmatched.baseline,['extra']);
  assert.equal(r.summary.improved,1);
  for(const rule of [{...cost,tolerance:-1},{...count,max:1.1},{...mode,path:'a..b'},{kind:'other'},null,{...required,typo:''}]){
    assert.equal(check([rule]).state,'invalid');
  }
  assert.equal(check([]).state,'invalid');
});
test('rejects malformed envelopes and enforces limits without mutating input',()=>{
  const s=suite([required]); const orig=structuredClone(s);
  evaluate(s);assert.deepEqual(s,orig);
  for(const bad of [null,{}, {...s,cases:s.cases.concat(s.cases)},suite([required],['bad']),
    {...s,path:'input.json'},suite([required],Array(501).fill(a)),suite([required],[{tool:'t',args:{n:Infinity}}]),
    suite([required],[{tool:'t',args:{n:'x'.repeat(1048577)}}])]){
    assert.throws(()=>evaluate(bad),/shape|limit|duplicate|event|number/);
  }
});
test('keys resembling built-ins never look up missing inherited runs',()=>{
  const r=evaluate({cases:[{id:'toString',rules:[required]}],baseline:{},candidate:{}});
  assert.equal(r.cases[0].change,'missing');
});
test('large magnitudes do not silently widen tolerance',()=>{
  const event={tool:'read',args:{n:8000000000000001}};
  assert.equal(check([{...cost,path:'n',value:8000000000000000,tolerance:0.01}],[event]).state,'fail');
});
