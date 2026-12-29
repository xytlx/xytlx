'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {createInterface}=require('node:readline');
const path=require('node:path');
const {once}=require('node:events');
const {check}=require('../adapter/core.cjs');
const entry=path.resolve(process.env.LXTT_ADAPTER || path.join(__dirname,'../adapter'),'main.cjs');
const protocolVersion='2025-11-25';
const name='lxtt_check';

async function client(t,lang='en'){
  const proc=spawn(process.execPath,[entry,'--language',lang],{stdio:'pipe'});
  let err='', id=0;
  proc.stderr.on('data',d=>{err+=d});
  const lines=createInterface({input:proc.stdout})[Symbol.asyncIterator]();
  t.after(async()=>{
    if(proc.exitCode===null) {
      const exit=once(proc,'exit');
      proc.stdin.end();
      assert.equal((await exit)[0],0);
    }
    assert.equal(err,'');
  });
  async function raw(message){
    proc.stdin.write(message+'\n');
    const {value,done}=await lines.next();
    assert.ok(!done,'server closed before a reply');
    const response=JSON.parse(value);
    assert.equal(response.jsonrpc,'2.0');
    return response;
  }
  async function rpc(method,params={}){
    const r=await raw(JSON.stringify({jsonrpc:'2.0',id:++id,method,params}));
    assert.equal(r.id,id);
    return r;
  }
  const init=await rpc('initialize',{protocolVersion,capabilities:{},clientInfo:{name:'test',version:'1'}});
  assert.equal(init.result.protocolVersion,protocolVersion);
  assert.ok(init.result.capabilities.tools);
  proc.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n');
  return {rpc,raw,call:async args=>(await rpc('tools/call',{name,arguments:args})).result};
}
test('stdio discovery and real comparisons in two languages',{timeout:12000},async t=>{
  const {rpc,call}=await client(t);
  const tool=(await rpc('tools/list')).result.tools[0];
  assert.equal(tool.name,name);
  assert.deepEqual(tool.inputSchema.required,['template','runtime']);
  assert.equal(tool.inputSchema.properties.compare.properties.filters.items.type,'string');
  assert.equal(tool.inputSchema.additionalProperties,false);
  const input={template:'{% macro f() %}{{x|trim}}{% endmacro %}{{f()}} {{a is not defined}}',runtime:{filters:[]},compare:{tests:['defined']}};
  for(const language of ['en','zh-CN']){
    const result=await call({...input,language});
    assert.equal(result.isError,false);
    assert.deepEqual(result.structuredContent,check(input));
    assert.match(result.content[0].text,language==='en'?/references/:/引用/);
    assert.deepEqual(JSON.parse(result.content[1].text),result.structuredContent);
  }
});
test('protocol and tool errors, stream cap, recovery and no input leaks',{timeout:12000},async t=>{
  const {rpc,raw,call}=await client(t,'zh-CN');
  assert.equal((await raw('oops')).error.code,-32700);
  assert.equal((await raw('[]')).error.code,-32600);
  assert.equal((await raw('x'.repeat(1048577))).error.code,-32600);
  assert.equal((await rpc('unknown')).error.code,-32601);
  assert.equal((await rpc('tools/call',{name:'other'})).error.code,-32602);
  for(const args of [{template:'private input',runtime:{bad:true}},{template:'x'.repeat(100001),runtime:{}},{template:' '},{template:'x',runtime:{filters:[false]}}]){
    const result=await call(args);
    assert.equal(result.isError,true);
    assert.match(result.content[0].text,/[\u4e00-\u9fff]/);
    assert.ok(!JSON.stringify(result).includes('private input'));
  }
  assert.deepEqual((await rpc('ping')).result,{});
  const result=await call({template:'{{ 内容|处理 }}',runtime:{filters:['处理']}});
  assert.equal(result.structuredContent.summary.a.supported,1);
  assert.match(result.content[0].text,/引用/);
});
