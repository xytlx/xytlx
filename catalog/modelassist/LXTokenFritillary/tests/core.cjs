'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {measure, parse, csv} = require('../adapter/core.cjs');
const token = (ms,tokens,type='delta')=>({type,ms,tokens});
const open = {type:'request',ms:100}, close = {type:'end',ms:1500};
const events = [open,token(170,0),token(500,2),token(675,2),token(1000,7),token(1250,12),close];
test('actual observations produce a latency and weighted rate',()=>{
  assert.equal(typeof measure,'function');
  const r=measure(events,500);
  assert.equal(r.firstMs,400);
  assert.equal(r.firstCount,2);
  assert.equal(r.durationMs,1400);
  assert.equal(r.tailMs,250);
  assert.equal(r.meanRate,10000/750);
  assert.equal(r.peakRate,20);
  assert.equal(r.total,12);
  assert.equal(r.stallCount,1);
  assert.deepEqual(r.segments,[
    {startMs:400,endMs:900,elapsedMs:500,delta:5,total:7,rate:10,stall:true},
    {startMs:900,endMs:1150,elapsedMs:250,delta:5,total:12,rate:20,stall:false}
  ]);
  assert.equal(measure(events,501).stallCount,0);
});
test('a shared timestamp is one arrival and a final count may flush',()=>{
  const r=measure([open,token(100,1),token(100,3),token(250,6,'end')]);
  assert.equal(r.firstMs,0);assert.equal(r.firstCount,3);
  assert.equal(r.meanRate,20);assert.equal(r.segments.length,1);
});
test('a single arrival has no measurable rate or stall',()=>{
  const r=measure([open,token(300,5),close]);
  assert.equal(r.meanRate,null);assert.equal(r.peakRate,null);
  assert.equal(r.stallCount,0);assert.deepEqual(r.segments,[]);
});
test('code points, no text echo and exact report replay',()=>{
  const r=measure([open,{type:'delta',ms:110,text:''},{type:'delta',ms:160,text:'山🌊'},
    {type:'delta',ms:1160,text:'abc'},close],190);
  assert.equal(r.unit,'character');assert.equal(r.firstCount,2);
  assert.equal(r.total,5);assert.equal(r.meanRate,3);
  const json=JSON.stringify(r);assert.doesNotMatch(json,/abc|山/);
  assert.deepEqual(measure(parse(json).events,parse(json).stallMs),r);
});
test('CSV, JSON array and JSON Lines agree; CSV export contains units and flags',()=>{
  const a='type,ms,tokens\r\nrequest,100,0\r\ndelta,200,1\r\ndelta,800,10\r\nend,800,10';
  const r=measure(parse(a).events);
  assert.deepEqual(measure(parse(JSON.stringify(r.events)).events),r);
  assert.deepEqual(measure(parse(r.events.map(x=>JSON.stringify(x)).join('\n')).events),r);
  assert.match(csv(r,'en'),/tokens\/s/);assert.match(csv(r,'zh-CN'),/停顿/);
});
test('reject bad types, counts, clocks, missing boundaries, mixtures and empty output',()=>{
  for (const e of [[],[open,close],[open,token(100,0),close],[open,token(99,1),close],
    [open,token(120,5),token(130,4),close],[open,token(110,-1),close],[open,token(110,0.6),close],
    [open,token(110,2),{type:'delta',ms:130,text:'x'},close],[open,token(105,1),open,close],
    [open,token(120,Infinity),close],[open,token(120,1),{...close,ms:120.1}],
    [open,token(130,1),{type:'end',ms:110}],[token(105,1),token(125,3),close],
    [open,token(110,1),token(120,2)],[open,token(110,1,'oops'),close],
    [open,{type:'delta',ms:200,text:'\ud800'},close]]) assert.throws(()=>measure(e));
  for(const ms of [0,NaN,null,'500',-1,1.4,3600001])assert.throws(()=>measure(events,ms));
  for(const bad of ['','bad JSON','type,ms,tokens\nrequest,,0','type,ms,tokens\nrequest,3,1e5'])assert.throws(()=>parse(bad));
});
test('limit input and keep errors useful in both languages',()=>{
  assert.throws(()=>measure(Array(4097).fill(open)),/4096/);
  assert.throws(()=>parse(' '.repeat(1048577)),/MiB/);
  assert.throws(()=>measure([open,token(50,1),close],500,'zh-CN'),/2.*时间/);
  assert.throws(()=>parse('{"bad":"secret"}', 'en'),e=>!e.message.includes('secret'));
});
test('supplied cumulative tokens take precedence over accompanying text',()=>{
  const r=measure([open,{...token(101,2),text:'not two'},{...token(127,12),text:'x'},close]);
  assert.equal(r.total,12);assert.equal(r.unit,'token');
  assert.doesNotMatch(JSON.stringify(r),/not two/);
});
test('replay recomputes all derived data, even if edited',()=>{
  const report=measure(events,400);
  const data=parse(JSON.stringify({...report,total:1,firstMs:1,segments:[],meanRate:999}));
  assert.deepEqual(measure(data.events,data.stallMs),report);
});
test('upper bounds, a large clock origin and exact stall equality',()=>{
  const origin=Number.MAX_SAFE_INTEGER-3600001;
  const r=measure([token(origin,0,'request'),token(origin+1,1),token(origin+3600001,1e9),token(origin+3600001,1e9,'end')],3600000);
  assert.equal(r.stallCount,1);assert.equal(r.firstMs,1);
  assert.throws(()=>measure([open,token(100,1e9+1),close]),/counts/);
});
test('valid maximum-length trace replays without drift',()=>{
  const e=[open,...Array.from({length:4094},(_,i)=>token(200+i*3,i+1)),{type:'end',ms:15000}];
  const r=measure(e); assert.equal(r.segments.length,4093);
  assert.deepEqual(measure(parse(JSON.stringify(r)).events),r);
});
