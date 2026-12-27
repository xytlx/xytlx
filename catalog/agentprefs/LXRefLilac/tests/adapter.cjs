'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {spawn,spawnSync}=require('node:child_process');
const {resolve}=require('../adapter/core.cjs');
const server=path.join(process.env.LX_ADAPTER || path.join(__dirname,'..','adapter'),'main.cjs');
const req=(id,method,params={})=>({jsonrpc:'2.0',id,method,params});
const init=req(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'probe',version:'1'}});
const ready={jsonrpc:'2.0',method:'notifications/initialized'};
const files={'guide.md':'First\n!include "共同.md"\nLast','共同.md':'共享'};
const args={files,entry:'guide.md'};
const call=(id,input=args)=>req(id,'tools/call',{name:'resolve_includes',arguments:input});
const line=x=>JSON.stringify(x)+'\n';
function batch(messages,flags=[]){
  const input=messages.map(x=>typeof x==='string'?x+'\n':line(x)).join('');
  const p=spawnSync(process.execPath,[server,...flags],{input,encoding:'utf8',timeout:15000,maxBuffer:8000000});
  assert.equal(p.status,0,p.stderr);
  assert.equal(p.stderr,'');
  return p.stdout.trim().split('\n').filter(Boolean).map(s=>JSON.parse(s));
}
test('real stdio handshake, discovery and same output as the engine',()=>{
  const results=batch([init,ready,req('list','tools/list'),call(3),req(4,'ping')]);
  assert.equal(results.length,4);
  const [a,b,c,d]=results;
  assert.equal(a.result.protocolVersion,'2025-11-25');
  assert.deepEqual(a.result.capabilities.tools,{});
  assert.equal(b.result.tools[0].name,'resolve_includes');
  assert.deepEqual(b.result.tools[0].inputSchema.required,['files','entry']);
  assert.equal(c.result.content[0].text,'First\n共享\nLast');
  assert.deepEqual(c.result.structuredContent,resolve(args));
  assert.deepEqual(d,{jsonrpc:'2.0',id:4,result:{}});
});
test('negotiation, errors, ignored notifications and recovery',()=>{
  const msgs=[req(0,'tools/list'),req(8,'initialize',{...init.params,protocolVersion:'future'}),call(9),ready,
    'garbage',[],req(2,'other'),req(3,'tools/call',{name:'missing'}),call(4,{...args,files:[]}),
    {jsonrpc:'2.0',method:'unknown'},call(5,{...args,entry:'../bad.md'}),
    call(6,{files:{'a.md':'!include "a.md"'},entry:'a.md'}),call(7)];
  const r=batch(msgs);
  assert.equal(r.length,11);
  assert.ok(r[0].error && r[2].error);
  assert.equal(r[1].result.protocolVersion,'2025-11-25');
  assert.deepEqual(r.slice(3,8).map(x=>x.error.code),[-32700,-32600,-32601,-32602,-32602]);
  assert.ok(r[8].result.isError);
  assert.equal(r[9].result.structuredContent.error.code,'cycle');
  assert.equal(r[10].result.structuredContent.markdown,'First\n共享\nLast');
});
test('bounded framing recovers after excess and bad UTF-8 without waiting for EOF',async t=>{
  const p=spawn(process.execPath,[server]);
  const timeout=setTimeout(()=>p.kill(),15000);
  t.after(()=>{clearTimeout(timeout);p.kill();});
  const lines=require('node:readline').createInterface({input:p.stdout})[Symbol.asyncIterator]();
  const read=async()=>JSON.parse((await lines.next()).value);
  p.stdin.write(line(init).replace('\n','\r\n')+line(ready));
  assert.equal((await read()).id,1);
  p.stdin.write(Buffer.from([255,10]));
  assert.equal((await read()).error.code,-32700);
  p.stdin.write('x'.repeat(4194305)+'\n');
  assert.equal((await read()).error.code,-32700);
  const bytes=Buffer.from(line(call(19))), at=bytes.indexOf('共')+1;
  p.stdin.write(bytes.subarray(0,at));
  p.stdin.write(bytes.subarray(at));
  assert.equal((await read()).result.structuredContent.markdown,'First\n共享\nLast');
  p.stdin.end();
});
test('localized discovery, unchanged data, bilingual help and invalid locale fallback',()=>{
  const [a,b,c]=batch([init,ready,req(2,'tools/list'),call(3)],['--lang','zh-CN']);
  assert.equal(a.result.serverInfo.name,'LXRefLilac');
  assert.match(b.result.tools[0].description,/引用/);
  assert.equal(c.result.structuredContent.markdown,'First\n共享\nLast');
  for(const lang of ['zh-CN','en','bad']){
    const help=spawnSync(process.execPath,[server,'--lang',lang,'--help'],{encoding:'utf8'});
    assert.equal(help.status,0);
    assert.match(help.stdout,lang==='zh-CN'?/用法/:/Usage/);
    assert.match(help.stdout,/resolve_includes/);
  }
});
