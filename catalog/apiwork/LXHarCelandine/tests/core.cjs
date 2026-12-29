'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const core = '../adapter/core.cjs';
const sample = {method:'POST',url:'https://test:SECRET@api.example/v1?a=SECRET&a=SE%43RET#SECRET',
  startedDateTime:'2024-02-29T15:30:00.125+08:00',durationMs:150,httpVersion:'HTTP/2',
  headers:{Authorization:'SECRET','X-Custom':'SECRET'},body:'SECRET',
  response:{status:201,headers:[{name:'Set-Cookie',value:'SECRET'},{name:'Set-Cookie',value:'SECRET'}],body:'SECRET'}};
function run(records,opts){
  assert.ok(fs.existsSync(require('node:path').resolve(__dirname,core)), 'Provide the shared converter');
  return require(core).convert(typeof records==='string'?records:JSON.stringify(records),opts);
}
test('HAR envelope, repeated fields, no sensitive values even in diagnostics',()=>{
  const output=run([sample]);
  assert.ok(!JSON.stringify(output).includes('SECRET'));
  const {har:{log},report}=output;
  assert.equal(log.version,'1.2');
  const [e]=log.entries;
  assert.equal(e.request.httpVersion,'HTTP/2');
  assert.equal(e.startedDateTime,sample.startedDateTime);
  assert.equal(e.time,150);
  assert.equal(e.timings.wait,150);
  assert.equal(e._timingSource,'total');
  assert.deepEqual(new URL(e.request.url).searchParams.getAll('a'),['[redacted]','[redacted]']);
  assert.equal(e.request.queryString.length,2);
  assert.equal(e.response.headers.length,2);
  assert.equal(e.response.status,201);
  assert.equal(e.response.content.text,undefined);
  assert.equal(e.request.postData,undefined);
  assert.deepEqual(report.rows[0].removed,{headers:4,query:2,bodies:2,credentials:1,fragment:1});
  assert.equal(report.rows[0].timing,'total');
});
test('only explicit opt-in permits body text',()=>{
  const e=run(sample,{includeBodies:true}).har.log.entries[0];
  assert.equal(e.request.postData.text,'SECRET');
  assert.equal(e.response.content.text,'SECRET');
  assert.equal(e.request.bodySize,-1);
  assert.ok(!e.request.url.includes('SECRET'));
  assert.ok(!JSON.stringify(run(sample,{includeBodies:'false'})).includes('SECRET'));
});
test('physical JSONL lines, recover after syntax error, no fabricated timestamps',()=>{
  const line=JSON.stringify(sample);
  const r=run('\uFEFF'+line+'\r\n\n{SECRET\n'+JSON.stringify({...sample,startedDateTime:undefined})+'\n'+line);
  assert.equal(r.har.log.entries.length,2);
  assert.deepEqual(r.report.rows.map(x=>x.index),[1,3,4,5]);
  assert.deepEqual(r.report.rows[2].errors,['start']);
  assert.equal(r.report.skipped,2);
  assert.ok(!JSON.stringify(r).includes('SECRET'));
});
test('bad dates, wrong types, malicious schemes and malformed headers are skipped',()=>{
  const invalid=[{startedDateTime:'2025-02-29T00:00:00Z'},{startedDateTime:'2024-04-01T00:00:00'},
    {durationMs:-1},{durationMs:null},{durationMs:'0'},{url:'javascript:alert(1)'},{method:'BAD VERB'},
    {headers:{Bad:'x\r\nz'}},{headers:[null]},{response:{status:'201'}},{response:{status:600}},
    {body:{}},{timings:{send:1,wait:2}},{timings:{send:1,wait:1,receive:1}}];
  const out=run(invalid.map(fields=>({...sample,...fields})).concat(null));
  assert.equal(out.har.log.entries.length,0);
  assert.equal(out.report.skipped,invalid.length+1);
  assert.ok(out.report.rows.every(x=>x.errors.length));
});
test('measured phases and TLS subset, or exact zero duration',()=>{
  const timings={send:1,wait:43.5,receive:5.5,dns:5,connect:20,ssl:10};
  const {har,report}=run([{...sample,timings,durationMs:undefined},{...sample,durationMs:0},
    {...sample,timings:{...timings,ssl:60},durationMs:undefined}]);
  assert.equal(har.log.entries[0].time,75);
  assert.equal(har.log.entries[0].timings.ssl,10);
  assert.equal(har.log.entries[1].time,0);
  assert.equal(report.skipped,1);
});
test('empty and oversized data fail closed, report localized and indexed',()=>{
  for(const text of ['','[]',' '.repeat(2097153),JSON.stringify(Array(2001).fill(null))])
    assert.throws(()=>run(text));
  const zh=run([{}],{language:'zh-CN'}).report;
  assert.match(zh.rows[0].messages[0],/[\u4e00-\u9fff]/);
  assert.ok(zh.rows[0].errors.length>=4);
  assert.equal(run([sample],{language:'xx'}).report.language,'en');
});
test('never salvage nested records from a truncated JSON array',()=>{
  const r=run('[\n'+JSON.stringify(sample)+'\n');
  assert.equal(r.har.log.entries.length,0);
  assert.equal(r.report.skipped,1);
  assert.deepEqual(r.report.rows[0].errors,['json']);
});
test('aggregate-only records cannot leak a bare URL token and do not invent a version',()=>{
  const r=run({...sample,url:'https://shop.example/p?SECRET&k=SECRET#SECRET',httpVersion:undefined});
  assert.equal(r.har.log.entries[0].request.httpVersion,'');
  assert.equal(r.report.rows[0].removed.query,2);
  assert.ok(!JSON.stringify(r).includes('SECRET'));
});
