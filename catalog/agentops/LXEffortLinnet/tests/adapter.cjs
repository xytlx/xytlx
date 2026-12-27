'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {spawnSync,spawn}=require('node:child_process');
const {join}=require('node:path');
const entry=process.env.LX_TEST_ENTRY||join(__dirname,'../adapter/main.cjs');
const input={models:[{name:'实验机',efforts:['medium'],available:true,cost:2,context:2048,quota:3}],tasks:[{name:'task',tokens:50,complexity:2}]};
const rpc=(id,method,params={})=>JSON.stringify({jsonrpc:'2.0',id,method,params});
const start=rpc(1,'initialize',{protocolVersion:'2025-11-25',clientInfo:{name:'fixture',version:'1'},capabilities:{}});
const ready=rpc(undefined,'notifications/initialized');
const call=(id,args=input)=>rpc(id,'tools/call',{name:'route_tasks',arguments:args});
function cli(args,body=''){
  return spawnSync(process.execPath,[entry,...args],{input:body,encoding:'utf8',timeout:10000,maxBuffer:8*1024*1024});
}
function server(lines,args=[]){
  const r=cli(args,lines.join('\r\n')+'\n');
  assert.equal(r.status,0,'MCP process exited unsuccessfully'); assert.equal(r.stderr,'');
  return r.stdout.trimEnd().split('\n').map(s=>JSON.parse(s));
}
test('stdio advertises input and returns matching structured and text results',()=>{
  const out=server([start,ready,rpc('ping','ping'),rpc(2,'tools/list'),call(3)]);
  assert.deepEqual(out.map(x=>x.id),[1,'ping',2,3]);
  assert.equal(out[0].result.protocolVersion,'2025-11-25');
  const t=out[2].result.tools[0]; assert.equal(t.name,'route_tasks');
  assert.equal(t.inputSchema.properties.tasks.maxItems,100);
  assert.equal(t.inputSchema.additionalProperties,false);
  const result=out[3].result;
  assert.equal(result.isError,false); assert.deepEqual(JSON.parse(result.content[0].text),result.structuredContent);
  assert.equal(result.structuredContent.routes[0].model,'实验机');
  assert.equal(result.structuredContent.routes[0].effort,'medium');
});
test('reject malformed, out of order, oversize and invalid requests then recover',()=>{
  const out=server([call(0),'[]','{',start.replace('2025-11-25','2099-01-01'),ready,'x'.repeat(1048577),
    rpc(2,'other'),rpc(3,'tools/call',{name:'missing'}),call(4,{file:'secret'}),call(5)]);
  assert.equal(out.length,9); assert.ok(out[0].error);
  assert.deepEqual(out.slice(1,3).map(x=>x.error.code),[-32600,-32700]);
  assert.equal(out[3].result.protocolVersion,'2025-11-25');
  assert.deepEqual(out.slice(4,7).map(x=>x.error.code),[-32600,-32601,-32602]);
  assert.equal(out[7].result.isError,true); assert.doesNotMatch(JSON.stringify(out[7]),/secret/);
  assert.equal(out[8].result.isError,false);
});
test('localized MCP and CLI agree on a stopped batch',()=>{
  const tasks=[...input.tasks,{name:'larger',tokens:4096,complexity:4}], batch={...input,tasks};
  const out=server([start,ready,rpc(2,'tools/list'),call(3,batch)],['--lang','zh-CN']);
  assert.match(out[1].result.tools[0].description,/任务/);
  const r=cli(['route','--lang','zh-CN'],JSON.stringify(batch));
  assert.equal(r.status,0); assert.deepEqual(JSON.parse(r.stdout),out[2].result.structuredContent);
  assert.match(JSON.parse(r.stdout).routes[1].reason,/停止/);
});
test('CLI help, invalid arguments and oversize data',()=>{
  assert.match(cli(['--help']).stdout,/route/);
  assert.match(cli(['--lang','zh-CN','--help']).stdout,/用法/);
  for(const [args,body] of [[['route'],'{'],[['route'],' '.repeat(1048577)],[['--path','unknown'],''],[['route'],'{}']]){
    const r=cli(args,body); assert.equal(r.status,2);assert.equal(r.stdout,''); assert.ok(r.stderr);
  }
});
test('responds to split requests before EOF and preserves multibyte input',{timeout:10000},async()=>{
  const child=spawn(process.execPath,[entry],{stdio:'pipe'});
  try{
    const reader=require('node:readline').createInterface({input:child.stdout})[Symbol.asyncIterator]();
    child.stdin.write(start+'\n');
    const init=await reader.next(); assert.equal(init.done,false);assert.equal(JSON.parse(init.value).id,1);
    const b=Buffer.from(ready+'\n'+call('c')+'\n'),i=b.indexOf('实')+1;
    child.stdin.write(b.subarray(0,i));child.stdin.write(b.subarray(i));
    assert.equal(JSON.parse((await reader.next()).value).result.structuredContent.routes[0].model,'实验机');
  }finally{child.stdin.end();}
});
