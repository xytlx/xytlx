'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {spawnSync,spawn}=require('node:child_process');
const path=require('node:path');
const main=path.resolve(process.argv[1],'..','../adapter/main.cjs');
const t='2026-10-01T03:10:00Z';
const row=(pid,ppid,name)=>({pid,ppid,started:t,name,rss:13,unit:'MiB',project:'ink'});
const input={host:44,session:'ink',tools:['brush'],before:{captured:t,processes:[row(44,0,'host'),row(45,44,'brush')]},
  after:{captured:'2026-10-01T03:12:00Z',processes:[row(45,0,'brush')]}};
const rpc=(id,method,params)=>JSON.stringify({jsonrpc:'2.0',id,method,params});
const init=rpc(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'test',version:'1'}});
const ready=rpc(undefined,'notifications/initialized');
const tool=(id,args)=>rpc(id,'tools/call',{name:'compare_snapshots',arguments:args});
function run(args=[],input=''){
  return spawnSync(process.execPath,[main,...args],{input,encoding:'utf8',timeout:8000,maxBuffer:5000000});
}
for(const lang of ['en','zh-CN']) test('CLI and actual protocol '+lang,()=>{
  const cli=run(['compare','--lang',lang],JSON.stringify(input));
  assert.equal(cli.status,0,cli.stderr);
  const result=JSON.parse(cli.stdout);
  assert.equal(result.summary.candidateBytes,13*1048576);
  assert.equal(/\p{Script=Han}/u.test(result.review[0].check),lang==='zh-CN');
  const lines=[rpc(0,'tools/list'),init,ready,rpc('p','ping'),rpc(2,'tools/list'),'{',tool(3,{...input,command:'do-not-echo'}),
    rpc(4,'tools/call',{name:'bad',arguments:{}}),rpc(5,'unknown'),tool(6,input),rpc(undefined,'notifications/cancelled')];
  const r=run(['--lang',lang],lines.join('\r\n')+'\n');
  assert.equal(r.status,0);assert.equal(r.stderr,'');assert.doesNotMatch(r.stdout,/do-not-echo/);
  const out=r.stdout.trim().split('\n').map(v=>JSON.parse(v));
  assert.equal(out.length,9);assert.ok(out[0].error);
  assert.equal(out[1].result.protocolVersion,'2025-11-25');
  assert.deepEqual(out[2].result,{});
  const spec=out[3].result.tools[0];
  assert.equal(spec.name,'compare_snapshots');
  assert.equal(spec.inputSchema.properties.before.properties.processes.maxItems,1000);
  assert.equal(out[4].error.code,-32700);assert.ok(out[5].result.isError);
  assert.equal(out[6].error.code,-32602);assert.equal(out[7].error.code,-32601);
  assert.deepEqual(out[8].result.structuredContent,result);
});
test('CLI help, example and bounded failure',()=>{
  assert.match(run(['--help','--lang','zh-CN']).stdout,/快照/);
  assert.equal(run(['compare'],run(['example']).stdout).status,0);
  assert.ok(run(['compare'],'{').status);
  assert.ok(run(['compare','../../stuff']).status);
  assert.ok(run(['compare'],'a'.repeat(1048577)).status);
});
test('oversized lines and invalid RPC recover; negotiate supported revision',()=>{
  const lines=[init.replace('2025-11-25','2099-12-12'),ready,'x'.repeat(1048577),'[]','null',
    rpc(false,'ping'),rpc(8,'tools/call',{}),rpc(9,'ping')];
  const r=run([],lines.join('\n')+'\n');
  const out=r.stdout.trim().split('\n').map(v=>JSON.parse(v));
  assert.equal(out[0].result.protocolVersion,'2025-11-25');
  assert.equal(out.length,7);assert.ok(out.slice(1,-1).every(x=>x.error));
  assert.deepEqual(out.at(-1).result,{});
});
test('split frames work before EOF',async()=>{
  const child=spawn(process.execPath,[main],{windowsHide:true});
  const line=require('node:readline').createInterface({input:child.stdout})[Symbol.asyncIterator]();
  const guard=setTimeout(()=>child.stdin.end(),5500);
  try{
    child.stdin.write(init.slice(0,33));child.stdin.write(init.slice(33)+'\n');
    assert.equal(JSON.parse((await line.next()).value).id,1);
    child.stdin.write(ready+'\n'+tool(7,input)+'\n');
    assert.equal(JSON.parse((await line.next()).value).result.structuredContent.summary.candidates,1);
  }finally{clearTimeout(guard);child.stdin.end()}
});
