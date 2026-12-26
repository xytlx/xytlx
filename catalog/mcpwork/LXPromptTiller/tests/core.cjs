'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const pack = require('./fixture.cjs');
const prompt = pack.prompts[0];
const core = require('../adapter/core.cjs');
const codes = (p,v)=>core.check(p,v).errors.map(e=>e.code);
test('exposes a shared validator for browser and process',()=>assert.equal(typeof core.check,'function'));
test('UTF-8 round trip retains message roles and order, no transient values',()=>{
  assert.deepEqual(core.parse(core.encode(pack)),pack);
  assert.deepEqual(core.parse('\uFEFF'+JSON.stringify(pack)),pack);
});
test('single pass, no file expansion, dollar expansion, HTML or nested template evaluation',()=>{
  const value='$& {{hint}}\n<em>茶</em> ${7*7} file:///demo';
  assert.deepEqual(core.check(prompt,{work:value}).messages,[
    {role:'user',content:{type:'text',text:'Show '+value+'.'}},
    {role:'assistant',content:{type:'text',text:'Which part?'}},
    {role:'user',content:{type:'text',text:value+':'}}
  ]);
});
test('missing, unknown, non-string and duplicate declarations stop rendering',()=>{
  assert.deepEqual(codes(prompt,{work:'  ',ghost:'x'}).sort(),['missing','unknown']);
  assert.ok(codes(prompt,{work:2}).includes('type'));
  assert.ok(codes({...prompt,arguments:[...prompt.arguments,prompt.arguments[0]]},{}).includes('duplicate'));
  assert.equal(core.check(prompt,{}).messages.length,0);
  assert.ok(codes({...prompt,messages:[{role:'user',text:'{{other}}'}]}).includes('unknown'));
});
test('special object names are plain data and syntax is not executable',()=>{
  const p={...prompt,arguments:[{...prompt.arguments[0],name:'constructor'}],messages:[{role:'user',text:'{{constructor}}'}]};
  assert.deepEqual(codes(p,{}),['missing']);
  assert.deepEqual(codes(p,{constructor:'blue'}),[]);
  for (const text of ['{{7*7}}','{{unclosed','{{a{{work}}}}','{{}}'])
    assert.ok(codes({...p,messages:[{role:'user',text}]}).includes('syntax'));
  assert.throws(()=>core.json('{"a":1,"\\u0061":2}'),/duplicate/);
  assert.deepEqual(core.json('{"a":[{"c":1},{"c":2}],"b":"a\\\"b"}').a[1],{c:2});
});
test('reject malformed, excess, duplicate and out-of-schema data before replacing workspace',()=>{
  const invalid = [null,{},'x',{...pack,format:'x'},{...pack,prompts:[]},{...pack,prompts:[prompt,prompt]}];
  for(const p of [{...prompt,values:{}},{...prompt,messages:[]},{...prompt,name:'a/b'},
    {...prompt,arguments:[{name:'work',required:1,description:''}]},{...prompt,messages:[{role:'system',text:'x'}]}])
    invalid.push({...pack,prompts:[p]});
  for(const data of invalid) assert.throws(()=>core.parse(JSON.stringify(data)));
  assert.throws(()=>core.parse('{bad}'));
  assert.throws(()=>core.parse(' '.repeat(1048577)));
  assert.throws(()=>core.json('['.repeat(80)+'0'+']'.repeat(80)));
});
test('expansion limit applies before large repeats are allocated',()=>{
  assert.ok(codes({...prompt,messages:[{role:'user',text:'{{work}}'.repeat(500)}]},{work:'x'.repeat(10000)}).includes('limit'));
});
