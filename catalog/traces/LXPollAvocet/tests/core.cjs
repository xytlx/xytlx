'use strict';
const {test}=require('node:test'), a=require('node:assert/strict');
const {analyze}=require('../adapter/core.cjs');
const run=(rows,opt)=>analyze(JSON.stringify(rows),opt);
const e=(type,at,id,status,tokens,task='A')=>({type,at,task,id,status,tokens});
const p=(at,id,status='empty',tokens)=>[e('poll',at,id),e('return',at+.1,id,status,tokens)];
const known=[e('start',0),e('complete',11)];
test('out of order, reused IDs in other tasks, no inferred token charge',()=>{
 const r=run([...known,...p(1,'a','empty',0),...p(2,'b','empty',30),...p(3,'c','output',8),...p(4,'d'),e('poll',6,'e'),e('poll',1,'a',undefined,20,'B')].reverse());
 a.equal(r.observed.requests,6);a.equal(r.observed.longest,2);a.equal(r.observed.knownTokens,58);a.equal(r.observed.emptyTokens,30);
 a.equal(r.observed.missingTokens,2);a.equal(r.observed.unknown,2);a.equal(r.simulation.included,1);
 a.equal(r.tasks.find(t=>t.task==='B').polls[0].returned,null);
});
test('gap, orphan, unresolved poll interrupt streaks',()=>{
 const t=run([...p(0,'a'),...p(1,'b'),{...e('gap',2),until:4},...p(5,'c'),e('return',6,'miss','empty',999),...p(7,'d'),e('poll',8,'u'),...p(9,'f')]).tasks[0];
 a.equal(t.longest,2);a.equal(t.gaps.length,3);a.equal(t.knownTokens,null);a.equal(t.polls.at(-1).streak,1);
});
test('simulation detects after completion and respects worst-case delay',()=>{
 const opt={fixed:2,initial:2,factor:2,cap:8,tokensPerPoll:15,budget:3};
 const s=run(known,opt).simulation;
 a.equal(s.fixed.requests,6);a.equal(s.fixed.maxDelay,1);a.equal(s.backoff.requests,3);a.equal(s.backoff.maxDelay,3);
 a.equal(s.backoff.estimatedTokens,45);a.equal(s.recommendation.policy,'backoff');a.equal(s.recommendation.parameters.cap,8);
 a.equal(run(known,{...opt,budget:1}).simulation.recommendation.policy,'fixed');a.equal(run(known,{...opt,budget:0}).simulation.recommendation,null);
});
test('done is a detection only. Tick boundaries, cap and large spans',()=>{
 const r=run([e('start',0),...p(5,'a','done')]);a.equal(r.simulation.fixed,null);a.equal(r.simulation.recommendation,null);
 const s=run([e('start',.1),e('complete',18.1)],{fixed:3,cap:4,initial:2,factor:2}).simulation;
 a.equal(s.fixed.meanDelay,0);a.equal(s.backoff.maxDelay,0);a.equal(s.backoff.requests,5);
 a.equal(run([e('start',0),e('complete',864000)],{initial:1,factor:1,cap:1}).simulation.backoff.requests,864000);
});
test('JSONL validation and limits',()=>{
 a.equal(analyze(known.map(x=>JSON.stringify(x)).join('\n')).simulation.included,1);
 for(const rows of [[],[{}],[...known,e('start',5)], [e('poll',1,'p'),e('return',0,'p','empty')], [e('poll',2,'x'),e('poll',2,'x')], [e('poll',0,'a','empty',-1)], [e('start',4),e('complete',1)], [e('start',0),e('poll',0,'x',undefined,1),e('return',1,'x','done',2)],Array(5001).fill(known[0])]) a.throws(()=>run(rows));
 for(const opt of [{initial:7,cap:2},{fixed:0},{factor:1.1},{oops:1},{tokensPerPoll:NaN}])a.throws(()=>run(known,opt));
 a.throws(()=>analyze(' '.repeat(1048577)));
});
test('terminal log import skips actual input and unrelated token summaries',()=>{
 const row=(type,call_id,fields)=>({timestamp:'2026-01-01T00:00:01Z',type:'response_item',payload:{type,call_id,...fields}});
 const call=(id,chars)=>row('function_call',id,{name:'write_stdin',arguments:JSON.stringify({session_id:37,chars})});
 const result=row('function_call_output','c',{output:'Process running with session ID 37\nOriginal token count: 81\nOutput:\n'});
 const r=run([call('c',''),result,call('k','x'),{type:'event_msg',payload:{type:'token_count'}}]);
 a.equal(r.observed.requests,1);a.equal(r.observed.empty,1);a.equal(r.observed.knownTokens,null);a.equal(r.skipped,2);
 a.ok(!JSON.stringify(r).includes('Original token'));
});
test('cross-check schedules against stepwise replay for different caps and exact boundaries',()=>{
 for(const initial of [1,3,5])for(const factor of [1,2,4])for(const cap of [6,17,60]){
   const rows=Array.from({length:100},(_,i)=>[e('start',0,undefined,undefined,undefined,'T'+i),
    e('complete',i*1.125,undefined,undefined,undefined,'T'+i)]).flat();
   const s=run(rows,{initial,factor,cap}).simulation;
   for(const row of s.details){
     let at=0,step=initial,count=0;
     do{at+=step;step=Math.min(step*factor,cap);count++}while(at<row.duration);
     a.equal(row.backoff.requests,count);a.equal(row.backoff.delay,at-row.duration);
   }
 }
});
test('avoid mixing usage with unknown, skip invalid duplicate return, enforce time and task bounds',()=>{
 const r=run([...known,...p(1,'a','unknown',8),...p(2,'b','empty',0)]);
 a.equal(r.observed.unknown,1);a.equal(r.observed.emptyTokens,0);
 a.throws(()=>run([...p(1,'a'),e('return',1.1,'a','empty')]));
 a.throws(()=>run([e('start',0),e('complete',32*86400)]));
 a.throws(()=>run(Array.from({length:201},(_,i)=>({task:String(i),type:'start',at:0}))));
 a.throws(()=>run([e('start',.00001)]));
});
