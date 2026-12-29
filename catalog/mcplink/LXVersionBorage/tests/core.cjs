'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const core=require('../adapter/core.cjs')
const {resolve,compare,match,order,read}=core
const entry=(version,range='*',extra={})=>({name:'measure',version,range,...extra})
const run=(entries,target='2.0.0')=>resolve({entries,target})
test('supports semantic precedence and ignores metadata',()=>{
  assert.equal(typeof order,'function')
  const values=['1.0.0-alpha','1.0.0-alpha.2','1.0.0-alpha.11','1.0.0-beta','1.0.0-rc.1','1.0.0','1.0.10','2.0.0','9007199254740993.0.0']
  for(let i=1;i<values.length;i++) assert.ok(order(values[i-1],values[i])<0)
  assert.equal(order('1.0.0+p','1.0.0+q'),0)
  assert.ok(order('9007199254740992.0.0',values.at(-1))<0)
})
test('range intersections, zero carets, tilde, exact and prerelease',()=>{
  assert.equal(typeof match,'function')
  for(const [r,v,want] of [['>=1.0.0 <2.0.0','2.0.0',false],['>1.0.0 <=2.0.0','2.0.0',true],['^0.0.2','0.0.3',false],['^0.1.0','0.2.0',false],['^2.2.0','2.8.0',true],['~1.2.0','1.3.0',false],['=1.0.0','1.0.0+e',true],['*','1.2.3-a',true],['1.0.0','1.0.0-alpha',false],['>=1.0.0-alpha <1.0.0','1.0.0-beta',true]])assert.equal(match(v,r),want,r)
})
test('all rows explained, priority before version, definitions copied without policy',()=>{
  assert.equal(typeof resolve,'function')
  const inputSchema={type:'object',properties:{a:{type:'string'}}}
  const entries=[entry('3.0.0'),entry('1.4.0','*',{priority:2}),entry('1.5.0','*',{priority:2,inputSchema,description:'体积'}),entry('4.0.0','^3.0.0'),entry('8.0.0','*',{deprecated:true})]
  const copy=JSON.stringify(entries),res=run(entries)
  assert.deepEqual(res.decisions.map(x=>x.reason),['priority','older','selected','outside','deprecated'])
  assert.deepEqual(res.manifest,{tools:[{name:'measure',inputSchema,description:'体积'}]})
  assert.equal(JSON.stringify(entries),copy)
  assert.deepEqual(run(entries.reverse()).manifest,res.manifest)
})
test('never publish a partial list on ambiguity, even with build labels',()=>{
  assert.equal(typeof resolve,'function')
  const rows=[entry('1.0.0+x'),entry('1.0.0+y'),entry('1.0.0','*',{name:'safe'})]
  const r=run(rows)
  assert.equal(r.ok,false);assert.equal(r.manifest,null);assert.deepEqual(r.conflicts,[{name:'measure',rows:[1,2]}])
  assert.equal(run([rows[0],rows[0]]).ok,false)
  assert.equal(run([entry('2.0.0','^1.0.0'),entry('2.0.0','^2.0.0')]).ok,true)
})
test('compare selection identity and never invent a diff on conflict',()=>{
  assert.equal(typeof compare,'function')
  const entries=[entry('1.0.0','^1.0.0'),entry('2.0.0','^2.0.0'),entry('1.0.0','^1.0.0',{name:'old'}),entry('2.0.0','^2.0.0',{name:'new'}),entry('1.0.0','*',{name:'fixed'}),entry('1.0.0','^4.0.0',{name:'later'})]
  const args={entries,baseline:'1.1.0',target:'2.3.0'}
  assert.deepEqual(compare(args).changes.map(x=>[x.name,x.kind]),[['fixed','unchanged'],['later','absent'],['measure','changed'],['new','added'],['old','removed']])
  entries.push(entries[0]);assert.equal(compare(args).changes,null)
})
test('reject invalid ranges, version tokens, unsafe and oversized inputs',()=>{
  assert.equal(typeof resolve,'function')
  for(const v of ['v1.2.3','01.2.3','1.2','1.0.0-01','1.0.0+','1.0.0-rc..2','1.2.3\n',null,12,'1.0.0+'+'a'.repeat(130)])assert.throws(()=>run([entry(v)]))
  for(const r of ['','1.x','1 || 2','>=2.0.0 <2.0.0','1.2.3 - 2.0.0','<>1.2.3'])assert.throws(()=>run([entry('1.2.3',r)]))
  for(const extra of [{name:' '},{priority:0.5},{deprecated:1},{inputSchema:{type:'array'}},{command:'fake'},{description:'x'.repeat(300000)}])assert.throws(()=>run([entry('1.0.0','*',extra)]))
  assert.throws(()=>run(Array(501).fill(entry('1.0.0'))))
  assert.deepEqual(run([]).manifest,{tools:[]})
  assert.equal(run([entry('1.0.0','*',{name:'__proto__'})]).manifest.tools[0].name,'__proto__')
})
test('no duplicate keys, non-finite values, deep structures or silent integer rounding',()=>{
  for(const s of ['{"key":2,"\\u006bey":1}','[1e500]','[9007199254740993]','['.repeat(26)+']'.repeat(26),'"'+'蓝'.repeat(90000)+'"'])assert.throws(()=>read(s))
  assert.deepEqual(read('{"text":"{\\\"x\\\":2}","x":0,"y":{"x":1}}'),{text:'{"x":2}',x:0,y:{x:1}})
})
test('registration order never breaks ties, and a lower version may win',()=>{
  const a=entry('9.0.0'),b=entry('1.0.0','*',{priority:1})
  for(const rows of [[a,a,b],[a,b,a],[b,a,a]]){
    const r=run(rows)
    assert.equal(r.ok,true)
    assert.equal(r.decisions.find(d=>d.reason==='selected').version,'1.0.0')
  }
  const c=compare({entries:[entry('1.0.0','^1.0.0'),entry('1.0.0','^2.0.0')],baseline:'1.0.0',target:'2.0.0'})
  assert.equal(c.changes[0].kind,'changed')
})
test('case, inert schema metadata and all 500 rows survive validation',()=>{
  const entries=Array.from({length:498},(_,i)=>entry('2.0.0','*',{name:'tool_'+i}))
  const schema=read('{"type":"object","properties":{"__proto__":{"type":"integer"}}}')
  entries.push(entry('1.0.0','*',{name:'A',outputSchema:schema}),entry('1.0.0','*',{name:'a'}))
  const r=run(entries)
  assert.equal(r.manifest.tools.length,500)
  assert.deepEqual(r.manifest.tools[0].outputSchema,schema)
  assert.equal(r.manifest.tools[1].name,'a')
})
test('invalid qualifiers and empty intersections do not silently produce empty lists',()=>{
  for(const r of ['<0.0.0-0','>1.0.0 <1.0.1-0','>1.0.0-a <1.0.0-a.0','>=1.0.0 ^2.0.0','* *','<=1.0.0 >1.0.0'])assert.throws(()=>match('1.0.0',r))
  for(const r of ['*','>=1.0.0','^1.0.0','~1.9.0'])assert.equal(match('1.9.1-dev',r),true)
  assert.equal(match('2.0.0-rc.1','^1.0.0'),true)
  assert.throws(()=>compare({entries:[],target:'1.0.0',baseline:'2'}))
  assert.throws(()=>resolve({entries:[],target:'1.0.0',language:'fr'}))
})
