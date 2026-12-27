'use strict';
const {test}=require('node:test'), a=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const file=path.join(__dirname,'../adapter/core.cjs');
const core=fs.existsSync(file)?require(file):{};
const run=(data,opts={})=>core.analyze({data,...opts});
const rows=values=>values.map((value,i)=>({group:'alpha',id:'A'+i,value,unit:'ms'}));
test('type 7 interpolates and whiskers land on samples, not fences',()=>{
  a.equal(typeof core.analyze,'function');
  const r=run(rows([20,4,3,2,1,5])), g=r.groups[0];
  a.deepEqual([g.q1,g.median,g.q3,g.iqr,g.lower,g.upper,g.low,g.high],[2.25,3.5,4.75,2.5,-1.5,8.5,1,5]);
  a.deepEqual(r.outliers.map(x=>[x.id,x.row,x.value,x.side]),[['A0',1,20,'high']]);
});
test('exact fence, singleton, ties, constants and zero IQR',()=>{
  a.equal(run(rows([0,1,2,3,6])).outliers.length,0);
  const g=run(rows([0])).groups[0];
  a.ok(g.small && g.constant && !g.ties && g.median===0);
  const r=run(rows([1,1,1,1,2,1,-1]));
  a.ok(!r.groups[0].constant && r.groups[0].ties);
  a.deepEqual(r.outliers.map(x=>x.side).sort(),['high','low']);
});
test('CSV record start survives CRLF, blank lines, quotes and embedded newlines',()=>{
  const data='\uFEFFmodel,run,duration,u,t\r\na,"A,\r\n""1""",1,ms,01\r\n\na,b,1,ms,02\na,c,1,ms,03\na,d,1,ms,04\na,e,50,ms,05';
  const r=run(data,{mapping:{group:'model',id:'run',value:'duration',unit:'u',time:'t'}});
  a.equal(core.parse(data).rows[0].raw.run,'A,\r\n"1"');
  a.equal(r.outliers[0].row,8);
  a.equal(r.outliers[0].time,'05');
});
test('exclude non-decimal, missing, boolean, null, ungrouped and empty groups explicitly',()=>{
  const r=run([...rows(['',null,'0xff',false,'4ms','1e3','-0.1']),{group:'',value:1,unit:'ms'},{group:'none',value:null,unit:'ms'}]);
  a.equal(r.issues.length,6+1);
  a.equal(r.groups.find(g=>g.name==='none').median,null);
  a.equal(r.groups.find(g=>g.name==='alpha').n,2);
  a.ok(r.issues.some(x=>x.reason==='missing')&&r.issues.some(x=>x.reason==='number'));
});
test('no pooling across units, exact group filter, sorting and missing unit',()=>{
  const data=[...rows([1,2,3]),{group:'beta',unit:'s',value:0.4},{group:'gamma',unit:'ms',value:0},{group:'beta',value:4}];
  a.throws(()=>run(data),/units/);
  const r=run(data,{unit:'ms',sort:'median'});
  a.deepEqual(r.groups.map(g=>g.name),['gamma','alpha']);
  a.equal(r.excluded,1);
  a.equal(r.issues[0].reason,'unit');
  a.equal(run(data,{unit:'ms',groups:['alpha']}).groups.length,1);
});
test('reject damaged tables, excessive input and unknown mappings',()=>{
  for(const data of ['','[]','a,a\nx,1','g,v\nx,2,3','g,v\n"bad,2', '[{"group":"a","value":{}}]',rows(Array(10001).fill(1)),'x'.repeat(1048577)]) a.throws(()=>run(data));
  a.throws(()=>run(rows([1]),{mapping:{value:'bad'}}));
  a.throws(()=>run(rows([1]),{path:'foo'}));
});
test('boundaries, negative lows and labels with object names stay intact',()=>{
  const data=rows([-30,0,1,2,3]).map(r=>({...r,group:'__proto__'}));
  const r=run(JSON.stringify(data));
  a.equal(r.outliers[0].group,'__proto__');
  a.equal(r.outliers[0].side,'low');
  a.equal(r.groups[0].low,0);
});

test('decimal equality at a fence is inclusive but the very next decimal is outside',()=>{
  const r=run(rows([.1,.2,.25,.3,.45]));
  a.equal(r.outliers.length,0);a.equal(r.groups[0].upper,.45);
  a.equal(run(rows([.1,.2,.25,.3,.45000000000000007])).outliers.length,1);
  a.equal(run(rows([-.45,-.3,-.25,-.2,-.1])).outliers.length,0);
  a.equal(run(rows([1e-100,2e-100,2.5e-100,3e-100,4.5e-100])).outliers.length,0);
});
test('check all 10,000 records and preserve exact sorted endpoints',()=>{
  const r=run(rows(Array.from({length:10000},(_,i)=>i)));
  a.equal(r.groups[0].q1,2499.75);a.equal(r.groups[0].high,9999);
  a.equal(r.valid,10000);
});
