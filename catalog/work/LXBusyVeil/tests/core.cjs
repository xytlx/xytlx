'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {project} = require('../src/core.js');
const event = data => 'BEGIN:VEVENT\n' + data + '\nEND:VEVENT';
const wrap = (...rows) => ['BEGIN:VCALENDAR','VERSION:2.0',...rows,'END:VCALENDAR'].join('\r\n');
const one = data => wrap(event(data));
const week = (files,zone='UTC') => project(files,'2026-06-01','2026-06-07',zone);
const blocks = result => result.days.map(d=>d.blocks);
const simple = 'DTSTART:20260601T090000Z\nDTEND:20260601T100000Z';
const rule = simple + '\nRRULE:';
const run = str => blocks(week([one(str)]));
test('multifile union, folding, adjoining, half open, out of range and midnight',()=>{
  const a=wrap(event(simple.replace('090000','09\r\n 0000')),event('DTSTART:20260531T223000Z\nDURATION:PT2H'));
  const b=wrap(event('DTSTART:20260601T093000Z\nDURATION:PT1H'),event('DTSTART:20260601T103000Z\nDURATION:PT1H'),
    event('DTSTART:20260607T234500Z\nDURATION:PT2H'),event('DTSTART:20260608T000000Z\nDURATION:PT1H'));
  assert.deepEqual(blocks(week([a,b])),[[[0,30],[540,690]],[],[],[],[],[],[[1425,1440]]]);
});
test('untrusted properties and alarm content never reach projection',()=>{
  const extra='\nSUMMARY:Person X\nDESCRIPTION:location\n\tand URL\nATTENDEE;CN="X:Y":mailto:test@example.invalid\nBEGIN:VALARM\nTRIGGER:-PT30M\nEND:VALARM';
  assert.deepEqual(week([one(simple+extra)]),week([one(simple)]));
});
test('cancelled, transparent and zero duration do not occupy time',()=>{
  const file=wrap(event(simple+'\nSTATUS:CANCELLED'),event(simple+'\nTRANSP:TRANSPARENT'),event('DTSTART:20260601T143000Z'));
  assert.deepEqual(blocks(week([file])).flat(),[]);
});
test('all-day uses exclusive end and floating times stay on chosen clock',()=>{
  const file=wrap(event('DTSTART;VALUE=DATE:20260601\nDTEND;VALUE=DATE:20260603'),
    event('DTSTART;VALUE=DATE:20260604'),event('DTSTART:20260603T010000\nDURATION:PT20M'));
  assert.deepEqual(blocks(week([file],'Asia/Shanghai')).slice(0,4),[[[0,1440]],[[0,1440]],[[60,80]],[[0,1440]]]);
});
test('quoted IANA TZID, half-hour display offset and UTC crossover',()=>{
  const value=week([one('DTSTART;TZID="America/New_York":20260601T230000\nDURATION:PT1H')],'Asia/Kolkata');
  assert.equal(value.days[1].offset,330);
  assert.deepEqual(value.days[1].blocks,[[510,570]]);
  assert.equal(value.first,'2026-06-02');
});
test('weekly interval, grouped EXDATE, moved and cancelled RECURRENCE-ID and RDATE',()=>{
  const uid='UID:sample\n';
  const file=wrap(event(uid+rule+'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR;COUNT=5\nEXDATE:20260602T090000Z,20260603T090000Z\nRDATE:20260607T090000Z'),
    event(uid+'RECURRENCE-ID:20260604T090000Z\nSTATUS:CANCELLED'),
    event(uid+'RECURRENCE-ID:20260605T090000Z\nDTSTART:20260606T110000Z\nDURATION:PT30M'));
  assert.deepEqual(blocks(week([file])),[[[540,600]],[],[],[],[],[[660,690]],[[540,600]]]);
});
test('until inclusive and interval from initial occurrence',()=>{
  assert.deepEqual(run(rule+'FREQ=DAILY;INTERVAL=2;UNTIL=20260605T090000Z'),[[[540,600]],[],[[540,600]],[],[[540,600]],[],[]]);
});
test('monthly ordinal and yearly leap day skip short months',()=>{
  const rows=project([one(rule+'FREQ=MONTHLY;BYDAY=1MO')],'2026-07-01','2026-07-07','UTC');
  assert.deepEqual(rows.days[5].blocks,[[540,600]]);
  const leap=one('DTSTART;VALUE=DATE:20240229\nRRULE:FREQ=YEARLY;COUNT=2');
  assert.deepEqual(project([leap],'2028-02-29','2028-02-29','UTC').days[0].blocks,[[0,1440]]);
});
test('source DST respects recurring wall time',()=>{
  const f=one('DTSTART;TZID=America/New_York:20260307T090000\nDURATION:PT1H\nRRULE:FREQ=DAILY;COUNT=3');
  assert.deepEqual(blocks(project([f],'2026-03-07','2026-03-09','UTC')),[[[840,900]],[[780,840]],[[780,840]]]);
});
test('weeks respect WKST and skip alternate weeks',()=>{
  const f=one(rule+'FREQ=WEEKLY;BYDAY=MO,SU;INTERVAL=2;WKST=SU;COUNT=3');
  assert.deepEqual(blocks(project([f],'2026-06-13','2026-06-15','UTC')),[[],[[540,600]],[[540,600]]]);
});
test('repeated whole days, exclusions and clipping',()=>{
  assert.deepEqual(run('DTSTART;VALUE=DATE:20260531\nDURATION:P2D\nRRULE:FREQ=DAILY;INTERVAL=2;COUNT=3\nEXDATE;VALUE=DATE:20260602'),
    [[[0,1440]],[],[],[[0,1440]],[[0,1440]],[],[]]);
});
test('second precision rounds outwards to minutes',()=>{
  assert.deepEqual(run('DTSTART:20260601T091159Z\nDURATION:PT2S')[0],[[551,553]]);
});
for(const bad of ['FREQ=HOURLY','FREQ=WEEKLY;BYDAY=1MO','FREQ=DAILY;BYSETPOS=1','FREQ=DAILY;COUNT=0',
  'FREQ=DAILY;COUNT=2;COUNT=3','FREQ=DAILY;INTERVAL=1X','FREQ=DAILY;COUNT=2;UNTIL=20260602T100000Z',
  'FREQ=WEEKLY;BYDAY=TU','FREQ=MONTHLY;BYDAY=6MO','FREQ=YEARLY;BYMONTH=13','FREQ=DAILY;UNTIL=20260604T090000',
  'FREQ=DAILY;BYDAY=','FREQ=DAILY\nEXRULE:FREQ=DAILY','FREQ=DAILY\nRRULE:FREQ=DAILY']) {
  test('refuse unsupported or malformed rule '+JSON.stringify(bad),()=>assert.throws(()=>run(rule+bad)));
}
for(const bad of ['DTSTART;TZID=Unknown/Nowhere:20260601T080000','DTSTART:20260229T080000Z','DTSTART:20260601T240000Z',
  simple+'\nDURATION:PT1H',simple+'\nEXDATE;VALUE=DATE:20260602',simple+'\nRDATE;VALUE=PERIOD:20260601T000000Z/PT1H',
  simple+'\nRECURRENCE-ID:20260601T090000Z',simple+'\nSTATUS:UNKNOWN',simple+'\nRRULE:FREQ=HOURLY\nTRANSP:TRANSPARENT',
  'DTSTART;TZID=America/New_York:20260308T023000\nDURATION:PT1H','DTSTART;TZID=America/New_York:20261101T013000\nDURATION:PT1H']) {
  test('invalid member blocks whole batch '+JSON.stringify(bad),()=>assert.throws(()=>week([one(simple),one(bad)])));
}
test('reject truncation, mismatched wrappers, unknown zones and range errors',()=>{
  for(const f of ['','x',one(simple).slice(0,-5),wrap('BEGIN:VFREEBUSY\nEND:VFREEBUSY'),wrap('X-WR-TIMEZONE:Never/Ever',event(simple))]) {
    assert.throws(()=>week([f]));
  }
  for(const [a,b,z] of [['2026-02-29','2026-03-01','UTC'],['2026-01-01','2026-02-01','UTC'],
    ['2026-06-01','2026-05-31','UTC'],['2026-06-01','2026-06-02','Bad/Zone']]) assert.throws(()=>project([one(simple)],a,b,z));
});
test('error identifies the failing file without echoing its contents',()=>{
  assert.throws(()=>week([one(simple),one(rule+'FREQ=MINUTELY')]),e=>e.fileIndex===2 && e.message==='rule');
});
test('DST change blocks ambiguous output scale, UTC retry has exact duration',()=>{
  const f=one('DTSTART;TZID=America/New_York:20260307T120000\nDURATION:P1D');
  assert.throws(()=>project([f],'2026-03-07','2026-03-08','America/New_York'),/shift/);
  assert.deepEqual(blocks(project([f],'2026-03-07','2026-03-08','UTC')),[[[1020,1440]],[[0,960]]]);
});
test('an extra date, a moved instance from outside and a transparent replacement',()=>{
  const file=wrap(event('UID:daily\nDTSTART:20260530T090000Z\nDURATION:PT1H\nRRULE:FREQ=DAILY;COUNT=3\nRDATE:20260604T080000Z'),
    event('UID:daily\nRECURRENCE-ID:20260530T090000Z\nDTSTART:20260605T103000Z'),
    event('UID:daily\nRECURRENCE-ID:20260601T090000Z\nDTSTART:20260601T090000Z\nTRANSP:TRANSPARENT'));
  assert.deepEqual(blocks(week([file])),[[],[],[],[[480,540]],[[630,690]],[],[]]);
});
test('unknown zone definitions and unsupported recurrence range cannot fall through',()=>{
  assert.throws(()=>week([wrap('BEGIN:VTIMEZONE\nTZID:Custom/Else\nEND:VTIMEZONE',event(simple))]),/zone/);
  assert.throws(()=>week([wrap(event('UID:1\n'+rule+'FREQ=DAILY;COUNT=5'),
    event('UID:1\nRECURRENCE-ID;RANGE=THISANDFUTURE:20260601T090000Z\nSTATUS:CANCELLED'))]),/rule/);
});
test('reject prototype names and invalid rule values, malformed stamp and overlarge batches',()=>{
  for (const r of ['FREQ=DAILY;__PROTO__=X','FREQ=DAILY;BYMONTH=+6','FREQ=MONTHLY;BYMONTHDAY=-0']) {
    assert.throws(()=>run(rule+r),/rule/);
  }
  assert.throws(()=>run('DTSTART:20260601T090000+0500'),/format/);
  assert.throws(()=>week(Array(21).fill(one(simple))),/limit/);
});
test('known zone observances use platform rules, unknown embedded shapes stop',()=>{
  const tz='BEGIN:VTIMEZONE\nTZID:America/New_York\nBEGIN:STANDARD\nDTSTART:19701101T020000\nRRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU\nEND:STANDARD\nEND:VTIMEZONE';
  const f=event('DTSTART;TZID=America/New_York:20260601T090000\nDURATION:PT1H');
  assert.deepEqual(blocks(week([wrap(tz,f)]))[0],[[780,840]]);
  assert.throws(()=>week([wrap(tz.replace('YEARLY','DAILY'),f)]),/rule/);
});
test('cancelled recurring master masks its changed occurrences too',()=>{
  const f=wrap(event('UID:off\n'+rule+'FREQ=DAILY;COUNT=3\nSTATUS:CANCELLED'),
    event('UID:off\nRECURRENCE-ID:20260602T090000Z\nDTSTART:20260602T130000Z\nDURATION:PT1H'));
  assert.deepEqual(blocks(week([f])).flat(),[]);
});
