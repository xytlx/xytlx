'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {expand} = require('../adapter/core.cjs');
const row = (r, path) => r.rows.find(x => x.path === path);
function fails(yaml, code, line) {
  assert.throws(() => expand(yaml), e => e.code === code && (!line || e.line === line));
}

test('earlier merge wins, explicit before merge wins, preserve all origins', () => {
  const r = expand('west: &w\n  port: 42\n  ttl: 5\neast: &e\n  port: 77\n  ttl: 9\njob:\n  port: 10\n  <<: [*w, *e]');
  assert.match(r.yaml, /job:\n  port: 10\n  ttl: 5\n$/);
  assert.equal(row(r,'/job/port').sourceLine,8);
  assert.deepEqual(row(r,'/job/port').shadowed.map(s=>[s.sourceLine,s.value]),[[2,'42'],[5,'77']]);
  const ttl = row(r,'/job/ttl');
  assert.deepEqual([ttl.sourceLine,ttl.via[0].anchor,ttl.via[0].line,ttl.via[0].kind],[3,'w',9,'merge']);
  assert.equal(ttl.shadowed[0].sourceLine,6);
  assert.equal(expand(r.yaml).yaml,r.yaml);
});
test('nested scalar and whole sequence aliases inside a compact mapping', () => {
  const r = expand('id: &s "007"\nlist: &xs\n  - item: *s\n    flags:\n      - true\n      - null\ncopy: *xs');
  assert.deepEqual(row(r,'/copy/0/item').via.map(v=>v.line),[7,3]);
  assert.equal(row(r,'/copy/0/item').sourceLine,1);
  assert.equal(row(r,'/copy/0/item').value,'"007"');
  assert.match(r.yaml,/copy:\n  -\n    item: "007"\n    flags:\n      - true\n      - null/);
  assert.equal(expand(r.yaml).yaml,r.yaml);
});
test('whole map replacement is shallow, block merge sequence records actual lines', () => {
  const r=expand('a: &base\n  env:\n    old: 7\n  q: 5\nb: &b\n  <<: *base\n  q: 6\nuse:\n  <<:\n    - *b\n    - *base\n  env:\n    new: 8');
  assert.equal(row(r,'/use/env/old'),undefined);
  assert.ok(row(r,'/use/env').shadowed.some(x=>x.sourceLine===3 && x.value==='7'));
  assert.equal(row(r,'/use/q').via[0].line,10);
  assert.equal(row(r,'/use/q').shadowed[0].via[1].line,6);
  assert.deepEqual(row(r,'/use/q').shadowed.map(x=>x.via[0].line),[10,11]);
});
test('quoted merge key, comments, non-ASCII, pointers and inert prototype keys', () => {
  const r=expand('\ufeff---\r\n"a/~": &n \'it\'\'s # 中文\' # comment\r\n"<<": *n\r\n__proto__: {} \r\nconstructor: []\r\nurl: https://example.invalid/#one\r\n...');
  assert.equal(row(r,'/a~1~0').value,'"it\'s # 中文"');
  assert.equal(row(r,'/<<').sourceLine,2);
  assert.equal(row(r,'/__proto__').value,'{}');
  assert.equal(row(r,'/constructor').value,'[]');
  assert.equal(row(r,'/url').value,'"https://example.invalid/#one"');
  assert.equal(expand(r.yaml).yaml,r.yaml);
});
test('preserve quoted scalar types, exact large integer, empty and plain strings',()=>{
  const r=expand('- "false"\n- "null"\n- "1.2"\n- 900719925474099312345\n- off\n- ""\n- -2.5e+4\n- ~\n- &x yes\n- *x');
  assert.deepEqual(r.rows.map(x=>x.value),['"false"','"null"','"1.2"','900719925474099312345','"off"','""','-2.5e+4','null','"yes"','"yes"']);
});
test('line-specific failure instead of partial output',()=>{
  for (const [input,code,line] of [
    ['x: &a 2\ny: &a 3','duplicateAnchor',2],['x: 2\n"x": 3','duplicateKey',2],
    ['# pre\nx: *later\ny: &later 1','unknown',2],['x: &a\n  y: *a','cycle',2],
    ['x: 1\ny: !unsafe payload','unsupported',2],['%YAML 1.2\n---\nx: 1','unsupported',1],
    ['x: &v 9\ny:\n  <<: *v','merge',3],['x: [a,b]','unsupported',1],
    ['x: 2\n---\ny: 3','unsupported',2],['x: |\n  txt','unsupported',1],
    ['a:\n\tbad: *oops','indent',2],['a:\n  x: 1\n y: 2','indent',3],
    ['x: "broken','quote',1],['x: *x extra','alias',1],['# empty','empty',1],
    ['a: &a\n  v: 1\nb:\n  <<: *a\n  <<: *a','duplicateKey',5],
    ['a: foo: bar','unsupported',1],['x: &a !exec ok','unsupported',1]
  ]) fails(input,code,line);
});
test('bound size, nesting, exponential aliases and masked work',()=>{
  fails('a: '+'x'.repeat(65536),'size');
  fails(Array.from({length:45},(_,i)=>'  '.repeat(i)+'a:').join('\n'),'depth');
  let input='a0: &a0\n  - 1';
  for(let i=1;i<18;i++) input+='\na'+i+': &a'+i+'\n  - *a'+(i-1)+'\n  - *a'+(i-1);
  fails(input,'limit');
  let mask='a0: &a0\n  k: first';
  for(let i=1;i<18;i++) mask+='\na'+i+': &a'+i+'\n  <<: [*a'+(i-1)+', *a'+(i-1)+']\n  k: next';
  fails(mask,'limit');
});
test('indentless lists end at the next mapping key and record both anchor and use',()=>{
  const r=expand('queue: &q\n- id: 1\n  names:\n  - Alice\n  - Xia\n- id: 2\narchive: *q');
  const v=row(r,'/archive/0/names/1');
  assert.equal(v.value,'"Xia"');
  assert.equal(v.via[0].anchorLine,1);
  assert.equal(v.via[0].line,7);
  assert.equal(v.sourceLine,5);
  assert.equal(expand(r.yaml).yaml,r.yaml);
});
test('merging an empty mapping remains an empty mapping, never null',()=>{
  const r=expand('empty: &e {}\nfirst: &a\n  <<: *e\nsecond:\n  <<: *a');
  assert.equal(r.yaml,'empty: {}\nfirst: {}\nsecond: {}\n');
});
test('flow list references cannot smuggle malformed scalars or other documents',()=>{
  fails('x: &v 5\na: [*v]','unsupported',2);
  fails('x: &v 5\ny: *v\n...\nz: 0','unsupported',4);
  fails('root:\n  !run key: text','unsupported',2);
  fails('key: &a\n  value: 1\nuse:\n  <<: [*a, *ghost]','unknown',4);
  fails('v: "\\ud800"','quote',1);
});
test('render size and UTF-8 limits apply even with few lines',()=>{
  fails('k: '+'例'.repeat(23000),'size',1);
  fails('long: &big '+'q'.repeat(34000)+'\nagain: *big','limit');
  const r=expand('base: &v\n  value: "012"\nsink:\n  <<: *v');
  const x=row(r,'/sink/value');
  assert.deepEqual([x.via[0].anchorLine,x.sourceLine,x.outputLine],[1,2,4]);
});
test('mixed arrays and maps cannot flatten a key into an alias or absorb a later sibling',()=>{
  const r=expand('one: &a\n  x: "a"\ntwo: &b\n  x: "b"\nuser:\n  <<:\n  - *a\n  - *b\n  more: true\nother: 4');
  assert.equal(row(r,'/user/x').value,'"a"');
  assert.equal(row(r,'/user/more').value,'true');
  assert.equal(row(r,'/other').value,'4');
  assert.equal(expand(r.yaml).yaml,r.yaml);
});
test('control characters and misleading special plain values stop at source',()=>{
  fails('r: !x hi','unsupported',1);
  fails('x: &x 3\ny: *x\nz: !<tag> hi','unsupported',3);
  fails('foo: 1\nbar: \u0000','unsupported',2);
  fails('x: &x\n  <<: *x','cycle',2);
  fails('x: &foo 2\ny: &foo 3','duplicateAnchor',2);
});
