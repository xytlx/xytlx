'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = path.join(__dirname, '..', 'adapter', 'core.cjs');
const core = fs.existsSync(src) ? require(src) : {};
const args = {messages:[{role:'user',content:{type:'text',text:'  检查 Δ\n<draft>  '}}]};
test('offline exchange keeps exact text and ID', () => {
  assert.equal(typeof core.simulate, 'function');
  const trace = core.simulate(args,'example-9');
  assert.deepEqual(trace.request.params.messages,args.messages);
  assert.equal(trace.request.method,'sampling/createMessage');
  assert.equal(trace.response.id,'example-9');
  assert.equal(trace.response.result.content.text,args.messages[0].content.text);
  assert.equal(trace.status,'matched');
  assert.equal(trace.mode,'simulate');
});
test('branch on real reply ID, refusals and incomplete results', () => {
  assert.equal(typeof core.classify, 'function');
  const good = core.simulate({...args,reply:'okay'},'1').response;
  assert.equal(core.classify('1',good),'matched');
  assert.equal(core.classify(1,good),'mismatch');
  assert.equal(core.classify('1',{...good,result:{}}),'invalidReply');
  assert.equal(core.classify('1',{...good,error:{code:-1,message:'x'}}),'invalidReply');
  assert.equal(core.classify('1',{...good,jsonrpc:'1.0'}),'invalidReply');
  for (const scenario of ['refused','timeout','cancelled','mismatch','unsupported']) {
    const t=core.simulate({...args,scenario},'9');
    assert.equal(t.status,scenario);
    if(scenario==='unsupported') assert.equal(t.request,null);
    if(scenario==='timeout'||scenario==='cancelled') assert.equal(t.cancellation.params.requestId,'9');
    if(scenario==='mismatch') assert.notEqual(t.response.id,'9');
  }
});
test('validate strict bounds, explicit options and schema', () => {
  assert.equal(typeof core.validate, 'function');
  assert.equal(core.validate(args),null);
  assert.equal(core.schema.additionalProperties,false);
  for (const extra of [{messages:[]},{mode:'auto'},{messages:Array(9).fill(args.messages[0])},
    {messages:[{role:'system',content:{type:'text',text:'x'}}]},
    {messages:[{role:'user',content:{type:'text',text:'  '}}]},
    {messages:[{role:'user',content:{type:'text',text:'a'.repeat(4097)}}]},
    {foo:1},{maxTokens:0},{maxTokens:1.1},{maxTokens:4097},{confirm:'true'},
    {timeoutMs:99},{timeoutMs:30001},{mode:'live',reply:'bad'}]) assert.ok(core.validate({...args,...extra}));
});
