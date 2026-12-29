'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const main=path.resolve(process.env.LXSV_ADAPTER || path.join(__dirname,'../adapter'),'main.cjs');
function rpc(frames) {
  const res=spawnSync(process.execPath,[main],{input:frames.map(x=>typeof x==='string'?x:JSON.stringify(x)).join('\n')+'\n',encoding:'utf8',timeout:12000,maxBuffer:8000000});
  assert.equal(res.status,0,res.stderr); assert.equal(res.stderr,'');
  return res.stdout.trim().split('\n').map(x=>JSON.parse(x));
}
const req=(id,method,params={})=>({jsonrpc:'2.0',id,method,params});
const init=req(0,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'fixture',version:'1'}});
const ready={jsonrpc:'2.0',method:'notifications/initialized'};
const call=(id,args,name='lxschema_vireo_trace')=>req(id,'tools/call',{name,arguments:args});
const sample={schema:'type Query { a: T } type T { "Legacy" b: ID! @deprecated(reason:"Use c") }',query:'{ card:a { b x } }'};
test('stdio lifecycle, schema, real calls and bilingual reports',()=>{
  const [hello,list,r,m,p]=rpc([init,ready,req('ls','tools/list'),call(2,sample),call(3,{...sample,language:'zh-CN',format:'markdown'}),req(4,'ping')]);
  assert.equal(hello.result.protocolVersion,'2025-11-25');
  assert.ok(hello.result.capabilities.tools);
  const t=list.result.tools[0];assert.equal(t.name,'lxschema_vireo_trace');
  assert.deepEqual(t.inputSchema.required,['schema','query']);
  assert.equal(t.inputSchema.additionalProperties,false);
  assert.equal(r.result.isError,false);
  assert.equal(JSON.parse(r.result.content[0].text).rows[1].type,'ID!');
  assert.equal(r.result.structuredContent.rows[2].status,'missing');
  assert.match(m.result.content[0].text,/弃用/);assert.match(m.result.content[0].text,/card\.b/);
  assert.deepEqual(p.result,{});
});
test('protocol errors, tool failures, frame cap and recovery',()=>{
  const out=rpc([init,ready,'{',req(1,'none'),call(2,{},'other'),call(3,{...sample,language:'zh-CN',query:'{bad'}),call(4,{...sample,query:'x'.repeat(270000)}),call(5,{...sample,extra:1}),' '.repeat(9000000),req(6,'ping')]);
  assert.equal(out[1].error.code,-32700);assert.equal(out[2].error.code,-32601);assert.equal(out[3].error.code,-32602);
  assert.ok(out[4].result.isError);assert.match(out[4].result.content[0].text,/查询/);
  assert.ok(out[5].result.isError);assert.ok(out[6].result.isError);
  assert.ok(out[7].error);assert.equal(out[8].id,6);
});
