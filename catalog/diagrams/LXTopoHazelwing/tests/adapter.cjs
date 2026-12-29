'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const fs=require('node:fs');
const main=path.resolve(process.env.HAZELWING_ADAPTER || path.join(__dirname,'../adapter'),'main.cjs');
const rpc=(id,method,params={})=>({jsonrpc:'2.0',id,method,params});
const init=rpc(0,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'example',version:'1'}});
const name='hazelwing_draw';
const graph={devices:[{id:'采集站',zone:'A',ports:['D1']},{id:'Hub',zone:'B',ports:['P']}],
  links:[{from:{device:'采集站',port:'D1'},to:{device:'Hub',port:'P'},label:'自定义'}]};
const call=(args,id=2)=>rpc(id,'tools/call',{name,arguments:args});
function session(messages){
  assert.ok(fs.existsSync(main),'Missing stdio service');
  const input=[init,{jsonrpc:'2.0',method:'notifications/initialized'},...messages].map(m=>typeof m==='string'?m:JSON.stringify(m)).join('\n')+'\n';
  const p=spawnSync(process.execPath,[main],{input,encoding:'utf8',timeout:8000,maxBuffer:8*1024*1024});
  assert.equal(p.stderr,''); assert.equal(p.status,0);
  const responses=p.stdout.trim().split('\n').map(x=>JSON.parse(x));
  assert.equal(responses.length,messages.length+1);
  return responses;
}
test('initialize, list and draw arbitrary graph via real stdio',()=>{
  const [hello,list,out,zh]=session([rpc(1,'tools/list'),call({graph}),call({graph:{...graph,devices:[]},language:'zh-CN'},3)]);
  assert.equal(hello.result.protocolVersion,'2025-11-25');
  assert.ok(hello.result.capabilities.tools);
  const tool=list.result.tools[0];
  assert.equal(tool.name,name);
  assert.ok(tool.inputSchema.properties.graph.properties.links.items.properties.from.properties.port);
  assert.equal(out.result.isError,false);
  assert.deepEqual(out.result.structuredContent.graph,graph);
  assert.match(out.result.structuredContent.svg,/自定义/);
  assert.deepEqual(JSON.parse(out.result.content[0].text),out.result.structuredContent);
  assert.match(zh.result.structuredContent.warnings[0].message,/未知/);
});
test('RPC and tool errors stay distinct and the next line survives',()=>{
  const r=session(['{','[]',rpc(4,'made/up'),rpc(5,'tools/call',{name:'other',arguments:{}}),
    call({graph:null,language:'zh-CN'}),call({graph,other:1}),call({graph:{devices:[],links:Array(97).fill(graph.links[0])}}),
    'x'.repeat(524289),rpc(6,'ping')]);
  assert.deepEqual(r.slice(1,5).map(x=>x.error.code),[-32700,-32600,-32601,-32602]);
  for (const res of r.slice(5,8)) assert.equal(res.result.isError,true);
  assert.match(r[5].result.content[0].text,/[\u4e00-\u9fff]/);
  assert.equal(r[8].error.code,-32600);
  assert.deepEqual(r[9].result,{});
});
