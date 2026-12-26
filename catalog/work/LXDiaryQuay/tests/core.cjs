const {test} = require('node:test');
const assert = require('node:assert/strict');
const {parse, ordered, matches, markdown, filename, zip} = require('../src/core.js');
const entry = fields => 'BEGIN:VJOURNAL\r\n'+fields+'\r\nEND:VJOURNAL';
const cal = inner => 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\n'+inner+'\r\nEND:VCALENDAR';
const read = text => parse(Buffer.from(text), '一册.ics', 1);
const note = data => read(cal(entry(data)))[0];

test('Only complete VCALENDAR children, including adjacent calendars, qualify', () => {
  const a = entry('UID:1\nSUMMARY:one');
  const b = 'BEGIN:VEVENT\nSUMMARY:event\n'+a+'\nEND:VEVENT\nBEGIN:VTODO\nEND:VTODO';
  assert.deepEqual(read(cal(b)), []);
  const rows = read('\ufeff'+cal(b+'\n'+a)+'\r\n'+cal(a.toLowerCase()));
  assert.deepEqual(rows.map(r=>r.title), ['one','one']);
  assert.equal(rows[1].ordinal,2);
  assert.throws(()=>read(a), /format/);
  assert.throws(()=>read(cal(a).slice(0,-3)), /format/);
  assert.throws(()=>read(cal(a.replace('END:VJOURNAL','END:VEVENT'))), /format/);
  assert.throws(()=>parse(new Uint8Array([255]),'bad',1), /encoding/);
});

test('Unfold bytes before UTF-8 decode, split only on an unquoted colon', () => {
  const bytes = Buffer.from(cal(entry('SUMMARY;ALTREP="cid:a;b":江边：风\r\n\t筝\nUID:abc\\,42\nDESCRIPTION:one\\ntwo\\Nthree\\, \\; \\\\n\nDESCRIPTION:  last  ')));
  const at = bytes.indexOf('江')+1;
  const [row] = parse(Buffer.concat([bytes.subarray(0,at),Buffer.from('\r\n '),bytes.subarray(at)]),'notes.ics',2);
  assert.equal(row.title,'江边：风筝');
  assert.equal(row.body,'one\ntwo\nthree, ; \\n\n\n  last  ');
  assert.equal(row.uid,'abc,42');
  assert.equal(row.file, 'notes.ics');
  assert.equal(row.slot, 2);
});

test('Do not substitute DTSTAMP, discard repeated UID or shift recorded day', () => {
  const rows = read(cal(['DTSTAMP:20260210T040500Z','DTSTART;VALUE=DATE:20260229',
    'DTSTART;VALUE=DATE:20240229','DTSTART;TZID="Asia/Shanghai":20240229T015959',
    'DTSTART:20240229T233001Z','DTSTART:20240229T250001','DTSTART:20240229T091100']
    .map(d=>entry('UID:dup\n'+d)).join('\n')));
  assert.deepEqual(ordered(rows).map(r=>r.ordinal),[5,7,4,3,1,2,6]);
  assert.deepEqual(ordered(rows,true).map(r=>r.ordinal),[3,4,7,5,1,2,6]);
  assert.equal(rows[0].date,'');
  assert.equal(rows[1].date,'');
  assert.equal(rows[3].zone,'Asia/Shanghai');
  assert.equal(rows[4].zone,'UTC');
  assert.equal(rows[6].zone,'');
  assert.equal(rows[0].stamp,'20260210T040500Z');
});

test('Budget limits and fields survive CR input and missing optional values', () => {
  const r = note('CREATED:20250101T090000Z\rLAST-MODIFIED:20250101T093000Z\rRECURRENCE-ID:20250101\rDESCRIPTION:only');
  assert.equal(r.created,'20250101T090000Z');
  assert.equal(r.modified,'20250101T093000Z');
  assert.equal(r.recurrence,'20250101');
  assert.equal(r.title,'');
  assert.equal(r.uid,'');
  assert.ok(markdown(r).includes('20250101T090000Z'));
  assert.throws(()=>parse(new Uint8Array(16*1024*1024+1),'big.ics'),/limit/);
  assert.throws(()=>read(cal((entry('UID:again')+'\n').repeat(10001))),/limit/);
  assert.throws(()=>zip([]),/limit/);
});

test('Search title, body, file, date and provenance including Chinese', () => {
  const r = note('SUMMARY:Autumn\nUID:ABC\nDESCRIPTION:晚茶\nDTSTART:20260503');
  for(const q of [' autUMn ','晚茶','一册.ICS','2026-05-03','abc']) assert.ok(matches(r,q));
  assert.ok(!matches(r,'2027'));
});

test('Markdown keeps provenance and verbatim lines inert, even embedded fences', () => {
  const r = note('DTSTART;TZID=Europe/Paris:20260503T180000\nUID:one\nSUMMARY:<i>Hello\nDTSTAMP:20260503T160001Z\nDESCRIPTION:tea\\n~~~\\n![link](url)\\n<x>');
  const md = markdown(r);
  for(const part of ['2026-05-03','20260503T180000','Europe/Paris','20260503T160001Z','one','一册.ics','tea\n~~~\n![link](url)\n<x>']) assert.ok(md.includes(part),part);
  assert.ok(!md.startsWith('# <i>'));
  assert.match(md,/~~~~+text/);
  assert.ok(markdown(note('DTSTART:wrong')).includes('wrong'));
});

test('ZIP uses unique short flat Unicode names, UTF-8, accurate offsets and CRC', () => {
  const rows = read(cal(Array(3).fill(entry('SUMMARY:../CON:\\\\?*<|>"\u202e'+ '风'.repeat(200)+'\nDTSTART:20260103\nDESCRIPTION:你好')).join('\n')));
  const names = rows.map(filename);
  assert.equal(new Set(names).size,3);
  const buf = Buffer.from(zip(rows));
  const end = buf.length-22;
  assert.equal(buf.readUInt32LE(end),0x06054b50);
  assert.equal(buf.readUInt16LE(end+10),3);
  let center = buf.readUInt32LE(end+16);
  for(const [i,name] of names.entries()) {
    assert.doesNotMatch(name,/[<>:"/\\|?*\u202e]|\.\./);
    assert.ok(name.endsWith('.md') && Buffer.byteLength(name)<190 && name.includes('风'));
    assert.equal(buf.readUInt32LE(center),0x02014b50);
    const off = buf.readUInt32LE(center+42), n = buf.readUInt16LE(center+28);
    assert.equal(buf.readUInt16LE(off+6),2048);
    assert.equal(buf.toString('utf8',off+30,off+30+n),name);
    const body = buf.subarray(off+30+n,off+30+n+buf.readUInt32LE(off+18));
    assert.equal(body.toString(),markdown(rows[i]));
    let crc=-1;
    for (const b of body) {
      crc ^= b;
      for (let j=0;j<8;j++) crc = (crc>>>1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
    assert.equal((~crc)>>>0,buf.readUInt32LE(center+16));
    center+=46+n;
  }
  assert.equal(center,end);
});
