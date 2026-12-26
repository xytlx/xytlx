'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const {parse,print,merge,remove,restore,read,encode,diff,check,verify,kind}=require('../core.js');
const item=(name,body)=>({name,body});
const group=(...items)=>({name:'Set A',items,rules:[]});
const ab=group(item('A',null),item('B',false));

test('flat or nested JSON retains numbers literally',()=>{
  const src='[true,null,false,0,-0,9007199254740993,0.100000000000000001,1e9999,{"line":"a\\nb"}]';
  assert.equal(print(parse(src)),src);
  assert.equal(diff(parse('[1.00,0,-2e3]'),parse('[1e0,-0,-2000]')).length,0);
  assert.equal(diff(parse('9007199254740992'),parse('9007199254740993')).length,1);
});
test('reject duplicates, ambiguous keys and bad syntax without executing input',()=>{
  for(const bad of ['{"a":0,"\\u0061":3}','{"nested":{"__proto__":0}}','[{"constructor":null}]','{"prototype":1}','1.', '01','[1,]','{} {}','"x','"\n"','{"x":}', '','['.repeat(90)+']'.repeat(90)]) assert.throws(()=>parse(bad));
  assert.equal(print(parse('{"a\\\\b":"<>","toString":true}')),'{"a\\\\b":"<>","toString":true}');
});
test('merge, branch, edit, remove and undo preserve original order and freshness',()=>{
  const fork=merge(ab,[item('C',ab.items[0].body)]);
  assert.equal(fork.items.length,3);
  const edit=merge(fork,[item('D',true)],2);
  assert.equal(edit.items[2].body,true);
  const {next,undo}=remove(edit,0);
  assert.deepEqual(restore(next,undo),edit);
  assert.throws(()=>restore(merge(next,[item('A',true)]),undo),/duplicate/);
  assert.throws(()=>merge(fork,[item('A',true)],2),/duplicate/);
  assert.throws(()=>merge(ab,[item('C',0),item(' a ',null)]),/duplicate/);
  assert.equal(ab.items.length,2);
});
test('array is a body, JSONL lines are separate, invalid lines reject batch',()=>{
  assert.equal(read('[1,2]','json','Order').items.length,1);
  assert.deepEqual(read('false\r\n\nnull\n[]','jsonl','Row').items.map(x=>x.body),[false,null,[]]);
  assert.throws(()=>read('1\n[','jsonl','Row'),/line/);
  assert.throws(()=>read('\n','jsonl','Row'));
});
test('OpenAPI supports inline map and one media type; reject references and ambiguity',()=>{
  for(const s of ['{"examples":{"A":{"value":null},"B":{"value":false}}}','{"content":{"application/json":{"examples":{"A":{"value":null},"B":{"value":false}}}}}']) assert.deepEqual(read(s,'openapi').items,ab.items);
  for(const s of ['{"examples":{"A":{"$ref":"x"}}}','{"examples":{"A":{"value":1,"externalValue":"x"}}}','{"examples":{}}','{"examples":{"A":{"value":1},"a":{"value":2}}}']) assert.throws(()=>read(s,'openapi'));
});
test('aligned semantic diff has escaped pointers, missing distinct from null, order irrelevant',()=>{
  const x=parse('{"a/b":{"~":[null,true,{}]},"u":1}'),y=parse('{"u":1,"a/b":{"~":[false,"true"]},"x":null}');
  const d=diff(x,y);
  assert.deepEqual(d.map(v=>[v.path,v.status]),[['/a~1b/~0/0','changed'],['/a~1b/~0/1','changed'],['/a~1b/~0/2','removed'],['/x','added']]);
  assert.equal(diff(parse('[]'),parse('{}'))[0].path,'');
});
test('typed constraints never coerce; enum distinguishes numbers, strings and null',()=>{
 const rules=[{path:'/a/0',type:'boolean',required:true},{path:'/a/1',type:'any',required:true,enum:[null,false]},{path:'/b',type:'array',required:false}];
 assert.deepEqual(check(parse('{"a":[false,null]}'),rules),[]);
 assert.deepEqual(check(parse('{"a":["false",0],"b":null}'),rules).map(r=>r.reason),['type','enum','type']);
 assert.equal(check(parse('{}'),rules)[0].reason,'missing');
 assert.equal(check(parse('{"a":[true,false],"b":[]}'),rules).length,0);
 assert.equal(kind(parse('1.2')),'number');
 assert.equal(check(parse('null'),[{path:'',type:'null',required:true}]).length,0);
 for(const r of [{path:'/x',type:'misc',required:false},{path:'x',type:'any',required:true},{path:'/x',type:'any',required:true,enum:[]}]) assert.throws(()=>verify({...ab,rules:[r]}));
});
test('fixture keeps rules; OpenAPI preserves names and bodies. Mask strips rules and nested matches only',()=>{
 const src={...group(item('A',parse('{"value":12.3456789101112131415,"rows":[{"Code":"zzz"}]}'))),rules:[{path:'/rows/0/Code',type:'string',required:true,enum:['zzz']}]};
 for(const fmt of ['fixture','openapi']){
  const round=read(encode(src,fmt),fmt);
  assert.deepEqual(round.items,src.items);
  if(fmt==='fixture') assert.deepEqual(round.rules,src.rules);
  const masked=encode(src,fmt,['code']);
  assert.ok(!masked.includes('zzz')&&masked.includes('***'));
  assert.ok(encode(src,fmt).includes('zzz'));
  assert.throws(()=>encode(src,fmt,['absent']),/noMatch/);
 }
 assert.throws(()=>read('{"name":"A","items":[],"rules":[]}','fixture'));
});

test('all requested field names must match, including nested matches',()=>{
  const s=group(item('Store',parse('{"customer":{"code":42},"zone":null}')));
  assert.throws(()=>encode(s,'fixture',['code','znoe']),/noMatch/);
  const masked=encode(s,'openapi',['customer','code']);
  assert.ok(!masked.includes('42'));
});
test('limits and hostile names fail before changes to an existing set',()=>{
  const big=Array.from({length:2500},()=>false);
  assert.throws(()=>merge(ab,[item('Big',big)]),/limit/);
  assert.throws(()=>merge(ab,[item('Ｂ',false)]),/duplicate/);
  assert.throws(()=>merge(ab,[item('constructor',false)]),/unsafe/);
  assert.throws(()=>parse('9'.repeat(257)),/limit/);
  assert.equal(ab.items.length,2);
});
test('parsing rejects unsupported envelopes instead of importing a subset',()=>{
  assert.throws(()=>read('{"openapi":"3.1.0","examples":{"A":{"value":true}}}','openapi'));
  assert.throws(()=>read('{"examples":{"A":{"value":true}},"content":{"application/json":{"examples":{"B":{"value":false}}}}}','openapi'));
});
test('pointer array metadata stays absent and large exponents compare exactly',()=>{
  const rules=[{path:'/length',type:'number',required:true}];
  assert.equal(check(parse('[]'),rules)[0].reason,'missing');
  assert.equal(diff(parse('9e-100000000000000000000'),parse('90e-100000000000000000001')).length,0);
  assert.equal(diff(parse('0.20000000000000000001'),parse('0.2')).length,1);
});
