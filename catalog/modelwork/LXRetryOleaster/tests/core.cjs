'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const {sample}=require('./fixture.cjs');
const path=require('node:path').join(__dirname,'../adapter/core.cjs');
function run(input){
  assert.ok(require('node:fs').existsSync(path),'the shared simulation engine must be present');
  return require(path).compare(input);
}
test('independent queues, retry-after floor, timeout conversion and first success',()=>{
  const data=sample(), original=structuredClone(data), {A,B}=run(data);
  assert.deepEqual(data,original);
  assert.deepEqual([A.elapsedMs,A.waitMs,A.attempts,A.status,A.model],[194,70,4,'success','备用']);
  assert.deepEqual(A.timeline.map(r=>[r.startMs,r.outcome,r.action,r.waitMs]),[
    [0,'rate_limit','retry',50],[58,'timeout','retry',20],[178,'network','switch',0],[182,'ok','success',0]
  ]);
  assert.deepEqual([B.elapsedMs,B.waitMs,B.attempts],[20,0,2]);
});
test('an exact timeout or budget succeeds, late response consumes only remaining time',()=>{
  const d=sample(); d.models[0].events=[{outcome:'ok',ms:100},{outcome:'auth',ms:1}];
  d.A.budgetMs=100;d.B.budgetMs=99;
  const {A,B}=run(d);
  assert.equal(A.status,'success');assert.equal(A.attempts,1);
  assert.deepEqual([B.elapsedMs,B.status,B.timeline[0].outcome],[99,'budget','cutoff']);
});
test('deadline truncates delay and prevents phantom attempts',()=>{
  const d=sample(); d.A.budgetMs=40;
  const {A}=run(d);
  assert.deepEqual([A.status,A.waitMs,A.attempts,A.elapsedMs],['budget',32,1,40]);
  assert.equal(A.timeline[0].plannedWaitMs,50);
});
test('no extra backoff on last failure, no phantom success on missing data',()=>{
  const d=sample();d.models.length=1; d.models[0].events.length=1;
  const {A,B}=run(d);
  assert.deepEqual([A.status,A.missingAttempt,A.model,A.elapsedMs],['incomplete',2,'一号',58]);
  assert.deepEqual([B.status,B.elapsedMs],['exhausted',8]);
});
test('categorization is configurable and terminal errors stop',()=>{
  const d=sample();d.models[0].events[0]={outcome:'auth',ms:6};d.B.rules.auth='switch';
  const {A,B}=run(d);
  assert.equal(A.status,'stopped');assert.equal(A.elapsedMs,6);assert.equal(B.status,'success');
});
test('fixed backoff, wait floor, reset retry counter after switching',()=>{
  const d=sample();d.A.mode='fixed';d.models[0].events[0].retryAfterMs=0;
  d.models[1].events.unshift({outcome:'network',ms:4});
  assert.deepEqual(run(d).A.timeline.map(r=>[r.attempt,r.waitMs]),[[1,30],[2,10],[3,0],[1,10],[2,0]]);
});
test('reject empty, duplicate, unbounded, extra, non-integer and malformed inputs',()=>{
  for(const mutate of [d=>d.models=[],d=>d.models[0].name='备用',d=>d.A.retries=21,
    d=>d.B.rules.timeout='ok',d=>d.A.timeoutMs=0,d=>d.A.mode='x',d=>d.A.extra=true,
    d=>d.models[1].events[0].ms=-1,d=>d.models[0].events[0].ms=0.1,d=>d.models[0].events=[],
    d=>d.language='de',d=>d.models[1].events[0].retryAfterMs=20,d=>d.models[0].events[0].outcome='constructor',
    d=>d.models[1].name=' ',d=>d.A.budgetMs=86400001,d=>d.models[0].name='x'.repeat(65)]){
    const d=sample();mutate(d);assert.throws(()=>run(d),e=>e.name==='InputError');
  }
});
test('longest run is bounded and time conserved even on instant events',()=>{
  const d=sample();d.A.retries=20;d.A.backoffMs=0;
  d.models=Array.from({length:12},(_,i)=>({name:String(i),events:Array(21).fill({outcome:'server',ms:0})}));
  const {A}=run(d);
  assert.equal(A.attempts,252);assert.equal(A.elapsedMs,0);assert.equal(A.status,'exhausted');
});
test('every reported millisecond belongs to an attempt or a wait',()=>{
  for(let b=1;b<210;b++){
    const d=sample();d.A.budgetMs=b;
    const {A}=run(d);let now=0;
    for(const r of A.timeline){
      assert.equal(r.startMs,now); now+=r.durationMs+r.waitMs;assert.equal(r.endMs,now);
    }
    assert.equal(now,A.elapsedMs);assert.ok(now<=b);
  }
});
