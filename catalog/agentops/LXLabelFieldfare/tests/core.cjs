'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const core = require('../adapter/core.cjs')
const ev = (type,value) => value===undefined ? {type} : {type,value}
const rule = (id,on,then,priority=1) => ({id,on,then,priority})
const add = ev('add','triage'), take = ev('remove','triage')
const go = ev('move','Active'), end = ev('move','Done')
const job = (rules,events=[add]) => ({version:1,issues:[{id:'1',title:'Fix',state:'open',status:'Inbox',labels:[]}],events:events.map(e=>({id:'1',...e})),rules})
const run = (...args) => core.replay(...args)
test('multi-hop, guard after event, close/reopen, immutability',()=>{
 const d=job([{...rule('one',add,go),if:{has:'triage',lacks:'skip',state:'open',status:'Inbox'}},rule('two',go,ev('close')),rule('three',ev('reopen'),take),{...rule('four',take,end),enabled:false}], [add,ev('reopen')])
 const old=structuredClone(d), r=run(d)
 assert.deepEqual(old,d)
 assert.equal(r.cards[0].after.status,'Active')
 assert.deepEqual(r.cards[0].after.labels,[])
 assert.equal(r.cards[0].after.state,'open')
 assert.equal(r.cards[0].history[0].after.state,'closed')
 assert.equal(r.summary.moved,1)
 assert.deepEqual(run(d),r)
})
test('higher priority and stable ties win, losers do not fire, same proposal is redundant',()=>{
 const d=job([rule('low',add,end),rule('first',add,go,9),rule('tie',add,end,9),rule('copy',add,go,8),rule('ghost',end,ev('close'))])
 const r=run(d), c=r.cards[0], decisions=c.history[0].steps[0].decisions
 assert.equal(c.after.status,'Active')
 assert.equal(c.after.state,'open')
 assert.deepEqual(decisions.map(d=>d.result),['apply','conflict','duplicate','override'])
 assert.equal(decisions[3].winner,'first')
 assert.ok(c.findings.includes('conflict') && c.findings.includes('override'))
 assert.equal(r.summary.conflicts,1)
 assert.ok(r.guards.length && c.advice.length)
})
test('reversal loop is distinct from a bounded cascade',()=>{
 const d=job([rule('a',add,take),rule('b',take,add)])
 const c=run(d).cards[0]
 assert.ok(c.findings.includes('cycle'))
 assert.equal(c.history[0].steps.at(-1).cycleTo,1)
 assert.ok(run({...d,limit:1}).cards[0].findings.includes('limit'))
})
test('no-op, unmatched, simultaneous independent writes and wildcard',()=>{
 const d=job([rule('A',ev('add'),go),rule('B',add,ev('close')),rule('C',go,ev('close'))],[add,add,take])
 const c=run(d).cards[0]
 assert.equal(c.after.state,'closed')
 assert.deepEqual(c.history[0].steps[0].decisions.map(x=>x.result),['apply','apply'])
 assert.ok(c.findings.includes('repeat'))
 assert.ok(c.findings.includes('unmatched'))
 assert.equal(c.history[1].steps[0].reason,'repeat')
})
test('same history, different rules, localized advice only',()=>{
 const d={...job([rule('a',add,go)]),baseline:[rule('b',add,end)]}
 const r=run(d,'zh-CN')
 assert.equal(r.comparison[0].before.status,'Done')
 assert.equal(r.comparison[0].after.status,'Active')
 assert.ok(r.comparison[0].changed)
 assert.equal(r.comparison[0].previousTrace[0].steps[0].decisions[0].rule,'b')
 assert.match(r.guards[0],/[\u4e00-\u9fff]/)
 assert.equal(r.cards[0].after.title,'Fix')
})
test('later history is independent of other issues and disabled or contradictory guards',()=>{
 const data=job([
  {...rule('never',add,end),if:{has:'skip'}},
  {...rule('alsoNever',add,end),if:{lacks:'triage'}},
  rule('start',add,go),rule('finish',go,end)
 ])
 data.issues.push({...data.issues[0],id:'B'})
 const r=run(data)
 assert.ok(r.cards[0].findings.includes('overwrite'))
 assert.equal(r.cards[0].history[0].steps[1].decisions[0].overwrites,'start')
 assert.deepEqual(r.cards[1].before,r.cards[1].after)
 assert.equal(r.cards[1].history.length,0)
})
test('quoted CSV, BOM, repeated issue id carries state, mixed history',()=>{
 const h='\uFEFFid,title,status,state,labels,type,value\r\n'
 const r=core.parse(h+'A,"a, ""b""",Inbox,open,x|y,close,\r\nA,,,,,reopen,\r\nB,第二项,Inbox,open,,add,ok')
 assert.equal(r.issues[0].title,'a, "b"')
 assert.equal(run({...r,rules:[]}).cards[0].after.state,'open')
 assert.equal(r.events.length,3)
 for (const row of ['A,abc','A,"x,open','A,abc,New,open,,close,\nA,other,New,open,,close,']) assert.throws(()=>core.parse(h+row))
})
test('reject unknowns, script-like parameters, input limits and wrong types',()=>{
 const d=job([rule('a',add,go)])
 const bad=[null,[],{...d,version:2},{...d,path:'abc'},{...d,events:[{id:'2',...go}]},{...d,events:[{id:'1',...add,shell:'x'}]},{...d,limit:0},{...d,issues:[...d.issues,...d.issues]},job([rule('x',add,ev('move'))]),job([rule('x',add,go,0.1)]),job([],Array(201).fill(add)),job([], [ev('add','x'.repeat(90))])]
 for(const x of bad) assert.throws(()=>run(x))
 assert.throws(()=>core.parse(' '.repeat(1048577)))
 assert.throws(()=>run({...d,events:[]},'zh-CN'),/[\u4e00-\u9fff]/)
})
