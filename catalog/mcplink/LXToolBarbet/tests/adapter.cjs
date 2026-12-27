'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawnSync,spawn}=require('node:child_process');
const {createInterface}=require('node:readline');
const file=require.resolve('../adapter/main.cjs');
const invoke=(input,...args)=>spawnSync(process.execPath,[file,...args],{input,encoding:'utf8',timeout:12000});
const payload={docstring:':param term: 观测对象\n:param n: Count',tool:{
  name:'stars',inputSchema:{type:'object',required:['term'],properties:{term:{type:'string'},limit:{type:'integer'}}}}};
const edit={...payload,accept:[{target:'limit',line:2}]};
const msg=(id,method,params)=>JSON.stringify({jsonrpc:'2.0',id,method,params});
const init=msg(0,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'example',version:'1'}});
const ready=msg(undefined,'notifications/initialized');
const call=(id,args)=>msg(id,'tools/call',{name:'align_descriptions',arguments:args});
test('CLI preview and explicit patch preserve other properties',()=>{
  const preview=invoke(JSON.stringify(payload),'--cli');
  assert.equal(preview.status,0);
  assert.equal(JSON.parse(preview.stdout).tool,undefined);
  const result=JSON.parse(invoke(JSON.stringify(edit,null,2),'--cli','--lang','zh-CN').stdout);
  assert.deepEqual(result.tool.inputSchema.properties,{term:{type:'string'},limit:{type:'integer',description:'Count'}});
  assert.equal(result.entries[0].text,'观测对象');
});
test('bilingual help, invalid language fallback, private errors on stderr only',()=>{
  assert.match(invoke('','--help').stdout,/stdin/);
  assert.match(invoke('','--lang','zh-CN','--help').stdout,/输入/);
  assert.match(invoke('','--lang','xx','--help').stdout,/stdin/);
  const bad=invoke('private content','--lang','zh-CN','--cli');
  assert.equal(bad.status,1);
  assert.equal(bad.stdout,'');
  assert.match(bad.stderr,/检查/);
  assert.doesNotMatch(bad.stderr,/private/);
  assert.notEqual(invoke('','--file','data').status,0);
});
for (const locale of ['en','zh-CN']) test('live stdio negotiation, discovery, error and recovery '+locale,{timeout:20000},async t=>{
  const child=spawn(process.execPath,[file,'--lang',locale]);
  t.after(()=>{if (child.exitCode===null) child.kill()});
  const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]();
  let err='';child.stderr.on('data',chunk=>err+=chunk);
  const send=async (text,id)=>{
    child.stdin.write(text+'\r\n');
    const {value}=await lines.next();
    const r=JSON.parse(value);
    assert.equal(r.jsonrpc,'2.0');assert.equal(r.id,id);
    return r;
  };
  assert.ok((await send(msg(8,'tools/list'),8)).error);
  assert.equal((await send(init,0)).result.protocolVersion,'2025-11-25');
  child.stdin.write(ready+'\n');
  assert.deepEqual((await send(msg('a','ping'),'a')).result,{});
  const tool=(await send(msg(2,'tools/list'),2)).result.tools[0];
  assert.match(tool.description,locale==='en'?/description/:/说明/);
  assert.deepEqual(tool.inputSchema.required,['docstring','tool']);
  assert.equal((await send(call(3,{}),3)).result.isError,true);
  assert.equal((await send(msg(4,'tools/call',{name:'invalid'}),4)).error.code,-32602);
  assert.equal((await send('bad',null)).error.code,-32700);
  const preview=(await send(call(5,payload),5)).result;
  assert.equal(preview.structuredContent.entries[0].text,'观测对象');
  assert.equal(preview.structuredContent.tool,undefined);
  const result=(await send(call(6,edit),6)).result;
  assert.equal(result.isError,false);
  assert.equal(result.structuredContent.tool.inputSchema.properties.limit.description,'Count');
  assert.deepEqual(result.structuredContent,JSON.parse(result.content[0].text));
  child.stdin.end();
  assert.ok((await lines.next()).done);
  assert.equal(err,'');
});
test('size limit, invalid id, version negotiation and split frames recover',()=>{
  const batch=[init.replace('2025-11-25','future'),ready,'a'.repeat(1048578),msg({},'ping'),
    msg(3,'unknown'),msg(undefined,'notifications/cancelled'),msg(4,'ping')].join('\n')+'\n';
  const p=invoke(batch);
  assert.equal(p.status,0);
  const out=p.stdout.trim().split('\n').map(x=>JSON.parse(x));
  assert.equal(out.length,5);
  assert.equal(out[0].result.protocolVersion,'2025-11-25');
  assert.ok(out[1].error);
  assert.equal(out[2].error.code,-32600);
  assert.equal(out[3].error.code,-32601);
  assert.deepEqual(out[4].result,{});
});
