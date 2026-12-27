'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const file = '../adapter/core.cjs';
const { analyze, fixtures } = fs.existsSync(require('node:path').join(__dirname,file)) ? require(file) : {};
const req = 'C> {"jsonrpc":"2.0","id":4,"method":"initialize","params":{"protocolVersion":"2025-11-25","clientInfo":{"name":"X","version":"1"},"capabilities":{}}}';
const res = 'S> {"jsonrpc":"2.0","id":4,"result":{"protocolVersion":"2025-11-25","capabilities":{"tools":{}},"serverInfo":{"name":"Y","version":"1"}}}';
const ready = 'C> {"jsonrpc":"2.0","method":"notifications/initialized"}';
const list = 'C> {"jsonrpc":"2.0","id":"b","method":"tools/list"}';
const tools = 'S> {"jsonrpc":"2.0","id":"b","result":{"tools":[]}}';
const clean = [req,res,ready,list,tools];
const scan = (...lines)=>analyze(lines.join('\r\n')).report;
const first = (code,...lines)=>assert.equal(scan(...lines).first.code,code);
test('analyzer is usable offline',()=>assert.equal(typeof analyze,'function'));
test('physical line numbers, directions and full exchange',()=>{
  const out=analyze(['',...clean].join('\n'));
  assert.equal(out.report.status,'ok');
  assert.deepEqual(out.events.map(e=>[e.line,e.from]),[[2,'C'],[3,'S'],[4,'C'],[5,'C'],[6,'S']]);
  assert.equal(out.report.first,null);
});
test('same digits do not match across types',()=>{
  const out=scan(req,'',res.replace(':4',':"4"'),ready);
  assert.equal(out.first.code,'id_type');
  assert.equal(out.first.line,3); assert.equal(out.first.related,1);
  assert.ok(out.first.advice && out.first.example);
});
test('wrong value and invalid ID',()=>{
  first('id_value',req,res.replace(':4',':5'));
  first('bad_id',req.replace(':4',':null'));
});
test('stdout noise outranks earlier advisory evidence, stderr stays legal',()=>{
  assert.equal(scan('stderr: warming',...clean).status,'ok');
  const out=scan(req,res.replace('2025-11-25','2025-06-18'),'stdout: hello',ready);
  assert.equal(out.first.line,3);assert.equal(out.first.code,'stdout');
  assert.equal(out.findings[0].level,'warning');
});
test('alternate supported version, unknown revision and bad format',()=>{
  assert.equal(scan(req,res.replace('2025-11-25','2025-06-18'),ready).status,'warning');
  first('unsupported',req,res.replace('2025-11-25','2099-12-31'),ready);
  first('version',req.replace('2025-11-25','oops'));
});
test('insufficient capture is not evidence of a host crash',()=>{
  assert.equal(scan(req).status,'incomplete');first('missing_reply',req);
  first('missing_ready',req,res);first('missing_list',req,res,ready,list);
  first('direction','log line'); assert.equal(scan(req,res,ready).status,'ok');
});
test('duplicates, wrong direction, missing boundary and premature use',()=>{
  first('duplicate_init',req,req);first('duplicate_reply',req,res,res);
  first('duplicate_ready',req,res,ready,ready);
  first('side',req.replace('C>','S>'));first('early_ready',req,ready);
  first('early_call',req,list);first('early_call',req,res,list);
  first('reused',req,res,ready,list.replace('"b"','4'));
});
test('tools are optional but using undeclared capabilities fails',()=>{
  const alt=res.replace('"tools":{}','');
  assert.equal(scan(req,alt,ready).status,'ok');
  first('no_tools',req,alt,ready,list);
  first('capabilities',req,res.replace('"tools":{}','"tools":false'));
  first('list_result',req,res,ready,list,tools.replace('[]','{}'));
});
test('correlates concurrent pings in both directions',()=>{
  const ping='S> {"jsonrpc":"2.0","id":4,"method":"ping"}';
  const pong='C> {"jsonrpc":"2.0","id":4,"result":{}}';
  assert.equal(scan(req,ping,pong,res,ready).status,'ok');
  assert.equal(scan(req,ping.replace('S>','C>').replace(':4',':5'),pong.replace('C>','S>').replace(':4',':5'),res,ready).status,'ok');
});
test('does not expose unknown content in diagnostics or event metadata',()=>{
  const input=[req.replace('"X"','"DO-NOT-ECHO"'),'S> DO-NOT-ECHO',
    'S> {"jsonrpc":"2.0","id":4,"error":{"code":-32001,"message":"DO-NOT-ECHO"}}',
    'C> {"jsonrpc":"2.0","method":"DO-NOT-ECHO"}'].join('\n');
  const out=analyze(input,'zh-CN');
  assert.match(out.report.first.title,/[\u4e00-\u9fff]/);
  assert.doesNotMatch(JSON.stringify(out),/DO-NOT-ECHO/);
  assert.ok(out.report.findings.some(i=>i.code==='rejected'));
});
test('malformed protocol objects and one-line frames',()=>{
  first('rpc','C> []');first('rpc',req.replace('2.0','1.0'));
  first('json','S> {"jsonrpc":');
  first('notification',req,res,ready.replace('"method"','"id":42,"method"'));
  first('info',req,res.replace('serverInfo','other'));
  first('rpc',req,res.replace('"result"', '"error":{},"result"'));
});
test('limits reject rather than truncate',()=>{
  for(const text of [null,{},'','  \n','x\n'.repeat(501),'a'.repeat(65537),('你'.repeat(18000)+'\n').repeat(6)]) assert.throws(()=>analyze(text),RangeError);
});
test('editable fixtures include pass and failure',()=>{
  assert.equal(analyze(fixtures.good).report.status,'ok');
  assert.equal(analyze(fixtures.bad).report.first.code,'id_type');
});
test('a response before its request is out of order, a clipped tail remains uncertain',()=>{
  first('order',res,req,ready);
  first('order',ready,req,res);
  first('order',list,req,res,ready);
  assert.equal(scan(res).status,'incomplete');
});
test('a later tool execution failure does not invalidate a completed startup',()=>{
  const call='C> {"jsonrpc":"2.0","id":12,"method":"tools/call","params":{"name":"private"}}';
  const err='S> {"jsonrpc":"2.0","id":12,"error":{"code":-32001,"message":"private"}}';
  assert.equal(scan(...clean,call,err).status,'ok');
});
test('report includes allowlisted typed steps without peer names or arbitrary IDs',()=>{
  const r=scan(...clean.map(s=>s.replace('"b"','"hidden-token"').replace('"Y"','"peer-data"')));
  assert.equal(r.steps.length,5);
  assert.deepEqual(r.steps.map(x=>x.kind),['init','initReply','ready','list','listReply']);
  assert.equal(r.steps[4].related,4);
  assert.doesNotMatch(JSON.stringify(r),/hidden-token|peer-data/);
});
test('rejects shapes of known capability fields while leaving extensions alone',()=>{
  first('capabilities',req.replace('"capabilities":{}','"capabilities":{"roots":true}'));
  first('capabilities',req,res.replace('"tools":{}','"tools":{},"resources":{"subscribe":42}'));
  assert.equal(scan(req,res.replace('"tools":{}','"tools":{},"vendor":true'),ready).status,'ok');
});
test('mismatches in two outstanding requests are not assigned to a random one',()=>{
  const both=scan(req,'C> {"jsonrpc":"2.0","id":9,"method":"ping"}',res.replace(':4',':5'));
  assert.equal(both.first.code,'id_value');
  assert.equal(both.first.related,undefined);
});
