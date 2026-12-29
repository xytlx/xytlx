'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const server=path.resolve(process.argv[2] || path.join(__dirname,'../adapter'),'main.cjs');
const rpc=(id,method,params={})=>({jsonrpc:'2.0',id,method,params});
const init=rpc(0,'initialize',{protocolVersion:'2025-11-25',capabilities:{},
  clientInfo:{name:'local-test',version:'1'}});
const ready={jsonrpc:'2.0', method:'notifications/initialized'};
const tool=(id,name,args)=>rpc(id,'tools/call',{name:'lxcaladium_'+name,arguments:args});
function run(messages,flags=[]) {
  const input=[init,ready,...messages].map(m=>typeof m==='string'?m:JSON.stringify(m)).join('\n')+'\n';
  const p=spawnSync(process.execPath,[server,...flags],{input,encoding:'utf8',timeout:20000,maxBuffer:16000000});
  assert.equal(p.status,0,p.stderr);
  assert.equal(p.stderr,'');
  return p.stdout.trim().split('\n').map(x=>JSON.parse(x));
}
test('real stdio handshake and both tools, with Chinese input and JSON mapping',()=>{
  const markdown='港[^m] [^城] `[^x]`\n[^城]: 雨\n[^m]: 雨\n';
  const [hello,list,scan,edit,pong]=run([rpc(1,'tools/list'),tool(2,'analyze',{markdown}),
    tool('rev','apply',{markdown,merge:['L2'],renumber:true,language:'zh-CN'}),rpc(4,'ping')]);
  assert.equal(hello.result.protocolVersion,'2025-11-25');
  assert.deepEqual(list.result.tools.map(x=>x.name),['lxcaladium_analyze','lxcaladium_apply']);
  assert.equal(list.result.tools[1].inputSchema.additionalProperties,false);
  assert.equal(scan.result.structuredContent.groups[0].body,'雨');
  assert.equal(edit.id,'rev');
  assert.equal(edit.result.isError,false);
  const data=JSON.parse(edit.result.content[0].text);
  assert.equal(data.markdown,'港[^1] [^1] `[^x]`\n[^1]: 雨\n');
  assert.equal(data.mapping.length,2);
  assert.match(data.summary,/1/);
  assert.match(data.summary,/[一-龥]/);
  assert.deepEqual(pong.result,{});
});
test('protocol errors, invalid arguments, limits, recovery, no content echo',()=>{
  const result=run(['{','[]',rpc(1,'unknown'),rpc(2,'tools/call',{name:'unknown'}),
    tool(3,'apply',{markdown:'private data',merge:['L99']}),
    tool(4,'analyze',{markdown:'x'.repeat(1000001),language:'zh-CN'}),
    tool(5,'apply',{markdown:'a',renumber:1}),tool(6,'analyze',{path:'private data'}),
    'x'.repeat(6400000),tool(7,'analyze',{markdown:'a[^missing]'})]).slice(1);
  assert.deepEqual(result.slice(0,4).map(r=>r.error.code),[-32700,-32600,-32601,-32602]);
  for (const r of result.slice(4,8)) assert.equal(r.result.isError,true);
  assert.match(result[5].result.content[0].text,/[一-龥]/);
  assert.equal(result[8].error.code,-32700);
  assert.equal(result[9].result.structuredContent.issues[0].kind,'missing');
  assert.ok(!JSON.stringify(result).includes('private data'));
});
test('CLI language and no-op apply, explicit English override',()=>{
  const r=run([rpc(1,'tools/list'),tool(2,'apply',{markdown:'a[^x] [^y]\n[^x]: p\n[^y]: p',language:'en'})],
    ['--language','zh-CN']);
  assert.match(r[1].result.tools[0].description,/[一-龥]/);
  assert.equal(r[2].result.structuredContent.removed,0);
  assert.match(r[2].result.structuredContent.summary,/definitions/);
});
