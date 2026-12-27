'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {spawn,spawnSync}=require('node:child_process');
const {createInterface}=require('node:readline');
const main=process.env.LARK_ADAPTER || require.resolve('../adapter/main.cjs');
const version='2025-11-25';
const input={target:'a\n  b',line:2,snippet:'if ok:\n    go()'};
const expected='  if ok:\n    go()';
const request=(id,method,params={})=>({jsonrpc:'2.0',id,method,params});
const init=(v=version)=>request(1,'initialize',{protocolVersion:v,clientInfo:{name:'test',version:'1'},capabilities:{}});
const ready=request(undefined,'notifications/initialized');
const call=(id,args=input,name='match_indent')=>request(id,'tools/call',{name,arguments:args});
const line=obj=>JSON.stringify(obj)+'\n';
function batch(list, flags=[]) {
  const input=list.map(o=>typeof o==='string'?o+'\n':line(o)).join('');
  const p=spawnSync(process.execPath,[main,...flags],{input,encoding:'utf8',timeout:10000});
  assert.equal(p.status,0,p.stderr);
  assert.equal(p.stderr,'');
  return p.stdout.trimEnd().split('\n').map(s=>JSON.parse(s));
}
test('interactive handshake, split UTF-8, CRLF, notifications, discovery and output', {timeout:12000},async t=>{
  const p=spawn(process.execPath,[main]);
  t.after(()=>p.kill());
  const iterator=createInterface({input:p.stdout})[Symbol.asyncIterator]();
  const read=async()=>JSON.parse((await iterator.next()).value);
  p.stdin.write(line(init()).replace('\n','\r\n'));
  const hello=await read();
  assert.equal(hello.result.protocolVersion,version);
  assert.deepEqual(hello.result.capabilities.tools,{});
  p.stdin.write(line(ready)+line(request(2,'ping'))+line(request('three','tools/list')));
  assert.deepEqual(await read(),{jsonrpc:'2.0',id:2,result:{}});
  const tool=(await read()).result.tools[0];
  assert.equal(tool.name,'match_indent');
  assert.equal(tool.inputSchema.additionalProperties,false);
  assert.match(tool.description,/indent/i);
  const bytes=Buffer.from(line(call(4,{...input,snippet:'中文\r\n    ok'})));
  const cut=bytes.indexOf('中')+1;
  p.stdin.write(bytes.subarray(0,cut));
  p.stdin.write(bytes.subarray(cut));
  const r=(await read()).result;
  assert.equal(r.structuredContent.code,'  中文\r\n    ok');
  assert.equal(r.structuredContent.analysis.level,1);
  assert.deepEqual(JSON.parse(r.content[0].text),r.structuredContent);
  p.stdin.end();
  assert.equal((await iterator.next()).done,true);
});
test('malformed, invalid, excessive, out of order and unknown messages recover',()=>{
  const out=batch(['{','[]',call(0),request(1,'initialize'),init('unsupported'),call(2),ready,
    request(undefined,'other'),request(3,'nothing'),call(4,input,'bogus'),
    call(5,{...input,path:'anything'}),call(6,{...input,line:99}),call(7,{...input,level:false}),
    call(8,{...input,snippet:'x'.repeat(65537)}),'x'.repeat(1100000),call(9)]);
  assert.equal(out.length,14);
  assert.deepEqual(out.slice(0,4).map(x=>x.error.code),[-32700,-32600,-32002,-32602]);
  assert.equal(out[4].result.protocolVersion,version);
  assert.equal(out[5].error.code,-32002);
  assert.equal(out[6].error.code,-32601);
  assert.equal(out[7].error.code,-32602);
  for(const r of out.slice(8,12)) assert.equal(r.result.isError,true);
  assert.equal(out[12].error.code,-32600);
  assert.equal(out[13].result.structuredContent.code,expected);
});
test('Chinese descriptions, warnings, error, unchanged protected code',()=>{
  const snippet='s = """\n   raw\n"""';
  const out=batch([init(),ready,request(2,'tools/list'),call(3,{...input,snippet}),call(4,{})],['--lang','zh-CN']);
  assert.match(out[1].result.tools[0].description,/缩进/);
  const value=out[2].result.structuredContent;
  assert.equal(value.protected,true);
  assert.equal(value.code,snippet);
  assert.match(value.warnings.join(''),/多行/);
  assert.match(out[3].result.content[0].text,/参数/);
});
test('CLI help, invalid locale fallback, one-shot mode, invalid arguments',()=>{
  const cli=(args,input='')=>spawnSync(process.execPath,[main,...args],{input,encoding:'utf8',timeout:8000});
  assert.match(cli(['--help']).stdout,/Usage/);
  assert.match(cli(['--help','--lang','zh-CN']).stdout,/用法/);
  assert.match(cli(['--lang','xx','--help']).stdout,/Usage/);
  assert.equal(JSON.parse(cli(['--match'],JSON.stringify(input,null,2)).stdout).code,expected);
  assert.equal(cli(['--match'],'{}').status,1);
  assert.equal(cli(['--path']).status,1);
  assert.equal(cli([]).stdout,'');
});
