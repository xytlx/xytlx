'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawnSync,spawn}=require('node:child_process');
const {once}=require('node:events');
const {createInterface}=require('node:readline');
const main=process.env.ARBOR_MAIN || require.resolve('../adapter/main.cjs');
const run=(input,...flags)=>spawnSync(process.execPath,[main,...flags],{input,encoding:'utf8',timeout:20000});
const rpc=(id,method,params={})=>({jsonrpc:'2.0',id,method,params});
const init=rpc(0,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'test',version:'1'}});
const ready={jsonrpc:'2.0',method:'notifications/initialized'};
const call=(id,args,name='split_document')=>rpc(id,'tools/call',{name,arguments:args});
const packet=m=>JSON.stringify(m)+'\n';
const batch=(rows,...flags)=>{
  const p=run(rows.map(m=>typeof m==='string'?m+'\n':packet(m)).join(''),...flags);
  assert.equal(p.status,0,p.stderr);
  assert.equal(p.stderr,'');
  assert.ok(p.stdout.endsWith('\n'));
  return p.stdout.trimEnd().split('\n').map(x=>JSON.parse(x));
};

test('stdio answers before EOF, accepts fragmented UTF-8 and multiple messages', {timeout:15000},async t=>{
  const child=spawn(process.execPath,[main]);
  t.after(()=>{if(child.exitCode===null) child.kill()});
  const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]();
  const read=async()=>JSON.parse((await lines.next()).value);
  child.stdin.write(packet(init));
  const hello=await read();
  assert.equal(hello.result.protocolVersion,'2025-11-25');
  assert.ok(hello.result.capabilities.tools);
  child.stdin.write(packet(ready)+packet(rpc('ping','ping'))+packet(rpc(1,'tools/list')));
  assert.deepEqual((await read()).result,{});
  const list=(await read()).result.tools;
  assert.deepEqual(list.map(t=>t.name),['split_document','read_passage']);
  assert.equal(list[0].inputSchema.additionalProperties,false);
  const input={markdown:'# 岸\n潮\n## 风\n轻'};
  const bytes=Buffer.from(packet(call(2,input)));
  const cut=bytes.indexOf('岸')+1;
  child.stdin.write(bytes.subarray(0,cut));
  child.stdin.write(bytes.subarray(cut));
  const full=(await read()).result;
  assert.deepEqual(JSON.parse(full.content[0].text),full.structuredContent);
  assert.deepEqual(full.structuredContent.passages[1].path,['岸','风']);
  assert.equal(full.structuredContent.verified,true);
  child.stdin.write(packet(call(3,{...input,index:1},'read_passage')));
  const one=(await read()).result.structuredContent;
  assert.deepEqual(one.passage,full.structuredContent.passages[1]);
  assert.equal(one.passages,undefined);
  const exited=once(child,'exit');
  child.stdin.end();
  assert.equal((await exited)[0],0);
});
test('negotiation, state, malformed lines and invalid parameters recover',()=>{
  const other=structuredClone(init);
  other.params.protocolVersion='2099-01-01';
  const a=batch(['{','[]',rpc(5,'tools/list'),other,ready,rpc(6,'bad'),
    call(7,{path:'data.md'}),call(8,{markdown:'a',limit:0}),call(9,{markdown:'a',index:1},'read_passage'),
    call(10,{},'bad'),call(11,{markdown:'a',index:0}),rpc(12,'ping'),call(13,{sections:[{title:'O',level:1,text:'yes'}]})]);
  assert.deepEqual(a.map(m=>m.id),[null,null,5,0,6,7,8,9,10,11,12,13]);
  assert.equal(a[0].error.code,-32700);
  assert.equal(a[1].error.code,-32600);
  assert.ok(a[2].error);
  assert.equal(a[3].result.protocolVersion,'2025-11-25');
  assert.equal(a[4].error.code,-32601);
  for(const reply of a.slice(5,10)) assert.ok(reply.error || reply.result.isError);
  assert.deepEqual(a[10].result,{});
  assert.equal(a.at(-1).result.structuredContent.passages[0].text,'yes');
});
test('oversized frame is dropped once, then ping succeeds',()=>{
  const a=batch([init,ready,'x'.repeat(7*1024*1024),rpc(1,'ping')]);
  assert.equal(a.length,3);
  assert.ok(a[1].error);
  assert.deepEqual(a[2].result,{});
});
test('English default, explicit Chinese, JSON command and no positional file reads',()=>{
  assert.match(run('','--help').stdout,/Markdown/);
  assert.match(run('','--lang','zh-CN','--help').stdout,/切分/);
  assert.match(batch([init,ready,rpc(1,'tools/list')],'--lang','zh-CN')[1].result.tools[0].description,/切分/);
  assert.match(run('','--lang','bad','--help').stdout,/Usage/);
  assert.equal(run('','local.md').status,2);
  assert.equal(JSON.parse(run('{"markdown":"# A\\nOak"}','--split').stdout).passages[0].text,'# A\nOak');
  assert.equal(run('{"file":"a"}','--split').status,2);
});
