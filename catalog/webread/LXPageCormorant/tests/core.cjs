const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Pages, lines, additions, integer, locale } = require('../extension/core.js');

test('a short last page and explicit boundaries', () => {
  const p = new Pages(Array.from({length:12}, (_,i)=>i+1), 5);
  assert.equal(p.total,3);
  assert.equal(p.go(3),true);
  assert.deepEqual(p.visible,[11,12]);
  for (const bad of [0,4,1.5,'','2e0','-1']) assert.equal(p.go(bad),false);
  assert.equal(p.page,3);
  assert.equal(p.go('2'),true);
  assert.equal(p.start,5);
  assert.equal(p.end,10);
});

test('reflow keeps the first visible position, even among duplicate lines', () => {
  const p=new Pages(Array(21).fill('same'),5);
  p.go(3);
  assert.equal(p.resize(3),true);
  assert.equal(p.page,4);
  for(const bad of [0,101,2.5,NaN,Infinity]) assert.equal(p.resize(bad),false);
  assert.equal(p.size,3);
  assert.equal(integer('05',100),5);
});

test('prepend and append stay separate until acceptance, re-order and recycling fail', () => {
  const initial=[{},{},{},{}], p=new Pages(initial,2);
  const a={}, b={}, updated=[a,...initial,b];
  p.go(2);
  assert.deepEqual(additions(initial,updated),[a,b]);
  assert.deepEqual(p.visible,initial.slice(2));
  for(const changed of [initial.slice(1),initial.toReversed(),[a,...initial.slice(1)]])
    assert.equal(additions(initial,changed),null);
  p.adopt(updated);
  assert.ok(p.visible.includes(initial[2]));
  assert.equal(p.total,3);
});

test('every row appears once for sizes 1 to 100', () => {
  const items=Array.from({length:231},(_,i)=>i);
  for(let size=1;size<=100;size++) {
    const p=new Pages(items,size), out=[];
    for(let i=1;i<=p.total;i++){p.go(i);out.push(...p.visible);}
    assert.deepEqual(out,items);
  }
});

test('plain lines preserve duplicates and whitespace and reject empty or excessive input', () => {
  assert.deepEqual(lines('  A  \r\n\t\r\n水\r水\n<img>'),['  A  ','水','水','<img>']);
  assert.throws(()=>lines('  \n'),/empty/);
  assert.throws(()=>lines('a\n'.repeat(10001)),/limit/);
  assert.throws(()=>lines('x'.repeat(1000001)),/limit/);
});

test('only explicit Simplified Chinese opts in',()=>{
  for(const pref of [undefined,'zh','zh-TW','EN','invalid',null]) assert.equal(locale(pref),'en');
  assert.equal(locale('zh-CN'),'zh-CN');
});
