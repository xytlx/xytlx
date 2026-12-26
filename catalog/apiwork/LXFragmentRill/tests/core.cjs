'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const run = (texts, i=0) => require('../src/core.js').analyze(
  texts.map((text,k)=>({name:k+'.gql',text})),i);
const codes = result => result.issues.map(e=>e.code);
test('diamond with cross-file references, same-name operation and fragment',()=>{
  const r = run(['query A{ ...A ...B ...A } mutation Save{ m } subscription S{ s }',
    'fragment B on T{...C} fragment A on T{...C}', 'fragment C on T{id} fragment D on T{q}']);
  assert.deepEqual(r.order.map(d=>d.name),['A','A','C','B']);
  assert.deepEqual(r.ops.map(d=>d.kind),['query','mutation','subscription']);
  assert.deepEqual(codes(r),['unused']);
  assert.equal(r.ok,true);
  assert.equal(r.order[2].file,2);
  const {output}=require('../src/core.js');
  assert.equal(output(r,false),'query A{ ...A ...B ...A }\n\nfragment A on T{...C}\n\nfragment C on T{id}\n\nfragment B on T{...C}\n');
});
test('strings, inline spreads, comments and input objects do not add dependencies',()=>{
  const block='"""raw\r\n  # ...Bad { "\r\n  \\""" } \r\n"""';
  const doc='# ...Bogus\rquery Read($w: Custom = {mode: [A,B]}) @custom(a:11.0e+3){\r\n'+
    ' field(arg:"x\\"...No", b:'+block+') { ... on U {... @skip(if:false) { ... # decoy\r\n Real }}}}';
  const r=run([doc,'fragment Real on U{a}']);
  assert.equal(r.ok,true);
  assert.deepEqual(r.ops[0].refs.map(x=>x.name),['Real']);
  assert.equal(r.ops[0].refs[0].line,6);
  const {pretty,lex}=require('../src/core.js');
  const print=pretty(doc);
  assert.ok(print.includes(block));
  assert.match(print,/\n  field\(/);
  assert.equal(pretty(print),print);
  const tokens=s=>lex(s).map(x=>x.value);
  assert.deepEqual(tokens(print),tokens(doc));
});
test('shorthand, multiple operations and safe names',()=>{
  const r=run(['{...constructor} query Second { ...__proto__ }','fragment __proto__ on Q { id } fragment constructor on Q { a }'],1);
  assert.equal(r.ops[0].name,'');
  assert.equal(r.ok,true);
  assert.equal(r.order[1].name,'__proto__');
  assert.deepEqual(r.issues,[]);
});
test('cycle points to closing edge, missing has source, unrelated healthy op can export',()=>{
  const docs=['query Ok {id}\nquery Bad{...A}', 'fragment A on T{...B}\nfragment B on T{\n ...A\n ...Missing\n}'];
  const r=run(docs,1);
  assert.equal(r.ok,false);
  assert.equal(r.issues.find(e=>e.code==='cycle').line,3);
  assert.equal(r.issues.find(e=>e.code==='missing').line,4);
  assert.equal(run(docs).ok,true);
  assert.throws(()=>require('../src/core.js').output(r));
});
test('duplicate operations and fragments are ambiguous, disconnected cycles are unused',()=>{
  const r=run(['query A{...F} mutation A{x} fragment F on Q{x} fragment F on Q{y} fragment G on Q{...G}']);
  assert.equal(r.ok,false);
  assert.equal(codes(r).filter(k=>k==='duplicate').length,4);
  assert.ok(codes(r).includes('cycle'));
  assert.ok(codes(r).includes('unused'));
});
test('reject broken input, unsupported SDL and unterminated literals with locations',()=>{
  for(const text of ['query Q {id','query { ... }','query { f(v:"abc) }','query {f(a:"""open)}','type X {id:ID}','fragment on X {id}', 'query Q { f(v: [1, 3) }']){
    const r=run(['\n'+text]);
    assert.equal(r.ok,false,text);
    assert.ok(r.issues.some(e=>e.line===2),text);
  }
  assert.equal(run(['fragment F on Q{x}']).ok,false);
});
test('pretty printer separates fields without changing arguments, aliases, directives or comments',()=>{
  const {pretty}=require('../src/core.js');
  assert.equal(pretty('query X($id:ID!){a:b(id:$id)@extra(config:{xs:[1,2]}){name ...F # note\nid}}'),
    'query X($id: ID!) {\n  a: b(id: $id) @extra(config: {xs: [1, 2]}) {\n    name\n    ...F # note\n    id\n  }\n}');
});
test('library round trip and explicit rejection of foreign data',()=>{
  const {save,open}=require('../src/core.js');
  const files=[{name:'天气.graphql',text:'\r\n# note\r\nquery A{x} query B{y}'}];
  assert.deepEqual(open(save(files,1)),{files,index:1});
  for(const bad of ['hi','{}',save(files,1).replace('天气.graphql','../bad'),save(files,1).replace('"index":1','"index":-1')])
    assert.throws(()=>open(bad));
});
test('deep chain uses no recursive call stack',()=>{
  const n=3000;
  const r=run(['{ ...F0 }\n'+Array.from({length:n},(_,i)=>'fragment F'+i+' on T { '+(i===n-1?'id':'...F'+(i+1))+' }').join('\n')]);
  assert.equal(r.order.length,n+1);
  assert.equal(r.ok,true);
});
test('empty selection and reserved names do not pass as usable operations',()=>{
  for(const doc of ['query X { # later\n }','query X { viewer { } }']){
    assert.ok(codes(run([doc])).includes('syntax'));
  }
  assert.equal(run(['query X { f(arg:{}) }']).ok,true);
});
test('nested inline fragments and arbitrary strings keep token data in the exported document',()=>{
  const value='"""north\r\n  ...Ghost\r\nsouth"""';
  const r=run(['query Q { f(unknown:{foo:'+value+'}) @custom(if:false) { ... on Node { ... @alias { ...Info } } } }','fragment Info on Item { name }']);
  const {output}=require('../src/core.js');
  assert.ok(output(r,true).includes(value));
  assert.equal(r.order.length,2);
});
test('duplicates outside the selected operation do not silently resolve a reachable ambiguity',()=>{
  const docs=['query Clean {id} query Broken {...X}', 'fragment X on Q{v}\nfragment X on Q{a}'];
  assert.ok(run(docs).ok);
  assert.equal(run(docs,1).ok,false);
  assert.ok(codes(run(docs,1)).includes('ambiguous'));
});
