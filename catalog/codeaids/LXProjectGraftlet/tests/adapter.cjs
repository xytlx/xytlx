'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {spawnSync,spawn} = require('node:child_process');
const {createInterface} = require('node:readline');
const main = process.env.ADAPTER_MAIN || path.join(__dirname,'../adapter/main.cjs');
const req = (id,method,params={}) => ({jsonrpc:'2.0',id,method,params});
const init = req(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'fixture',version:'1'}});
const ready = {jsonrpc:'2.0',method:'notifications/initialized'};
const call = (id,args) => req(id,'tools/call',{name:'plan_typecheck',arguments:args});
const example = {changes:'M src/main.ts\nD deleted.ts'};
const line = x=>typeof x==='string'?x:JSON.stringify(x);
const run = (args,input)=>spawnSync(process.execPath,[main,...args],{input,encoding:'utf8',timeout:6000});
function session(messages,args=[]) {
  const ret=run(args,messages.map(line).join('\r\n')+'\n');
  assert.equal(ret.status,0,ret.stderr);
  assert.equal(ret.stderr,'');
  return ret.stdout.trim().split('\n').filter(Boolean).map(x=>JSON.parse(x));
}
test('handshake and tools work interactively, across UTF-8 byte boundaries', {timeout:8000}, async t=>{
  const child=spawn(process.execPath,[main]);
  t.after(()=>child.kill());
  const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]();
  async function read(){
    const next = await lines.next();
    assert.ok(!next.done,'expected a response');
    return JSON.parse(next.value);
  }
  child.stdin.write(line(init)+'\n');
  const handshake = await read();
  assert.equal(handshake.result.protocolVersion,'2025-11-25');
  assert.deepEqual(handshake.result.capabilities.tools,{});
  child.stdin.write(line(ready)+'\n'+line(req(2,'tools/list'))+'\n');
  const [tool]=(await read()).result.tools;
  assert.equal(tool.name,'plan_typecheck');
  assert.equal(tool.inputSchema.additionalProperties,false);
  const packet=Buffer.from(line(call('three',{changes:'src/资料.ts\nD x.ts'}))+'\n');
  const cut=packet.indexOf(Buffer.from('资'))+1;
  child.stdin.write(packet.subarray(0,cut));
  child.stdin.write(packet.subarray(cut));
  const {id,result}=await read();
  assert.equal(id,'three');
  assert.equal(result.structuredContent.skipped[0].reason,'deleted');
  assert.deepEqual(JSON.parse(result.content[0].text),result.structuredContent);
  assert.equal(result.content[1].type,'resource');
  assert.deepEqual(JSON.parse(result.content[1].resource.text).files,['./src/资料.ts']);
  child.stdin.end();
});
test('protocol errors and bad tool data do not poison the next request', ()=>{
  const res=session(['{',null,req(1,'tools/list'),init,ready,req(2,'ping'),req(3,'unknown'),
    req(4,'tools/call',{name:'other'}),call(5,{changes:'../a.ts'}),call(6,{changes:45}),
    'x'.repeat(280000),call(7,example),{jsonrpc:'2.0',method:'notifications/other'}]);
  assert.equal(res.length,11);
  assert.deepEqual(res.map(r=>r.error?.code||0),[-32700,-32600,-32002,0,0,-32601,-32602,0,0,-32700,0]);
  assert.equal(res[7].result.isError,true);
  assert.equal(res[8].result.isError,true);
  assert.equal(res.at(-1).result.structuredContent.count,1);
});
test('version negotiation, language and multi-project resource JSON', ()=>{
  const projects=[{directory:'.',base:'tsconfig.json',output:'tmp/root.json'},
    {directory:'ui',base:'ui/base.json',output:'ui/tmp/one two.json'}];
  const [hello,list,bad,ok]=session([{...init,params:{...init.params,protocolVersion:'future'}},ready,
    req(2,'tools/list'),call(3,{changes:'D src/x.ts'}),call(4,{changes:'ui/view.tsx\nother.ts',projects})],['--lang','zh-CN']);
  assert.equal(hello.result.protocolVersion,'2025-11-25');
  assert.match(list.result.tools[0].description,/配置/);
  assert.match(bad.result.content[0].text,/文件/);
  assert.equal(ok.result.content.length,3);
  assert.match(ok.result.content[2].resource.uri,/one%20two\.json$/);
  assert.deepEqual(JSON.parse(ok.result.content[2].resource.text).files,['../view.tsx']);
});
test('explicit plan mode, help, language fallback and safe failure', ()=>{
  assert.match(run(['--help'],'').stdout,/--plan/);
  assert.match(run(['--lang','zh-CN','--help'],'').stdout,/配置/);
  assert.match(run(['--lang','other','--help'],'').stdout,/Generate/);
  const ret=run(['--plan'],JSON.stringify(example,null,2));
  assert.equal(ret.status,0);
  assert.deepEqual(JSON.parse(ret.stdout).groups[0].config.files,['./src/main.ts']);
  for(const input of ['bad','{"changes":"../a.ts"}','x'.repeat(300000)]) {
    const bad=run(['--plan'],input);
    assert.equal(bad.status,1);
    assert.equal(bad.stdout,'');
    assert.ok(bad.stderr.length>0);
  }
  assert.equal(run(['--run','anything'],'').status,1);
});
