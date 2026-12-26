const test = require('node:test')
const assert = require('node:assert/strict')
const C = require('../src/core.js')
const now = Date.UTC(2026, 2, 4, 23, 59, 30) / 1000
const state = () => ({version:1, rev:0, projects:[
  {id:'p', name:'Rock & Roll', tasks:[
    {id:'a',name:'Scan',minutes:1,logs:[]},
    {id:'b',name:'Color',minutes:60,logs:[]}]},
  {id:'q',name:'Trip',tasks:[{id:'c',name:'Pack',minutes:2,logs:[]}]}]})
const change = (s, id, action, at=now) => C.update(s, s.rev, at, d => C.timer(d, id, action, at))
test('midnight, sleep, crash and reopen do not require a heartbeat', () => {
  const s = change(state(),'a','start')
  const recovered = C.check(JSON.parse(JSON.stringify(s)), now+90)
  assert.equal(C.seconds(C.task(recovered,'a'),now+90),90)
  assert.equal(C.total(recovered.projects[0],now+90).delta,90-3660)
  const stopped=change(recovered,'a','pause',now+90000)
  assert.equal(C.hms(C.seconds(C.task(stopped,'a'),now+95000)),'25:00:00')
  assert.equal(C.running(stopped),undefined)
})
test('duplicate starts, pauses and stale transactions cannot double count', () => {
  const s=change(state(),'a','start')
  const b=change(s,'a','start',now+1)
  assert.throws(()=>C.update(b,s.rev,now+2,()=>{}),/stale/)
  const c=change(change(b,'a','pause',now+42),'a','pause',now+46)
  assert.deepEqual(C.task(c,'a').logs,[[now,now+42]])
  assert.equal(C.task(s,'a').logs[0][1],null)
})
test('switch projects, resume and ignore a zero-length tap', () => {
  let s=change(state(),'a','start')
  s=change(s,'c','start',now+27)
  s=change(s,'c','pause',now+27)
  s=change(s,'a','start',now+80)
  assert.equal(C.seconds(C.task(s,'a'),now+93),40)
  assert.deepEqual(C.task(s,'c').logs,[])
})
test('clock rollback cannot subtract work or overwrite history', () => {
  const s=change(state(),'a','start')
  assert.throws(()=>change(s,'a','pause',now-10),/clock/)
  assert.equal(C.seconds(C.task(s,'a'),now-2),0)
})
test('correction, task and project totals agree to a second', () => {
  const s=C.update(state(),0,now,d=>C.task(d,'a').logs.push([now-150,now]))
  assert.deepEqual(C.total(s.projects[0],now),{plan:3660,actual:150,delta:-3510})
  const b=C.update(s,1,now,d=>C.task(d,'a').logs[0][1]-=15)
  assert.equal(C.seconds(C.task(b,'a'),now),135)
  assert.equal(C.signed(-3510),'−00:58:30')
})
test('backup freezes a running session without stopping the source', () => {
  const s=change(state(),'a','start')
  const backup=C.snapshot(s,now+67)
  assert.equal(C.running(backup),undefined)
  assert.equal(C.running(s).id,'a')
  assert.equal(C.seconds(C.task(backup,'a'),now+200),67)
})
test('restore rejects duplicate IDs, shape errors, overlaps, invalid bounds and future times', () => {
  const s=change(state(),'a','start')
  for(const corrupt of [
    d=>d.version++,d=>d.projects[0].tasks[1].id='a',d=>d.projects[0].extra=true,
    d=>C.task(d,'a').minutes=-1,d=>C.task(d,'a').minutes=1.5,
    d=>C.task(d,'a').name=' ',d=>C.task(d,'b').logs=[[now+1,null]],
    d=>C.task(d,'b').logs=[[now-1,now+2]],d=>C.task(d,'a').logs=[[now,now-1]],
    d=>C.task(d,'a').logs=[[now,now+11]],d=>C.task(d,'a').logs=[[now,'']],
    d=>C.task(d,'a').logs=[[now,now]],d=>C.task(d,'a').id='"><svg>'
  ]) {
    const bad=structuredClone(s)
    corrupt(bad)
    assert.throws(()=>C.check(bad,now+10))
  }
})
test('CSV contains unscheduled tasks and every interval, neutralizes formulas and escapes quotes', () => {
  const s=state()
  C.task(s,'a').name=' =1+2,"x"'
  C.task(s,'a').logs=[[now-200,now-100],[now-90,null]]
  const csv=C.csv(s.projects[0],now,'Header',false)
  assert.match(csv,/"' =1\+2,""x"""/)
  assert.match(csv,/Color/)
  assert.match(csv,/190/)
  assert.equal(C.csv(s.projects[0],now,'Header',true).trim().split('\r\n').length,3)
  assert.match(C.csv(s.projects[0],now,'Header',true),/2026-03-04T23:59:30/)
})
test('past example sessions cannot block real work, while there is still one live timer', () => {
  const s=C.sample(now)
  const real=state().projects[0]
  real.tasks[0].logs=[s.projects[0].tasks[0].logs[0].slice()]
  s.projects.push(real)
  C.check(s,now)
  s.projects[0].tasks[1].logs.push([now,null])
  real.tasks[1].logs.push([now,null])
  assert.throws(()=>C.check(s,now),/overlap/)
})
test('working example is valid and includes both under and over budget tasks', () => {
  const s=C.check(C.sample(now),now)
  const deltas=s.projects[0].tasks.map(t=>C.seconds(t,now)-t.minutes*60)
  assert.ok(deltas.some(d=>d>0)&&deltas.some(d=>d<0))
  assert.equal(C.running(s),undefined)
})
