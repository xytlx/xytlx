'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const pack = fs.existsSync(__dirname + '/../adapter/core.cjs')
  ? require('../adapter/core.cjs').pack : undefined;

const msg = (role, content, tokens) => ({ role, content, tokens });
const user = (text, n) => msg('user', text, n);
const input = { window: 32, reserve: 6, messages: [
  msg('system','rules',4), user('old',3), msg('assistant','answer',3),
  user('large',20), user('new',9)
]};
const calls = ['a','b'].map(id => ({id, type:'function', function:{name:'read',arguments:'{}'}}));
const exchange = [user('ask',2), {...msg('assistant',null,4),tool_calls:calls},
  ...['b','a'].map(tool_call_id => ({...msg('tool','ok',1),tool_call_id})),msg('assistant','yes',2)];
test('bounded planner is available', () => assert.equal(typeof pack, 'function'));
test('skip large turns, backfill with a complete older turn and restore order', () => {
  const p = pack(input);
  assert.deepEqual(p.messages.map(m=>m.content), ['rules','old','answer','new']);
  assert.equal(p.used,19);
  assert.equal(p.remaining,7);
  assert.equal(p.estimated,false);
  assert.equal(p.omitted[0].reason,'capacity');
  assert.equal(p.omitted[0].shortfall,7);
  assert.ok(p.messages.every(m => !('tokens' in m)));
});
test('system selection and required turns override recency', () => {
  const p=pack({...input,fixedSystems:[],requiredTurns:[2]});
  assert.equal(p.used,26);
  assert.equal(p.omitted[0].reason,'disabled');
  assert.deepEqual(p.messages.map(m=>m.content),['old','answer','large']);
});
test('missing a hard constraint blocks all export, including when reserve alone is too large', () => {
  for(const [reserve,deficit] of [[9,1],[40,32]]) {
    const p=pack({...input,reserve,requiredTurns:[2]});
    assert.equal(p.deficit,deficit);
    assert.equal(p.ok,false);
    assert.deepEqual(p.messages,[]);
    assert.equal(p.omitted.length,4);
  }
});
test('text and reference attachments stay with their own turn, immutable source', () => {
  const args={...input,attachments:[{name:'报告.txt',turn:3,text:'a < b',tokens:7},
    {name:'ref.pdf',turn:2,tokens:10}]};
  const copy=structuredClone(args);
  const p=pack(args);
  assert.equal(p.remaining,0);
  assert.equal(p.attachments.length,1);
  assert.match(p.messages.at(-1).content,/报告.txt\]\na < b$/);
  assert.equal(p.omitted[0].attachments[0].name,'ref.pdf');
  assert.deepEqual(copy,args);
  const q=pack({...args,window:100});
  assert.equal(q.messages[3].content,'large');
  assert.equal(q.references,1);
});
test('parallel tools are atomic at exact boundary and survive unchanged', () => {
  const p=pack({window:10,messages:exchange});
  assert.deepEqual(p.messages[1].tool_calls,calls);
  assert.deepEqual(p.messages.slice(2,4).map(m=>m.tool_call_id),['b','a']);
  assert.equal(pack({window:9,messages:exchange}).messages.length,0);
});
test('reject missing, duplicated, dangling and interleaved tool results', () => {
  for(const messages of [exchange.slice(0,3),[exchange[0],exchange[2]],
    [...exchange.slice(0,3),exchange[2]], [...exchange.slice(0,2),user('other',3),...exchange.slice(2)],
    [exchange[0],{...exchange[1],tool_calls:[calls[0],calls[0]]},...exchange.slice(2)]])
    assert.throws(()=>pack({window:100,messages}),/tool/i);
});
test('mixed costs flag estimates including non-ASCII content and attachment framing', () => {
  const p=pack({window:100,messages:[{role:'user',content:'你好abcd'}],attachments:[{name:'x',text:'世界',turn:1}]});
  assert.ok(p.estimated && p.groups[0].estimated);
  assert.ok(p.used>7 && p.used<100);
  assert.equal(pack({window:1,messages:[user('ok',0)]}).remaining,1);
});
test('reject bad limits, unknown keys, invalid references and unsafe shapes', () => {
  for(const patch of [{window:0},{window:1.1},{reserve:-1},{messages:[]},{messages:[user('x','3')]},
    {messages:[user('x',-1)]},{messages:[msg('assistant','orphan',2)]},{messages:[user('x',1),input.messages[0]]},
    {messages:[{role:'user',content:'x'.repeat(1048577)}]}, {fixedSystems:[2]}, {requiredTurns:[0]},
    {requiredTurns:[2,2]}, {attachments:[{turn:1,name:'x'}]},{attachments:[{turn:4,name:'a',tokens:3}]},
    {messages:[{role:'user',content:{}}]}, {limit:7},{messages:Array(2001).fill(user('x',1))}])
    assert.throws(()=>pack({...input,...patch}));
  assert.throws(()=>pack({...input,lang:'zh-CN',window:-1}),/窗口/);
});
test('budget sweep never emits a partial call, loses a pin, or exceeds the window',()=>{
  for(let window=1;window<=80;window++){
    const p=pack({window,reserve:4,requiredTurns:[1],messages:[user('keep',6),...exchange,user('tail',3)]});
    assert.equal(p.ok,window>=10);
    if(p.ok){
      assert.equal(p.messages[0].content,'keep');
      assert.ok(p.used+4<=window);
      assert.equal(p.remaining,window-p.used-4);
      assert.ok([0,2].includes(p.messages.filter(m=>m.role==='tool').length));
    }
  }
});
test('reference-only entries identify the correct output index after omission and preserve source turn',()=>{
  const result=pack({window:15,messages:[user('too big',20),user('kept',3)],
    attachments:[{turn:2,name:'ref',tokens:10},{turn:2,name:'ref',tokens:2,text:'txt'}]});
  assert.equal(result.references,1);
  assert.deepEqual(result.attachments[0],{turn:2,name:'ref',tokens:10,messageIndex:0,reference:true});
  assert.equal(result.attachments[1].reference,false);
  assert.equal(result.messages[0].content,'kept\n\n[ref]\ntxt');
});
