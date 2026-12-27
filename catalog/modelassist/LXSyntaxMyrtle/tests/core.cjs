'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const {parse, batch, audit} = require('../adapter/core.cjs')
const check = (s,...texts) => audit(s,texts)
const errors = (s,t) => check(s,t).results[0].issues

test('collect all failures, preserve order, escape JSON Pointer and locate exact values',()=>{
  const s={type:'object',properties:{'a/~':{type:'array',items:{type:'object',
    properties:{n:{type:'integer',minimum:1,maximum:5}},required:['n'],additionalProperties:false}}},
    required:['a/~']}
  const raw='{\n "a/~":[{"n":0,"x":false},{},{"n":"4"},{"n":6}]}'
  const report=check(s,'{"a/~":[]}',raw,'null')
  assert.deepEqual([report.total,report.passed,report.failed],[3,1,2])
  const row=report.results[1]
  assert.equal(row.index,2)
  assert.deepEqual(row.issues.map(i=>[i.path,i.rule]),[
    ['/a~1~0/0/n','minimum'],['/a~1~0/0/x','additionalProperties'],['/a~1~0/1/n','required'],
    ['/a~1~0/2/n','type'],['/a~1~0/3/n','maximum']])
  const x=row.issues[3]
  assert.equal(raw.slice(x.start,x.end),'"4"')
  assert.equal(x.line,2)
  assert.equal(report.results[2].issues[0].path,'')
})
test('nullable unions, Unicode code points, array sizes and number edges',()=>{
  const s={type:['string','null'],minLength:2,maxLength:3}
  assert.equal(check(s,'null','"🌿x"','"🌿"','"abcd"','1').passed,2)
  assert.equal(check({minItems:1,maxItems:2},'[]','[1]','[1,2,3]').passed,1)
  assert.equal(check({type:'number',exclusiveMinimum:1,exclusiveMaximum:2},'1','1.1','2').passed,1)
  assert.equal(check({type:'integer'},'1.0','1e0','1.2','true').passed,2)
  assert.equal(check({enum:[{a:1,b:[true]},'ok',null]},'{"b":[true],"a":1}','null','"OK"').passed,2)
})
test('unknown constraints and malformed schemas fail before any reply, including unused paths',()=>{
  for(const s of [{pattern:'x'},{$ref:'https://invalid.example/'},{properties:{hidden:{format:'date'}}},
    {items:{oneOf:[]}},{type:'float'},{type:[]},{required:[2]},{minItems:-1},{properties:[]},
    {additionalProperties:{}},{enum:[]},{type:['null','null']},{maxLength:'2'},true,null]){
    assert.throws(()=>check(s,'{}'))
  }
  assert.throws(()=>check({properties:{missing:{pattern:'a'}}},'{}'),/\/properties\/missing\/pattern/)
})
test('invalid and ambiguous JSON is isolated, no repair, meaningful location',()=>{
  const bad=['', 'undefined','{"a":1,"\\u0061":2}','{"x":1,}', '[,]', 'Code: \n{}\n',
    '01','1e999','1e-999','9007199254740993','1.0000000000000001','{}{}','\u00a0{}','"abc\n"']
  const r=check({},...bad,'false')
  assert.equal(r.failed,bad.length)
  assert.equal(r.results.at(-1).valid,true)
  assert.equal(errors({},'{\n  "x": }')[0].line,2)
  assert.throws(()=>parse('{"x":true,"x":0}'))
  assert.match(audit({type:'string'},['true'],'zh-CN').results[0].issues[0].message,/[\u4e00-\u9fff]/)
})
test('inherited keys, empty and dangerous property names',()=>{
  const s=parse('{"required":["constructor","__proto__",""],"properties":{"__proto__":{"type":"integer"}}}').value
  assert.equal(errors(s,'{}').length,3)
  assert.equal(errors(s,'{"__proto__":1,"constructor":2,"":null}').length,0)
  assert.equal(errors(s,'{"constructor":1,"__proto__":false}')[0].path,'/')
  assert.equal({}.polluted,undefined)
})
test('explicit import modes retain source formatting, blank lines, arrays as values',()=>{
  assert.deepEqual(batch('[ { "x" : 1 }, "text", [2,3] ]','array'),['{ "x" : 1 }','"text"','[2,3]'])
  assert.deepEqual(batch('1\r\n\r\nbad\r\n2\r\n','jsonl'),['1','','bad','2'])
  assert.deepEqual(batch('[1,2]','single'),['[1,2]'])
  assert.throws(()=>batch('[]','array'))
  assert.throws(()=>batch('{}','array'))
})
test('bounded resources fail closed',()=>{
  assert.throws(()=>check({},...Array(201).fill('1')))
  assert.throws(()=>check({},' '.repeat(65537)))
  assert.throws(()=>check({}))
  assert.throws(()=>check({},{}))
  assert.throws(()=>check({description:'x'.repeat(33000)},'1'))
  assert.equal(errors({},'['.repeat(40)+'0'+']'.repeat(40))[0].rule,'json')
  assert.throws(()=>check({items:{type:'string'}},JSON.stringify(Array(1200).fill(false))))
})
