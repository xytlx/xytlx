'use strict'
const test = require('node:test')
const a = require('node:assert/strict')
const {plan, parse, markdown, explain} = require('../adapter/core.cjs')
const pr = (number,head,base='main',rest={})=>({repo:'a/app',number,head,base,review:'approved',...rest})
const prs = [pr(3,'c','a'),pr(1,'a'),pr(2,'b','a'),pr(4,'d','b'),pr(5,'e','main',{dependsOn:[1]})]
const step = (number,action='merge')=>({id:'a/app#'+number,action})
const run = (...steps)=>plan({prs,steps})
test('ordered prerequisites and next batch ignore input order',()=>{
  const p=run()
  a.deepEqual(p.next,['a/app#1'])
  a.deepEqual(p.order,['a/app#1','a/app#2','a/app#3','a/app#5','a/app#4'])
  a.equal(p.nodes.find(n=>n.number===1).fork,true)
  a.deepEqual(p.nodes.find(n=>n.number===5).parents,['a/app#1'])
})
test('replay branch edges only, chain, close and undo',()=>{
  const copy=JSON.stringify(prs),p=run(step(1))
  a.deepEqual(p.next,['a/app#2','a/app#3','a/app#5'])
  a.equal(p.retargets.length,2)
  a.equal(p.history[0].changes.length,2)
  a.equal(run(step(1),step(2)).nodes.find(n=>n.number===4).target,'main')
  const closed=run(step(1,'close'))
  a.equal(closed.retargets.length,0)
  a.deepEqual(closed.next,[])
  a.equal(run().retargets.length,0)
  a.equal(copy,JSON.stringify(prs))
  a.throws(()=>run(step(4)))
  a.throws(()=>run(step(1),step(1)))
})
test('GitHub export with premerged parent, open review, draft, changes and merged_at',()=>{
  const p=plan({prs:[{number:8,head:{ref:'feature'},base:{ref:'main',repo:{full_name:'A/app'}},state:'closed',merged_at:'2026-12-01T00:00:00Z'},
    {number:9,repo:'a/app',headRefName:'api',baseRefName:'feature',reviewDecision:'APPROVED',isDraft:false},
    pr(10,'docs','main',{draft:true}),pr(11,'ops','main',{review:null}),pr(12,'wiki','main',{review:'CHANGES_REQUESTED'})]})
  a.deepEqual(p.next,['a/app#9'])
  a.equal(p.retargets[0].to,'main')
  a.deepEqual(p.review,['a/app#11'])
  a.equal(p.nodes.find(n=>n.number===12).status,'changes')
})
test('only actual cycle members marked, downstream blocked, independent queue survives',()=>{
  const p=plan({prs:[pr(1,'a','b'),pr(2,'b','a'),pr(3,'c','a'),pr(4,'d')]})
  a.deepEqual(p.order,['a/app#4'])
  a.equal(p.nodes.filter(n=>n.status==='cycle').length,2)
  a.equal(p.nodes.find(n=>n.number===3).status,'waiting')
  a.deepEqual(p.next,['a/app#4'])
})
test('ambiguity, undeclared roots, fork owners, explicit cross-repo references',()=>{
  const p=plan({prs:[pr(1,'a'),pr(2,'a'),pr(3,'c','a'),pr(4,'d','feat'),pr(5,'e','other'),
    pr(6,'other','main',{repo:'b/ui'}),pr(7,'docs','main',{dependsOn:['b/ui#6',42]}),pr(8,'f','main',{headRepo:'b/ui'}),pr(9,'g','f')]})
  const get=i=>p.nodes.find(n=>n.number===i)
  a.equal(get(3).status,'ambiguous')
  a.equal(get(4).status,'missing')
  a.equal(get(5).status,'cross')
  a.equal(get(9).status,'cross')
  a.equal(get(7).status,'missing')
  a.ok(get(7).parents.includes('b/ui#6'))
  a.equal(plan({prs:[pr(4,'d','feat')],roots:['feat']}).next.length,1)
})
test('a previously merged middle layer passes its open or closed base to the child',()=>{
  const prs=[pr(1,'a'),pr(2,'b','a',{state:'merged'}),pr(3,'c','b')]
  const p=plan({prs})
  a.deepEqual(p.next,['a/app#1'])
  a.equal(p.nodes[2].target,'a')
  a.deepEqual(p.nodes[2].unmet,['a/app#1'])
  a.equal(plan({prs,steps:[step(1,'close')]}).nodes[2].status,'stopped')
  const after=plan({prs,steps:[step(1)]})
  a.deepEqual(after.next,['a/app#3'])
  a.deepEqual(after.history[0].changes,[{id:'a/app#3',from:'a',to:'main'}])
})
test('malformed status and conflicting repository fields cannot silently grant approval',()=>{
  for(const ext of [{draft:null},{merged_at:'old'},{draft:false,isDraft:true},{base:{ref:'main',repo:{full_name:'b/other'}}},{head:{ref:'a',repo:null}},{reviewDecision:'CHANGES_REQUESTED'}]) {
    a.throws(()=>plan({prs:[pr(1,'a','main',ext)]}))
  }
})
test('invalid data, duplicates, bounds and unsafe paths rejected',()=>{
  for(const x of [null,{},[],[pr(1,'a'),pr(1,'b')],[pr(0,'a')],[pr(1,'../x')],[pr(1,'a','main',{draft:'false'})],[pr(2,'a','main',{review:'yes'})],Array(101).fill(pr(2,'a'))])
    a.throws(()=>plan({prs:x}))
  a.throws(()=>parse('{'))
  a.throws(()=>parse(' '.repeat(1048577)))
  a.throws(()=>plan({prs,steps:[{id:'a/app#1',action:'push'}]}))
})
test('stable import and bilingual reports escape content',()=>{
  const input=parse(JSON.stringify([pr(1,'one','main',{title:'<img src=x> 中文'}),pr(2,'two','one')]))
  const p=plan({...input,steps:[step(1)]})
  a.match(markdown(p,'en'),/one .* main/)
  a.match(markdown(p,'zh-CN'),/改向/)
  a.doesNotMatch(markdown(p,'en'),/<img/)
  a.deepEqual(plan(parse(JSON.stringify(p))),p)
  a.notEqual(explain('cross','en'),explain('cross','zh-CN'))
})
