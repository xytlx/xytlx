'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../extension/core.js');
const now = new Date(2026, 4, 5, 17, 3).getTime();
const tab = {title:'Map of the fern trail',url:'https://fern.invalid/lake?x=7#north'};
const make = (due, title=tab.title) => C.create({...tab,title}, due);
test('privacy boundaries and no unintended fields', () => {
  assert.equal(C.web(tab.url),true);
  for (const url of ['chrome://extensions','edge://settings','https://chromewebstore.google.com/detail/x',
    'https://chrome.google.com/webstore/x','https://microsoftedge.microsoft.com/addons/x',
    'file:///demo','data:,foo','javascript:alert(1)','https://a:b@demo.org/',
    'https://a.invalid/\r\nINJECT','https://a.invalid/'+'x'.repeat(4096),'https:foo',null]) {
    assert.equal(C.web(url),false);
  }
  assert.equal(C.capture({...tab, incognito:true}),null);
  assert.equal(C.capture({url:tab.url,pendingUrl:'https://unseen.invalid/'}),null);
  assert.deepEqual(C.capture({...tab,id:9,favIconUrl:'hidden'}),tab);
  assert.deepEqual(Object.keys(C.create({...tab,unknown:true},now)).sort(),['done','due','id','title','url']);
});
test('strict local times, midnight and rollover', () => {
  assert.equal(C.parseLocal('2026-05-05','17:03'),now);
  assert.equal(C.parseLocal('2026-02-30','03:11'),null);
  assert.equal(C.parseLocal('2026-05-05','27:15'),null);
  assert.equal(C.local(C.quick('tomorrow',now)),'2026-05-06T09:00');
  assert.equal(C.local(C.quick('hour',now)),'2026-05-05T18:00');
  assert.equal(C.quick('15',now),now+900000);
  assert.equal(C.local(C.quick('hour',new Date(2026,11,31,23,59).getTime())),'2027-01-01T00:00');
});
test('batch is atomic and independent, duplicate URL/time rejected', () => {
  const a = make(now), b = C.create({...tab,url:'http://book.invalid/'},now);
  assert.equal(C.change([], {add:[a,b]}).length,2);
  assert.throws(()=>C.change([a],{add:[b,make(now)]}),/duplicate/);
  assert.throws(()=>C.change([],{add:[{...b,url:'javascript:0'}]}),/invalid/);
  assert.throws(()=>C.change([],{add:Array.from({length:501},(_,i)=>make(now+i))}),/limit/);
  assert.throws(()=>C.change([],{previous:a}),/changed/);
});
test('due count, next alarm, edits, stale edit, snooze, done and removal', () => {
  const a = make(now-86400000), b=make(now), c=make(now+60000), d=make(now+86400000);
  let list=[b,c,d,a];
  assert.deepEqual(C.group(list,now), {today:[a,b,c],later:[d],done:[],count:2,next:c.due});
  list=C.change(list,{previous:b,replace:{...b,done:true}});
  assert.throws(()=>C.change(list,{previous:b,replace:{...b,title:'stale'}}),/changed/);
  list=C.change(list,{previous:a,replace:{...a,due:now+3600000}});
  assert.equal(C.group(list,now).count,0);
  list=C.change(list,{previous:d});
  assert.equal(C.group(list,now+90000000).count,2);
  assert.equal(C.group(list,now+90000000).next,null);
  assert.equal(C.group([],now).count,0);
});
test('calendar uses UTC, CRLF, escaped UTF-8 and only unfinished items', () => {
  const title='秋,叶;\\'.repeat(26);
  const ics=C.calendar([make(now,title),{...make(now+60000,'Hidden'),done:true}], now);
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  assert.ok(ics.split('\r\n').every(line=>Buffer.byteLength(line)<=75));
  const clear=ics.replaceAll('\r\n ','');
  assert.ok(clear.includes('SUMMARY:'+String.raw`秋\,叶\;\\`.repeat(26)));
  assert.ok(!clear.includes('Hidden'));
  assert.ok(clear.includes('DTSTART:'+new Date(now).toISOString().replace(/[-:]/g,'').replace('.000','')));
  assert.match(clear,/TRIGGER:PT0S/);
});
test('stored list is defensive and locale is explicit',()=>{
  assert.equal(C.language('zh-CN'),'zh-CN');
  for (const bad of ['ch','zh','fr',null]) assert.equal(C.language(bad),'en');
  assert.equal(C.validList([{...make(now),title:4}]),false);
  assert.equal(C.validList([{...make(now),id:'evil\n'}]),false);
  assert.equal(C.validList([make(now)]),true);
});
