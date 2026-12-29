'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const entry=path.resolve(process.env.ACANTHUS_ADAPTER || path.join(__dirname,'../adapter'),'main.cjs');
const req=(id,method,params)=>({jsonrpc:'2.0',id,method,params});
const init=req(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'check',version:'1'}});
const ready=req(undefined,'notifications/initialized');
const call=(id,args,name='lxpromptacanthus_render')=>req(id,'tools/call',{name,arguments:args});
function talk(...requests){
 const input=requests.map(x=>typeof x==='string'?x:JSON.stringify(x)).join('\n')+'\n';
 const p=spawnSync(process.execPath,[entry],{input,encoding:'utf8',timeout:60000,maxBuffer:8000000});
 a.equal(p.stderr,'');a.equal(p.status,0);
 return p.stdout.trim().split('\n').map(s=>JSON.parse(s));
}
test('lifecycle, schemas, direct inputs and shared engine',()=>{
 const arg={template:'{{topic}} • {{n}}',fields:{n:{type:'number',default:'2'}}};
 const input={...arg,table:'topic,n\nOcean,3\n潮汐,'};
 const r=talk(init,ready,req(2,'tools/list',{}),call(3,arg,'lxpromptacanthus_inspect'),call(4,input),req(5,'ping'));
 a.deepEqual(r.map(x=>x.id),[1,2,3,4,5]);a.equal(r[0].result.protocolVersion,'2025-11-25');
 const tools=r[1].result.tools;a.equal(tools.length,2);
 for(const t of tools){a.match(t.name,/^lxpromptacanthus_[a-z]+$/);a.equal(t.inputSchema.additionalProperties,false);a.ok(t.inputSchema.properties.fields);}
 a.deepEqual(JSON.parse(r[2].result.content[0].text).names,['topic','n']);
 a.equal(r[3].result.isError,false);const data=JSON.parse(r[3].result.content[0].text);
 a.equal(data.results[1].text,'潮汐 • 2');a.deepEqual(data,require('../adapter/core.cjs').render(input));
});
test('tools return actionable localized errors and isolate hostile text',()=>{
 const template='{{who}}';
 const r=talk(init,ready,call(2,{template,rows:[{}],language:'zh-CN'}),call(3,{template,rows:[{who:'<img>{{x}}'}]}),call(4,{template,rows:[{}]}),call(5,{template,rows:Array(501).fill({})}),call(6,{template:'{{a*b}}',rows:[{}]}));
 for(const i of [1,3,4,5])a.equal(r[i].result.isError,true);
 a.match(r[1].result.content[0].text,/必填/);a.match(r[3].result.content[0].text,/required/i);
 a.equal(JSON.parse(r[2].result.content[0].text).results[0].text,'<img>{{x}}');
});
test('protocol errors, bounds and recovery',()=>{
 const r=talk('bad',null,init,ready,call(2,{},'wrong'),req(3,'nope'),call(4,{other:2}), 'x'.repeat(2097153),req(5,'ping'));
 a.deepEqual(r.map(x=>x.error?.code),[-32700,-32600,undefined,-32602,-32601,-32602,-32700,undefined]);
});
test('interactive stdio replies without closing stdin', {timeout:90000},async()=>{
 const child=require('node:child_process').spawn(process.execPath,[entry],{stdio:['pipe','pipe','pipe']});
 const lines=require('node:readline').createInterface({input:child.stdout})[Symbol.asyncIterator]();
 let stderr='';child.stderr.on('data',s=>stderr+=s);
 async function rpc(m){
  const buf=Buffer.from(JSON.stringify(m)+'\n');
  child.stdin.write(buf.subarray(0,buf.length-8));child.stdin.write(buf.subarray(buf.length-8));
  const reply=JSON.parse((await lines.next()).value);
  a.equal(reply.id,m.id);return reply;
 }
 try{
  a.equal((await rpc(req(0,'tools/list'))).error.code,-32002);
  a.equal((await rpc(init)).result.serverInfo.version,'0.1.0');
  child.stdin.write(JSON.stringify(ready)+'\n');
  const r=await rpc(call('ok',{template:'答复 {{问题}}',rows:[{'问题':'首行\n次行'}],language:'zh-CN'}));
  a.equal(JSON.parse(r.result.content[0].text).results[0].text,'答复 首行\n次行');
  a.equal((await rpc(req(9,'ping'))).result.constructor,Object);a.equal(stderr,'');
 }finally{child.stdin.end()}
});
