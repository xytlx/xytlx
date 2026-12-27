'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { instant, schedule, calendar, validate } = require('../adapter/core.cjs')
const now = '2027-01-01T00:00Z'
const a = {id:'A', service:'Test', kind:'reset', startsAt:'2026-12-31T22:00Z', expiresAt:'2027-01-01 09:00+08:00'}
const b = {id:'B', service:'Test', kind:'recovery', recoverAt:'2026-12-31T19:30-05:00'}
const plan = (entries,extra={}) => schedule({now,entries,...extra})

test('offsets and regional clocks cross midnight independently of host',()=>{
  assert.equal(instant('2026-12-31 19:00 America/New_York'), Date.UTC(2027,0,1))
  assert.equal(instant('2027-01-01 05:45+05:45'), Date.UTC(2027,0,1))
  for(const value of ['2027-01-01 08:00 UTC+08:00','2027-01-01 08:00 +08:00','2027-01-01T00:00:00.000Z'])
    assert.equal(instant(value),Date.UTC(2027,0,1))
  assert.equal(instant('2028-02-29T00:00:32Z'), Date.UTC(2028,1,29,0,0,32))
  assert.equal(instant('2026-11-01T01:30-05:00')-instant('2026-11-01T01:30-04:00'),3600000)
})
test('gaps, overlaps, unknown zones, impossible dates and silent local guesses fail',()=>{
  for(const s of ['2026-11-01 01:30 America/New_York','2026-03-08 02:30 America/New_York','2026-02-29T12:00Z',
    '2027-01-01','2027-01-01 10:00','2027-01-01T24:00Z','2027-01-01 10:00+14:01',
    '2027-01-01 10:00 Etc/Fiction','2027-01-01 10:00-00:00','2027-01-01 10:00 CST',null,23])
    assert.throws(()=>instant(s),{name:'InputError'},s+'')
})
test('separate credits, remaining windows and event ordering',()=>{
  const p=plan([a,b,{...a,id:'later',startsAt:'2027-01-01T00:05Z'}])
  assert.deepEqual(p.rows.map(r=>[r.id,r.status,r.remainingSeconds,r.windowSeconds]),
    [['later','scheduled',300,3300],['B','waiting',1800,null],['A','available',3600,3600]])
  assert.deepEqual(p.events.map(e=>e.type),['opens','recovers','expires','expires'])
  assert.equal(p.rows[2].expiresUtc,'2027-01-01T01:00:00Z')
  assert.match(p.rows[0].nextLocal,/^20\d\d-\d\d-\d\d \d\d:\d\d:\d\d[+-]\d\d:\d\d$/)
})
test('unknowns stay unknown, start inclusive and expiry exclusive, used suppresses reminders',()=>{
  const p=plan([{...a,id:'used',used:true},{...a,id:'equal',expiresAt:now},{...b,recoverAt:now},
    {kind:'reset',id:'na',service:'X'},{...a,id:'start',startsAt:now},{...a,id:'missing',startsAt:undefined}].map(x=>JSON.parse(JSON.stringify(x))))
  const get=id=>p.rows.find(r=>r.id===id)
  assert.equal(get('start').status,'available')
  assert.equal(get('na').remainingSeconds,null)
  assert.equal(get('missing').status,'unknown')
  assert.equal(get('missing').windowSeconds,null)
  assert.equal(get('equal').status,'expired')
  assert.equal(get('B').status,'recovered')
  assert.equal(get('used').status,'used')
  assert.deepEqual(p.events.map(e=>e.id).sort(),['missing','start'])
  assert.equal(calendar(plan([ {...a,used:true} ])), '')
})
test('bad records and unsupported request options never silently drop fields',()=>{
  for(const input of [[a,a],[{...a,id:'a b'}],[{...a,used:1}],[{...b,used:false}],[{...a,recoverAt:now}],
    [{...a,label:'\r\nBEGIN:VEVENT'}],[{...a,service:' '}],[{...a,expiresAt:a.startsAt}],[{...a,startsAt:null}],
    [{...a,service:'s'.repeat(81)}],[{...a,kind:'x'}],[{...a,callback:'ignored'}],Array(201).fill(a),{},[null]])
    assert.throws(()=>validate(input),{name:'InputError'})
  for(const x of [{now:''},{alarmMinutes:-1},{alarmMinutes:1.2},{alarmMinutes:10081},{alarmMinutes:null},{file:'x'}]) assert.throws(()=>plan([a],x),{name:'InputError'})
})
test('UTC iCalendar uses CRLF, safe text and octet folds even for multilingual labels',()=>{
  const entry={...a,service:'A,;\\中'+'🌺'.repeat(30)}
  const p=plan([entry,b],{alarmMinutes:10})
  const raw=calendar(p)
  const lines=raw.split('\r\n')
  assert.ok(lines.length>18 && lines.every(x=>Buffer.byteLength(x)<=75))
  assert.ok(raw.endsWith('END:VCALENDAR\r\n'))
  const text=raw.replace(/\r\n /g,'')
  assert.ok(text.includes('A\\,\\;\\\\中'+'🌺'.repeat(30)))
  assert.match(text,/DTSTART:20270101T003000Z/)
  assert.match(text,/DTSTAMP:20270101T000000Z/)
  assert.equal(text.match(/TRIGGER:-PT10M/g).length,2)
  assert.equal(new Set(text.match(/UID:.+/g)).size,2)
  assert.deepEqual(text.match(/UID:.+/g),calendar(plan([b,entry]),'zh-CN').match(/UID:.+/g))
  assert.doesNotMatch(calendar(plan([a])),/VALARM/)
  assert.match(calendar(plan([a]),'zh-CN'),/失效/)
})
