'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const entry=process.env.ORDERSORREL_ADAPTER || require.resolve('../adapter/main.cjs');
const rpc=(id,method,params={})=>({jsonrpc:'2.0',id,method,params});
const init=rpc(1,'initialize',{protocolVersion:'2025-11-25',clientInfo:{name:'test',version:'1'},capabilities:{}});
const ready=rpc(undefined,'notifications/initialized');
const call=(id,args,name='ordersorrel_compare')=>rpc(id,'tools/call',{name,arguments:args});
function run(messages,extra=[]){
  const input=messages.map(m=>typeof m==='string'?m:JSON.stringify(m)).join('\n')+'\n';
  const c=spawnSync(process.execPath,[entry,...extra],{input,encoding:'utf8',timeout:20000,maxBuffer:10*1024*1024});
  assert.equal(c.status,0,c.stderr);
  assert.equal(c.stderr,'');
  return c.stdout.trim().split('\n').map(l=>JSON.parse(l));
}
test('initialize, list, text and structured JSON, multilingual tool calls',()=>{
  const [i,list,a,b]=run([init,ready,rpc(2,'tools/list'),
    call(3,{left:'{"x":9007199254740993}',right:'{"x":9007199254740992}'}),
    call(4,{left:'[1,2]',right:'[2,1]',unordered:[''],language:'zh-CN'})]);
  assert.equal(i.result.protocolVersion,'2025-11-25');
  assert.equal(list.result.tools[0].name,'ordersorrel_compare');
  assert.deepEqual(list.result.tools[0].inputSchema.required,['left','right']);
  assert.equal(a.result.isError,false);
  assert.equal(a.result.structuredContent.differences[0].left,'9007199254740993');
  assert.deepEqual(JSON.parse(a.result.content[0].text),a.result.structuredContent);
  assert.equal(b.result.structuredContent.equivalent,true);
  assert.match(b.result.content[0].text,/等价/);
});
test('errors do not leak input, stream recovers and ignores notifications',()=>{
  const out=run([init,ready,'{',rpc(2,'bad'),call(3,{},'unknown'),call(4,{left:42,right:'0'}),
    call(5,{left:'PRIVATE',right:'0',language:'zh-CN'}),call(6,{left:'1',right:'1',unordered:['/bad']}),
    call(7,{left:'1',right:' '.repeat(262145)}),'a'.repeat(4194305),rpc(8,'ping')]);
  assert.deepEqual(out.slice(1,4).map(r=>r.error.code),[-32700,-32601,-32602]);
  for(const r of out.slice(4,8)) assert.ok(r.result?.isError || r.error?.code===-32602);
  assert.match(out[5].result.content[0].text,/左|文稿|输入/);
  assert.ok(!JSON.stringify(out).includes('PRIVATE'));
  assert.ok(out[8].error);
  assert.deepEqual(out[9],{jsonrpc:'2.0',id:8,result:{}});
});
