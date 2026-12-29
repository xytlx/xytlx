'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process'), path=require('node:path');
const main=path.resolve(process.env.LX_TEST_ADAPTER||path.join(__dirname,'../adapter'),'main.cjs');
const msg=(id,method,params={})=>({jsonrpc:'2.0',id,method,params});
const init=msg(1,'initialize',{protocolVersion:'2025-11-25',clientInfo:{name:'fixtures',version:'1'},capabilities:{}});
const ready={jsonrpc:'2.0',method:'notifications/initialized'};
const call=(id,args,name='delta_starling_compare')=>msg(id,'tools/call',{name,arguments:args});
function session(...requests){
  const input=requests.map(x=>typeof x==='string'?x:JSON.stringify(x)).join('\n')+'\n';
  const r=spawnSync(process.execPath,[main],{input,encoding:'utf8',timeout:30000,maxBuffer:8e6});
  assert.equal(r.status,0,r.stderr);assert.equal(r.stderr,'');
  return r.stdout.trim().split('\n').map(x=>JSON.parse(x));
}
test('initialize, list, English JS and Chinese JSON, ping, notifications',()=>{
  const args={before:'const p=2;',after:'const p=99;'};
  const [i,l,j,z,p]=session(init,ready,msg(2,'tools/list'),call(3,args),call(4,{before:'[1]',after:'[2]',syntax:'json',locale:'zh-CN'}),msg(5,'ping'));
  assert.equal(i.result.protocolVersion,'2025-11-25');
  assert.equal(l.result.tools[0].name,'delta_starling_compare'); assert.equal(l.result.tools[0].inputSchema.additionalProperties,false);
  assert.equal(j.result.isError,false);assert.equal(j.result.structuredContent.changes[0].after.text,'99');
  assert.deepEqual(JSON.parse(j.result.content[0].text),require('../adapter/core.cjs').compare(args));
  assert.match(z.result.structuredContent.summary,/[\u4e00-\u9fff]/);assert.deepEqual(p.result,{});
});
test('recover from invalid requests, bad arguments, oversized frames and untrusted text',()=>{
  const result=session('{',msg(0,'tools/list'),init,ready,msg(1,'no'),call(2,{},'unknown'),call(3,{before:2}),call(4,{before:'y'.repeat(32001),after:'',locale:'zh-CN'}),call(5,{before:'',after:'',path:'x'}),'x'.repeat(600000),call(6,{before:'abc',after:'"'}));
  assert.equal(result[0].error.code,-32700); assert.ok(result[1].error);assert.equal(result[3].error.code,-32601);
  assert.equal(result[4].error.code,-32602);
  for(const j of [5,6,7]) assert.equal(result[j].result.isError,true);
  assert.match(result[6].result.content[0].text,/[\u4e00-\u9fff]/);
  assert.ok(result[8].error);assert.equal(result[9].result.structuredContent.mode,'text');
});
