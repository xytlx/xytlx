'use strict';
const {test}=require('node:test');
const a=require('node:assert/strict');
const engine=()=>require('../adapter/queue.cjs');
const tasks=[{id:'a'},{id:'b'},{id:'c',deps:['a','b']},{id:'d',deps:['c']}];
const make=(over={})=>new (engine().Queue)({tasks,limit:2,leaseSeconds:5,maxAttempts:2,...over});
const finish=(q,x,ok=true,t=1)=>q.resolve(x.id,x.receipt,ok,t);
test('definition boundaries, order and isolation',()=>{
  for(const [invalid,reason] of [
    [{tasks:[]},'tasks'],[{tasks:[{id:'a'},{id:'a'}]},'duplicate'],
    [{tasks:[{id:'a',deps:['b']}]},'missing'],
    [{tasks:[{id:'a',deps:['a']}]},'cycle'],
    [{tasks:[{id:'x',deps:['y']},{id:'y',deps:['x']}]},'cycle'],
    [{tasks:[{id:'z',deps:['a','a']},{id:'a'}]},'deps'],
    [{limit:0},'limit'],[{limit:3.5},'limit'],[{leaseSeconds:0},'leaseSeconds'],
    [{maxAttempts:11},'maxAttempts'],[{tasks:[{id:'a',seconds:0}]},'seconds'],
    [{tasks:[{id:'a',cmd:'noop'}]},'fields'],[{tasks:[{id:'<x>'}]},'id']]){
    a.throws(()=>make(invalid),{message:reason});
  }
  const data=[{id:'next',deps:['constructor']},{id:'constructor',title:'原样 <&>'}];
  const q=make({tasks:data}); data[1].title='changed';
  a.equal(q.claim('one',0).title,'原样 <&>');
});
test('capacity, join and stale receipts',()=>{
  const q=make(), x=q.claim('one',0), y=q.claim('two',0);
  a.deepEqual([x.id,y.id],['a','b']); a.equal(q.claim('three',0),null);
  a.throws(()=>q.resolve('b',x.receipt,true,0),/stale/);
  a.equal(JSON.stringify(q.status(0)).includes(x.receipt),false);
  finish(q,x); a.throws(()=>finish(q,x),/stale/);
  a.equal(q.claim('one',1),null);
  a.deepEqual(q.status(1).tasks[2].waitingOn,['b']);
  finish(q,y);a.equal(q.claim('three',1).id,'c');
});
test('expiry at boundary, old receipt after reissue and terminal propagation',()=>{
  const q=make(), x=q.claim('one',0);
  a.throws(()=>finish(q,x,true,5000),/stale/);
  const y=q.claim('two',5000);
  a.equal(y.attempt,2); a.notEqual(x.receipt,y.receipt);
  a.throws(()=>finish(q,x,true,5001),/stale/);
  a.deepEqual(q.reap(10000),['a']);
  const s=q.status(10000);
  a.deepEqual(s.tasks.map(i=>i.state),['failed','ready','blocked','blocked']);
  a.deepEqual(s.tasks[3].failedRoots,['a']);
  a.equal(q.claim('free',10000).id,'b');
});
test('retry, capacity reason, independent branch and immutable snapshot',()=>{
  const q=make({limit:1}), x=q.claim('one',0);
  const s=q.status(0);a.equal(s.tasks[1].reason,'capacity');
  s.tasks[2].deps.length=0; finish(q,x,false);
  const y=q.claim('one',2);finish(q,y,false,3);
  a.equal(q.status(3).tasks[2].state,'blocked');
  a.equal(q.claim('three',3).id,'b');
});
test('virtual lanes, elapsed time, failure and timeout use actual queue transitions',()=>{
  const {Simulator}=engine();
  const spec={tasks:tasks.map(t=>({...t,seconds:3}))};
  for(const limit of [1,2,3,8]){
    const sim=new Simulator({...spec,limit}); const plan=sim.forecast();
    a.equal(plan.end,limit===1?12:9);
    a.equal(sim.time,0); a.equal(sim.running.length,Math.min(2,limit));
    while(sim.running.length)sim.step();
    a.equal(sim.time,plan.end);a.deepEqual(sim.log,plan.log);
    a.ok(sim.status().tasks.every(t=>t.state==='done'));
  }
  const sim=new Simulator({...spec,leaseSeconds:3,maxAttempts:2});
  sim.step();a.equal(sim.status().tasks[0].attempt,2);
  sim.fail('a');sim.step();a.equal(sim.status().tasks[3].state,'blocked');
});
test('full graph, one active lease per worker, deterministic scheduling and joins',()=>{
  const {Simulator}=engine();
  const q=make();q.claim('worker',0);
  a.equal(q.claim('worker',0),null);a.equal(q.status(0).active,1);
  const jobs=Array.from({length:64},(_,i)=>({id:'t'+i,seconds:i%13+1,
    deps:Array.from({length:i},(_,j)=>j).filter(j=>(i*47+j*13)%19===0).map(j=>'t'+j)})).reverse();
  for(let limit=1;limit<=8;limit++){
    const run=new Simulator({tasks:jobs,limit});
    while(run.running.length){
      a.ok(run.running.length<=limit);
      a.equal(run.running.length,new Set(run.running.map(j=>j.id)).size);
      run.step();
    }
    const times=new Map(run.log.map(j=>[j.id,j]));
    a.equal(times.size,jobs.length);
    for(const job of jobs)for(const id of job.deps)a.ok(times.get(id).end<=times.get(job.id).start);
  }
});
test('one failed attempt can recover; exported definition round trips',()=>{
  const {Simulator,Queue}=engine(), sim=new Simulator({tasks});
  sim.tick();sim.fail('b');a.equal(sim.log.find(x=>x.id==='b').outcome,'failed');
  while(sim.running.length)sim.step();
  a.equal(sim.status().tasks.at(-1).state,'done');
  a.deepEqual(new Queue(sim.queue.definition).definition,sim.queue.definition);
});
