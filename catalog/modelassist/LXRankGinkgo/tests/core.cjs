'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {rank} = require('../adapter/core.cjs');
const hit = (id,text) => ({id,text});
const src = (name,...results) => ({name,results});
const request = (query,...sources) => ({query,sources});
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-10, a+' vs '+b);
const a = hit('a','blue fish'), b = hit('b','red red');
test('two equal lengths, repeated word, two original positions and Top K',()=>{
  const q=request('RED red',src('X',a,b),src('Y',b));
  const out=rank({...q,topK:1,textWeight:0.6});
  assert.equal(out.count,2);
  assert.equal(out.results.length,1);
  const r=out.results[0];
  assert.deepEqual([r.rank,r.initial,r.id,r.length],[1,2,'b',2]);
  near(r.bm25,Math.log(2)*2*2.2/3.2);
  near(r.rrf,1/62+1/61);
  near(r.score,1);
  near(r.textPart,0.6);
  near(r.rankPart,0.4);
  assert.deepEqual(r.positions.map(p=>[p.source,p.rank]),[['X',2],['Y',1]]);
  assert.equal(r.matches[0].tf,2);
  assert.equal(r.matches[0].df,1);
  assert.deepEqual(q.sources[0].results,[a,b]);
});
test('length normalization, extremes invert ordering and recompute from parts',()=>{
  const q=request('blue',src('X',a,hit(2,'blue')));
  const out=rank({...q,textWeight:1});
  const r=out.results[0];
  assert.equal(r.id,2);
  near(r.bm25,Math.log(1.2)*2.2/(1+1.2*(0.25+0.75/1.5)));
  near(out.results[1].score,out.results[1].bm25/out.maxBM25);
  assert.equal(rank({...q,textWeight:0}).results[0].id,'a');
});
test('typed IDs, distinct text variants and original slots, no duplicate boost',()=>{
  const one=hit(1,'x'), letter=hit('1','x');
  const q=request('x',src('__proto__',one,one,hit(1,'X'),letter,hit('01','x')),src('B',one));
  const out=rank(q);
  assert.equal(out.count,4);
  assert.equal(out.duplicates,1);
  assert.equal(out.conflicts,1);
  const r=out.results[0];
  near(r.rrf,2/61);
  assert.deepEqual(r.positions.map(p=>p.counted),[true,false,true]);
  assert.equal(r.conflict,true);
  assert.equal(out.results.find(x=>x.id==='1').conflict,false);
  near(out.results.find(x=>x.text==='X').rrf,1/63);
});
test('Chinese tokens, width folding, exact raw output',()=>{
  const q=request('珊瑚 AI',src('A',b,hit('b ','　珊瑚 ＡＩ。')));
  const r=rank(q).results[0];
  assert.equal(r.text,'　珊瑚 ＡＩ。');
  assert.deepEqual(r.matches.map(m=>m.term),['珊','瑚','ai']);
});
test('empty sources, empty query, stable ties, zero matches and punctuation',()=>{
  assert.deepEqual(rank(request('')).results,[]);
  const q=request('',src('Z',b),src('A',a),src('Empty'));
  const out=rank(q);
  assert.equal(out.textWeight,0);
  assert.deepEqual(out.results.map(x=>x.id),['b','a']);
  near(out.results[0].score,1);
  const r=rank({...request('x',src('A',hit(0,'...'))),textWeight:1}).results[0];
  near(r.score,0);
});
test('bounded and strict input, no extra command or path options',()=>{
  const q=request('x',src('X',a));
  for(const bad of [null,[],{}, {...q,query:5},{...q,topK:0},{...q,topK:2.2},{...q,textWeight:1.2},
    {...q,path:'file'},request('a'.repeat(257)),request('x',src('X'),src('X')),request('x',src('  ')),
    request('x',src('X',hit({},'a'))),request('x',src('X',hit(1,' '))),request('x',src('X',...Array(501).fill(a)))])
    assert.throws(()=>rank(bad),e=>e instanceof RangeError);
});
