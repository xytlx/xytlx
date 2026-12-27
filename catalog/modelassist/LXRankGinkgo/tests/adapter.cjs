'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {spawn,spawnSync}=require('node:child_process');
const {createInterface}=require('node:readline');
const {join}=require('node:path');
const main=join(process.env.ADAPTER_DIR || join(__dirname,'..','adapter'),'main.cjs');
const query={query:'reef',sources:[{name:'A',results:[{id:1,text:'sea'},{id:2,text:'reef'}]},
  {name:'B',results:[{id:2,text:'reef'}]}],topK:1};
const call=(id,method,params={})=>({jsonrpc:'2.0',id,method,params});
const init=(v='2025-11-25')=>call(1,'initialize',{protocolVersion:v,capabilities:{},clientInfo:{name:'test',version:'1'}});
const ready=call(undefined,'notifications/initialized');
const tool=(args=query)=>call(4,'tools/call',{name:'rerank',arguments:args});
const send=(args,input)=>spawnSync(process.execPath,[main,...args],{input,encoding:'utf8',timeout:12000,maxBuffer:5_000_000});
const lines=(...messages)=>messages.map(x=>typeof x==='string'?x:JSON.stringify(x)).join('\n')+'\n';
function batch(args,...messages) {
  const p=send(args,lines(...messages));
  assert.equal(p.status,0,p.stderr);
  assert.equal(p.stderr,'');
  return p.stdout.trim().split('\n').map(x=>JSON.parse(x));
}
test('stdio responds before EOF, handshake, discovery, split UTF-8 and ranked context', {timeout:15000}, async t=>{
  const child=spawn(process.execPath,[main],{stdio:'pipe'});
  t.after(()=>child.kill());
  const stream=createInterface({input:child.stdout})[Symbol.asyncIterator]();
  const receive=async()=>JSON.parse((await stream.next()).value);
  child.stdin.write(lines(init()));
  assert.equal((await receive()).result.protocolVersion,'2025-11-25');
  child.stdin.write(lines(ready,call(2,'ping'),call(3,'tools/list')));
  assert.deepEqual(await receive(),{jsonrpc:'2.0',id:2,result:{}});
  const x=(await receive()).result.tools[0];
  assert.equal(x.name,'rerank');
  assert.equal(x.inputSchema.type,'object');
  const bytes=Buffer.from(lines(tool({...query,query:'reef 海'})));
  const cut=bytes.indexOf('海')+1;
  child.stdin.write(bytes.subarray(0,cut));
  child.stdin.write(bytes.subarray(cut));
  const {result}=await receive();
  assert.deepEqual(JSON.parse(result.content[0].text),result.structuredContent);
  const r=result.structuredContent.results[0];
  assert.equal(result.structuredContent.query,'reef 海');
  assert.deepEqual([r.id,r.text,r.initial,r.positions.length,r.score],[2,'reef',2,2,1]);
  child.stdin.end();
  assert.equal((await stream.next()).done,true);
});
test('protocol errors, notification silence, negotiation and recovery',()=>{
  const out=batch([], 'bad', '[]',call(0,'tools/list'),init('unknown'),ready,call(3,'missing'),
    call(4,'tools/call',{name:'other'}),tool({...query,path:'x'}),tool(),call('ok','ping'));
  assert.deepEqual(out.slice(0,3).map(x=>x.error.code),[-32700,-32600,-32002]);
  assert.equal(out[3].result.protocolVersion,'2025-11-25');
  assert.equal(out[4].error.code,-32601);
  assert.equal(out[5].error.code,-32602);
  assert.equal(out[6].result.isError,true);
  assert.equal(out[7].result.structuredContent.results[0].id,2);
  assert.equal(out[8].id,'ok');
});
test('oversize frame discarded, CRLF and Chinese errors; no paths',()=>{
  const out=batch(['--lang','zh-CN'],init(),ready,'x'.repeat(2100000),tool({query:2,sources:[]}),JSON.stringify(tool())+'\r');
  assert.equal(out[1].error.code,-32700);
  assert.match(out[2].result.content[0].text,/检索词/);
  assert.equal(out[3].result.structuredContent.results[0].rank,1);
});
test('CLI uses stdin, structured results match MCP, help and bad args',()=>{
  const r=send(['rank'],JSON.stringify(query,null,2));
  assert.equal(r.status,0);
  assert.deepEqual(JSON.parse(r.stdout),batch([],init(),ready,tool())[1].result.structuredContent);
  assert.match(send(['--help'],'').stdout,/rerank/);
  assert.match(send(['--lang','zh-CN','--help'],'').stdout,/重排/);
  assert.equal(send(['--path','x'],'').status,2);
  assert.equal(send(['rank'],'null').status,2);
});
