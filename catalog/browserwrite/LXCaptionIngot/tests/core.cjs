'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {plan, inspect, zip, crc, limits} = require('../extension/core.js');
const args = {title:'Notes', folder:'images', date:'2026-12-27', start:'1', used:''};
const make = (patch={}, captions=['','']) => plan({...args,...patch}, captions);
test('stable local date, skipped names, repeated imports and case', () => {
  const a=make({used:'images/NOTES-2026-12-27-001.png\nNotes-2026-12-27-003.png'});
  assert.deepEqual(a.rows.map(r=>r.number),['002','004']);
  assert.equal(a.skipped.length,2);
  assert.equal(a.rows[1].link,'![Notes 004](images/Notes-2026-12-27-004.png)');
  assert.equal(make({start:'1234'}).rows[0].number,'1234');
});
test('Unicode composition, punctuation, safe alternative text and path', () => {
  const r=make({title:'截图: Re\u0301sume\u0301?!',folder:'笔记/Day 1',used:'截图-Résumé-2026-12-27-001.png'},['a](https://example.org) <b> [x]']);
  assert.equal(r.rows[0].name,'截图-Résumé-2026-12-27-002.png');
  assert.equal(r.rows[0].link,'![a\\]\\(https\\:\\/\\/example\\.org\\) \\<b\\> \\[x\\]](笔记/Day%201/截图-Résumé-2026-12-27-002.png)');
});
test('reject ambiguous destinations and malformed rules', () => {
  for(const folder of ['','..','/tmp','Z:/synthetic','\\x','a/../b','./p','a//b','NUL.txt','aux','con','https://a','a%2fb','abc?','x#','a.','a /x','a//','a\nb','a\u202eb','x'.repeat(90)])
    assert.throws(()=>make({folder}),/folder/);
  for(const date of ['2026-02-29','0000-01-01','2026-13-01','bad']) assert.throws(()=>make({date}),/date/);
  for(const start of ['0','-1','1.2','9999','1e2']) assert.throws(()=>make({start}),/start/);
  assert.throws(()=>make({title:'<>?*'}),/title/);
  assert.throws(()=>make({used:'a'.repeat(18000)}),/used/);
  assert.throws(()=>make({},Array(13).fill('')),/limit/);
  assert.throws(()=>make({},['x'.repeat(121)]),/caption/);
  assert.equal(make({date:'2024-02-29'}).rows.length,2);
});
test('image signature, dimensions, extension mismatch and byte bounds',()=>{
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
  assert.equal(inspect(png,'x.PNG','image/png').width,1);
  assert.throws(()=>inspect(png,'x.jpg','image/jpeg'));
  assert.throws(()=>inspect(png,'x.svg','image/png'));
  for(const a of [Buffer.from('<svg/>'),Buffer.alloc(0),Buffer.from([255,216,255]),png.subarray(0,36),Buffer.alloc(limits.file+1)]) assert.throws(()=>inspect(a,'a.png','image/png'));
  png.writeUInt32BE(900000,16);
  assert.throws(()=>inspect(png,'x.png','image/png'));
});
test('ZIP exact UTF-8 paths, CRC, offsets and data',()=>{
  const payload=Buffer.from('123456789');
  assert.equal(crc(payload),0xcbf43926);
  const z=Buffer.from(zip([['笔记/01.png',payload],['links.md',Buffer.from('test')]]));
  const central=z.readUInt32LE(z.length-6);
  assert.equal(z.readUInt32LE(central),0x02014b50);
  assert.equal(z.readUInt16LE(z.length-12),2);
  assert.equal(z.readUInt16LE(6),2048);
  const end=30+z.readUInt16LE(26);
  assert.equal(z.subarray(30,end).toString(),'笔记/01.png');
  assert.deepEqual(z.subarray(end,end+9),payload);
  assert.throws(()=>zip([['../x',payload]]));
});
