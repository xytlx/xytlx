'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {create, check, resume, parse} = require('../adapter/core.cjs');

const question = id => ({id,version:'2',prompt:'Where?',context:'In print',options:['Here','There']});
const original = {id:'atlas',title:'Atlas',version:'1',questions:['a','b','c','d'].map(question)};
function reply(){
  return {sheet:structuredClone(original),answers:[
    {id:'a',choice:'Here'}, {id:'b',deferred:true}, {id:'c',custom:'  山谷\n⬡  '}
  ]};
}
test('only explicit answers pass and original text survives',()=>{
  assert.deepEqual(create(original),original);
  const r=resume(reply());
  const {items}=check(original,r);
  assert.deepEqual(items.map(i=>i.status),['passed','pending','passed','pending']);
  assert.equal(items[2].answer.custom,'  山谷\n⬡  ');
  assert.equal(items[1].answer,undefined);
  assert.equal(check(original,{sheet:original,answers:[]}).items.every(i=>i.status==='pending'),true);
  assert.deepEqual(r,reply());
});
test('edits, versions and foreign IDs cannot pass',()=>{
  for (const [k,v] of Object.entries({prompt:'Where? ',context:'Online',options:['There','Here'],topic:'New'})){
    const r=reply(); r.sheet.questions[0][k]=v;
    assert.equal(check(original,r).items[0].status,'conflict');
  }
  const r=reply(); r.sheet.questions[0].version='3';r.sheet.questions[2].options[1]='Other';
  const {items}=check(original,r);
  assert.deepEqual(items.map(i=>i.status),['stale','pending','conflict','pending']);
  assert.ok(items.every(i=>!i.answer));
  for(const [k,v,state] of [['id','alt','conflict'],['title','Book','conflict'],['version','0','stale']]){
    const rr=reply();rr.sheet[k]=v;
    assert.ok(check(original,rr).items.every(i=>i.status===state));
  }
  const rr=reply(); rr.sheet.questions[0].id='x';rr.answers[0].id='x';
  assert.deepEqual(check(original,rr).items.filter(i=>i.status==='conflict').map(i=>i.id),['a','x']);
});
test('no answer smuggling or duplicate answer IDs',()=>{
  for(const bad of [{choice:'here'},{choice:''},{custom:'\t\n '},{custom:'\u200b'},{choice:'Here',custom:'yes'},{deferred:false},{choice:'Here',ok:true},{custom:'X'.repeat(1201)}]){
    const r=reply(); r.answers[0]={id:'a',...bad};
    assert.throws(()=>resume(r));
    const item=check(original,r).items[0];
    assert.equal(item.status,'conflict'); assert.ok(!item.answer);
  }
  const r=reply();r.answers.push(r.answers[0]);
  assert.throws(()=>resume(r));assert.equal(check(original,r).items[0].status,'conflict');
  const extra=reply();extra.answers.push({id:'foreign',custom:'ok'});
  assert.throws(()=>resume(extra));assert.equal(check(original,extra).items.at(-1).status,'conflict');
});
test('invalid or oversized sheets fail closed, free text supported',()=>{
  for(const patch of [{id:'../x'},{id:'b'},{version:2},{prompt:' '},{options:['a','a ']},{options:['']},{options:[{}]},{options:'X'},{options:['A','Ａ']},{default:true},{context:'\u202e'},{prompt:'X'.repeat(501)}]){
    const s=structuredClone(original);Object.assign(s.questions[0],patch);
    assert.throws(()=>create(s));
  }
  for(const bad of [null,{},[],{...original,path:'test'},{...original,questions:[]},{...original,questions:Array.from({length:31},(_,i)=>question('a'+i))}])assert.throws(()=>create(bad));
  const s=structuredClone(original);s.questions[0].options=[];
  assert.equal(create(s).questions[0].options.length,0);
  const r=reply();r.sheet.questions[0].options=['Here','Here'];
  assert.throws(()=>resume(r));assert.equal(check(original,r).items[0].status,'conflict');
});
test('JSON parser rejects repeated keys, excessive nesting and ambiguous Unicode',()=>{
  assert.deepEqual(parse(JSON.stringify(reply())),reply());
  for(const raw of ['{"id":"a","\\u0069d":"b"}','[{"a":0,"a":1}]','['.repeat(80)+']'.repeat(80),'{','{"x":"\\ud800"}'])assert.throws(()=>parse(raw));
});
