'use strict'
const {test}=require('node:test')
const a=require('node:assert/strict')
const {blank,sample,inspect,validate,pack,unpack,bulk}=require('../core.js')
const h=(key,value,disabled=false,exclude=false)=>({key,value,disabled,exclude})
const env=(name,variables)=>({name,variables,disabled:false})
const v=(key,value,disabled=false)=>({key,value,disabled})
const rows=m=>inspect(m,0,0).rows
const req=m=>m.groups[0].requests[0]

test('case folding, duplicates, disabled history, exclusion and local re-entry',()=>{
  const m=blank()
  m.headers=[h('X-A','a'),h('X-B','b',true)]
  m.groups[0].headers=[h('x-a','b'),h('x-a','c')]
  req(m).headers=[h('X-A','d',true)]
  const before=JSON.stringify(m)
  const [r,b]=rows(m)
  a.equal(r.value,'c')
  a.equal(r.layer,1)
  a.equal(r.conflict,true)
  a.equal(r.history.length,4)
  a.equal(b.status,'disabled')
  a.equal(JSON.stringify(m),before)
  req(m).headers.push(h('x-A','',false,true))
  a.equal(rows(m)[0].status,'excluded')
  a.deepEqual(req(JSON.parse(pack(m))).resolved,[])
  req(m).headers.push(h('X-A','back'))
  a.deepEqual(req(JSON.parse(pack(m))).resolved,[{key:'X-A',value:'back'}])
})
test('ordered, optional environments, nested and case-sensitive references',()=>{
  const m=blank()
  m.headers=[h('X-Lab','{{wrap}}/{{Site}}')]
  m.environments=[env('Default',[v('wrap','id-{{site}}'),v('site','north'),v('Site','exact')]),
    env('Edge',[v('site','south'),v('site','skip',true)])]
  a.equal(rows(m)[0].value,'id-south/exact')
  a.equal(inspect(m,0,0).variables.get('site').conflict,true)
  m.environments.reverse()
  a.equal(rows(m)[0].value,'id-north/exact')
  m.environments[1].disabled=true
  a.equal(rows(m)[0].issue,'missing')
  a.throws(()=>pack(m),/missing/)
})
test('cycles, missing values and expanding chains never leak partial values',()=>{
  const m=blank()
  m.headers=[h('X-A','{{a}}')]
  m.environments=[env('A',[v('a','{{b}}'),v('b','{{a}}')])]
  a.equal(rows(m)[0].issue,'cycle')
  a.throws(()=>pack(m,'rules'),/cycle/)
  m.environments[0].variables=[v('a','{{b}}')]
  a.equal(rows(m)[0].detail,'b')
  a.throws(()=>pack(m),/missing/)
  m.environments[0].variables=Array.from({length:15},(_,i)=>v('p'+i,i===14?'ab':'{{p'+(i+1)+'}}{{p'+(i+1)+'}}'))
  m.headers=[h('X-A','{{p0}}')]
  a.throws(()=>pack(m),/limit/)
})
test('sensitive headers allow only unbound external placeholders, including disabled rows',()=>{
  for(const key of ['Authorization','proxy-authorization','X-API-Key','Cookie','X-Auth-Token','X-Secret']){
    const m=blank()
    m.headers=[h(key,'fake',true)]
    a.throws(()=>pack(m,'rules'),/sensitive/)
    m.headers=[h(key,'{{EXTERNAL}}')]
    a.equal(rows(m)[0].status,'external')
    a.equal(req(JSON.parse(pack(m))).resolved[0].value,'{{EXTERNAL}}')
    m.environments=[env('Env',[v('EXTERNAL','demo')])]
    a.throws(()=>validate(m),/sensitive/)
  }
  const m=blank()
  m.environments=[env('Env',[v('api_key','demo')])]
  a.throws(()=>validate(m),/sensitive/)
})
test('strict schema, controls, scripts and malformed references',()=>{
  for(const field of [h('Bad name','x'),h('A\n','a'),h('A','a\r\nb: c'),h('B','\u0000'),
    h('A','{{bad name}}'),h('A','{{broken'),h('A','x','false'),h('A','ok',true,true)]){
    const m=blank()
    m.headers=[field]
    a.throws(()=>unpack(JSON.stringify(m)))
  }
  const m=blank()
  m.environments=[env('X',[v('note','a\rb')])]
  a.throws(()=>validate(m))
  a.throws(()=>unpack('{"__proto__":{}}'))
  a.throws(()=>unpack(JSON.stringify({...blank(),script:'void 0'})))
  a.throws(()=>unpack('['))
  a.throws(()=>unpack(' '.repeat(1100000)))
})
test('sample round trip, portable effective rows and rules reuse without overwriting requests',()=>{
  const m=sample()
  const text=pack(m)
  a.equal(pack(unpack(text)),text)
  a.ok(req(JSON.parse(text)).resolved.length>3)
  const rules=pack(m,'rules')
  a.ok(!rules.includes('"requests"'))
  const b=blank()
  req(b).headers.push(h('X-Own','local'))
  b.groups[0].name=m.groups[0].name
  const applied=unpack(rules,b)
  a.deepEqual(req(applied).headers,req(b).headers)
  a.deepEqual(applied.groups[0].headers,m.groups[0].headers)
  a.deepEqual(applied.headers,m.headers)
  a.equal(b.headers.length,0)
  const copy=JSON.parse(text)
  req(copy).resolved[0].value='forged'
  a.throws(()=>unpack(JSON.stringify(copy)))
})
test('whole collection validation includes unselected requests',()=>{
  const m=sample()
  m.groups.at(-1).requests.at(-1).headers.push(h('X-Lost','{{unknown}}'))
  a.throws(()=>pack(m),/missing/)
  a.ok(pack(m,'rules'))
})
test('bulk parsing preserves separators and rejects malformed lines atomically',()=>{
  a.deepEqual(bulk('X-A: a:b\nX-B: {{v}}',false),[h('X-A','a:b'),h('X-B','{{v}}')])
  a.deepEqual(bulk('MODE=x=y',true),[v('MODE','x=y')])
  a.throws(()=>bulk('X: ok\nbroken',false))
  a.throws(()=>bulk('x=z\rBad=thing',true))
})

test('a warmed variable cache cannot bypass the reference depth limit',()=>{
  const m=blank()
  m.headers=[h('X-Depth','{{v24}}')]
  m.environments=[env('A',Array.from({length:25},(_,i)=>v('v'+i,i?'{{v'+(i-1)+'}}':'end')))]
  a.throws(()=>pack(m),/limit/)
  m.headers[0].value='{{v23}}'
  a.equal(rows(m)[0].value,'end')
})
test('expanded controls and encoded newlines fail without dropping original layers',()=>{
  const m=blank()
  m.headers=[h('X-A','%{{tail}}')]
  m.environments=[env('A',[v('tail','0A')])]
  a.equal(rows(m)[0].issue,'control')
  a.throws(()=>pack(m),/control/)
  a.throws(()=>pack(m,'rules'),/control/)
})
test('sensitive aliases, inactive bindings and bad keys fail without a partial change',()=>{
  const m=blank()
  m.headers=[h('X-Key','literal')]
  a.throws(()=>validate(m),/sensitive/)
  m.headers=[h('X-Key','{{space}}')]
  m.environments=[env('Off',[v('space','sample',true)])]
  m.environments[0].disabled=true
  a.throws(()=>validate(m),/sensitive/)
  m.headers=[h('X-Ordinary','value')]
  m.environments[0].variables[0].key='bad key'
  a.throws(()=>validate(m),/key/)
})
