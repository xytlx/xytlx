'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const file = path.resolve(__dirname,'../adapter/core.cjs');
const K = fs.existsSync(file) ? require(file) : {};
const raw = String.raw;
test('nested values keep exact spellings, escaped keys and paired surrogate widths', () => {
  const s = raw`{"x\u002F~":["한\u4E2D\uD83D\uDE80🚀",{"__proto__":"a\tb"}],"a":true,"b":1e400}`;
  const [a,b] = K.parse(s);
  assert.equal(a.path,'/x~1~0/0');
  assert.equal(b.path,'/x~1~0/1/__proto__');
  assert.equal(b.value,'a\tb');
  assert.equal(a.value,'한中🚀🚀');
  assert.equal(s.slice(a.start,a.end),a.raw);
  assert.deepEqual(a.points.map(p=>s.slice(p.start,p.end)),['한','\\u4E2D','\\uD83D\\uDE80','🚀']);
  assert.equal(a.points[2].code,'U+1F680');
  assert.equal(a.points[3].column,4);
});
test('valid but wrong Hangul after LF points to its exact six source units',()=>{
  const source = '{\r\n  "a":"🌏\\n\\uD55C\\uAE00"}';
  const [node]=K.parse(source);
  const d=K.diff(node,'🌏\n한길');
  assert.equal(d.count,1);
  const f=d.first;
  assert.deepEqual([f.actual.code,f.expected.code,f.line,f.column],['U+AE00','U+AE38',2,2]);
  assert.equal(source.slice(f.start,f.end),'\\uAE00');
  assert.deepEqual([f.sourceLine,f.sourceColumn],[2,17]);
});
test('gaps align without shifting the suffix; empty values have an insertion point',()=>{
  const d=K.diff(K.parse('"ab🚀"')[0],'a中b🚀');
  assert.deepEqual([d.count,d.first.start,d.first.end,d.first.actual,d.first.expected.char],[1,2,2,null,'中']);
  const tail=K.diff(K.parse('"a\\n"')[0],'a\nb');
  assert.deepEqual([tail.first.line,tail.first.column,tail.first.start],[2,1,4]);
  assert.equal(K.diff(K.parse('""')[0],'🌕').first.start,1);
  assert.equal(K.diff(K.parse('"a"')[0],'').first.expected,null);
  assert.equal(K.diff(K.parse('"é"')[0],'é').count,2);
  assert.equal(K.diff(K.parse('"a"')[0],'a').first,null);
});
test('every malformed document fails with a location including truncated input',()=>{
  for(const s of ['','"a','"\\','"\\q"','"\\u00xx"','"a\n"','"\\uD800"','"\\uDC00"','{"a":','[1,]','{"x":1,}','{"x":1 "y":3}','{}{}','00','1.','-1e','NaN','[true false]','{"x":1,"\\u0078":2}','[1,\u00a02]']){
    assert.throws(()=>K.parse(s),e=>Number.isInteger(e.offset)&&e.line>0&&e.column>0,s);
  }
  assert.throws(()=>K.parse('[\n "🌟\\q"]'),e=>e.line===2 && e.column===5);
  assert.throws(()=>K.parse('['.repeat(50)+']'.repeat(50)));
  assert.throws(()=>K.parse(' '.repeat(32769)));
  assert.throws(()=>K.parse(JSON.stringify(Array(513).fill('x'))));
  assert.equal(K.parse(' [false, true, null, -12.34E+5] ').length,0);
});
test('a repair splices one exact escape, preserving paths, large numbers and formatting',()=>{
  const s=' { "n": 9007199254740993, "msg":"\\\\u4E2D\\\\nB", "path":"C:\\\\new\\\\test" }\r\n';
  const [a,b]=K.parse(s);
  assert.equal(a.value,'\\u4E2D\\nB');
  assert.equal(b.value,'C:\\new\\test');
  const options=K.options(a);
  assert.deepEqual(options.map(x=>x.after),['中','\n']);
  assert.equal(K.apply(s,options[0]),s.replace('\\\\u4E2D','中'));
  assert.equal(K.apply(s,options[1]),s.replace('\\\\n','\\n'));
  assert.throws(()=>K.apply(' '+s,options[1]));
  assert.throws(()=>K.apply(s,{...options[0],after:'wrong'}));
  assert.equal(K.options(K.parse('"\\u4E2D"')[0]).length,0);
});
test('a second escape can be an entire emoji, a quote, or a literal slash',()=>{
  const s=JSON.stringify('\\uD83D\\uDE80,\\" ,\\\\n,\\uD800,\\uDFFF');
  const opts=K.options(K.parse(s)[0]);
  assert.deepEqual(opts.map(x=>x.after),['🚀','"','\\']);
  for(const option of opts) assert.doesNotThrow(()=>JSON.parse(K.apply(s,option)));
});
test('generated JSON strings agree with JSON.parse and retain consecutive spans',()=>{
  for(let i=0;i<260;i++){
    const v=String.fromCodePoint(i)+'站🔎'+String.fromCharCode(i*17)+'\\n"';
    const s=JSON.stringify(v);
    const [a]=K.parse(s);
    assert.equal(a.value,JSON.parse(s));
    assert.equal(a.points.map(p=>s.slice(p.start,p.end)).join(''),s.slice(1,-1));
  }
});
test('bounded alignment accepts large differing strings without a quadratic table',()=>{
  const d=K.diff(K.parse('"'+ 'a'.repeat(12000)+'"')[0],'b'.repeat(12000));
  assert.equal(d.count,12000);
  assert.equal(d.mode,'position');
});
