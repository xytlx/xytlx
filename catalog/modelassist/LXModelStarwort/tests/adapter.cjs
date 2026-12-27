'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {spawnSync,spawn}=require('node:child_process');
const {createInterface}=require('node:readline');
const file=require('node:path').join(__dirname,'../adapter/main.cjs');
const item={name:'Birch 森',mode:'gpu',unit:'GiB',budget:8,fixed:1,reserve:1,
  weights:{bytes:4294967296},cache:{bytesPerToken:131072},context:4096,sessions:2,uncertainty:0};
const data={cases:[item,{...item,context:9000}]};
const req=(id,method,params={})=>({jsonrpc:'2.0',...(id===undefined?{}:{id}),method,params});
const init=req(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'sample',version:'1'}});
const ready=req(undefined,'notifications/initialized');
const call=(id,args=data)=>req(id,'tools/call',{name:'compare_memory',arguments:args});
function run(args,input=''){
  return spawnSync(process.execPath,[file,...args],{encoding:'utf8',input,timeout:6000});
}
function exchange(lines,...args){
  const r=run(args,lines.map(l=>typeof l==='string'?l:JSON.stringify(l)).join('\r\n')+'\r\n');
  assert.equal(r.status,0,'stdio session should complete');
  assert.equal(r.stderr,'');
  return r.stdout.trim().split('\n').map(l=>JSON.parse(l));
}
test('CLI accepts one batch, produces only JSON and has bilingual help',()=>{
  for(const lang of ['en','zh-CN']){
    const h=run(['--lang',lang,'--help']);
    assert.equal(h.status,0);
    assert.match(h.stdout,lang==='en'?/stdin/:/输入/);
    const r=run(['compare','--lang',lang],JSON.stringify(data,null,2));
    assert.equal(r.status,0);
    assert.equal(JSON.parse(r.stdout).results[1].remainingBytes,-211812352);
  }
  for(const s of ['{',JSON.stringify({cases:[{}]}),' '.repeat(65537)]){
    const r=run(['compare','--lang','zh-CN'],s);
    assert.equal(r.status,2);assert.equal(r.stdout,''); assert.match(r.stderr,/[\u4e00-\u9fff]/);
  }
  assert.equal(run(['--unsafe']).status,2);
});
test('initialize, negotiated version, ping, schema and batch in both languages',()=>{
  for(const lang of ['en','zh-CN']){
    const a=exchange([init,ready,req(2,'ping'),req(3,'tools/list'),call('A')],'--lang',lang);
    assert.deepEqual(a.map(x=>x.id),[1,2,3,'A']);
    assert.equal(a[0].result.protocolVersion,'2025-11-25');
    assert.deepEqual(a[1].result,{});
    const t=a[2].result.tools[0];
    assert.equal(t.name,'compare_memory');
    assert.equal(t.inputSchema.properties.cases.maxItems,32);
    assert.match(t.description,lang==='en'?/memory/:/内存/);
    const answer=a[3].result;
    assert.equal(answer.isError,false);
    assert.deepEqual(JSON.parse(answer.content[0].text),answer.structuredContent);
    assert.deepEqual(answer.structuredContent.results.map(x=>x.maxContext),[8192,8192]);
    assert.equal(answer.structuredContent.results[0].name,item.name);
    assert.equal(answer.structuredContent.results[1].status,'over');
    assert.deepEqual(answer.structuredContent,JSON.parse(run(['compare','--lang',lang],JSON.stringify(data)).stdout));
  }
  const [r]=exchange([{...init,params:{...init.params,protocolVersion:'unknown'}}]);
  assert.equal(r.result.protocolVersion,'2025-11-25');
});
test('invalid frames, arguments, missing fields, oversized input and recovery',()=>{
  const r=exchange(['{',[],call(0),init,ready,req(2,'bad'),req(3,'tools/call',{name:'unknown'}),
    call(4,{cases:[{...item,context:0}]}),'x'.repeat(70000),req(undefined,'notifications/cancelled'),
    call(5),req(6,'tools/call',{name:'compare_memory',arguments:null})],'--lang','zh-CN');
  assert.equal(r.length,10);
  assert.deepEqual(r.map(e=>e.error?.code??null),[-32700,-32600,-32002,null,-32601,-32602,null,-32600,null,-32602]);
  assert.equal(r[6].result.isError,true);
  assert.match(r[6].result.content[0].text,/整数/);
  assert.equal(r[8].result.structuredContent.results[0].remainingBytes,1073741824);
});
test('full batch, invalid locale fallback and schema CLI',()=>{
  const cases=Array.from({length:32},(_,i)=>({...item,context:8192+i}));
  const a=exchange([init,ready,call(1,{cases})],'--lang','unknown');
  const r=a[1].result.structuredContent;
  assert.equal(r.results.length,32);
  assert.equal(r.results[31].remainingBytes,-8126464);
  assert.match(r.assumptions[0],/Weights/);
  const schema=JSON.parse(run(['--schema']).stdout);
  assert.equal(schema.additionalProperties,false);
  assert.ok(schema.properties.cases.items.oneOf.some(s=>s.required.includes('cpu')));
});
test('live request before EOF and fragmented UTF-8', {timeout:7000},async t=>{
  assert.ok(require('node:fs').existsSync(file),'real process entry point');
  const child=spawn(process.execPath,[file],{stdio:'pipe'});
  t.after(()=>child.kill());
  const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]();
  child.stdin.write(JSON.stringify(init)+'\n');
  assert.equal(JSON.parse((await lines.next()).value).id,1);
  const b=Buffer.from(JSON.stringify(ready)+'\n'+JSON.stringify(call(8))+'\n');
  const i=b.indexOf('森')+1;
  child.stdin.write(b.subarray(0,i));child.stdin.write(b.subarray(i));
  assert.equal(JSON.parse((await lines.next()).value).result.structuredContent.results[0].name,item.name);
  child.stdin.end();
  assert.equal((await lines.next()).done,true);
});
