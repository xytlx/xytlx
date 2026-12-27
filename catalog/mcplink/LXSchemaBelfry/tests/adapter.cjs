'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {spawn,spawnSync}=require('node:child_process');
const path=require('node:path');
const main=path.resolve(process.env.ADAPTER_DIR||path.join(__dirname,'../adapter'),'main.cjs');
const payload=(id,method,params={})=>JSON.stringify({jsonrpc:'2.0',id,method,params});
const hello=v=>payload(1,'initialize',{protocolVersion:v,capabilities:{},clientInfo:{name:'test',version:'1'}});
const ready=payload(undefined,'notifications/initialized');
const args={documents:[{name:'a',content:{$ref:'b#part'}},{name:'b',content:{$defs:{x:{$anchor:'part',$ref:'lost'}}}}],target:'a#'};
const call=(id,a)=>payload(id,'tools/call',{name:'trace_schema',arguments:a});
async function session(lines,flags=[]){
  const proc=spawn(process.execPath,[main,...flags],{windowsHide:true,stdio:['pipe','pipe','pipe']});
  let out='',err='';
  proc.stdout.setEncoding('utf8').on('data',x=>out+=x);
  proc.stderr.setEncoding('utf8').on('data',x=>err+=x);
  const done=new Promise((resolve,reject)=>{proc.on('close',resolve);proc.on('error',reject)});
  const bytes=Buffer.from(lines.join('\r\n')+'\n');
  proc.stdin.on('error',()=>{});
  proc.stdin.write(bytes.subarray(0,9));
  proc.stdin.end(bytes.subarray(9));
  assert.equal(await done,0,err.slice(0,120));
  assert.equal(err,'');
  return out.trim().split('\n').map(s=>JSON.parse(s));
}
test('real stdio lifecycle, discovery, parse failure, invalid request and recovery',async()=>{
  const r=await session([payload(0,'tools/list'),hello('2025-11-25'),ready,payload(2,'ping'),payload(3,'tools/list'),
    '{', '[]',call(4,args),call(5,{documents:[{name:'../a',content:{}}]}),payload(6,'unknown'),call(7,args)]);
  assert.equal(r.length,10);
  assert.ok(r[0].error);
  assert.equal(r[1].result.protocolVersion,'2025-11-25');
  assert.deepEqual(r[2].result,{});
  assert.equal(r[3].result.tools[0].name,'trace_schema');
  assert.deepEqual([r[4].error.code,r[5].error.code],[-32700,-32600]);
  assert.equal(r[6].result.structuredContent.links[1].status,'missing');
  assert.ok(r[7].error||r[7].result.isError);
  assert.equal(r[8].error.code,-32601);
  assert.deepEqual(JSON.parse(r[9].result.content[0].text),r[6].result.structuredContent);
});
test('version negotiation, oversized input, no extra arguments, localized tool and help',async()=>{
  const r=await session([hello('other'),ready,'x'.repeat(2200000),call('x',{...args,path:'x'}),call(2,args),payload(3,'tools/list')],['--lang','zh-CN']);
  assert.equal(r[0].result.protocolVersion,'2025-11-25');
  assert.ok(r[1].error&&r[2].error);
  assert.match(r[3].result.structuredContent.tasks[0].action,/\p{Script=Han}/u);
  assert.match(r[4].result.tools[0].description,/\p{Script=Han}/u);
  for(const lang of ['en','zh-CN']){
    const res=spawnSync(process.execPath,[main,'--lang',lang,'--help'],{encoding:'utf8'});
    assert.equal(res.status,0);
    assert.match(res.stdout,/trace_schema/);
  }
});
