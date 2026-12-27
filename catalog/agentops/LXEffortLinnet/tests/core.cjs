'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const run = (...args) => {
  assert.ok(require('node:fs').existsSync(require('node:path').join(__dirname,'../adapter/core.cjs')), 'routing engine required');
  return require('../adapter/core.cjs').route(...args);
};
function example() {
  const a = {name:'A', efforts:['xhigh','medium'], context:8000, quota:2, cost:2, available:true, tags:['code'],features:['tools']};
  return {models:[a,{...a,name:'B',cost:5,quota:20,efforts:['high'],context:9000}],
    tasks:[{name:'check',complexity:3,tokens:8000,units:2,features:['tools'],tags:['code']}]};
}
test('uses least sufficient supported tier on the boundary, lists fallback and explains sort',()=>{
  const p=example(), r=run(p).routes[0];
  assert.equal(r.model,'A'); assert.equal(r.effort,'medium');
  assert.equal(r.fallback.model,'B'); assert.match(r.reason,/cost/i);
  assert.equal(r.candidates.length,2);
  p.tasks[0].complexity=4;
  assert.equal(run(p).routes[0].effort,'xhigh');
  p.rules={priority:'fit'}; assert.equal(run(p).routes[0].model,'B');
});
test('all hard filters explain exclusion with no silent downgrade',()=>{
  const p=example(); p.models.length=1;
  Object.assign(p.models[0],{available:false,context:7999,quota:1,features:[],tags:[],efforts:['low']});
  p.rules={maxCost:1};
  const r=run(p).routes[0]; assert.equal(r.model,null); assert.equal(r.status,'stopped');
  assert.deepEqual(r.candidates[0].codes,['offline','context','quota','cost','tags','features','effort']);
  assert.equal(r.fallback,null);
  assert.match(run(p,'zh-CN').routes[0].reason,/停止/);
});
test('a manual pin can only narrow eligibility',()=>{
  const p=example(); const t=p.tasks[0];
  for(const effort of ['medium','low','xhigh']){
    t.pin={model:'B',effort}; assert.equal(run(p).routes[0].model,null);
  }
  t.pin={model:'B',effort:'high'};
  assert.equal(run(p).routes[0].status,'manual');
  assert.equal(run(p).routes[0].model,'B');
  t.pin={model:'missing'}; assert.equal(run(p).routes[0].status,'stopped');
  t.pin={model:'A',effort:'xhigh'}; assert.equal(run(p).routes[0].effort,'xhigh');
  p.rules={reserve:1}; assert.equal(run(p).routes[0].model,null);
});
test('batch compares both policies on identical data, without debiting',()=>{
  const p=example(); p.tasks.push({...p.tasks[0],name:'2'});
  p.previousRules={}; p.rules={priority:'quota',floors:['low','low','high','high','xhigh']};
  const start=JSON.stringify(p),r=run(p);
  assert.deepEqual(r.routes.map(x=>x.model),['B','B']);
  assert.deepEqual(r.comparison.map(x=>[x.before.model,x.after.effort,x.changed]),[['A','high',true],['A','high',true]]);
  assert.equal(JSON.stringify(p),start);
});
test('empty tables, duplicates, wrong types, excessive sizes and unknown fields fail closed',()=>{
  for(const change of [p=>p.models=[],p=>p.tasks=[],p=>p.models.push(p.models[0]),p=>p.tasks[0].tokens='1',p=>p.tasks[0].units=0,p=>p.tasks[0].pin={model:' '},p=>p.tasks[0].features=['a,b'],p=>p.rules={priority:'abc'},p=>p.models[0].efforts=[],p=>p.models[0].cost=Infinity,p=>p.tasks[0].name='x'.repeat(81),p=>p.tasks=Array(101).fill(p.tasks[0]),p=>p.file='path',p=>p.rules={floors:['high']}]){
    const p=example(); change(p); assert.throws(()=>run(p),/Invalid input/);
  }
});
test('identifies the decisive tie breaker and rejects case mismatches',()=>{
  const p=example();p.models[1].cost=2;
  assert.match(run(p).routes[0].reason,/closer effort/i);
  p.models[1].efforts=['medium'];assert.match(run(p).routes[0].reason,/more requests/i);
  p.tasks[0].tags=['Code'];assert.equal(run(p).routes[0].model,null);
});
test('maximum batch keeps all candidates, rejects out-of-range tables',()=>{
  const p=example();
  p.tasks=Array.from({length:100},(_,i)=>({...p.tasks[0],name:String(i)}));
  p.models=Array.from({length:24},(_,i)=>({...p.models[0],name:String(i)}));
  const r=run(p);
  assert.equal(r.routes.length,100);assert.equal(r.routes[99].candidates.length,24);
  p.models.push({...p.models[0],name:'25'});assert.throws(()=>run(p),/Invalid input/);
});
test('ties use table order and language never changes user input',()=>{
  const p=example(); p.models[1]={...p.models[0],name:'二'};p.tasks[0].name='<test>';
  const r=run(p,'zh-CN').routes[0]; assert.equal(r.task,'<test>'); assert.equal(r.model,'A');assert.equal(r.fallback.model,'二');assert.match(r.reason,/表格顺序/);
});
