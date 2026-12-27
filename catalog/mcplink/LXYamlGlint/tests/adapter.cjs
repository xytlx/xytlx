'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawn,spawnSync}=require('node:child_process');
const {join}=require('node:path');
const main=join(process.env.GLINT_ADAPTER || join(__dirname,'..','adapter'),'main.cjs');
const request=(id,method,params)=>({jsonrpc:'2.0',...(id===undefined?{}:{id}),method,params});
const init=request(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'fixture',version:'1'}});
const ready=request(undefined,'notifications/initialized');
const call=(id,text,from='yaml',extra={})=>request(id,'tools/call',{name:'convert_config',arguments:{from,text,...extra}});
function invoke(args,input){
  return spawnSync(process.execPath,[main,...args],{input,encoding:'utf8',timeout:10000,maxBuffer:8*1024*1024});
}
function rpc(frames,args=[]){
  const r=invoke(args,frames.map(x=>typeof x==='string'?x:JSON.stringify(x)).join('\r\n')+'\r\n');
  assert.equal(r.status,0,r.stderr);
  assert.equal(r.stderr,'');
  return r.stdout.trimEnd().split('\n').map(l=>JSON.parse(l));
}
test('live stdio handshake, fragmented UTF-8 and discovery before EOF',async t=>{
 const child=spawn(process.execPath,[main],{stdio:'pipe'});
 t.after(()=>child.kill());
 const lines=require('node:readline').createInterface({input:child.stdout})[Symbol.asyncIterator]();
 const read=async()=>{
   const line=await lines.next();
   assert.ok(!line.done,'service must reply over stdio');
   return JSON.parse(line.value);
 };
 child.stdin.write(JSON.stringify(init)+'\n');
 const hello=await read();
 assert.equal(hello.result.protocolVersion,'2025-11-25');
 assert.deepEqual(hello.result.capabilities.tools,{});
 child.stdin.write(JSON.stringify(ready)+'\n'+JSON.stringify(request(2,'tools/list'))+'\n');
 const tool=(await read()).result.tools[0];
 assert.equal(tool.name,'convert_config');
 assert.deepEqual(tool.inputSchema.required.sort(),['from','text']);
 const line=Buffer.from(JSON.stringify(call('ok','id: "007"\nname: 云\nflag: true # note'))+'\n');
 const cut=line.indexOf('云')+1;
 child.stdin.write(line.subarray(0,cut));
 child.stdin.write(line.subarray(cut));
 const r=await read();
 assert.equal(r.id,'ok');
 const data=r.result.structuredContent;
 assert.deepEqual(JSON.parse(data.output),{id:'007',name:'云',flag:true});
 assert.equal(data.verified,true);
 assert.equal(data.types.find(t=>t.path==='$.flag').type,'boolean');
 assert.ok(data.warnings.some(w=>w.code==='comment'&&w.message));
 assert.deepEqual(JSON.parse(r.result.content[0].text),data);
 child.stdin.end();
});
test('version fallback, ping, bad messages, limits and subsequent reverse conversion',()=>{
 const frames=rpc([request(0,'ping'),request(9,'tools/list'),'{',[],{...init,params:{...init.params,protocolVersion:'future'}},ready,
   request(2,'nope'),request(3,'tools/call',{name:'other'}),call(4,1),call(5,'foo','toml'),call(6,'a: 1','yaml',{path:'config.yml'}),
   call(7,'a: 1\na: 2'),call(8,'a'.repeat(65537)), 'x'.repeat(530000),call(10,'{"enabled":"false"}','json'),request(11,'ping')]);
 assert.equal(frames.length,15);
 assert.deepEqual(frames[0].result,{});
 assert.ok(frames[1].error);
 assert.equal(frames[2].error.code,-32700);
 assert.equal(frames[3].error.code,-32600);
 assert.equal(frames[4].result.protocolVersion,'2025-11-25');
 assert.equal(frames[5].error.code,-32601);
 for(const r of frames.slice(6,10))assert.equal(r.error.code,-32602);
 const bad=frames[10].result;
 assert.equal(bad.isError,true);
 const err=JSON.parse(bad.content[0].text).error;
 assert.deepEqual([err.code,err.line,err.column],['duplicate',2,1]);
 assert.ok(frames[11].error||frames[11].result.isError);
 assert.ok(frames[12].error);
 assert.match(frames[13].result.structuredContent.output,/enabled: "false"/);
 assert.deepEqual(frames[14].result,{});
});
test('Chinese diagnostics, English fallback and CLI stdin conversion',()=>{
 const zh=rpc([init,ready,request(2,'tools/list'),call(3,'mode: on')],['--lang','zh-CN']);
 assert.match(zh[1].result.tools[0].description,/转换/);
 assert.match(zh[2].result.content[0].text,/歧义/);
 for(const [lang,re] of [['en',/Usage/],['zh-CN',/用法/],['fr',/Usage/]])assert.match(invoke(['--lang',lang,'--help'],'').stdout,re);
 const c=invoke(['--from','yaml'],'tools:\n  - name: glint');
 assert.equal(c.status,0);
 assert.deepEqual(JSON.parse(JSON.parse(c.stdout).output),{tools:[{name:'glint'}]});
 const err=invoke(['--from','json','--lang','zh-CN'],'{"key":1,"key":2}');
 assert.equal(err.status,1);
 assert.match(err.stderr,/重复/);
 assert.equal(err.stdout,'');
 assert.equal(invoke(['--path','config.yml'],'').status,2);
 assert.equal(invoke(['--from','yaml'],Buffer.from([255])).status,1);
});
