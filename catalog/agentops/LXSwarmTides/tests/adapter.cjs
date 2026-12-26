'use strict';
const {test}=require('node:test');
const a=require('node:assert/strict');
const {spawn,spawnSync}=require('node:child_process');
const {createInterface}=require('node:readline');
const path=require('node:path');
const entry=path.resolve(process.env.ADAPTER_DIR||path.join(__dirname,'../adapter'),'main.cjs');

function start(t,...args) {
  const proc=spawn(process.execPath,[entry,...args],{stdio:'pipe'});
  let stderr='',id=0;
  proc.stderr.on('data',x=>stderr+=x);
  const lines=createInterface({input:proc.stdout})[Symbol.asyncIterator]();
  t.after(()=>{proc.stdin.end();proc.kill();a.equal(stderr,'');});
  function send(method,params,notice=false) {
    const msg={jsonrpc:'2.0',method,params};
    if(!notice)msg.id=++id;
    proc.stdin.write(JSON.stringify(msg)+'\n');
  }
  async function read(){
    const result=await lines.next();a.ok(!result.done,'expected protocol response');
    const msg=JSON.parse(result.value);a.equal(msg.jsonrpc,'2.0');return msg;
  }
  async function rpc(method,params) {
    send(method,params);const m=await read();a.equal(m.id,id);return m;
  }
  async function init(version='2025-06-18'){
    const {result}=await rpc('initialize',{capabilities:{},protocolVersion:version,clientInfo:{name:'tester',version:'1'}});
    send('notifications/initialized',{},true);return result;
  }
  async function call(name,args={},fail=false) {
    const {result}=await rpc('tools/call',{name,arguments:args});
    a.equal(!!result.isError,fail,JSON.stringify(result));
    return JSON.parse(result.content[0].text);
  }
  return {proc,rpc,read,init,send,call};
}
test('CLI exposes bilingual help without starting a server',()=>{
  for (const lang of ['en','zh-CN','xx']) {
    const res=spawnSync(process.execPath,[entry,'--lang',lang,'--help'],{encoding:'utf8'});
    a.equal(res.status,0);a.match(res.stdout,lang==='zh-CN'?/队列/:/queue/);
  }
});
test('handshake, parse recovery, discovery, parameter errors and ignored notifications',{timeout:8000},async t=>{
  const w=start(t);
  w.proc.stdin.write('{\n');
  a.equal((await w.read()).error.code,-32700);
  a.ok((await w.rpc('tools/list')).error);
  a.equal((await w.init('alien')).protocolVersion,'2025-11-25');
  w.send('tools/call',{name:'submit',arguments:{tasks:[{id:'bad'}]}},true);
  a.deepEqual((await w.rpc('ping')).result,{});
  a.equal((await w.rpc('unknown')).error.code,-32601);
  a.equal((await w.rpc('tools/call',{name:'unknown'})).error.code,-32602);
  const list=(await w.rpc('tools/list')).result.tools;
  a.deepEqual(list.map(x=>x.name).sort(),['claim','complete','fail','reap','status','submit']);
  a.ok(list.every(x=>x.inputSchema.type==='object'&&x.description));
  a.equal((await w.call('status',{},true)).code,'empty');
  a.equal((await w.call('submit',{tasks:[{id:'q',deps:['q']}]},true)).code,'cycle');
  a.equal((await w.call('submit',{limit:0,tasks:[{id:'ok'}]},true)).code,'limit');
  a.equal((await w.call('submit',{tasks:[{id:'ok'}]})).active,0);
  await w.call('claim',{worker:''},true);
  await w.call('status',{unexpected:true},true);
  a.equal((await w.call('status')).active,0);
});
test('pipelined claims, retries, failed join, late result, terminal replacement',{timeout:8000},async t=>{
  const {init,send,read,call}=start(t);
  a.equal((await init()).protocolVersion,'2025-06-18');
  const def={limit:1,tasks:[{id:'a'},{id:'b',deps:['a']},{id:'c'}]};
  await call('submit',def);
  for(const worker of ['A','B','A'])send('tools/call',{name:'claim',arguments:{worker}});
  const claims=[];
  for(let i=0;i<3;i++)claims.push(JSON.parse((await read()).result.content[0].text).claim);
  a.equal(claims.filter(Boolean).length,1);
  const x=claims[0];a.equal(x.id,'a');
  a.equal((await call('submit',def,true)).code,'busy');
  a.equal(JSON.stringify(await call('status')).includes(x.receipt),false);
  const old={id:'a',receipt:x.receipt};await call('fail',old);
  const y=(await call('claim',{worker:'B'})).claim;
  a.equal(y.attempt,2);a.equal((await call('complete',old,true)).code,'stale');
  const s=await call('fail',{id:'a',receipt:y.receipt});
  a.equal(s.tasks[1].state,'blocked');
  const z=(await call('claim',{worker:'C'})).claim;
  a.equal((await call('complete',{id:z.id,receipt:z.receipt})).terminal,true);
  await call('submit',def);await call('claim',{worker:'A'});
  await call('complete',old,true);
});
test('oversize frame recovery and protocol phase checks',{timeout:8000},async t=>{
  const {proc,rpc,read,init,call}=start(t);
  proc.stdin.write('x'.repeat(540000)+'\n');
  a.equal((await read()).error.code,-32600);
  a.equal((await rpc('initialize',{protocolVersion:'bad'})).error.code,-32602);
  a.equal((await init('2024-11-05')).protocolVersion,'2024-11-05');
  await call('submit',{tasks:[{id:'a'},{id:'b'}]});
  const first=(await call('claim',{worker:'one'})).claim;
  a.equal((await call('claim',{worker:'one'})).claim,null);
  const second=(await call('claim',{worker:'two'})).claim;
  a.notEqual(first.id,second.id);
  const back={id:first.id,receipt:first.receipt};
  await call('complete',back);await call('complete',back,true);
  a.equal((await call('status')).active,1);
});
test('real lease expires, explicit reap and valid dependency release',{timeout:9000},async t=>{
  const {call,init}=start(t,'--lang','zh-CN');await init();
  await call('submit',{leaseSeconds:1,tasks:[{id:'a'},{id:'b',deps:['a']}]});
  const x=(await call('claim',{worker:'s'})).claim;
  await new Promise(done=>setTimeout(done,1100));
  a.deepEqual((await call('reap')).expired,['a']);
  const y=(await call('claim',{worker:'s'})).claim;
  a.match((await call('complete',{id:'a',receipt:x.receipt},true)).message,/租/);
  await call('complete',{id:'a',receipt:y.receipt});
  a.equal((await call('claim',{worker:'s'})).claim.id,'b');
});
