'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const src = require('node:path').join(__dirname, '../extension/core.js');
const api = () => {
  assert.ok(fs.existsSync(src), 'the shared index must exist');
  return require(src)();
};
test('NFC, mixed case, combining marks, full width hash and scripts', () => {
  assert.deepEqual(api().extract('#Orchid #orchid ＃植物 #花_2 #Été #E\u0301te\u0301 #नमस्ते #2026春 #植物'), ['Orchid','植物','花_2','Été','नमस्ते','2026春']);
});
test('Chinese running text and platform-style closing hashes',()=>{
  assert.deepEqual(api().extract('今天#春游#，又见＃小鸟。 https://ex.test/路线#地图'),['春游','小鸟']);
});
test('fragments, code, numbers, colors and emails are not topics', () => {
  assert.deepEqual(api().extract('https://ex.test/#link https://x/?q=#x a.html#frag /#route [a](#part) a#b.org #456 #___ #aBc #ffff #00fa09 #ff8800AA `#inline` #include <stdio.h> #yes'), ['yes']);
  assert.deepEqual(api().lines('Text #good\n```py\n#bad\n```\n\n #fine\r\n'), ['Text #good','#fine']);
});
test('post frequency, ranked pairs, all/any and diagonal', () => {
  const {index, match, count} = api();
  const d = index(['#A #A #B #C','#B #A #b','#A #d','zero']);
  assert.deepEqual(d.tags.map(t=>[t.key,t.n]), [['a',3],['b',2],['c',1],['d',1]]);
  assert.equal(count(d,'a','a'),3);
  assert.equal(count(d,'c','d'),0);
  assert.equal(count(d,'b','a'),2);
  assert.deepEqual(d.pairs[0], {a:'a',b:'b',n:2});
  assert.deepEqual(match(d,['c','a','b'],'all').map(p=>p.id),[1]);
  assert.deepEqual(match(d,['c','d'],'any').map(p=>p.id),[1,3]);
  assert.equal(match(d,[],'all').length,3);
  assert.equal(d.total,4);
});
test('exhaustive comparisons over all nonempty subsets of four tags', () => {
  const {index, match, count} = api();
  const tags=['alpha','beta','delta','theta'];
  const subsets = Array.from({length:15}, (_,i)=>tags.filter((_,j)=>(1+i)&(1<<j)));
  const d=index(subsets.map(sub=>sub.map(s=>'#'+s).join(' ')));
  for(const a of tags) for(const b of tags)
    assert.equal(count(d,a,b),subsets.filter(s=>s.includes(a)&&s.includes(b)).length);
  for(const keys of subsets) for(const mode of ['all','any'])
    assert.deepEqual(match(d,keys,mode).map(p=>p.id), subsets.flatMap((s,i)=>
      (mode==='all'?keys.every(k=>s.includes(k)):keys.some(k=>s.includes(k)))?[i+1]:[]));
});
test('only counts and tag labels in serialized statistics', () => {
  const {index, stats}=api();
  const d=index(['private sentence #Blue #Cornflower','#BLUE #石头']);
  const result=stats(d);
  assert.deepEqual(Object.keys(result).sort(),['pairs','posts','tagged','tags']);
  assert.deepEqual(result.tags[0], {tag:'Blue', posts:2});
  assert.equal(result.pairs.length,2);
  assert.doesNotMatch(JSON.stringify(result), /private|sentence|http/i);
});
test('code directives and fragment-only URLs do not contaminate a topic list',()=>{
  const {extract}=api();
  assert.deepEqual(extract('#define NAME 42'), []);
  assert.deepEqual(extract('See #Nature, //host/page#book and ftp://host/?x=#frag'),['Nature']);
  assert.deepEqual(extract('A test: `#skip` #April'),['April']);
});
test('clear limits on input and work', () => {
  const {index, lines}=api();
  assert.throws(()=>lines('s'.repeat(500001)),/limit/);
  assert.throws(()=>index(Array(1001).fill('a')), /limit/);
  assert.throws(()=>index([Array.from({length:33},(_,i)=>'#item'+i).join(' ')]), /limit/);
  assert.throws(()=>index(['#'+'a'.repeat(65)]),/limit/);
});
