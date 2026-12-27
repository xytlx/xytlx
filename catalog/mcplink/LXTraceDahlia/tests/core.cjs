'use strict';
const test = require('node:test');
const a = require('node:assert/strict');
const {Trace, analyze, split} = require('../adapter/core.cjs');
const start = (id,t,ts)=>({id,ts,method:'tools/call',params:{name:'scan',_meta:{progressToken:t}}});
const tick = (t,p,ts,total)=>({ts,method:'notifications/progress',params:{progressToken:t,progress:p,total,message:'读取 α'}});
const stop = (id,ts)=>({id,result:{content:['sensitive']},ts});
const rows = (...items)=>items.map(x=>JSON.stringify({jsonrpc:'2.0',...x})).join('\n');
test('typed ids, partial totals, cancellation, late orphan and reuse',()=>{
 const t=new Trace();
 const data=rows(start(1,0,0),start('1','0',0),tick(0,0.25,1000,1),tick('0',9,1200),
  {method:'notifications/cancelled',params:{requestId:'1'},ts:1600},tick('0',10,1700),stop(1,2000),
  start(3,0,2100),stop(3,2200));
 for(const x of split(data)) t.push(x);
 const r=t.report();
 a.deepEqual(r,analyze(data));a.equal(r.calls.length,3);
 a.equal(r.calls[0].progress,.25);a.equal(r.calls[0].elapsedMs,2000);a.equal(r.calls[0].status,'complete');
 a.equal(r.calls[1].status,'cancelled');a.equal(r.calls[1].total,null);a.equal(r.calls[1].message,'读取 α');
 a.equal(r.events[5].type,'orphan');a.ok(r.calls[2].flags.includes('missing'));
 a.ok(!JSON.stringify(r).includes('sensitive'));
});
test('stalls use event clock only, preserve regression, gap and unknown time',()=>{
 const data=rows(start(2,'x',0),tick('x',3,20,10),start(4,'s',220));
 const r=analyze(data,200);
 a.equal(r.calls[0].status,'stalled');a.equal(r.calls[1].status,'waiting');
 const end=analyze(data+'\n'+rows(tick('x',1,300),tick('x',1,310),stop(2,320)),200);
 a.equal(end.events[3].deltaMs,280);a.ok(end.calls[0].flags.includes('regression'));
 a.ok(end.calls[0].flags.includes('repeat'));a.ok(end.calls[0].flags.includes('gap'));
 a.equal(end.calls[0].total,10);
 const none=analyze(rows(start('x'),stop('x')));
 a.equal(none.calls[0].elapsedMs,null);a.ok(none.calls[0].flags.includes('noToken'));
 a.ok(!none.calls[0].flags.includes('missing'));
});
test('bad rows isolated, token conflict never guessed, errors and timestamp order',()=>{
 const r=analyze('oops\n'+rows(start(5,6,8),start(6,6,9),tick(6,1,11),{id:5,error:{code:1,message:'private'},ts:7},tick(6,2,12)));
 a.equal(r.events[0].type,'invalid');a.equal(r.events[3].type,'ambiguous');
 a.equal(r.calls[0].status,'failed');a.ok(r.calls[0].flags.includes('clock'));a.equal(r.calls[1].progress,2);
 a.equal(r.events[4].deltaMs,null);
});
test('explicit ISO, invalid token, out of bounds, unknown frames',()=>{
 const r=analyze(rows(start(1,'','2026-01-01T00:00:00Z'),tick('',11,'2026-01-01T00:00:01Z',10),tick(null,0),{method:'ping',id:7},stop(7)));
 a.equal(r.events[1].deltaMs,1000);a.ok(r.calls[0].flags.includes('over'));
 a.equal(r.events[2].type,'invalid');a.equal(r.events[3].type,'other');
 a.throws(()=>split('a'.repeat(524289)));a.throws(()=>new Trace(-1));
});
test('no inference from reaching total, no elapsed from absent times, stable snapshots',()=>{
 const t=new Trace();t.push(rows(start(1,'t')));const snap=t.report();
 t.push(rows(tick('t',1,undefined,1)));t.push(rows(start(2,'z',200000)));
 a.equal(snap.calls[0].progress,null);a.equal(t.report().calls[0].status,'running');
 a.equal(t.report().calls[0].elapsedMs,null);
});
test('a malformed event cannot manufacture silence, and an impossible date stays unknown',()=>{
 const r=analyze(rows(start(2,1,0),tick(null,5,500000)));
 a.equal(r.calls[0].status,'waiting');
 const dates=analyze(rows(start(1,1,'2026-02-30T10:20:00Z'),stop(1,'2026-03-02T10:21:00Z')));
 a.equal(dates.calls[0].elapsedMs,null);a.ok(dates.calls[0].flags.includes('badTime'));
});
test('response error, unmatched terminal, duplicate and negative or repeated values stay inspectable',()=>{
 const r=analyze(rows(start(1,2,0),start(1,3,0),tick(2,-1,4),{id:1,result:{isError:true},ts:15},stop(1,16)));
 a.deepEqual(r.events.map(e=>e.type),['start','duplicate','progress','failed','orphan']);
 a.ok(r.calls[0].flags.includes('over'));a.equal(r.calls[0].status,'failed');
});
test('large input boundary, missing progress and empty traces',()=>{
 a.throws(()=>split('x\n'.repeat(3001)));
 const r=analyze(rows(start(1,'p',0),start(2,'q',10000)));
 a.deepEqual(r.calls[0].flags,['missing']);a.equal(r.calls[0].status,'stalled');
 a.equal(analyze('').calls.length,0);
});
