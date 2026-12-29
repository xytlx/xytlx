'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const file = require('node:path').join(__dirname,'../adapter/core.cjs')
const core = fs.existsSync(file) && require(file)
const rows = [{id:'s01', title:'Notes', project:'Ridge'}, {id:'s02', title:'Notes', project:'Sound'}]
const load = sessions => core.update([], {sessions}).sessions

test('keep leading zeros, discard bodies and prefer session identity over event ids',()=>{
  assert.ok(core, 'missing snapshot engine')
  const data = core.parse('{"id":"event","sessionId":"007","message":"secret"}\n{"sessionId":"007","type":"custom-title","customTitle":"Roadmap"}')
  const list = load(data)
  assert.equal(list.length,1)
  assert.equal(list[0].id,'007')
  assert.equal(list[0].name,'Roadmap')
  assert.doesNotMatch(JSON.stringify(list),/secret|event/)
  const selected = core.parse('{"type":"session_meta","payload":{"id":"abc"}}\n{"type":"event_msg","payload":{"id":"xyz"}}')
  assert.deepEqual(load(selected).map(x=>x.id),['abc'])
  assert.throws(()=>core.parse('{oops'))
  assert.throws(()=>core.parse('{"type":"message","id":"message-9"}'))
})
test('incremental import refreshes source, keeps hand edit and label, remains portable',()=>{
  assert.ok(core,'missing update')
  const start=load(rows)
  const a=core.update(start,{edits:[{id:'s01',name:'My title',aliases:['旧名','Alpha'],color:'green'}]}).sessions
  assert.equal(start[0].name,'Notes')
  const b=core.update(a,{sessions:[{id:'s01',title:'New'}]}).sessions
  assert.equal(b[0].source,'New')
  assert.equal(b[0].name,'My title')
  assert.equal(b[0].project,'Ridge')
  assert.equal(b[0].color,'green')
  assert.equal(core.search(b,'ALPH')[0].id,'s01')
  assert.equal(core.search(b,'旧名').length,1)
  const copy=core.parse(JSON.stringify(core.snapshot(b)))
  assert.deepEqual(load(copy),b)
  assert.deepEqual(core.update(b,{sessions:copy}).sessions,b)
})
test('rules preview selected IDs only, skip manual names and identify cross-ID collisions',()=>{
  assert.ok(core,'missing rules')
  const start=load([...rows,{id:'03',name:'Custom'},{id:'04',aliases:['notes']}])
  assert.deepEqual([...core.conflicts(start)],['s01','s02','04'])
  const out=core.update(start,{rule:{ids:['s01','03'],template:'{project} / {title} #{n} ({id})',color:'cyan'}})
  assert.equal(out.sessions[0].name,'Ridge / Notes #01 (s01)')
  assert.equal(out.sessions[1].name,'Notes')
  assert.equal(out.sessions[2].name,'Custom')
  assert.equal(out.skipped,1)
  assert.equal(start[0].name,'Notes')
  assert.equal(core.update(out.sessions,{sessions:rows}).sessions[0].mode,'rule')
  assert.equal(core.update(start,{rule:{template:'{title}!',contains:'sound'}}).sessions[1].name,'Notes!')
})
test('competing manual names remain visible until a decision and repeated merge is stable',()=>{
  assert.ok(core,'missing conflict detection')
  const a=load([{id:'__proto__',name:'One'},{id:'__proto__',name:'Two'}])
  assert.equal(a[0].name,'One')
  assert.deepEqual(a[0].pending,['Two'])
  assert.equal(core.conflicts(a).size,1)
  const b=core.update(a,{edits:[{id:'__proto__',name:'Two'}]}).sessions
  assert.equal(b[0].name,'Two')
  assert.equal(core.conflicts(b).size,0)
  assert.deepEqual(core.update(b,{sessions:a}).sessions,b)
})
test('flat exported session IDs keep supplied aliases and reject ambiguous identities',()=>{
  const rows=load(core.parse(JSON.stringify([
    {conversation_id:'t01',id:'messageA',title:'Solo',aliases:['Beta'],color:'violet'},
    {session_id:'t02',name:'Manual title',title:'Source',aliases:['Gamma']},
    {conversationId:'t03',title:'Notes',messages:[{text:'private'}]}
  ])))
  assert.deepEqual(rows.map(r=>r.id),['t01','t02','t03'])
  assert.equal(rows[0].color,'violet')
  assert.equal(rows[1].mode,'manual')
  assert.equal(core.search(rows,'beta')[0].id,'t01')
  assert.doesNotMatch(JSON.stringify(rows),/private|messageA/)
  assert.throws(()=>core.parse('{"sessionId":"a","session_id":"b"}'))
})

test('large lists remain bounded without losing case-sensitive identity',()=>{
  const list=load(Array.from({length:5000},(_,i)=>({id:String(i),title:'Short'})))
  assert.equal(list.length,5000)
  assert.throws(()=>core.update(list,{sessions:[{id:'extra'}]}),/limit/)
  assert.throws(()=>load(Array.from({length:5000},(_,i)=>({id:String(i),title:'z'.repeat(200)}))),/limit/)
  const pair=load([{id:'AA',title:'Blue'},{id:'aa',aliases:['ＢＬＵＥ']}])
  assert.equal(pair.length,2)
  assert.equal(core.conflicts(pair).size,2)
  assert.throws(()=>core.parse('{"format":"unknown","sessions":[]}'),/version/)
  assert.throws(()=>load([{id:'a',title:'\u0000'}]))
})

test('invalid input is rejected atomically, templates are literal and bounded',()=>{
  assert.ok(core,'missing validation')
  const a=load(rows)
  for (const args of [{sessions:[{title:'No ID'}]}, {sessions:[{id:1}]}, {edits:[{id:'other',name:'New'}]},
    {rule:{template:'{bad}'}},{rule:{template:'X'.repeat(201)}},{sessions:[{id:'a',color:'red'}]},
    {sessions:[{id:'a',aliases:[null]}]}, {sessions:Array(5001).fill({id:'a'})}]) {
    assert.throws(()=>core.update(a,args))
  }
  assert.equal(a[0].name,'Notes')
  assert.equal(core.update(load([{id:'{title}',title:'abc'}]),{rule:{template:'{id}'}}).sessions[0].name,'{title}')
})
