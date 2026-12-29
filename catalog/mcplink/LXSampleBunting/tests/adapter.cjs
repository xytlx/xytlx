'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {spawn,execFileSync} = require('node:child_process');
const {createInterface} = require('node:readline');
const path = require('node:path');
const base = process.env.LXSB_ADAPTER || path.join(__dirname,'..','adapter');
const msg = text => ({role:'user',content:{type:'text',text}});
const args = {messages:[msg('测试 Δ 7')],mode:'live',confirm:true,timeoutMs:12000};
const rpc = (method,id,params={}) => ({jsonrpc:'2.0',method,id,params});
const reply = (id,text) => ({jsonrpc:'2.0',id,result:{...msg(text),role:'assistant',model:'test'}});
async function server(t, opts=['--allow-sampling'], caps={sampling:{}}) {
  const child=spawn(process.execPath,[path.join(base,'main.cjs'),...opts],{windowsHide:true});
  let log='';
  child.stderr.on('data',b=>{log+=b});
  const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]();
  const send=p=>child.stdin.write((typeof p==='string'?p:JSON.stringify(p))+'\n');
  const get=async()=>{
    let timer;
    try {
      const {value}=await Promise.race([lines.next(),new Promise((_,reject)=>{
        timer=setTimeout(()=>reject(Error('No frame in 45 s')),45000);
      })]);
      assert.ok(value,'expected a JSON-RPC frame');
      const p=JSON.parse(value); assert.equal(p.jsonrpc,'2.0');return p;
    } finally {clearTimeout(timer)}
  };
  const call=(id,a=args,name='lxsb_roundtrip')=>send(rpc('tools/call',id,{name,arguments:a}));
  t.after(()=>{child.stdin.end();child.kill();assert.equal(log,'')});
  send(rpc('initialize',0,{protocolVersion:'2025-11-25',capabilities:caps,clientInfo:{name:'Lab',version:'1'}}));
  const hi=await get();assert.equal(hi.id,0);assert.equal(hi.result.protocolVersion,'2025-11-25');
  assert.ok(hi.result.capabilities.tools);
  send(rpc('notifications/initialized'));
  return {send,get,call};
}
test('initialize, schema, default simulation and process gate',async t=>{
  const {send,get,call}=await server(t,[]);
  send(rpc('tools/list',1));
  const [tool]=(await get()).result.tools;
  assert.equal(tool.name,'lxsb_roundtrip');assert.ok(tool.inputSchema.properties.messages);
  call(2,{messages:args.messages});
  const out=await get();assert.equal(out.id,2);assert.equal(out.result.isError,false);
  assert.equal(JSON.parse(out.result.content[0].text).response.result.content.text,'测试 Δ 7');
  call(3);assert.equal((await get()).result.structuredContent.status,'locked');
});
test('missing or invalid capability never emits a sampling request',async t=>{
  for(const caps of [{},{sampling:true},{sampling:null},{sampling:[]}]){
    const {get,call}=await server(t,['--allow-sampling'],caps);
    call('A');const out=await get();assert.equal(out.id,'A');
    assert.equal(out.result.structuredContent.status,'unsupported');assert.ok(out.result.isError);
  }
});
test('real nested sampling with consent, interleaved ping, unknown, reversed and late IDs',async t=>{
  const {get,send,call}=await server(t);
  call(1,{...args,confirm:false});assert.equal((await get()).result.structuredContent.status,'consent');
  call(2);call('2',{...args,messages:[msg('other')],maxTokens:79});
  const a=await get(),b=await get();
  assert.equal(a.method,'sampling/createMessage');assert.deepEqual(a.params.messages,args.messages);
  assert.equal(b.params.maxTokens,79);assert.notEqual(a.id,b.id);
  assert.deepEqual(Object.keys(a.params).sort(),['maxTokens','messages']);
  send(reply('bogus','ignored'));send(rpc('ping',3));assert.equal((await get()).id,3);
  send(reply(b.id,'第二'));send(reply(a.id,'first'));send(reply(a.id,'late'));
  for(const [id,s] of [['2','第二'],[2,'first']]){
    const p=await get();assert.equal(p.id,id);assert.equal(p.result.structuredContent.response.result.content.text,s);
  }
  send(rpc('ping',4));assert.equal((await get()).id,4);
});
test('refusal, invalid reply and timeout have distinct terminal states',async t=>{
  const {send,get,call}=await server(t);
  call(1);const a=await get();send({jsonrpc:'2.0',id:a.id,error:{code:-1,message:'declined'}});
  const refusal=await get();assert.ok(refusal.result.isError);assert.equal(refusal.result.structuredContent.status,'refused');
  call(2);send({jsonrpc:'2.0',id:(await get()).id,result:{}});assert.equal((await get()).result.structuredContent.status,'invalidReply');
  call(3,{...args,timeoutMs:150});const b=await get();send(reply('bad','ignored'));
  const cancel=await get();assert.equal(cancel.method,'notifications/cancelled');assert.equal(cancel.params.requestId,b.id);
  const end=await get();assert.equal(end.id,3);assert.equal(end.result.structuredContent.status,'timeout');
  send(reply(b.id,'late'));send(rpc('ping',4));assert.equal((await get()).id,4);
});
test('only outer cancellation propagates, no late outer response',async t=>{
  const {get,send,call}=await server(t);
  call('call');const s=await get();
  send(rpc('notifications/cancelled',undefined,{requestId:s.id}));
  send(rpc('ping',3));assert.equal((await get()).id,3);
  send(rpc('notifications/cancelled',undefined,{requestId:'call'}));
  const p=await get();assert.equal(p.method,'notifications/cancelled');assert.equal(p.params.requestId,s.id);
  send(reply(s.id,'late'));send(rpc('ping',4));assert.equal((await get()).id,4);
});
test('parse, frame limit, unknown methods, tool input recovery and language',async t=>{
  const {get,send,call}=await server(t,['--lang','zh-CN']);
  send('{');assert.equal((await get()).error.code,-32700);
  send('x'.repeat(262145));assert.equal((await get()).error.code,-32600);
  send(rpc('unknown',4));assert.equal((await get()).error.code,-32601);
  call(5,args,'unknown');assert.equal((await get()).error.code,-32602);
  call(6,{messages:[]});const p=await get();assert.ok(p.result.isError);assert.match(p.result.content[0].text,/[\u4e00-\u9fff]/);
  call(7,{messages:[msg('clean')]});assert.equal((await get()).id,7);
});
test('bundled mock starts the actual server with explicit confirmation',()=>{
  const run=(...opts)=>JSON.parse(execFileSync(process.execPath,[path.join(base,'mock-client.cjs'),...opts],{timeout:60000,windowsHide:true}));
  assert.equal(run().mode,'simulate');
  const res=run('--confirm','--message','夜航','--reply','收到');
  assert.equal(res.mode,'live');assert.equal(res.request.params.messages[0].content.text,'夜航');
  assert.equal(res.response.result.content.text,'收到');
  for(const scenario of ['refused','timeout','cancelled','unsupported','mismatch']){
    const out=run('--confirm','--scenario',scenario);
    assert.equal(out.status,scenario==='mismatch'?'timeout':scenario);
  }
});
