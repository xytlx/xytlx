'use strict';
const test=require('node:test'), a=require('node:assert/strict');
const path=require('node:path'),{spawnSync}=require('node:child_process');
const entry=process.env.LOBELIA_ADAPTER || path.resolve(__dirname,'../adapter/main.cjs');
const rpc=(id,method,params)=>({jsonrpc:'2.0',id,method,params});
const init=rpc(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'test',version:'1'}});
const ready=rpc(undefined,'notifications/initialized');
const tool=(id,args)=>rpc(id,'tools/call',{name:'lxchatlobelia_export',arguments:args});
function run(...lines){
  const input=lines.map(x=>typeof x==='string'?x:JSON.stringify(x)).join('\n')+'\n';
  const proc=spawnSync(process.execPath,[entry],{input,encoding:'utf8',timeout:60000,maxBuffer:16000000});
  a.equal(proc.status,0,proc.stderr);a.equal(proc.stderr,'');
  return proc.stdout.trim().split('\n').map(s=>JSON.parse(s));
}
test('handshake, discovery and real bilingual conversions through stdio',()=>{
  const args={source:'Owner: OMITTED_MESSAGE_41\nAgent: 你好\n```txt\nHello\n```',format:'html',selected:[2],aliases:{Agent:'声学师'},foldCode:true,lang:'zh-CN'};
  const [i,l,h,m,p]=run(init,ready,rpc('list','tools/list',{}),tool(3,args),tool(4,{...args,lang:'en',format:'markdown'}),rpc(0,'ping'));
  a.equal(i.result.protocolVersion,'2025-11-25');a.ok(i.result.capabilities.tools);
  const spec=l.result.tools[0];a.equal(l.id,'list');a.equal(spec.name,'lxchatlobelia_export');
  a.equal(spec.inputSchema.additionalProperties,false); a.deepEqual(spec.inputSchema.required,['source','format']);
  a.match(h.result.content[0].text,/声学师/);a.match(h.result.content[0].text,/代码/);
  a.doesNotMatch(h.result.content[0].text,/OMITTED_MESSAGE_41/);a.match(m.result.content[0].text,/Code/);
  a.deepEqual(p,{jsonrpc:'2.0',id:0,result:{}});
});
test('bad frames, unknown methods and tools, invalid data and oversize recovery',()=>{
  const results=run(init,ready,'{', '[]',rpc(2,'other'),rpc(3,'tools/call',{name:'no'}),
   tool(4,{source:'[]',lang:'zh-CN',format:'html'}),tool(5,{source:'a'.repeat(2097153),format:'markdown'}),'a'.repeat(4200000),rpc(6,'ping'));
  a.deepEqual(results.slice(1,5).map(r=>r.error.code),[-32700,-32600,-32601,-32602]);
  a.equal(results[5].result.isError,true);a.match(results[5].result.content[0].text,/[\u4e00-\u9fa5]/);
  a.equal(results[6].result.isError,true);a.ok(results[7].error);a.deepEqual(results[8].result,{});
});
