const {test} = require('node:test')
const assert = require('node:assert/strict')
const {analyze, slice, wall, asLocal, csvCell} = require('../src/core.js')
const day = 86400000
const start = Date.UTC(2026, 0, 5)
const hour = 3600000
const time = h => start + h * hour
function event(id, props) {
  return ['BEGIN:VEVENT', 'UID:' + id, ...props, 'END:VEVENT'].join('\r\n')
}
function calendar(...events) {
  return ['BEGIN:VCALENDAR','VERSION:2.0',...events,'END:VCALENDAR'].join('\n')
}
const base = ['DTSTART:20260105T090000Z','DTEND:20260105T100000Z']
const one = event('a',base)
const run = (...events) => analyze(calendar(...events), start, time(24), 'UTC')
const pairs = list => list.map(x => [(x.a-start)/hour, (x.b-start)/hour])
test('half-open intersections, nested bookings and touching endpoints', () => {
  const room = run(one,event('b',['DTSTART:20260105T100000Z','DURATION:PT1H']),
    event('c',['DTSTART:20260105T093000Z','DURATION:PT15M']))
  assert.deepEqual(room.issues, [])
  const result = slice(room, time(8), time(12), true)
  assert.deepEqual(pairs(result.conflicts), [[9.5,9.75]])
  assert.deepEqual(pairs(result.gaps), [[8,9],[11,12]])
  assert.equal(slice(room,time(8),time(12),false).gaps.length,0)
})
test('time zones, overnight clipping and folded escaped summary', () => {
  const room = run(one, event('b',['DTSTART;TZID=Asia/Shanghai:20260105T173000',
    'DTEND;TZID=Asia/Shanghai:20260105T190000','SUMMARY:Alpha\\,',' Beta']),
    event('c',['DTSTART:20260104T230000Z','DURATION:PT2H']))
  assert.deepEqual(room.issues,[])
  const view = slice(room,start,time(24),true)
  assert.deepEqual(pairs(view.conflicts),[[9.5,10]])
  assert.deepEqual(pairs(view.gaps),[[1,9],[11,24]])
  assert.equal(view.conflicts[0].items[1].title,'Alpha,Beta')
})
test('cancelled revisions, transparent and repeated identical entries', () => {
  const room = run(one,one,event('a',['STATUS:CANCELLED','SEQUENCE:3']),
    event('b',[...base,'TRANSP:TRANSPARENT']),event('c',base),event('c',base))
  assert.deepEqual(room.issues,[])
  assert.deepEqual(pairs(room.events),[[9,10]])
  assert.equal(analyze(calendar('METHOD:CANCEL',one),start,time(24),'UTC').events.length,0)
})
test('recurrence overrides, EXDATE and additional dates respect UID', () => {
  const room = analyze(calendar(event('a',[...base,'RRULE:FREQ=DAILY;COUNT=4',
    'EXDATE:20260106T090000Z','RDATE:20260110T090000Z']),
    event('a',['RECURRENCE-ID:20260107T090000Z','STATUS:CANCELLED']),
    event('a',['RECURRENCE-ID:20260108T090000Z','DTSTART:20260108T120000Z','DURATION:PT2H'])),
  start,start+7*day,'UTC')
  assert.deepEqual(room.issues,[])
  assert.deepEqual(pairs(room.events),[[9,10],[84,86],[129,130]])
})
test('weekly interval counts weekdays and applies an inclusive until', () => {
  const room = analyze(calendar(event('x',[...base,
    'RRULE:FREQ=WEEKLY;BYDAY=MO,WE;INTERVAL=2;UNTIL=20260119T090000Z'])),
  start,start+21*day,'UTC')
  assert.deepEqual(pairs(room.events),[[9,10],[57,58],[345,346]])
})
test('DST uses local recurrence time and exact day boundaries', () => {
  const zone = 'America/New_York'
  const a = Date.UTC(2026,2,7)
  const room = analyze(calendar(event('x',['DTSTART;TZID=America/New_York:20260307T090000',
    'DURATION:PT1H','RRULE:FREQ=DAILY;COUNT=3'])),a,a+3*day,'UTC')
  assert.deepEqual(room.events.map(x=>(x.a-a)/hour),[14,37,61])
  assert.equal(wall(a+2*day,zone)-wall(a+day,zone),23*hour)
  assert.equal(asLocal(wall(a,zone),zone),a)
  assert.throws(()=>wall(Date.UTC(2026,2,8,2,30),zone))
  assert.throws(()=>wall(Date.UTC(2026,10,1,1,30),zone))
})
test('all-day dates have exclusive ends and floating events use source zone', () => {
  const room = analyze(calendar(event('x',['DTSTART;VALUE=DATE:20260105']),
    event('z',['DTSTART:20260105T090000','DURATION:PT30M'])),start,time(24),'Asia/Shanghai')
  assert.deepEqual(pairs(room.events),[[-8,16],[1,1.5]])
})
test('monthly recurrence skips missing month days', () => {
  const room = analyze(calendar(event('x',['DTSTART:20260131T090000Z',
    'DURATION:PT1H','RRULE:FREQ=MONTHLY;COUNT=2'])),start,start+100*day,'UTC')
  assert.deepEqual(room.events.map(x=>new Date(x.a).getUTCMonth()),[0,2])
})
test('uncertainty prevents gap inference even for confirmed coverage', () => {
  for(const bad of ['garbage',calendar(),calendar(one).slice(0,-5),calendar(one,
    event('z',['DTSTART;TZID=Nonexistent/City:20260105T090000','DURATION:PT1H'])),
    ...[['DTSTART:20260231T120000Z','DURATION:PT30M'],['DTSTART:20260105T130000Z'],
    [...base,'RRULE:FREQ=HOURLY'],[...base,'RRULE:FREQ=WEEKLY;BYDAY=1MO'],
    [...base,'RRULE:FREQ=DAILY;INTERVAL=0'],[...base,'STATUS:INVALID'],
    ['DTSTART:20260105T113000Z','DTEND:20260105T100000Z']].map(p=>calendar(one,event('b',p)))]) {
    const r = analyze(bad,start,time(24),'UTC')
    assert.ok(r.issues.length,bad)
    assert.deepEqual(slice(r,start,time(24),true).gaps,[])
  }
})
test('revisions use sequence then timestamp and a duplicate never creates a conflict', () => {
  const room = run(event('x',[...base,'DTSTAMP:20260101T010000Z']),
    event('x',['DTSTART:20260105T120000Z','DURATION:PT1H','DTSTAMP:20260102T000000Z']))
  assert.deepEqual(pairs(room.events),[[12,13]])
  assert.equal(room.stamp,Date.UTC(2026,0,2))
})
test('CSV protects formula prefixes and embedded quotes', () => {
  assert.equal(csvCell(' =2+1'),'"\' =2+1"')
  assert.equal(csvCell('庭,"A"'),'"庭,""A"""')
})
test('a typed exception cannot hide an unrelated occurrence', () => {
  const room = run(event('a',[...base,'RRULE:FREQ=DAILY;COUNT=3']),
    event('a',['RECURRENCE-ID;RANGE=THISANDFUTURE:20260105T090000Z','STATUS:CANCELLED']))
  assert.ok(room.issues.length)
  assert.deepEqual(slice(room,start,time(24),true).gaps,[])
})
test('untrusted time definitions, missing fields and malformed recurrence stay uncertain', () => {
  for (const data of [
    calendar('BEGIN:VTIMEZONE','TZID:Asia/Shanghai','END:VTIMEZONE',
      event('a',['DTSTART;TZID=Asia/Shanghai:20260105T100000','DURATION:PT1H'])),
    calendar(event('a',[...base,'RRULE:FREQ=DAILY;COUNT='])),
    calendar(event('a',[...base,'EXDATE:20260105T090000Z'])),
    calendar(event('a',[...base,'DTSTAMP:20260105'])),
    calendar(event('a',['DTSTART:20260105T090000Z','DURATION:P1DT'])),
    calendar(event('a',[...base,'RRULE:FREQ=DAILY;COUNT=2','SUMMARY:'+'x'.repeat(5000)])),
    calendar(event('a',[...base,'STATUS:'])),
    calendar('METHOD:REPLY',one),
    calendar('METHOD:CANCEL',one),
    calendar(event('a',[...base,'RECURRENCE-ID:20260105T090000Z'])),
    calendar(event('a',['DTSTART:20260105T110000Z','DURATION:PT1H','RRULE:FREQ=MONTHLY;BYDAY=MO'])),
    calendar(event('a',[...base,'RRULE:FREQ=DAILY;COUNT=2','EXDATE:20260106T090000']))
  ]) {
    const room = analyze(data,start,time(24),'UTC')
    assert.ok(room.issues.length,data.slice(0,100))
    assert.equal(slice(room,start,time(24),true).gaps.length,0)
  }
})
test('sweep matches brute-force occupancy at every minute across dense schedules', () => {
  let seed = 803
  const next = n => (seed=(seed*16807)%2147483647)%n
  for (let k=0;k<25;k++) {
    const events = Array.from({length:30},()=>{
      const a = (next(160)-10)*60000
      return {a,b:a+(1+next(14))*60000}
    })
    const view = slice({events,issues:[]},0,120*60000,true)
    for(let m=0;m<120;m++) {
      const at = x => x.a<=m*60000 && m*60000<x.b
      const count = events.filter(at).length
      assert.equal(view.conflicts.some(at),count>1)
      assert.equal(view.gaps.some(at),count===0)
      assert.equal(view.blocks.find(at)?.count || 0,count)
    }
  }
})
