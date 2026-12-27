'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const {run, validateIndex} = require('../adapter/core.cjs')
const batch = {project:'Atlas', existing:['PLAN-041-base.md','plan-043-login.MD'], start:42,
  plans:[{title:'Fix Login'},{title:'中文 计划', body:'说明\r\n  test'},{title:'Test'}]}
test('preview skips occupied numbers, including case variants, without mutating', () => {
  const before = structuredClone(batch)
  const res = run(batch)
  assert.deepEqual(res.files.map(f=>f.name),['PLAN-042-fix-login.md','PLAN-044-中文-计划.md','PLAN-045-test.md'])
  assert.equal(res.files[1].content,'说明\r\n  test')
  assert.equal(res.files[2].content,'# Test\n')
  assert.equal(res.skipped[0].number,43)
  assert.equal(res.skipped[0].name,'plan-043-login.MD')
  assert.equal(res.index.reservations.length,0)
  assert.deepEqual(batch,before)
})
test('round trip, append, undo latest only, independent projects', () => {
  const {index}=run({...batch,action:'reserve'})
  assert.equal(index.last,3)
  const arg={index:JSON.parse(JSON.stringify(index)),plans:[{title:'New'}],action:'reserve'}
  assert.deepEqual(run(arg),run(arg))
  const second=run(arg)
  assert.equal(second.files[0].number,46)
  const undo=run({index:second.index,action:'undo'})
  assert.deepEqual(undo.index.reservations,index.reservations)
  assert.throws(()=>run({index:undo.index,action:'undo'}))
  assert.equal(run({project:'Other',plans:batch.plans}).files[0].number,1)
  assert.throws(()=>run({...arg,project:'Other'}))
  assert.equal(run({...arg,template:'R{n:4}.md'}).files[0].name,'R0046.md')
  assert.equal(JSON.stringify(validateIndex(index)), JSON.stringify(index))
})
test('template tokens, specified date, Unicode, Git branch, sparse numbers', () => {
  const spec={...batch,start:undefined, template:'{date}_{n:4}-{branch}-{slug}.md',
    existing:['2026-09-10_0150-qa-中文.md','2026-12-12_0008-qa-other.md'],
    date:'2028-02-29',branch:'dev/本地'}
  assert.equal(run(spec).files[1].name,'2028-02-29_0152-dev-本地-中文-计划.md')
  assert.equal(run({...batch,start:undefined,existing:['plan-8125-ok.MD']}).files[0].number,8126)
  assert.equal(run({...batch,template:'{slug}_{n}.md',existing:['r2_test_085.md'],start:undefined}).files[0].number,86)
  assert.throws(()=>run({...spec,date:'2026-02-29'}))
})
test('reject unsafe, duplicate, oversized and malformed data', () => {
  for (const name of ['../x.md','..\\x.md','x/y.md','a:b.md','Nul.md','LPT¹.a.md','COM1 .md',
    'PRN.md','CONIN$.md','A\u202efile.md','x.md.','x.md ','\0.md','x.txt','\ud800.md']) {
    assert.throws(()=>run({...batch,existing:[name]}),name)
  }
  for(const bad of [{existing:['á.md','a\u0301.MD']},{template:'CON.{n}.md'},
    {template:'{n}/a.md'},{template:'{n}-{n}.md'},{template:'{oops}.md'},{template:'{slug}.md'},
    {project:'../X'},{plans:[{title:'../escape'}]},{branch:'../dev'},{plans:[]},{start:'1'},
    {start:999999},{plans:[{title:'x',body:42}]},{plans:[{title:'x',body:'a'.repeat(65537)}]},
    {filePath:'secrets'},{action:'write'},{plans:Array(51).fill({title:'x'})}]) assert.throws(()=>run({...batch,...bad}))
})
test('changing a prefix keeps legacy PLAN numbers, and identical disk entries merge',()=>{
  const args={...batch,template:'{date}-PLAN-{n}-{slug}.md',date:'2026-01-01',action:'reserve'}
  const first=run(args)
  assert.deepEqual(first.files.map(f=>f.number),[42,44,45])
  const again=run({index:first.index,existing:first.files.map(f=>f.name),plans:batch.plans,date:args.date})
  assert.equal(again.files[0].number,46)
  assert.equal(again.index.existing.length,2)
  assert.throws(()=>run({index:first.index,existing:[first.files[0].name.toUpperCase()],plans:batch.plans,date:args.date}))
  assert.equal(run({...batch,existing:['PLAN-087.md'],start:undefined}).files[0].number,88)
})
test('indexes are validated before use', () => {
  const {index} = run({...batch,action:'reserve'})
  for (const diff of [{version:2},{last:-1},{last:8},{existing:['plan-042-FIX-LOGIN.MD']},
    {reservations:[...index.reservations,...index.reservations]},{template:'../{n}.md'},
    {existing:['COM4.md']},{reservations:[{number:4,name:'../escape.md'}],last:1}]){
    assert.throws(()=>validateIndex({...index,...diff}))
  }
})
