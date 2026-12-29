'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const main=path.resolve(process.env.LXTF_ADAPTER||path.join(__dirname,'../adapter'),'main.cjs');
const msg=(method,params,id)=>({jsonrpc:'2.0',method,params,id});
const boot=[msg('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'test',version:'1'}},1),
  msg('notifications/initialized',{})];
const call=(args,id=2)=>msg('tools/call',{name:'lxtf_measure',arguments:args},id);
const events=[{type:'request',ms:1},{type:'delta',ms:17,tokens:3},{type:'delta',ms:97,tokens:12},{type:'end',ms:105}];
function run(messages){
  const input=messages.map(m=>typeof m==='string'?m:JSON.stringify(m)).join('\n')+'\n';
  const proc=spawnSync(process.execPath,[main],{input,encoding:'utf8',timeout:12000,maxBuffer:4194304});
  assert.equal(proc.status,0,proc.stderr);
  assert.equal(proc.stderr,'');
  return proc.stdout.trim().split('\n').map(s=>JSON.parse(s));
}
test('stdio initialize, list, ping and direct measurement',()=>{
  const [init,list,ping,out]=run([...boot,msg('tools/list',{},2),msg('ping',{},3),call({events,stallMs:80},'x')]);
  assert.equal(init.result.protocolVersion,'2025-11-25');
  assert.ok(init.result.capabilities.tools);
  const tool=list.result.tools[0];assert.equal(tool.name,'lxtf_measure');
  assert.equal(tool.inputSchema.properties.events.maxItems,4096);
  assert.deepEqual(ping.result,{});assert.equal(out.id,'x');
  const r=out.result.structuredContent;
  assert.equal(r.firstMs,16);assert.equal(r.stallCount,1);
  assert.equal(r.meanRate,112.5);assert.equal(r.tailMs,8);
  assert.equal(out.result.isError,false);
  assert.deepEqual(JSON.parse(out.result.content[0].text),r);
});
test('Chinese text report, no input echo, corrected request after error',()=>{
  const input=[events[0],{type:'delta',ms:45,text:'🐚'},{type:'delta',ms:645,text:'私有输入'},events[3]];
  const [,err,out]=run([...boot,call({language:'zh-CN',events:input}),
    call({language:'zh-CN',events:[...input.slice(0,3),{type:'end',ms:700}]},3)]);
  assert.ok(err.result.isError);assert.match(err.result.content[0].text,/时间/);
  assert.equal(out.result.structuredContent.total,5);
  assert.match(out.result.structuredContent.summary,/字符/);
  assert.doesNotMatch(JSON.stringify([err,out]),/私有输入/);
});
test('bad JSON, protocol state, unknown methods and missing tool',()=>{
  const x=run(['{',[],msg('tools/list',{},0),...boot,msg('unknown',{},2),
    msg('tools/call',{name:'other',arguments:{}},3),msg('notifications/unknown',{}),msg('ping',{},4)]);
  assert.deepEqual(x.map(r=>r.error?.code??r.id),[-32700,-32600,-32002,1,-32601,-32602,4]);
});
test('invalid arguments and limits are recoverable',()=>{
  const [,a,b,c,d,e,f]=run([...boot,call({events,language:'fr'}),call({events,stallMs:0},3),
    call({events:Array(4097).fill(events[0])},4),call({events,path:'x'},5),'x'.repeat(2097153),call({events},6)]);
  for(const m of [a,b,c,d])assert.equal(m.result.isError,true);
  assert.equal(e.error.code,-32600);
  assert.equal(f.result.structuredContent.total,12);
});
