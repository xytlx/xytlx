'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {spawnSync,spawn}=require('node:child_process');
const path=require('node:path');
const fs=require('node:fs');
const {createInterface}=require('node:readline');
const main=path.resolve(process.env.ESPALIER_ADAPTER || path.join(__dirname,'../adapter/main.cjs'));
const sample={files:[{file:'.gitignore',text:'cache/\n!cache/index.txt'}],paths:['cache/index.txt','cache/old.txt'],target:'cache/index.txt'};
const req=(id,method,params)=>({jsonrpc:'2.0',id,method,params});
const init=req(0,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'test',version:'1'}});
const ready=req(undefined,'notifications/initialized');
const call=(id,input=sample)=>req(id,'tools/call',{name:'trace_ignore',arguments:input});
function cli(args,input=''){
  assert.ok(fs.existsSync(main),'adapter must ship as a standalone entry');
  return spawnSync(process.execPath,[main,...args],{input,encoding:'utf8',windowsHide:true,timeout:15000});
}
function exchange(messages,...args){
  const r=cli(args,messages.map(m=>typeof m==='string'?m:JSON.stringify(m)).join('\r\n')+'\r\n');
  assert.equal(r.status,0,r.stderr);
  assert.equal(r.stderr,'');
  return r.stdout.trimEnd().split('\n').map(s=>JSON.parse(s));
}
test('CLI help, explicit language, stdin analysis, errors and demonstration',()=>{
  assert.match(cli(['--help']).stdout,/--trace/);
  assert.match(cli(['--lang','zh-CN','--help']).stdout,/规则/);
  assert.match(cli(['--lang','fr','--help']).stdout,/Usage/);
  assert.equal(JSON.parse(cli(['--demo']).stdout).results[0].ignored,true);
  const r=cli(['--trace','--lang','zh-CN'],JSON.stringify(sample));
  assert.match(JSON.parse(r.stdout).results[0].reason,/父目录/);
  assert.notEqual(cli(['--trace'],'{').status,0);
  assert.notEqual(cli(['--run']).status,0);
});
test('actual duplex stdio handshake, fragmented requests, discovery and proposal',{timeout:15000},async t=>{
  assert.ok(fs.existsSync(main),'stdio server required');
  const proc=spawn(process.execPath,[main],{windowsHide:true});
  t.after(()=>{if(proc.exitCode===null)proc.kill();});
  const lines=createInterface({input:proc.stdout})[Symbol.asyncIterator]();
  const read=async()=>JSON.parse((await lines.next()).value);
  const send=m=>proc.stdin.write(JSON.stringify(m)+'\n');
  proc.stdin.write(JSON.stringify(init).slice(0,19));
  proc.stdin.write(JSON.stringify(init).slice(19)+'\n');
  const hello=await read();
  assert.equal(hello.result.protocolVersion,'2025-11-25');
  assert.ok(hello.result.capabilities.tools);
  send(ready);send(req(1,'ping'));send(req('list','tools/list'));
  assert.deepEqual((await read()).result,{});
  const tool=(await read()).result.tools[0];
  assert.equal(tool.name,'trace_ignore');
  assert.deepEqual(tool.inputSchema.required,['files','paths']);
  send(call(3));
  const answer=(await read()).result;
  assert.deepEqual(JSON.parse(answer.content[0].text),answer.structuredContent);
  const out=answer.structuredContent;
  assert.equal(out.results[0].winner.line,1);
  assert.equal(out.results[0].chain[1].skipped,true);
  assert.deepEqual(out.proposal.additions[0].lines,['!/cache/','/cache/*','!/cache/index.txt']);
  assert.equal(out.proposal.changes.length,1);
  proc.stdin.end();
  assert.ok((await lines.next()).done);
});
test('malformed, invalid phase, unknown, unsafe, oversized and valid calls on one stream',()=>{
  const responses=exchange(['{','[]',call(2),init,ready,req(3,'bad-method'),req(4,'tools/call',{name:'wrong'}),
    call(5,{...sample,paths:['../file']}),call(6,{...sample,files:[{file:'.gitignore',text:'[bad'}]}),
    ' '.repeat(280000),call(7,{...sample,edits:[{file:'.gitignore',line:1,text:'cache/*'}]}),req(8,'ping')]);
  assert.equal(responses.length,11);
  assert.deepEqual(responses.slice(0,3).map(x=>x.error.code),[-32700,-32600,-32002]);
  assert.equal(responses[4].error.code,-32601);
  assert.equal(responses[5].error.code,-32602);
  assert.ok(responses[6].result.isError && responses[7].result.isError);
  assert.ok(responses[8].error);
  assert.equal(responses[9].result.structuredContent.changes[0].path,'cache/index.txt');
  assert.equal(responses[10].id,8);
});
test('unsupported version negotiation, notification silence, localized discovery and errors',()=>{
  const rows=exchange([{...init,params:{...init.params,protocolVersion:'other'}},ready,req(undefined,'notifications/cancelled'),
    req(1,'tools/list'),call(2,{files:[],paths:[]}),call(3)],'--lang','zh-CN');
  assert.equal(rows.length,4);
  assert.equal(rows[0].result.protocolVersion,'2025-11-25');
  assert.match(rows[1].result.tools[0].description,/规则/);
  assert.match(rows[2].result.content[0].text,/路径/);
  assert.match(rows[3].result.structuredContent.results[0].reason,/父目录/);
});
