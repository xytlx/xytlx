'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {compare, parseSnapshot, example, message} = require('../adapter/core.cjs');
const start = '2026-01-05T10:00:00Z';
const row = (pid,ppid,name,rss,project='bay') => ({pid,ppid,name,started:start,rss,unit:'KiB',project});
const pair = () => ({
  before:{captured:'2026-01-05T10:10:00Z',processes:[row(2,0,'desk',20),row(3,2,'tool',5),row(4,3,'node',3)]},
  after:{captured:'2026-01-05T10:20:00Z',processes:[{...row(3,2,'tool',6144),unit:'B',started:'2026-01-05T11:00:00+01:00'},row(4,3,'node',4)]},
  host:2,session:'bay',tools:['tool']
});
test('identity survives zone and unit changes; missing parent is evidence, not a verdict',()=>{
  const x=compare(pair());
  assert.deepEqual(x.total,{before:28672,after:10240,delta:-18432});
  assert.equal(x.summary.kept,2);
  assert.equal(x.summary.ended,1);
  assert.equal(x.summary.candidates,1);
  assert.equal(x.summary.candidateBytes,6144);
  assert.equal(x.rows[1].grade,'candidate');
  assert.ok(x.rows[1].after.flags.includes('missing'));
  assert.equal(x.rows[2].grade,'context');
  assert.equal(x.rows[1].delta,1024);
  assert.equal(x.services.find(x=>x.name==='tool').delta,1024);
  assert.equal(x.trees.find(x=>x.pid===2).before,28672);
  assert.equal(x.trees.find(x=>x.pid===3).after,10240);
  assert.ok(x.review[0].check);
});
test('reuse splits identities, even a millisecond apart; no false retention',()=>{
  const p=pair(); p.after.processes[0].started='2026-01-05T10:11:00.001Z';
  const x=compare(p);
  assert.equal(x.summary.reused,1);
  assert.equal(x.summary.candidates,0);
  assert.deepEqual(x.rows.filter(r=>r.reused).map(r=>r.status),['ended','new']);
  assert.ok(x.rows.find(r=>r.after?.pid===4).after.flags.includes('laterParent'));
  assert.equal(x.summary.ended,2);
});
test('no unscoped or generic attribution and no tag drift',()=>{
  for(const change of [p=>delete p.before.processes[1].project,p=>p.after.processes[0].project='different',
    p=>p.before.processes[1].ppid=0,p=>p.after.processes[0].name='python',p=>p.before.processes[0].project='elsewhere']){
    const p=pair();change(p);const x=compare(p);
    assert.equal(x.summary.candidates,0);
    assert.equal(x.rows[1].grade,'uncertain');
  }
  const p=pair();p.tools=['node'];delete p.after.processes[1].project;
  assert.equal(compare(p).summary.candidates,0);
});
test('break cycles without double counting, do not hang on long chains',()=>{
  const p=pair();p.before.processes[1].ppid=4;
  const x=compare(p);
  assert.equal(x.summary.candidates,0);
  assert.equal(x.rows.filter(r=>r.before?.flags.includes('cycle')).length,2);
  for(const key of ['trees','services']) for(const measure of ['before','after','delta'])
    assert.equal(x[key].reduce((n,r)=>n+r[measure],0),x.total[measure]);
  p.before.processes=Array.from({length:1000},(_,i)=>row(i+1,i,'child',1));
  assert.equal(compare(p).trees[0].before,1024000);
});
test('reject unsafe data, duplicate IDs, time conflicts, oversized arrays and unrecognized units',()=>{
  for(const change of [p=>p.extra=0,p=>p.host=0,p=>p.host=99,p=>p.session='',p=>p.tools=[],
    p=>p.after.processes.push(row(3,2,'dup',9)),p=>p.before.captured=p.after.captured,
    p=>p.before.captured='2026-02-30T00:00:00Z',p=>p.after.captured='2027-01-01T00:00:00',
    p=>p.before.processes[0].started='2026-01-05T10:11:01Z',
    p=>p.after.processes=Array(1001).fill(row(1,0,'x',1)),
    ...[{unit:'KB'},{rss:1.1},{rss:-1},{rss:'1'},{name:'a/b'},{name:'<img>'},{ppid:-1},{env:'x'},
        {commandLine:'secret'},{started:'2026-01-05T10:00:00.0001Z'}].map(a=>p=>Object.assign(p.after.processes[1],a))]){
    const p=pair();change(p);assert.throws(()=>compare(p));
  }
});
test('Windows and POSIX tabular exchange preserves text and detects mixed timestamps',()=>{
  const header='captured\tpid\tppid\tstarted\tname\trss\tunit\tproject\n';
  const line=start+'\t88\t0\t'+start+'\t工具.exe\t2048\tB\tsea';
  assert.equal(parseSnapshot('\uFEFF'+header+line+'\r\n').processes[0].name,'工具.exe');
  assert.throws(()=>parseSnapshot(header+line+'\n'+line.replace('10:00','10:01')));
  assert.throws(()=>parseSnapshot(header+line.replace('2048','')));
  const p=pair();assert.deepEqual(parseSnapshot(JSON.stringify(p.before)),p.before);
  p.after.processes=[];assert.equal(compare(p).summary.ended,3);
});
test('example is reproducible, pure and evidence is localized',()=>{
  const p=example();const saved=JSON.stringify(p);const a=compare(p),b=compare(p,'zh-CN');
  assert.equal(JSON.stringify(p),saved);
  assert.ok(a.summary.candidates>0 && a.summary.uncertain>0 && a.summary.reused>0);
  assert.deepEqual(a.summary,b.summary);
  assert.match(b.review[0].check,/\p{Script=Han}/u);
  assert.notEqual(message('time','en'),message('time','zh-CN'));
});
test('contradictory reuse and intermediate session mismatch stay visible',()=>{
  const p=pair();
  p.before.processes.push(row(5,2,'wrapper',1,'different'));
  p.before.processes[1].ppid=5;
  p.after.processes.push({...row(5,0,'editor',1),started:'2026-01-05T09:59:59Z'});
  const r=compare(p);
  assert.equal(r.summary.candidates,0);
  assert.ok(r.rows.some(x=>x.flags.includes('overlap')));
  assert.equal(r.summary.missingAfter,1);
});
test('each evidence total is exact and an overlap is counted once per category',()=>{
  const r=compare(example());
  assert.equal(r.summary.missingAfter,2);
  assert.equal(r.summary.missingBytes,302*1048576);
  assert.equal(r.summary.candidateBytes,416*1048576);
  assert.equal(r.summary.uncertainBytes,92*1048576);
  assert.equal(r.total.delta,-86*1048576);
  assert.equal(r.review.filter(x=>x.grade==='candidate').length,2);
});
