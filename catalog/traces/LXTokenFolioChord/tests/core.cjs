'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const file = path.resolve(__dirname,'../src/core.js');
const L = fs.existsSync(file) ? require(file) : {};
const at = '2026-05-01T23:12:01Z';
const std = (opts={}) => ({type:'usage',id:'u',model:'A',project:'Map',timestamp:at,input:10,output:3,...opts});
const log = (...items) => items.map(x=>typeof x==='string'?x:JSON.stringify(x)).join('\n');
function read(...files) {
  assert.equal(typeof L.parse,'function','needs the usage parser');
  return L.parse(files);
}
const msg = output => ({type:'assistant',timestamp:at,uuid:'stream-chunk',requestId:'request',
  cwd:'/fiction/site',message:{id:'response',model:'alpha',content:'PRIVATE-TEXT',
    usage:{input_tokens:100,output_tokens:output,cache_read_input_tokens:20,cache_creation_input_tokens:10}}});
const meta = {type:'session_meta',payload:{id:'a',cwd:'synthetic\\Studio'}};
const ctx = model => ({type:'turn_context',payload:{model}});
const vector = (i,o,r=0,w=0) => ({input_tokens:i,output_tokens:o,cached_input_tokens:r,cache_write_input_tokens:w,
  reasoning_output_tokens:1,total_tokens:i+o});
const tick = (s,total,last) => ({timestamp:'2026-01-02T00:00:0'+s+'Z',type:'event_msg',
  payload:{type:'token_count',info:{total_token_usage:total,last_token_usage:last}}});
test('Claude response snapshots across files contribute once, cache is additive and text is discarded',()=>{
  const a=read(log(msg(5),msg(12)),log(msg(5)));
  assert.equal(a.rows.length,1);
  assert.deepEqual(a.rows[0].counts,[100,12,20,10]);
  assert.equal(a.rows[0].project,'site');
  assert.equal(a.stats.duplicate,2);
  assert.doesNotMatch(JSON.stringify(a),/PRIVATE|fiction|request|response/);
});
test('Codex time order, replay, subsets, switch and counter restart',()=>{
  const a=vector(100,30,60,10), b=vector(130,45,70,15);
  const content=log(meta,ctx('A'),tick(1,a,a),tick(2,a,a),ctx('B'),tick(4,vector(10,2)),tick(3,b,vector(30,15,10,5)));
  const res=read(content,content);
  assert.deepEqual(res.rows.map(r=>[r.model,r.project,...r.counts]),[
    ['A','Studio',30,30,60,10],['B','Studio',15,15,10,5],['B','Studio',10,2,0,0]]);
  assert.equal(res.stats.restart,1);
  assert.equal(res.stats.duplicate,5);
});
test('fork baseline uses last only and reconciles last-only events',()=>{
  const a=read(log(meta,tick(1,vector(10000,200),vector(10,3)),tick(2,null,vector(5,1)),tick(3,vector(10009,204))));
  assert.deepEqual(a.rows.map(x=>x.counts),[[10,3,0,0],[5,1,0,0],[4,3,0,0]]);
  assert.equal(a.stats.uncertain,2);
  assert.equal(a.rows[0].model,'');
});
test('delta identities and cumulative sessions remain separate, replay is harmless',()=>{
  const t=(s,session,input,mode='cumulative')=>std({id:s,session,input,mode,timestamp:'2026-01-02T00:00:0'+s+'Z'});
  const a=read(log(t('1','x',5),t('2','y',5),t('3','x',12),t('4','x',1,'delta'),t('4','x',1,'delta')));
  assert.deepEqual(a.rows.map(r=>r.counts[0]),[5,5,7,1]);
});
test('invalid dates, fields, negative input, incomplete counters and unrelated chatter never produce usage',()=>{
  const a=read(log('{',std({timestamp:'2026-02-30T00:00:00Z'}),std({timestamp:'2026-02-15T12:30:00'}),
    std({output:1.2}),std({input:-1}),std({input:'10'}),std({mode:'cumulative'}),
    std({output:null}),{type:'user',content:'hidden'},tick(1,vector(2,3,10)),std({id:null})));
  assert.equal(a.rows.length,0);
  assert.equal(a.stats.invalid,10);
  assert.equal(a.stats.ignored,1);
});
test('unknowns, conflicting ids, identity-poor records and time zone boundaries are visible',()=>{
  const x=msg(1); delete x.message.id; delete x.requestId;
  const a=read(log(x,x,std({model:null}),std({model:null,input:20}),std({id:'e',timestamp:'2026-05-02T02:00:00+02:00'})));
  assert.equal(a.rows.length,3);
  assert.ok(a.stats.uncertain>=1);
  assert.equal(a.stats.conflict,1);
  const east=L.localize(a.rows,'Asia/Shanghai');
  assert.ok(east.every(r=>r.day==='2026-05-02'));
  assert.equal(L.localize(a.rows,'UTC')[0].day,'2026-05-01');
  assert.equal(L.localize(a.rows,'America/Los_Angeles')[2].day,'2026-05-01');
});
test('filters are inclusive, blank rates propagate null, explicit zero is priced',()=>{
  const a=read(log(std(),std({id:'b',model:'B',read:4}),std({id:'c',project:'Mix',timestamp:'2026-05-02T04:00:00Z'})));
  const rows=L.localize(a.rows,'UTC');
  const rates=new Map([['A',[2,5,null,null]],['B',[0,0,null,0]]]);
  const q={from:'2026-05-01',to:'2026-05-02',project:'Map',model:null};
  const sum=L.report(rows,q,rates);
  assert.deepEqual(sum.counts,[20,6,4,0]);
  assert.equal(sum.total,30);
  assert.equal(sum.unknown,1);
  assert.equal(sum.cost,null);
  assert.equal(sum.known,0.000035);
  assert.equal(L.report(rows,{...q,model:'A'},rates).total,13);
  rates.get('B')[2]=0;
  assert.equal(L.report(rows,{...q,model:'B'},rates).cost,0);
  assert.equal(L.report(rows,{...q,from:q.to},rates).cost,null);
});
test('safe grouped export omits identifiers, protects spreadsheet cells and keeps unknown prices empty',()=>{
  const a=read(log(std({project:'=1+2',model:'A,"B"',id:'never-share'})));
  const s=L.report(L.localize(a.rows,'UTC'),{from:'2026-05-01',to:'2026-05-01'},new Map());
  const csv=L.csv([s],'UTC','en');
  assert.match(csv,/'=1\+2/);
  assert.match(csv,/A,""B""/);
  assert.doesNotMatch(csv,/never-share/);
  assert.match(csv,/,,1\r?\n?$/);
});
test('sample has distinct periods, four components and totals agree with grouped days',()=>{
  assert.ok(L.sample);
  const {rows,rates}=L.sample();
  const r=L.report(L.localize(rows,'UTC'),{from:'2026-11-01',to:'2026-11-30'},rates);
  assert.ok(r.total>0 && r.cost>0);
  assert.ok(r.counts.every(x=>x>0));
  assert.equal(r.daily.reduce((a,d)=>a+d.total,0),r.total);
  assert.ok(r.models.length>=3);
});
test('missing cumulative baseline does not turn a fork history into fresh input',()=>{
  const a=read(log(meta,tick(1,null,vector(20,2)),tick(2,vector(5000,201),vector(10,1))));
  assert.deepEqual(a.rows.map(x=>x.counts[0]),[20,10]);
});
test('duplicate Codex totals still collapse when metadata for a replay changes',()=>{
  const a=read(log(meta,ctx('A'),tick(1,vector(10,2)),ctx('B'),tick(2,vector(10,2),vector(10,2))));
  assert.equal(a.rows.length,1);
  assert.equal(a.stats.duplicate,1);
});
test('do not silently ignore a mismatched reported total',()=>{
  const a=read(log(meta,tick(1,{...vector(10,1),total_tokens:99},vector(10,1))));
  assert.equal(a.stats.uncertain,1);
});
test('big numeric strings, invalid detail counters and non-usage metadata are rejected',()=>{
  const x=msg(4);
  delete x.message.usage.cache_creation_input_tokens;
  x.message.usage.cache_creation={ephemeral_5m_input_tokens:-100,ephemeral_1h_input_tokens:200};
  const a=read(log(x,std({input:1e20}),std({model:{name:'bad'}})));
  assert.equal(a.stats.invalid,3);
});
test('DST change groups by civil date and keeps two identical local clock readings',()=>{
  const a=read(log(std({id:'e1',timestamp:'2026-11-01T01:30:00-07:00'}),std({id:'e2',timestamp:'2026-11-01T01:30:00-08:00'})));
  assert.deepEqual(L.localize(a.rows,'America/Los_Angeles').map(x=>x.day),['2026-11-01','2026-11-01']);
});
