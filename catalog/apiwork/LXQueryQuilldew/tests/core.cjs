'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { inspect, build } = require('../adapter/core.cjs');
const param = (name, props={}) => ({ in:'query', name, schema:{type:'string'}, ...props });
const doc = (...parameters) => ({openapi:'3.1.0', paths:{'/find':{get:{parameters}}}});
const go = (spec, selections=[], method='GET') => build(spec, {path:'/find', method, selections});
const pick = (name, value) => ({name,source:'custom',value});
const choice = (name, source) => ({name,source});
test('compose local pointers, method overrides, named references and omission',()=>{
  const spec=doc(param('q',{required:true,examples:{sea:{$ref:'#/components/examples/a~1b'}}}),param('skip',{example:'hint'}));
  const path=spec.paths['/find'];
  path.parameters=[param('q',{example:'old'}), {$ref:'#/components/parameters/c~0n'}, {...param('q'),in:'header'}];
  path.post={};
  spec.components={parameters:{'c~n':param('limit',{schema:{$ref:'#/components/schemas/number'}})},
    schemas:{number:{type:'integer',default:0}},examples:{'a/b':{value:'海 +/?!'}}};
  const data=inspect(spec);
  assert.deepEqual(data.operations.map(x=>x.method),['GET','POST']);
  assert.equal(data.operations[0].parameters.length,3);
  assert.equal(go(spec,[],'POST').query,'');
  assert.throws(()=>go(spec),/q/);
  const result=go(spec,[choice('limit','default'),choice('q','named:sea')]);
  assert.equal(result.query,'?q=%E6%B5%B7%20%2B%2F%3F%21&limit=0');
  assert.equal(result.url,'/find'+result.query);
  assert.equal(result.sources[0].pointer,'#/components/examples/a~1b/value');
  assert.deepEqual(build(spec,result.sample),result);
  spec.components.examples['a/b'].value='changed';
  assert.throws(()=>build(spec,result.sample),/changed/i);
});
test('array, object, separators and collisions',()=>{
  function wire(values, expected, style='form',explode=style==='form'){
    const p=param('a b',{style,explode,schema:{type:Array.isArray(values)?'array':'object'}});
    assert.equal(go(doc(p),[pick(p.name,values)]).query,'?'+expected);
  }
  wire(['a,b','&+'],'a%20b=a%2Cb&a%20b=%26%2B');
  wire(['a,b','c'],'a%20b=a%2Cb,c','form',false);
  wire(['a','b'],'a%20b=a%20b','spaceDelimited');
  wire(['a','b'],'a%20b=a%7Cb','pipeDelimited');
  wire({id:1,k:false},'id=1&k=false');
  wire({id:1,k:false},'a%20b=id,1,k,false','form',false);
  wire({'x&':0},'a%20b%5Bx%26%5D=0','deepObject',true);
  assert.throws(()=>wire(['a|b'],'','pipeDelimited'),/separator/i);
  assert.throws(()=>wire(['a'],'','pipeDelimited',true),/style/i);
  assert.throws(()=>wire({k:{x:1}},''),/flat/i);
  assert.throws(()=>go(doc(param('v',{schema:{type:'object'}}),param('k')),[pick('v',{k:0}),pick('k','x')]),/collision/i);
});
test('schema examples, default false, explicit empty strings and special keys',()=>{
  const spec=doc(param('__proto__',{schema:{type:'boolean',default:false}}),param('q',{schema:{type:'string',examples:['a','b']}}));
  assert.equal(go(spec,[choice('__proto__','default'),choice('q','schema:1')]).query,'?__proto__=false&q=b');
  assert.equal(go(spec,[pick('q','')]).query,'?q=');
  assert.throws(()=>go(spec,[pick('__proto__','false')]),/boolean/);
  assert.throws(()=>go(spec,[pick('q','x'),pick('q','y')]));
  assert.throws(()=>go(spec,[choice('q','unknown')]));
  assert.throws(()=>go(spec,[pick('unknown','x')]));
});
test('bounds, invalid versions, external and cyclic references',()=>{
  for(const ref of ['https://example.invalid/abc','#/paths/~1find/get/parameters/0','#/constructor','#/missing','#/bad~9']) {
    assert.throws(()=>inspect(doc({$ref:ref})));
  }
  for(const d of [{}, {openapi:'2.0.1',paths:{}},doc(param('x',{example:'a'.repeat(2100000)})),doc(param('x'),param('x'))]) assert.throws(()=>inspect(d));
  assert.throws(()=>go(doc(param('x',{allowReserved:true})),[pick('x','&')]));
  assert.throws(()=>go(doc(param('x',{schema:{type:'array'}})),[pick('x',[])]));
  assert.deepEqual(inspect({openapi:'3.0.3',paths:{}}).operations,[]);
  const spec=doc(param('q',{example:'a'}));
  spec.paths['/alias']={$ref:'#/paths/~1find'};
  assert.equal(inspect(spec).operations[1].parameters[0].choices[0].value,'a');
});
test('infer simple examples without schema type, reject unstable input',()=>{
  const spec=doc(param('bool',{schema:{default:false}}),param('num',{schema:{example:3}}));
  assert.equal(go(spec,[choice('bool','default'),choice('num','schema')]).query,'?bool=false&num=3');
  assert.throws(()=>go(doc(param('id',{required:true})),[pick('id','')]),/Required/);
  assert.throws(()=>go(doc(param('q')),[pick('q','\ud800')]));
  assert.throws(()=>go(doc(param('foo',{schema:{type:'integer'}})),[pick('foo',1e40)]));
  assert.throws(()=>go(doc(param('filter',{schema:{type:'object'},style:'deepObject',explode:true})),[pick('filter',{'x]':1})]));
});
test('selections with empty examples, cycles, unsupported types and deep pointers',()=>{
  assert.throws(()=>inspect(doc(param('x',{examples:{X:{externalValue:'https://example.invalid/value'}}}))));
  assert.throws(()=>inspect(doc(param('x',{schema:{$ref:'#/paths/~1find/get/parameters/0/schema'}}))));
  assert.throws(()=>go(doc(param('a',{style:'simple'})),[pick('a','x')]));
  assert.throws(()=>go(doc(param('a',{style:'deepObject',schema:{type:'object'}})),[pick('a',{x:'y'})]));
  assert.throws(()=>go(doc(param('a',{example:null})),[choice('a','example')]));
  assert.throws(()=>inspect(doc(param('a',{example:JSON.parse('['.repeat(66)+'0'+']'.repeat(66))}))));
});
