'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {spawn,spawnSync}=require('node:child_process');
const path=require('node:path'), fs=require('node:fs'),os=require('node:os');
const {fixtures}=require('../adapter/core.cjs');
const main=path.resolve(__dirname,'../adapter/main.cjs');
const rpc=(method,id,params)=>({jsonrpc:'2.0',method,id,params});
const start=rpc('initialize',1,{protocolVersion:'2025-11-25',clientInfo:{name:'Test',version:'1'},capabilities:{}});
const ready=rpc('notifications/initialized');
const call=(id,transcript)=>rpc('tools/call',id,{name:'diagnose_handshake',arguments:{transcript}});
function run(input,args=[],exe=main){
  const p=spawnSync(process.execPath,[exe,...args],{input,encoding:'utf8',timeout:10000,maxBuffer:5000000});
  assert.equal(p.status,0,p.stderr);assert.equal(p.stderr,'');return p.stdout;
}
const session=(frames,args=[])=>run(frames.map(v=>typeof v==='string'?v:JSON.stringify(v)).join('\n')+'\n',args).trim().split('\n').map(JSON.parse);
test('standalone executable exists',()=>assert.ok(fs.existsSync(main)));
test('initialize, discovery and diagnostics over pipes',()=>{
  const lines=[start,ready,rpc('ping',2),rpc('tools/list',3),call('a',fixtures.bad),call(5,fixtures.good)];
  const out=session(lines);
  assert.deepEqual(out.map(r=>r.id),[1,2,3,'a',5]);
  assert.equal(out[0].result.protocolVersion,'2025-11-25');
  assert.deepEqual(out[1].result,{});
  const tool=out[2].result.tools[0];
  assert.equal(tool.name,'diagnose_handshake');assert.equal(tool.inputSchema.additionalProperties,false);
  assert.equal(out[3].result.structuredContent.first.line,4);
  assert.equal(JSON.parse(out[3].result.content[0].text).first.code,'id_type');
  assert.equal(out[4].result.structuredContent.status,'ok');
});
test('malformed input and uninitialized calls recover without echo',()=>{
  const invalid=call(6,fixtures.good);invalid.params.arguments.path='PRIVATE';
  const out=session(['{',[],rpc('tools/list',0),start,rpc('tools/list',2),ready,rpc('unknown',3),
    rpc('tools/call',4,{name:'absent'}),call(5,42),invalid,call(7,'   '),rpc('ping',8)]);
  assert.deepEqual(out.slice(0,3).map(v=>v.error.code),[-32700,-32600,-32002]);
  assert.equal(out[4].error.code,-32002);assert.equal(out[5].error.code,-32601);
  assert.equal(out[6].error.code,-32602);
  for(const item of out.slice(7,10))assert.ok(item.result.isError);
  assert.doesNotMatch(JSON.stringify(out),/PRIVATE/);assert.deepEqual(out.at(-1).result,{});
});
test('oversize frame drains through newline then resumes',()=>{
  const out=session(['x'.repeat(2100000),start,ready,rpc('ping',2)]);
  assert.ok(out[0].error);assert.deepEqual(out[2].result,{});
});
test('negotiates, localizes descriptions and handles caller data',()=>{
  const alt={...start,params:{...start.params,protocolVersion:'2099-01-01'}};
  const out=session([alt,ready,rpc('tools/list',2),call(3,'S> 非协议输出')],['--lang','zh-CN']);
  assert.equal(out[0].result.protocolVersion,'2025-11-25');
  assert.match(out[1].result.tools[0].description,/握手/);
  assert.equal(out[2].result.structuredContent.first.code,'stdout');
  assert.doesNotMatch(JSON.stringify(out),/非协议输出/);
});
test('single response before EOF with a frame split inside a UTF-8 character',{timeout:12000},async()=>{
  const proc=spawn(process.execPath,[main],{stdio:'pipe'});
  try{
    const line=Buffer.from(JSON.stringify({...start,id:'中文'})+'\r\n');
    const cut=line.indexOf('中')+1;
    proc.stdin.write(line.subarray(0,cut));proc.stdin.write(line.subarray(cut));
    const data=await require('node:events').once(proc.stdout,'data');
    assert.equal(JSON.parse(data[0]).id,'中文');
  }finally{proc.stdin.end();proc.kill();}
});
test('CLI stdin and bilingual help',()=>{
  assert.match(run('',['--help']),/--analyze/);
  assert.match(run('',['--lang','zh-CN','--help']),/诊断/);
  assert.equal(JSON.parse(run(fixtures.good,['--analyze'])).status,'ok');
  assert.equal(JSON.parse(run('C> {}',['--analyze','--lang','zh-CN'])).first.code,'rpc');
  const proc=spawnSync(process.execPath,[main,'--analyze'],{input:'',encoding:'utf8'});
  assert.equal(proc.status,2);assert.equal(proc.stdout,'');assert.ok(proc.stderr);
});
test('explicit portable preference in a disposable copy only',()=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'chive-'));
  for(const name of ['main.cjs','core.cjs'])fs.copyFileSync(path.join(path.dirname(main),name),path.join(tmp,name));
  const exe=path.join(tmp,'main.cjs'), pref=path.join(tmp,'.lx-language');
  const help=()=>run('',['--help'],exe);
  assert.match(help(),/transcript/i);assert.ok(!fs.existsSync(pref));
  run('',['--set-lang','zh-CN'],exe);assert.match(help(),/诊断/);
  fs.writeFileSync(pref,'bad');assert.match(help(),/transcript/i);
  fs.unlinkSync(pref);fs.mkdirSync(pref);
  assert.match(run('',['--help','--lang','zh-CN'],exe),/诊断/);
});
