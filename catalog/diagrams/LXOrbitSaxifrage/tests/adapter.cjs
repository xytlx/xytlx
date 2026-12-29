'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const {join}=require('node:path');
const file=join(process.env.ORBIT_ADAPTER||join(__dirname,'../adapter'),'main.cjs');
const rpc=(id,method,params={})=>({jsonrpc:'2.0',id,method,params});
const intro=[rpc(0,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'test',version:'1'}}),rpc(undefined,'notifications/initialized')];
const name='orbit_saxifrage_flow';
const call=(args)=>rpc(2,'tools/call',{name,arguments:args});
function session(...messages){
  const input=messages.map(m=>typeof m==='string'?m:JSON.stringify(m)).join('\n')+'\n';
  const p=spawnSync(process.execPath,[file],{input,encoding:'utf8',timeout:60000,maxBuffer:8000000});
  assert.equal(p.status,0,p.stderr);
  assert.equal(p.stderr,'');
  return p.stdout.trim().split('\n').map(s=>JSON.parse(s));
}
test('stdio handshake, listing, ping, Chinese and English flows',()=>{
  const [init,list,ping,a,b]=session(...intro,rpc('list','tools/list'),rpc(1,'ping'),call({edges:[{source:'Lake',target:'Field',value:3.7}]}),call({text:'甲,乙,8\n乙,甲,4\n甲,甲,2',language:'zh-CN',mode:'feedback'}));
  assert.equal(init.result.protocolVersion,'2025-11-25');
  assert.equal(list.result.tools[0].name,name);
  assert.equal(list.result.tools[0].inputSchema.additionalProperties,false);
  assert.deepEqual(ping.result,{});
  assert.equal(a.result.isError,false);
  assert.equal(JSON.parse(a.result.content[0].text).total,3.7);
  assert.equal(b.result.structuredContent.total,12);
  assert.match(b.result.structuredContent.csv,/净流量/);
  assert.match(b.result.structuredContent.svg,/甲/);
});
test('RPC errors, bounds, unknown fields, oversize line and recovery',()=>{
  const bad=[{}, {text:'A,B,3',edges:[]},{text:'x,y,1',language:'de'},{edges:[{source:'a',target:'b',value:'3'}]},{text:'a,b,2',mode:'bad'},{text:'a,b,2',file:'path'},{text:'a,b,2',minimum:-1},{text:'a,b,2',rotation:999},{text:'a,b,2\n'.repeat(201)}];
  const [init,parse,invalid,method,unknown,limit,zh,...result]=session(...intro,'{',[],rpc(1,'x'),rpc(2,'tools/call',{name:'missing'}),' '.repeat(300000),call({text:'x,y,-3',language:'zh-CN'}),...bad.map(call),call({text:'C,C,12'}));
  assert.equal(parse.error.code,-32700);
  assert.equal(invalid.error.code,-32600);
  assert.equal(method.error.code,-32601);
  assert.equal(unknown.error.code,-32602);
  assert.ok(limit.error);
  assert.match(zh.result.content[0].text,/[一-龥]/);
  assert.ok(result.pop().result.structuredContent.total===12);
  assert.ok(result.every(x=>x.result?.isError||x.error));
});
