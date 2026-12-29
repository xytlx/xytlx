const {test}=require('node:test'), a=require('node:assert/strict'), example=require('./example.cjs')
const engine=()=>require('../adapter/core.js')
test('map, aliases, missing owner, contract mapping and unchanged source',()=>{
 const m=example(),orig=structuredClone(m),r=engine().map(m)
 a.match(r.svg,/Port &amp; rail/);a.match(r.svg,/Dispatch/);a.match(r.svg,/ACL/);a.match(r.svg,/marker-end/)
 a.deepEqual(r.warnings.map(x=>x.kind).sort(),['alias','owner'])
 a.match(r.contractsCsv,/Group by booking/);a.match(r.termsCsv,/LOAD/);a.deepEqual(m,orig)
 m.contexts[1].owner='Staff';m.contexts[1].terms[0].definition='a crate'
 a.equal(engine().map(m).warnings.length,0)
})
test('homonyms, local ambiguity and localization',()=>{
 const m=example()
 m.contexts[1].terms.push({name:'Case',definition:'A suitcase',aliases:['Load']})
 const r=engine().map(m,'zh-CN')
 a.ok(r.warnings.some(w=>w.kind==='meaning'));a.ok(r.warnings.some(w=>w.kind==='alias'))
 a.match(r.termsCsv,/术语/);a.match(r.svg,/未分配/);a.match(r.contractsCsv,/契约/)
})
test('reject invalid references, limits, unknown keys and malformed values',()=>{
 for(const change of [
 m=>m.contracts[0].from='unknown',m=>m.contracts[0].to='Dock',m=>m.contracts[0].type='weird',
 m=>m.contracts[0].mappings[0].to='LOAD',m=>m.contexts[1].name=' dock ',m=>m.contexts=[],
 m=>m.title='\u0001',m=>m.title='a'.repeat(81),m=>m.contexts[0].terms[0].aliases=[' '],
 m=>m.hidden=true,m=>m.contexts[0].terms=[null],m=>m.contexts[0].terms.push(m.contexts[0].terms[0]),
 m=>m.contexts[0].owner=0,m=>m.contracts=Array(49).fill(m.contracts[0]),m=>m.contexts[0].terms[0].definition='a'.repeat(241)
 ]){const m=example();change(m);a.throws(()=>engine().map(m),/model/)}
})
test('escape hostile labels, quote CSV and protect formula prefixes',()=>{
 const m=example();m.contexts[0].owner='  =a,"b"';m.title='</text><script>alert(1)</script>';m.contracts[0].name='"><image href="x"'
 const r=engine().map(m);a.doesNotMatch(r.svg,/<script|<image/);a.match(r.svg,/&lt;script/);a.match(r.termsCsv,/'  =a,""b""/)
})
test('parallel, reverse, long, symmetric and disconnected paths',()=>{
 const m=example();m.contexts.push(...Array.from({length:22},(_,i)=>({name:'Site '+i,terms:[],owner:'A'})))
 m.contracts=Array.from({length:48},(_,i)=>({from:i%2?'Site 21':'Dock',to:i%2?'Dock':'Train',type:i%2?'SK':'P',name:'Edge '+i}))
 const r=engine().map(m)
 a.equal(r.contractsCsv.trim().split(/\r?\n/).length,49);a.doesNotMatch(r.svg,/NaN|undefined|marker-end=/)
 a.equal((r.svg.match(/data-edge=/g)||[]).length,48);a.equal((r.svg.match(/data-node=/g)||[]).length,24)
})
test('single boundary, no contracts',()=>{
 const m={title:'A',contexts:[{name:'城区',terms:[]}],contracts:[]}
 a.match(engine().map(m).svg,/城区/);a.equal(engine().map(m).warnings.length,1)
})
