'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const {join}=require('node:path');
const main=join(process.env.LXQQ_ADAPTER || join(__dirname,'../adapter'),'main.cjs');
const rpc=(id,method,params={})=>({jsonrpc:'2.0',id,method,params});
const init=rpc(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'local',version:'1'}});
const ready=rpc(undefined,'notifications/initialized');
const call=(id,name,args)=>rpc(id,'tools/call',{name,arguments:args});
function run(...requests){
  const input=requests.map(x=>typeof x==='string'?x:JSON.stringify(x)).join('\n')+'\n';
  const p=spawnSync(process.execPath,[main],{input,encoding:'utf8',timeout:90000,maxBuffer:8000000});
  assert.equal(p.status,0,p.stderr); assert.equal(p.stderr,'');
  return p.stdout.trim().split('\n').map(x=>JSON.parse(x));
}
test('real stdio lifecycle, discover, build, language and recovery',()=>{
  const spec={openapi:'3.0.3', paths:{'/birds':{post:{parameters:[{in:'query',required:true,name:'color',schema:{type:'string'},example:'蓝 & green'}]}}}};
  const args={spec,path:'/birds',method:'POST',selections:[{name:'color',source:'example'}]};
  const out=run(init,ready,rpc(2,'tools/list'),call(3,'lxqq_inspect',{spec}),call(4,'lxqq_build',args),
    call(5,'lxqq_build',{...args,language:'zh-CN',selections:[]}),call(6,'lxqq_build',{...args,language:'zh-CN'}),
    call(7,'lxqq_build',{...args,extra:1}),call(8,'bogus',{}),rpc(9,'other'),'{',rpc(10,'ping'));
  assert.equal(out[0].result.protocolVersion,'2025-11-25');
  assert.deepEqual(out[1].result.tools.map(x=>x.name),['lxqq_inspect','lxqq_build']);
  for(const tool of out[1].result.tools)assert.equal(tool.inputSchema.additionalProperties,false);
  assert.equal(out[2].result.structuredContent.operations[0].method,'POST');
  assert.equal(out[3].result.structuredContent.query,'?color=%E8%93%9D%20%26%20green');
  assert.equal(out[4].result.isError,true);assert.match(out[4].result.content[0].text,/必填/);
  assert.deepEqual(out[5].result.structuredContent,out[3].result.structuredContent);
  assert.ok(out[6].result?.isError || out[6].error);
  assert.deepEqual(out.slice(7,10).map(x=>x.error.code),[-32602,-32601,-32700]);
  assert.deepEqual(out[10].result,{});
});
test('oversize frame discarded then normal request',()=>{
  const out=run(init,ready,'x'.repeat(4300000),rpc(2,'ping'));
  assert.ok(out[1].error);assert.deepEqual(out[2].result,{});
});
