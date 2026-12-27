'use strict';
const {spawn,spawnSync}=require('node:child_process');
const path=require('node:path');
const test=require('node:test');
const assert=require('node:assert/strict');
const main=process.env.LACUNA_ADAPTER || path.resolve(__dirname,'../adapter/main.cjs');
const rpc=(id,method,params)=>({jsonrpc:'2.0',id,method,params});
const init=(protocolVersion='2025-11-25')=>rpc(1,'initialize',{protocolVersion,capabilities:{},clientInfo:{name:'probe',version:'1'}});
const ready=rpc(undefined,'notifications/initialized');
const call=(id,name,args)=>rpc(id,'tools/call',{name,arguments:args});
test('live duplex handshake and split UTF-8 without waiting for EOF', {timeout:8000},async t=>{
  const p=spawn(process.execPath,[main],{timeout:7000});
  t.after(()=>p.stdin.end());
  const lines=require('node:readline').createInterface({input:p.stdout})[Symbol.asyncIterator]();
  const next=async()=>JSON.parse((await lines.next()).value);
  p.stdin.write(JSON.stringify(init())+'\n');
  assert.equal((await next()).result.serverInfo.version,'0.1.0');
  p.stdin.write(JSON.stringify(ready)+'\n');
  const b=Buffer.from(JSON.stringify(call(8,'jsonc_convert',{text:'// sample\n"中文"'}))+'\n');
  const split=b.indexOf('中')+1;
  p.stdin.write(b.subarray(0,split));
  await new Promise(resolve=>setImmediate(resolve));
  p.stdin.write(b.subarray(split));
  assert.equal((await next()).result.structuredContent.json,'"中文"');
  p.stdin.write(Buffer.from([0xff,10]));
  assert.equal((await next()).error.code,-32700);
  p.stdin.write(JSON.stringify(rpc('still live','ping'))+'\n');
  assert.equal((await next()).id,'still live');
  p.stdin.end();
});
async function run(input,...args){
  const p=spawn(process.execPath,[main,...args],{timeout:12000});
  let out='',err='';
  p.stdout.setEncoding('utf8').on('data',d=>out+=d);
  p.stderr.on('data',d=>err+=d);
  const done=new Promise(resolve=>p.once('close',resolve));
  p.stdin.on('error',()=>{});
  for (const m of input) {
    const b=Buffer.from((typeof m==='string'?m:JSON.stringify(m))+'\r\n');
    const at=b.indexOf('中')+1 || 3;
    p.stdin.write(b.subarray(0,at));
    p.stdin.write(b.subarray(at));
  }
  p.stdin.end();
  assert.equal(await done,0,err);
  assert.equal(err,'');
  assert.ok(out.endsWith('\n'));
  return out.slice(0,-1).split('\n').map(s=>JSON.parse(s));
}
test('actual stdio, initialization, tools, exact edit and conversion',async()=>{
  const text='{//中文\r\n"a.b":[1,9007199254740993123,],}';
  const args={text,path:'$["a.b"][0]',replacement:'false'};
  const r=await run([init(),ready,rpc(2,'ping'),rpc(3,'tools/list'),call('ok','jsonc_edit',args),call(5,'jsonc_convert',{text})]);
  assert.deepEqual(r.map(x=>x.id),[1,2,3,'ok',5]);
  assert.equal(r[0].result.protocolVersion,'2025-11-25');
  assert.deepEqual(r[1].result,{});
  assert.deepEqual(r[2].result.tools.map(t=>t.name),['jsonc_edit','jsonc_convert']);
  const data=r[3].result.structuredContent;
  assert.deepEqual(data,JSON.parse(r[3].result.content[0].text));
  assert.equal(data.jsonc,text.replace('[1','[false'));
  assert.equal(data.change.before,'1');
  assert.match(data.json,/9007199254740993123/);
  assert.equal(JSON.parse(r[4].result.structuredContent.json)['a.b'][0],1);
});
test('parse errors, lifecycle, schema, tool errors and recovery',async()=>{
  const r=await run(['{',[],rpc(0,'tools/list'),init('2099-01-01'),ready,rpc(2,'absent'),
    call(3,'jsonc_edit',{text:'1',path:'$',replacement:2}),
    call(4,'jsonc_convert',{text:'1',file:'no'}),
    call(5,'jsonc_edit',{text:'[]',path:'$[0]',replacement:'4'}),
    call(6,'jsonc_convert',{text:'{"a":1,"a":2}'}),
    call(7,'jsonc_convert',{text:'1e309'}),call(8,'unknown',{}),
    'x'.repeat(2100000), rpc(9,'ping'),rpc(undefined,'ignored'),rpc(10,'tools/list')],'--lang','zh-CN');
  assert.deepEqual(r.slice(0,3).map(x=>x.error.code),[-32700,-32600,-32002]);
  assert.equal(r[3].result.protocolVersion,'2025-11-25');
  assert.deepEqual(r.slice(4,7).map(x=>x.error.code),[-32601,-32602,-32602]);
  for (const m of r.slice(7,10)) {
    assert.equal(m.result.isError,true);
    assert.match(m.result.content[0].text,/\p{Script=Han}/u);
  }
  assert.equal(r[10].error.code,-32602);
  assert.equal(r[11].error.code,-32700);
  assert.deepEqual(r[12].result,{});
  assert.match(r[13].result.tools[0].description,/\p{Script=Han}/u);
  assert.equal(r.length,14);
});
test('help and explicit language, invalid language defaults to English',()=>{
  for(const lang of ['en','zh-CN','xx']){
    const p=spawnSync(process.execPath,[main,'--lang',lang,'--help'],{encoding:'utf8'});
    assert.equal(p.status,0);
    assert.match(p.stdout,lang==='zh-CN'?/标准 JSON/:/strict JSON/);
  }
});
