'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {spawnSync,spawn} = require('node:child_process');
const main=require('node:path').join(__dirname,'../adapter/main.cjs');
const version='2025-11-25';
const rpc=(id,method,params)=>({jsonrpc:'2.0',id,method,params});
const init=(v=version)=>rpc(1,'initialize',{protocolVersion:v,capabilities:{},clientInfo:{name:'local-test',version:'1'}});
const ready=rpc(undefined,'notifications/initialized');
const call=(args,id=3)=>rpc(id,'tools/call',{name:'mask_prompt',arguments:args});
function run(input,...args) {
  const r=spawnSync(process.execPath,[main,...args],{input,encoding:'utf8',timeout:6000});
  assert.ifError(r.error);
  return r;
}
function request(lines,...flags) {
  const r=run(lines.map(x=>typeof x==='string'?x:JSON.stringify(x)).join('\r\n')+'\n',...flags);
  assert.equal(r.stderr,'');
  assert.equal(r.status,0);
  return r.stdout.trim().split('\n').map(x=>JSON.parse(x));
}
test('real handshake, discovery, ping and mask with counts only',()=>{
  const [hello,list,pong,reply]=request([init(),ready,rpc(2,'tools/list'),rpc('p','ping'),
    call({text:'Bo Bo, bo@example.test, /home/bo/x',terms:['Bo']})]);
  assert.equal(hello.result.protocolVersion,version);
  assert.deepEqual(hello.result.capabilities,{tools:{}});
  const t=list.result.tools[0];
  assert.equal(t.name,'mask_prompt');
  assert.match(t.description,/local/);
  assert.equal(t.inputSchema.additionalProperties,false);
  assert.equal(t.inputSchema.properties.text.maxLength,50000);
  assert.deepEqual(pong,rpcResult('p',{}));
  const result={text:'[NAME_01] [NAME_01], [EMAIL_01], [HOME_01]/x',counts:{name:2,email:1,phone:0,home:1}};
  assert.deepEqual(reply.result.structuredContent,result);
  assert.deepEqual(JSON.parse(reply.result.content[0].text),result);
  assert.doesNotMatch(JSON.stringify(reply),/Bo|bo@|home\/bo/);
});
function rpcResult(id,result){return {jsonrpc:'2.0',id,result};}
test('negotiation fallback and localized tool errors, no invalid payload echoes',()=>{
  const secret='dummy-text';
  const a=request([init('other'),ready,rpc(2,'tools/list'),call({text:secret,terms:'bad'}),
    call({text:secret,write:true}),call({text:'给小河打电话 13800138000',terms:['小河']})],'--lang','zh-CN');
  assert.equal(a[0].result.protocolVersion,version);
  assert.match(a[1].result.tools[0].description,/本机/);
  assert.equal(a[2].result.isError,true);
  assert.match(a[2].result.content[0].text,/词/);
  assert.equal(a[3].result.isError,true);
  assert.doesNotMatch(JSON.stringify(a),/dummy-text/);
  assert.equal(a[4].result.structuredContent.text,'给[NAME_01]打电话 [PHONE_01]');
});
test('invalid frames, excessive size, notifications, wrong calls and recovery',()=>{
  const a=request(['{','[]',rpc(9,'tools/list'),init(),ready,'x'.repeat(524289),
    rpc(7,'unknown'),rpc(8,'tools/call',{name:'unknown'}),rpc(undefined,'ignored'),call({text:'abc'})]);
  assert.deepEqual(a.map(x=>x.error?.code),[-32700,-32600,-32002,undefined,-32600,-32601,-32602,undefined]);
  assert.equal(a.at(-1).result.structuredContent.text,'abc');
});
test('CLI stdin JSON and plain text, bilingual help, nonzero errors',()=>{
  assert.equal(run('a@example.test','mask').stdout.trim(),'[EMAIL_01]');
  assert.match(run('','--help').stdout,/stdin/);
  assert.match(run('','--lang','zh-CN','--help').stdout,/输入/);
  assert.match(run('','--lang','invalid','--help').stdout,/stdin/);
  assert.equal(JSON.parse(run('{"text":"桥","terms":["桥"]}','mask','--json').stdout).text,'[NAME_01]');
  for(const r of [run('','mask'),run('{bad','mask','--json'),run('x'.repeat(524289),'mask'),run('','--file','private')]){
    assert.notEqual(r.status,0); assert.equal(r.stdout,''); assert.doesNotMatch(r.stderr,/private|bad|at /);
  }
});
test('process replies before EOF, split UTF-8 across chunks', {timeout:8000},async()=>{
  const p=spawn(process.execPath,[main]);
  const lines=require('node:readline').createInterface({input:p.stdout})[Symbol.asyncIterator]();
  try {
    p.stdin.write(JSON.stringify(init())+'\n');
    assert.equal(JSON.parse((await lines.next()).value).id,1);
    const b=Buffer.from(JSON.stringify(ready)+'\n'+JSON.stringify(call({text:'雪与雨'}))+'\n');
    const n=b.indexOf('雪')+1;
    p.stdin.write(b.subarray(0,n));
    p.stdin.write(b.subarray(n));
    assert.equal(JSON.parse((await lines.next()).value).result.structuredContent.text,'雪与雨');
  } finally {p.stdin.end();}
});
