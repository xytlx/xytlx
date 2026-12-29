'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const entry=process.env.TANSY_ADAPTER || path.join(__dirname,'../adapter/main.cjs');
const rpc=(id,method,params={})=>({jsonrpc:'2.0',id,method,params});
const start=[rpc(0,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'tester',version:'1'}}),rpc(undefined,'notifications/initialized')];
const call=(id,args,name='budget_tansy_pack')=>rpc(id,'tools/call',{name,arguments:args});
function run(...lines){return invoke([], ...lines)}
function invoke(flags,...lines){
  const result=spawnSync(process.execPath,[entry,...flags],{encoding:'utf8',input:lines.map(l=>typeof l==='string'?l:JSON.stringify(l)).join('\r\n')+'\n',timeout:60000,maxBuffer:5*1024*1024});
  assert.equal(result.status,0);
  assert.equal(result.stderr,'');
  return result.stdout.trim().split('\n').map(l=>JSON.parse(l));
}
test('stdio initializes, advertises schema, and returns a real Chinese request',()=>{
  const [a,b,c,d]=run(...start,rpc(1,'tools/list'),call(2,{window:12,reserve:2,lang:'zh-CN',messages:[{role:'user',content:'输入',tokens:6}],attachments:[{name:'备注',turn:1,tokens:4,text:'更多'}]}),rpc('end','ping'));
  assert.equal(a.result.protocolVersion,'2025-11-25');
  const t=b.result.tools[0];
  assert.equal(t.name,'budget_tansy_pack');
  assert.ok(t.inputSchema.properties.messages.items.properties.tool_calls);
  assert.deepEqual(t.inputSchema.required.sort(),['messages','window']);
  const p=c.result.structuredContent;
  assert.equal(p.remaining,0);
  assert.match(p.messages[0].content,/输入.*更多/s);
  assert.deepEqual(JSON.parse(c.result.content[0].text),p);
  assert.deepEqual(d.result,{});
});
test('distinguishes tool errors, protocol errors and invalid JSON without leaking data',()=>{
  const lines=run(...start,'{',rpc(1,'missing'),call(2,{},'unknown'),call(3,{lang:'zh-CN',window:0,messages:[{role:'user',content:'secret-text'}]}),call(4,{window:1,messages:[{role:'user',content:'English'}]}));
  assert.deepEqual(lines.slice(1,4).map(x=>x.error.code),[-32700,-32601,-32602]);
  assert.ok(lines[4].result.isError);
  assert.match(lines[4].result.content[0].text,/窗口/);
  assert.doesNotMatch(JSON.stringify(lines[4]),/secret-text/);
  assert.equal(lines[5].result.structuredContent.omitted[0].reason,'capacity');
});
test('oversized lines are discarded up to newline, then service recovers',()=>{
  const lines=run(...start,'x'.repeat(2100000),rpc(99,'ping'));
  assert.equal(lines.length,3);
  assert.ok(lines[1].error);
  assert.equal(lines[2].id,99);
});
test('language selection covers discovery, protocol and per-call errors',()=>{
  const replies=invoke(['--lang=zh-CN'],...start,rpc(1,'tools/list'),'{',call(2,{window:-4}),
    call(3,{window:-4,lang:'en'}),call(4,{window:2,requiredTurns:[1],messages:[{role:'user',content:'test',tokens:5}]}));
  assert.match(replies[1].result.tools[0].description,/窗口/);
  assert.match(replies[2].error.message,/解析/);
  assert.match(replies[3].result.content[0].text,/窗口/);
  assert.match(replies[4].result.content[0].text,/Window/);
  assert.ok(replies[5].result.isError);
  assert.equal(replies[5].result.structuredContent.deficit,3);
  assert.deepEqual(replies[5].result.structuredContent.messages,[]);
});
test('a live stream returns results before EOF and handles a split UTF-8 request', {timeout:60000},async()=>{
  const child=require('node:child_process').spawn(process.execPath,[entry],{stdio:['pipe','pipe','pipe']});
  const lines=require('node:readline').createInterface({input:child.stdout})[Symbol.asyncIterator]();
  const reply=async()=>JSON.parse((await lines.next()).value);
  const send=obj=>child.stdin.write(JSON.stringify(obj)+'\n');
  try{
    send(start[0]);
    assert.equal((await reply()).id,0);
    send(start[1]);
    const req=call('live',{window:9,messages:[{role:'user',content:'海岸',tokens:6}]});
    const bytes=Buffer.from(JSON.stringify(req)+'\n');
    const split=bytes.indexOf('海')+1;
    child.stdin.write(bytes.subarray(0,split));
    child.stdin.write(bytes.subarray(split));
    const result=await reply();
    assert.equal(result.result.structuredContent.messages[0].content,'海岸');
    assert.equal(result.result.structuredContent.remaining,3);
  }finally{child.stdin.end()}
});
