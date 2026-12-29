'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {spawn} = require('node:child_process');
const main = path.join(process.env.LXHC_ADAPTER || path.resolve(__dirname,'../adapter'),'main.cjs');
const version='2025-11-25', name='lxharcelandine_convert';
const record={url:'https://shop.example/buy?key=HIDDEN',method:'PATCH',startedDateTime:'2025-10-09T12:00:00Z',
  durationMs:32,response:{status:404,body:'HIDDEN'}};
const req=(id,method,params={})=>({jsonrpc:'2.0',id,method,params});
const init=req(1,'initialize',{protocolVersion:version,clientInfo:{name:'test',version:'1'},capabilities:{}});
const ready={jsonrpc:'2.0',method:'notifications/initialized'};
const call=(id,args)=>req(id,'tools/call',{name,arguments:args});
async function exchange(lines) {
  assert.ok(fs.existsSync(main),'Provide a standalone stdio entry');
  const proc=spawn(process.execPath,[main],{stdio:['pipe','pipe','pipe'],timeout:60000});
  let out='',err='';
  proc.stdout.setEncoding('utf8').on('data',s=>out+=s);
  proc.stderr.setEncoding('utf8').on('data',s=>err+=s);
  const done=new Promise((resolve,reject)=>{proc.on('close',resolve);proc.on('error',reject);});
  proc.stdin.end(lines.map(x=>typeof x==='string'?x:JSON.stringify(x)).join('\r\n')+'\n');
  assert.equal(await done,0);
  assert.equal(err,'');
  assert.ok(!out.includes('HIDDEN'));
  return out.trim().split('\n').map(x=>JSON.parse(x));
}
test('lifecycle, schema, real mixed input and both languages',async()=>{
  const [i,list,en,zh,pong]=await exchange([init,ready,req(2,'tools/list'),
    call(3,{text:JSON.stringify(record)}),call('中',{text:JSON.stringify([record,{}]),language:'zh-CN'}),req(4,'ping')]);
  assert.equal(i.result.protocolVersion,version);
  assert.ok(i.result.capabilities.tools);
  const [tool]=list.result.tools;
  assert.equal(tool.name,name);
  assert.deepEqual(tool.inputSchema.required,['text']);
  assert.equal(tool.inputSchema.additionalProperties,false);
  assert.equal(en.result.structuredContent.har.log.entries[0].response.status,404);
  assert.equal(en.result.structuredContent.report.language,'en');
  assert.deepEqual(JSON.parse(en.result.content[0].text),en.result.structuredContent);
  assert.equal(zh.id,'中');
  assert.equal(zh.result.isError,false);
  assert.equal(zh.result.structuredContent.report.skipped,1);
  assert.match(zh.result.content[0].text,/开始|时间/);
  assert.deepEqual(pong.result,{});
});
test('RPC, empty data, limits and recovery',async()=>{
  const a=await exchange(['{HIDDEN',[],init,ready,req(2,'no_method'),req(3,'tools/call',{name:'other'}),
    call(4,{text:'{}',oops:true}),call(5,{text:'{}',language:'zh-CN'}),call(6,{text:'x'.repeat(2097153)}),
    'x'.repeat(4194305),req(8,'ping')]);
  assert.deepEqual(a.slice(0,2).map(x=>x.error.code),[-32700,-32600]);
  assert.deepEqual(a.slice(3,6).map(x=>x.error.code),[-32601,-32602,-32602]);
  assert.equal(a[6].result.isError,true);
  assert.equal(a[6].result.structuredContent.report.skipped,1);
  assert.equal(a[7].result.isError,true);
  assert.equal(a[8].error.code,-32600);
  assert.deepEqual(a[9].result,{});
});
