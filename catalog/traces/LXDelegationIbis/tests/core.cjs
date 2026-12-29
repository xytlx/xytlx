'use strict'
const test = require('node:test')
const a = require('node:assert/strict')
const {audit, report} = require('../adapter/core.cjs')
const parse = (...rows) => audit(rows.map(r=>JSON.stringify(r)).join('\n'))
const root = {type:'root', id:'r', agent:'Lead', task:'Plan'}
test('out-of-order, repeated returns, exact text and evidence lines',()=>{
  const d = parse({type:'return',id:'z',result:'A'}, {type:'delegate',id:'z',parent:'y',agent:'Ada',by:'Bea',task:'  Keep 空格 '},
    {type:'delegate',id:'y',parent:'r',agent:'Bea'}, root, {type:'followup',id:'z',by:'Bea',message:'note'}, {type:'completed',task_id:'z',result:'B'})
  a.deepEqual(d.nodes.map(n=>n.depth),[0,1,2])
  const z = d.nodes[2]
  a.equal(z.by,'Bea'); a.equal(z.line,2);a.equal(z.task,'  Keep 空格 ')
  a.deepEqual(z.returns.map(x=>x.result),['A','B']);a.equal(z.updates[0].line,5)
  a.equal(d.nodes[1].by,null); a.ok(d.nodes[1].flags.includes('noReturn'))
  a.match(report(d,'zh-CN'),/原始任务/);a.match(report(d,'en'),/Keep 空格/)
})
test('missing parents, cycles, downstream nodes, self cycle and detached returns',()=>{
  const del=(id,parent)=>({type:'delegate',id,parent,task:id})
  const d=parse(del('a','b'),del('b','a'),del('c','a'),del('d','d'),del('e','absent'),{type:'delegate',id:'f'},{type:'return',id:'absent',result:'ok'})
  const withFlag = f=>d.nodes.filter(n=>n.flags.includes(f)).map(n=>n.id).sort()
  a.deepEqual(withFlag('cycle'),['a','b','d']); a.deepEqual(withFlag('missingParent'),['e'])
  a.deepEqual(withFlag('orphan'),['absent','f'])
  a.equal(d.nodes.length,7);a.equal(d.nodes.find(n=>n.id==='c').depth,1)
  a.ok(d.nodes.find(n=>n.id==='a').parent==='b')
})
test('opaque rows, syntax failures and unknown input are located, never disclosed',()=>{
  const d=audit('\ufeff'+JSON.stringify(root)+'\r\n\n{oops\n{"type":"delegate","id":"x","encrypted":true,"task":"MASK"}\n{"type":"hidden","ciphertext":"MASK"}\n{"type":"return","id":"r","result":"MASK","encrypted_function_args":["result"]}\n{"type":"mystery"}\nnull')
  a.deepEqual(d.gaps.map(x=>x.line),[3,4,5,6,7,8])
  a.equal(d.gaps[1].reason,'opaque');a.equal(d.nodes.length,1)
  a.doesNotMatch(JSON.stringify(d)+report(d,'en'),/MASK|oops/);a.equal(d.summary.returned,0)
})
test('duplicates are flagged and never choose a disputed parent',()=>{
  const d=parse(root,{type:'delegate',id:'x',parent:'r',task:'first'},{type:'delegate',id:'x',parent:'k',task:'second'},{type:'return',id:'x'})
  const x = d.nodes.find(n=>n.id==='x')
  a.ok(x.flags.includes('duplicate'));a.equal(x.depth,0);a.equal(x.parent,null)
  a.deepEqual(x.assignments.map(n=>n.line),[2,3]);a.equal(x.returns[0].result,null)
  a.ok(x.flags.includes('noEvidence'))
})
test('safe keys and bounded deep chains without recursion',()=>{
  const d=parse({...root,id:'__proto__'}, {type:'delegate',id:'constructor',parent:'__proto__',task:'<img>'})
  a.equal(d.nodes[1].depth,1)
  const chain=Array.from({length:2500},(_,i)=>({type:i?'delegate':'root',id:String(i),parent:i?String(i-1):null}))
  a.equal(parse(...chain).nodes.at(-1).depth,2499)
  for (const s of ['',' '.repeat(4),'x'.repeat(2097153),'\n'.repeat(10001)+'{}']) a.throws(()=>audit(s))
  a.equal(audit('x'.repeat(65537)).gaps[0].reason,'long')
})
test('invalid identifiers and opaque nested fields are not assignments',()=>{
  const d=parse({type:'root',id:[]},{type:'root',id:'a',task:{encrypted_content:'HIDE'}},{type:'delegate',id:'b',parent:{}},{type:'return',id:'c',result:'HIDE',payload:{encrypted:true}})
  a.equal(d.nodes.length,0);a.equal(d.gaps.length,4);a.doesNotMatch(JSON.stringify(d),/HIDE/)
})
test('orphan updates cannot count as an assignment or vanish from coverage',()=>{
  const d=parse({type:'followup',id:'o',by:'Jo',message:'extra'})
  a.equal(d.summary.noReturn,1);a.deepEqual(d.nodes[0].assignments,[])
  a.ok(d.nodes[0].flags.includes('orphan'));a.equal(d.nodes[0].task,null)
})
test('protected markers, contradictory aliases and missing text are isolated',()=>{
  const d=parse({type:'root',id:'a',task:'keep',encrypted_function_args:[]},
    {type:'delegate',id:'b',task:'one',message:'two',parent:'a'},
    {type:'return',id:'a',result:'proof',evidence:'different'},
    {type:'return',id:'a',result:'[encrypted]'},
    {type:'followup',id:'a',by:'X',delegator:'Y',message:'test'})
  a.equal(d.summary.accepted,1);a.equal(d.summary.skipped,4);a.equal(d.nodes[0].task,'keep')
})
