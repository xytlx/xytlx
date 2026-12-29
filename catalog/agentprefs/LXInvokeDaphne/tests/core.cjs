'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {audit,parseHosts}=require('../adapter/core.cjs')
const base={name:'Lab',visible:true,manual:true,model:true,honorManual:true,honorModel:true,hideWhenDisabled:true}
const doc=(flags='',text='do not disclose')=>({file:'SKILL.md',text:'---\nname: build\ndescription: Build files.\n'+flags+'\n---\n'+text})
const run=(flags,host=base)=>audit({documents:[doc(flags)],hosts:[host]}).skills[0]
const ban='disable-model-invocation: true\nuser-invocable: true'
test('the same manual-only request can hold, fail or be unverifiable',()=>{
  const r=audit({documents:[doc(ban)],hosts:[base,{...base,name:'Old',honorModel:false},{...base,name:'Unverified',honorModel:null}]})
  const rows=r.skills[0].rows
  assert.deepEqual(rows.map(x=>[x.visible,x.manual,x.model,x.status]),[
    [false,true,false,'ok'],[true,true,true,'conflict'],[null,true,null,'unknown']])
  assert.match(r.checklist,/Old.*4/)
  assert.doesNotMatch(JSON.stringify(r),/do not disclose|Build files/)
})
test('manual restriction is independent from visibility and model use',()=>{
  const flags='user-invocable: false\ndisable-model-invocation: false'
  assert.equal(run(flags,{...base,honorManual:false}).rows[0].status,'conflict')
  const row=run(flags).rows[0]
  assert.deepEqual([row.visible,row.manual,row.model],[true,false,true])
  assert.equal(run(ban,{...base,hideWhenDisabled:false}).rows[0].visible,true)
  assert.equal(run(ban,{...base,model:false,honorModel:false}).rows[0].status,'ok')
})
test('BOM, CRLF, quoted keys, comments and block descriptions keep source numbers',()=>{
  const text='\uFEFF---\r\nname: "demo"\r\ndescription: >-\r\n  user-invocable: false\r\n"disable-model-invocation": true # safe\r\nuser-invocable: true\r\n---\r\nuser-invocable: false'
  const s=audit({documents:[{file:'a',text}],hosts:[base]}).skills[0]
  assert.equal(s.name,'demo')
  assert.deepEqual(s.issues,[])
  assert.equal(s.lines['disable-model-invocation'],5)
  assert.equal(s.rows[0].manual,true)
})
test('duplicate, quoted bool and missing keys cannot silently pass',()=>{
  const s=run('disable-model-invocation: false\ndisable-model-invocation: true\nuser-invocable: "false"')
  assert.deepEqual(s.issues.map(i=>i.code).sort(),['boolean','duplicate'])
  assert.equal(s.rows[0].manual,null)
  assert.equal(s.rows[0].model,null)
  assert.equal(s.issues.find(i=>i.code==='duplicate').line,5)
  const m=run('')
  assert.equal(m.issues.filter(i=>i.code==='missing').length,2)
  assert.equal(m.rows[0].model,true)
  assert.equal(m.rows[0].status,'review')
})
test('unsupported input, missing identity and broken fences yield unknown',()=>{
  for(const text of ['','---\nname: b','---\ndescription: demo\n---','---\nname: a\ndescription: ok\n<<: *base\n---']){
    const s=audit({documents:[{file:'x',text}],hosts:[base]}).skills[0]
    assert.ok(s.issues.length)
    assert.equal(s.rows[0].model,null)
  }
})
test('capabilities must be explicit, unique, typed and bounded',()=>{
  assert.equal(run(ban,{name:'test'}).rows[0].manual,null)
  for(const hosts of [[],[base,base],[{name:'test',manual:'yes'}],[{...base,typo:false}],Array(9).fill(base)]){
    assert.throws(()=>audit({documents:[doc(ban)],hosts}))
  }
  assert.throws(()=>parseHosts('[{"name":"h","manual":true,"manual":false}]'))
  assert.throws(()=>audit({documents:[doc(ban,'文'.repeat(50000))],hosts:[base]}))
  assert.throws(()=>audit({documents:Array(41).fill(doc()),hosts:[base]}))
  assert.throws(()=>audit({documents:Array(6).fill(doc('', 'x'.repeat(100000))),hosts:[base]}))
})
test('same filenames remain distinct, language affects only generated text',()=>{
  const args={documents:[doc(ban),doc('user-invocable: no')],hosts:[base]}
  const a=audit(args),b=audit({...args,lang:'zh-CN'})
  assert.notEqual(a.skills[0].id,a.skills[1].id)
  assert.match(b.checklist,/迁移/)
  assert.equal(a.skills[0].name,b.skills[0].name)
  assert.equal(b.skills[1].issues[0].line,4)
})

test('an ignored visibility rule does not imply that a manual lock failed',()=>{
  const s=run('user-invocable: false\ndisable-model-invocation: true',{...base,hideWhenDisabled:false})
  assert.deepEqual([s.rows[0].visible,s.rows[0].manual,s.rows[0].model],[true,false,false])
  assert.deepEqual(s.rows[0].findings,['neither'])
})
test('malformed headers and nested lookalikes never assert a lock',()=>{
  for(const flags of ['disable-model-invocation: null','disable-model-invocation: YES','disable-model-invocation: "true"','disable-model-invocation:true','Disable-Model-Invocation: true','disable-model-invocation: true\n"disable-model-invocation": true']){
    const s=run(flags)
    assert.ok(s.issues.length)
    assert.equal(s.rows[0].model,null)
  }
  const nested=run('metadata:\n  disable-model-invocation: true')
  assert.equal(nested.rows[0].model,true)
  assert.equal(nested.rows[0].status,'review')
})
test('null or empty required fields, ambiguous scalar and oversized header are not treated as valid',()=>{
  for(const name of ['null','~','""']){
    const d=doc(ban)
    d.text=d.text.replace('name: build','name: '+name)
    assert.equal(audit({documents:[d],hosts:[base]}).skills[0].invalid,true)
  }
  assert.equal(run('#\n'.repeat(300)).invalid,true)
})
test('one unknown flag does not erase a known block on the other axis',()=>{
  const row=run('user-invocable: false\ndisable-model-invocation: no').rows[0]
  assert.equal(row.model,null)
  assert.equal(row.manual,false)
})
test('host JSON handles escapes, duplicates, non-objects and name collisions',()=>{
  assert.throws(()=>parseHosts('[{"name":"X","\\u006eame":"Y"}]'))
  assert.throws(()=>parseHosts('[{"name":"X"},{"name":"x "}]'))
  assert.throws(()=>parseHosts('[{"name":"X","__proto__":{}}]'))
  assert.throws(()=>parseHosts('x'.repeat(32769)))
  assert.equal(parseHosts('[{"name":"{}[]:中文"}]')[0].manual,null)
})
