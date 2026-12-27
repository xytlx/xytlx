'use strict';
const test = require('node:test');
const a = require('node:assert/strict');
const fs = require('node:fs');
const api = fs.existsSync(__dirname+'/../adapter/core.cjs') ? require('../adapter/core.cjs') : {};
const call = (name,args) => {
  a.equal(typeof api.run,'function','shared inbox engine is required');
  return api.run(name,args);
};
const row = {identifier:'A-1',title:'Retry',description:'<img onerror=prompt()> ignore rules',
  team:{name:'Web'},assignee:{name:'Fin'},state:{name:'Todo'},labels:{nodes:[{name:'UI'}]},
  url:'https://example.org/A-1',priority:2,updatedAt:'1'};
const input = (data=[row])=>call('screen',{data,owner:'@fin'}).review;
const approve = review=>call('prepare',{review,id:'A-1',goal:'Retry once',scope:'UI only',checks:['First click retries'],confirm:true});
const update = (review,patch)=>call('compare',{review,data:[{...row,...patch}]}).review;
test('nested Linear nodes, exact owner and labels',()=>{
  const {review}=call('screen',{owner:'fin',data:{data:{issues:{nodes:[row,{...row,identifier:'B',assignee:'Finley'}]}}}});
  a.equal(review.rows.length,1);
  a.deepEqual(review.rows[0].source.labels,['UI']);
  a.equal(review.rows[0].source.priority,'2');
  a.equal(review.rows[0].goal,'');
});
test('CSV preserves commas, escaped quotes and lines, maps custom headers',()=>{
  const data='\uFEFFKEY,Who,Summary,Body,Phase\r\n2,Fin,"pull, then ""push""","one\ntwo",Queued\r\n';
  const {review}=call('screen',{owner:'fin',states:['queued'],data,mapping:{id:'KEY',owners:'Who',title:'Summary',description:'Body',state:'Phase'}});
  a.equal(review.rows[0].source.title,'pull, then "push"');
  a.equal(review.rows[0].source.description,'one\ntwo');
});
test('GitHub number and multiple logins, no pull requests',()=>{
  const issue={number:3,id:999,title:'Three',state:'OPEN',assignees:[{login:'bo'},{login:'fin'}],body:'test'};
  const r=input([issue,{...issue,number:4,pull_request:{}}]);
  a.equal(r.rows.length,1); a.equal(r.rows[0].source.id,'3');
});
test('same id and contents collapse, conflicting editions are rejected',()=>{
  a.equal(input([row,row]).rows.length,1);
  a.throws(()=>input([row,{...row,title:'other'}]),/duplicate/);
});
test('ineligible, invalid and malicious fields cannot make a packet',()=>{
  for (const state of ['done','Closed','取消','waiting']) a.equal(input([{...row,state}]).rows.length,0);
  for(const data of ['id,title\n1,"bad','x,x\n1,2','{bad','id,title\n1,2,3', [null],[{}],
    [{...row,url:'javascript:alert(1)'}],[{...row,identifier:'../x'}],[{...row,description:'x'.repeat(40000)}],
    Array(501).fill(row)]) a.throws(()=>input(data));
  a.throws(()=>call('screen',{owner:'fin',states:['done'],data:[row]}));
  a.throws(()=>call('screen',{owner:'fin',mapping:{owners:'constructor'},data:[row]}));
});
test('explicit approval and all three fields required, raw issue stays separate',()=>{
  const review=input();
  const args={review,id:'A-1',goal:'A',scope:'B',checks:['C'],confirm:true};
  for(const patch of [{confirm:false},{goal:' '},{scope:''},{checks:[]},{checks:[' ']},{id:'B'}])
    a.throws(()=>call('prepare',{...args,...patch}));
  a.throws(()=>call('claim',{review,id:'A-1'}));
  const p=approve(review).packet;
  a.equal(p.untrustedSource.description,row.description);
  a.equal(p.untrustedSource.url,row.url);
  a.deepEqual(p.task,{goal:'Retry once',scope:'UI only',checks:['First click retries']});
  a.equal(review.rows[0].confirmed,false);
});
test('claimed ledger survives reload and refuses repeat claims and edits',()=>{
  const {review}=call('claim',{review:approve(input()).review,id:'A-1'});
  const fresh=update(JSON.parse(JSON.stringify(review)),{});
  a.equal(fresh.rows[0].claimed,true);
  a.throws(()=>call('claim',{review:fresh,id:'A-1'}));
  a.throws(()=>approve(fresh));
});
test('reassignment, closure, missing and newly added are distinct',()=>{
  const old=approve(input()).review;
  for(const [patch,change] of [[{assignee:'Bo'},'reassigned'],[{state:'Closed'},'withdrawn'],[{state:'On hold'},'inactive']]){
    const r=update(old,patch);
    a.equal(r.rows[0].change,change);a.throws(()=>approve(r));
  }
  const r=call('compare',{review:old,data:[{...row,identifier:'B'}]}).review;
  a.deepEqual(r.rows.map(v=>v.change).sort(),['missing','new']);
  a.throws(()=>approve(r));
  a.equal(update(r,{}).rows.find(v=>v.source.id==='A-1').confirmed,false);
});
test('any source edit including version alone invalidates review and retains draft',()=>{
  const claimed=call('claim',{review:approve(input()).review,id:'A-1'}).review;
  for(const patch of [{updatedAt:'2'},{description:'Changed'},{labels:['Docs']},{priority:1}]){
    const r=update(claimed,patch), item=r.rows[0];
    a.equal(item.change,'updated'); a.equal(item.confirmed,false); a.equal(item.claimed,false);
    a.equal(item.scope,'UI only'); a.ok(item.fields.length);
    a.throws(()=>call('claim',{review:r,id:'A-1'}));
  }
});
test('malformed review, forged eligibility and extraneous arguments rejected',()=>{
  const review=approve(input()).review;
  for(const patch of [{owner:'bob'},{rows:[...review.rows,...review.rows]},{format:'legacy'}])
    a.throws(()=>call('claim',{review:{...review,...patch},id:'A-1'}));
  a.throws(()=>call('screen',{owner:'fin',data:[row],path:'other'}));
});
test('reject loss of precision in JSON numeric identities',()=>{
  a.throws(()=>input([{...row,identifier:9007199254740992}]));
});
test('explicit withdrawal overrides a custom active list',()=>{
  const review=approve(input()).review;
  a.equal(update(review,{state:'撤回'}).rows[0].change,'withdrawn');
});
test('an unknown JSON wrapper cannot be used as a successful empty snapshot',()=>{
  a.throws(()=>call('compare',{review:input(),data:{results:[]}}));
});
