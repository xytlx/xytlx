'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {run, diff, schemas} = require('../adapter/core.cjs');
const create = () => run('create',{title:'Notebook',titleVersion:'A',prompt:'A short line\n'}).book;
const edit = (book,op,fields={}) => run(op,{book,...fields}).book;
const pair = () => edit(create(),'revise',{parent:1,titleVersion:'B',prompt:'A clear line\n'});
test('restore appends an exact new draft, publish freezes without modifying its parent',()=>{
  const book=pair(), kept=edit(book,'publish',{version:1});
  assert.equal(book.kept,null);
  assert.equal(kept.revisions[0].frozen,true);
  const copy=edit(kept,'restore',{version:1,titleVersion:'Again'});
  assert.deepEqual(copy.revisions[2],{id:3,parent:2,source:1,title:'Again',prompt:'A short line\n',frozen:false});
  assert.equal(copy.kept,1);
  assert.equal(edit(copy,'freeze',{version:3}).revisions[2].frozen,true);
  assert.deepEqual(edit(JSON.parse(JSON.stringify(copy)),'validate'),copy);
});
test('reject duplicates, orphans, cycles, forged restoration and published drafts',()=>{
  for(const change of [
    b=>b.revisions[1].id=1,b=>b.revisions[1].parent=11,
    b=>b.revisions[0].parent=2,b=>b.revisions[1].source=1,b=>b.kept=1,
    b=>b.revisions[1].parent=null,b=>b.revisions[1].parent=2,b=>b.format=2
  ]){ const b=pair(); change(b); assert.throws(()=>edit(b,'validate')); }
});
function samples(){
  let b=pair();
  for(const input of ['一','two','third']) b=edit(b,'add_case',{input});
  for(const caseId of [1,2]) for(const version of [1,2])
    b=edit(b,'answer',{caseId,version,text:'答 '+version});
  return b;
}
const compare=book=>run('compare',{book,a:2,b:1});
test('only complete cases count, reversed pair and tie, explicit replacement invalidates a vote',()=>{
  let b=samples();
  const vote={a:1,b:2,winner:2,caseId:1,reason:'保留细节'};
  assert.throws(()=>edit(b,'vote',{...vote,caseId:3}));
  assert.throws(()=>edit(b,'vote',{...vote,winner:3}));
  b=edit(b,'vote',vote);
  b=edit(b,'vote',{...vote,caseId:2,winner:0});
  assert.deepEqual(compare(b).summary,{total:3,paired:2,judged:2,winsA:1,winsB:0,ties:1});
  assert.equal(compare(b).cases[0].vote.reason,vote.reason);
  assert.equal(compare(b).cases[2].diff,null);
  assert.equal(compare(b).cases[1].diff.some(d=>d[0]==='-'),true);
  assert.throws(()=>edit(b,'vote',vote));
  const correction={caseId:1,version:1,text:'新回答'};
  assert.throws(()=>edit(b,'answer',correction));
  assert.equal(compare(edit(b,'answer',{...correction,replace:true})).summary.judged,1);
  assert.equal(compare(b).summary.judged,2);
  b.cases[0].votes.push({...b.cases[0].votes[0],a:2,b:1});
  assert.throws(()=>compare(b));
});
test('no missing or duplicate answer references, limits and closed schemas',()=>{
  const b=samples();
  for(const bad of [{version:1,text:'duplicate'},{version:33,text:'orphan'}]){
    const c=structuredClone(b);c.cases[0].answers.push(bad);
    assert.throws(()=>compare(c));
  }
  assert.throws(()=>run('compare',{book:b,a:1,b:1}));
  assert.throws(()=>run('validate',{book:b,path:'untrusted'}));
  assert.throws(()=>edit(b,'add_case',{input:' '}));
  assert.throws(()=>edit(b,'add_case',{input:'x'.repeat(50000)}));
  assert.throws(()=>edit(b,'add_case',{input:'\ud800'}));
  assert.throws(()=>run('constructor',{}));
  assert.ok(schemas.revise.properties.book.properties.revisions.items);
});
test('differences reconstruct exact inputs even for mixed scripts and large prompts',()=>{
  for(const [a,b] of [['茶杯🏺','茶壶🏺'],[' x\r\n',' x\n'],['a '.repeat(5000),'b '.repeat(5000)],['same','same']]){
    const parts=diff(a,b);
    for(const [skip,expected] of [['+',a],['-',b]])
      assert.equal(parts.filter(p=>p[0]!==skip).map(p=>p[1]).join(''),expected);
  }
});
