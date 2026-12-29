'use strict'
const test=require('node:test'), a=require('node:assert/strict')
const {existsSync}=require('node:fs')
const core=existsSync(__dirname+'/../adapter/core.cjs')?require('../adapter/core.cjs'):{}
const {expand,csv,ics,changes}=core
const routine={id:'a',title:'Daily check',days:[1,2,3,4,5],start:'09:00',end:'10:00',owner:'Jan',backup:'Lee'}
const plan={from:'2027-01-04',until:'2027-01-10',tasks:[routine]}
test('calendar namespaces distinguish teams with the same duty IDs',()=>{
 const first=ics(expand({...plan,calendarId:'east'}))
 const second=ics(expand({...plan,calendarId:'west'}))
 a.notEqual(first.match(/UID:.+/)[0],second.match(/UID:.+/)[0])
})
test('max range, output cap, hostile strings and late correction',()=>{
 a.equal(expand({...plan,until:'2028-01-04'}).rows.length,262)
 a.throws(()=>expand({...plan,until:'2028-01-04',tasks:Array.from({length:20},(_,i)=>({...routine,id:'x'+i}))}),{code:'limit'})
 a.throws(()=>expand({...plan,tasks:[{...routine,title:'bad\r\nEND:VEVENT'}]}))
 const r=expand({...plan,handoffs:[{task:'a',date:'2027-01-05',from:'',to:'Lio'},{task:'a',date:plan.from,from:'Jan',to:''}]})
 a.equal(r.flagged,1)
 a.equal(r.rows[1].assigned,'Lio')
})
test('workweek, leave, handoff, skip and single-day override',()=>{
  a.equal(typeof expand,'function')
  const result=expand({...plan,leave:[{person:'Jan',from:'2027-01-05',until:'2027-01-06'}],
   handoffs:[{task:'a',date:'2027-01-06',from:'Jan',to:'林'}],
   exceptions:[{task:'a',date:'2027-01-07',owner:'Ola'},{task:'a',date:'2027-01-08'}]})
  a.deepEqual(result.rows.map(x=>x.assigned),['Jan','Lee','林','Ola'])
  a.deepEqual(result.rows.map(x=>x.role),['primary','backup','handoff','override'])
  a.equal(result.flagged,0)
})
test('half-open intervals, nested overlap, missing owner and missing handoff',()=>{
 const b={...routine,id:'b',start:'09:30',end:'09:40'}
 const r=expand({...plan,until:plan.from,tasks:[routine,b,{...b,id:'c',start:'10:00',end:'11:00'},{...routine,id:'d',backup:''}],
  handoffs:[{date:plan.from,task:'d',from:'Jan',to:''}]})
 a.deepEqual(r.rows.find(x=>x.task==='d').issues,['gap','unassigned'])
 a.deepEqual(r.rows.find(x=>x.task==='c').issues,[])
 a.equal(r.rows.filter(x=>x.issues.includes('overlap')).length,2)
 a.equal(r.flagged,3)
})
test('carry forward previous handoffs, broken chain, simultaneous leave',()=>{
 const r=expand({...plan,handoffs:[{task:'a',date:'2026-12-25',from:'Jan',to:'Kai'},{task:'a',date:'2027-01-05',from:'Jan',to:'Ana'}],
 leave:['Kai','Lee'].map(person=>({person,from:plan.from,until:plan.from}))})
 a.deepEqual(r.rows[0].issues,['unassigned'])
 a.ok(r.rows[1].issues.includes('gap'))
 a.equal(r.rows[1].assigned,'Lee')
 a.equal(r.rows[4].assigned,'Lee')
})
test('stable recurrence across query windows and leap year',()=>{
 const tasks=[{...routine,from:'2024-02-15',until:'2024-03-10',days:[4],every:2}]
 a.deepEqual(expand({tasks,from:'2024-02-19',until:'2024-03-21'}).rows.map(r=>r.date),['2024-02-29'])
})
test('invalid data rejected before application',()=>{
 for(const patch of [{from:'2027-02-29'},{tasks:[routine,routine]},{tasks:[{...routine,end:'04:00'}]},
  {tasks:[{...routine,days:[0]}]},{tasks:[{...routine,extra:1}]},{until:'2030-02-01'},
  {exceptions:[{date:plan.from,task:'x'}]},{handoffs:Array(2).fill({date:plan.from,task:'a',from:'Jan',to:'Li'})}]){
  a.throws(()=>expand({...plan,...patch}),e=>!!e.code)
 }
 a.equal(expand({...plan,tasks:[]}).rows.length,0)
})
test('CSV roster and RFC 5545 escaping, UTC stamp and octet folding',()=>{
 const r=expand({...plan,tasks:[{...routine,title:'=1,"测;试"'.repeat(10)}]})
 a.match(csv(r,'zh-CN'),/日期/)
 a.ok(csv(r).includes("'=1,"))
 const s=ics(r,'zh-CN')
 a.equal(s.match(/BEGIN:VEVENT/g).length,5)
 a.match(s,/DTSTART:20270104T090000\r\nDTEND:20270104T100000/)
 a.match(s,/DTSTAMP:\d{8}T\d{6}Z/)
 a.ok(s.includes('\\;')&&s.includes('\\,'))
 a.ok(s.split('\r\n').every(l=>Buffer.byteLength(l)<=75))
 a.equal(s.match(/UID:.+/g)[0],ics(r).match(/UID:.+/g)[0])
})
test('import leave and transfer CSV or JSON, validate bad row',()=>{
 const input='type,task,date,person,until,to\r\nleave,,2027-01-04,"A,B",2027-01-06,\r\nhandoff,a,2027-01-07,Jan,,Kai'
 const out=changes(input)
 a.equal(out.leave[0].person,'A,B')
 a.equal(out.handoffs[0].to,'Kai')
 a.deepEqual(changes(JSON.stringify(out)),out)
 a.throws(()=>changes(input+'\nunknown,,,'))
})
