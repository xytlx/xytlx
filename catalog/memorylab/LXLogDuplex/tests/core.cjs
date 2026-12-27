'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');

const core = require('../adapter/core.cjs');
const run = input => {
  assert.equal(typeof core.rebuild,'function','A reconstruction engine is required');
  const before = JSON.stringify(input);
  const data = core.rebuild(input);
  assert.equal(JSON.stringify(input),before);
  assert.deepEqual(data.source,input);
  return data;
};
const user={role:'user',content:'Plan a visit'};
const fn={name:'lookup',arguments:'{"place":{"id":4}}'};
const call=id=>({id,type:'function',function:fn});
const ask=(...ids)=>({role:'assistant',content:null,tool_calls:ids.map(call)});
const result=(tool_call_id,content='ready')=>({role:'tool',tool_call_id,content});
const reasons=d=>d.unresolved.map(x=>x.reason).sort();

test('parallel results restore call order, exact source references and original text',()=>{
  const last={role:'assistant',content:'Ready.'};
  const a=ask('a','b');
  const data=run({messages:[user,a,result('b'),last],events:[result('a','<tag>')]});
  assert.deepEqual(data.messages,[user,a,result('a','<tag>'),result('b'),last]);
  assert.deepEqual(data.pairs[0],{id:'a',turn:1,call:'messages[1].tool_calls[0]',result:'events[0]'});
  assert.equal(data.pairs[1].result,'messages[2]');
  assert.equal(data.summary.matched,2);
  assert.deepEqual(reasons(data),[]);
});
test('external calls require an exact assistant anchor and may follow their result',()=>{
  const anchor=ask();
  const event={type:'tool_call',message_index:1,id:'s',function:fn};
  const data=run({messages:[user,anchor],events:[{type:'tool_result',tool_call_id:'s',content:'ok'},event,{...event,id:'bad',message_index:0}]});
  assert.deepEqual(data.messages,[user,ask('s'),result('s','ok')]);
  assert.deepEqual(reasons(data),['invalid_anchor']);
});
test('an orphan never fills a missing call by similar name, content, case or order',()=>{
  const data=run({messages:[user,ask('A')],events:[result('a')]});
  assert.equal(data.pairs.length,0);
  assert.deepEqual(reasons(data),['missing_result','orphan_result']);
  assert.deepEqual(data.messages,[user,ask('A')]);
});
test('a user boundary prevents cross-turn attachment, even with a unique ID',()=>{
  const data=run({messages:[user,ask('one'),user,result('one')]});
  assert.deepEqual(reasons(data),['cross_turn','missing_result']);
  assert.equal(data.pairs.length,0);
});
test('reuse allows explicit turn evidence but never elimination by prior matches',()=>{
  const messages=[user,ask('x'),user,ask('x')];
  const data=run({messages,events:[{...result('x','first'),turn:1},result('x','second')]});
  assert.deepEqual(data.pairs.map(x=>x.turn),[1]);
  assert.deepEqual(reasons(data),['ambiguous_turn','missing_result']);
  const scoped=run({messages,events:[{...result('x','second'),turn:2},{...result('x','first'),turn:1}]});
  assert.deepEqual(scoped.messages.filter(m=>m.role==='tool').map(x=>x.content),['first','second']);
});
for(const [reason,msg,events] of [
  ['duplicate_result',ask('x'),[result('x'),result('x')]],
  ['conflicting_results',ask('x'),[result('x'),result('x','different')]],
  ['duplicate_call',ask('x','x'),[result('x')]],
  ['conflicting_calls',{...ask(),tool_calls:[call('x'),{...call('x'),function:{name:'other',arguments:{}}}]},[result('x')]],
  ['name_conflict',ask('x'),[{...result('x'),name:'other'}]],
  ['invalid_result',ask('x'),[result('x'),result('x',null)]],
  ['invalid_call',{...ask(),tool_calls:[{id:'x',function:{...fn,arguments:'{"k"'}}]},[result('x')]]
]) test(reason+' blocks the affected group and keeps references',()=>{
  const data=run({messages:[user,msg],events});
  assert.equal(data.pairs.length,0);
  assert.deepEqual(reasons(data),[reason]);
  assert.equal(data.unresolved[0].refs.length,msg.tool_calls.length+events.length);
});
test('malformed items do not destroy independent pairs or lose text parts',()=>{
  const content=[{type:'text',text:'OK'}];
  const data=run({messages:[null,user,ask('__proto__'),42],events:[null,{},result(''),result('__proto__',content)]});
  assert.equal(data.pairs.length,1);
  assert.deepEqual(data.messages.at(-1).content,content);
  assert.equal(data.unresolved.length,5);
});
test('strict JSON intake rejects ambiguous, too deep, excessive and invalid envelopes',()=>{
  assert.equal(typeof core.parse,'function');
  for(const text of ['{"x":1,"\\u0078":2}','[1e999]','[9007199254740993]','['.repeat(41)+']'.repeat(41),' '.repeat(1048576)+'{}']) assert.throws(()=>core.parse(text));
  for(const input of [{},{messages:3},{messages:[],path:'file'},{messages:[],events:{}},{messages:Array(5001).fill(null)}]) assert.throws(()=>core.rebuild(input));
  assert.deepEqual(core.parse('{"a":["\\\"}",{"a":true}]}'),{a:['"}',{a:true}]});
  assert.deepEqual(run({messages:[]}).messages,[]);
});

test('external duplicates and conflicting calls never change the assistant anchor',()=>{
  const anchor=ask('a');
  const external={type:'tool_call',message_index:1,id:'a',function:fn};
  const data=run({messages:[user,anchor],events:[external,result('a')]});
  assert.deepEqual(data.messages,[user,anchor]);
  assert.deepEqual(reasons(data),['duplicate_call']);
});
test('an invalid external anchor with a reused ID blocks unscoped attribution',()=>{
  const bad={type:'tool_call',id:'a',function:fn,message_index:99};
  const data=run({messages:[user,ask('a')],events:[bad,result('a')]});
  assert.equal(data.pairs.length,0);
  assert.ok(reasons(data).includes('invalid_anchor'));
});
test('explicit incompatible result anchor must not be ignored',()=>{
  const data=run({messages:[user,ask('a'),user,ask('b')],events:[{...result('a'),message_index:3}]});
  assert.equal(data.pairs.length,0);
  assert.ok(reasons(data).includes('invalid_anchor'));
});
test('orphan results in the source and incomplete source calls stay auditable',()=>{
  const data=run({messages:[user,ask('z'),result('x')]});
  assert.deepEqual(data.messages,[user,ask('z')]);
  assert.deepEqual(reasons(data),['missing_result','orphan_result']);
  assert.deepEqual(data.unresolved[1].refs,['messages[2]']);
});
test('unbound calls are never silently inserted',()=>{
  const data=run({messages:[user,ask()],events:[{type:'tool_call',id:'x',function:fn},result('x')]});
  assert.equal(data.pairs.length,0);
  assert.deepEqual(data.messages,[user,ask()]);
  assert.ok(reasons(data).includes('invalid_anchor'));
});
