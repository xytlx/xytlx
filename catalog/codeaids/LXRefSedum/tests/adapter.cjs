'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {spawnSync,spawn} = require('node:child_process');
const path = require('node:path');
const {once} = require('node:events');
const {createInterface} = require('node:readline');
const entry = path.join(__dirname,'../adapter/main.cjs');
function run(args,input=''){
  const r=spawnSync(process.execPath,[entry,...args],{encoding:'utf8',input,timeout:12000});
  assert.equal(r.error,undefined);
  return r;
}
const yaml='seed: &cfg\n  code: "099"\n任务:\n  <<: *cfg';
const request=(id,method,params)=>JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n';
const init=request(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'test',version:'1'}});
const ready=request(undefined,'notifications/initialized');
const call=(id,args)=>request(id,'tools/call',{name:'expand_yaml',arguments:args});
test('CLI stdin, clean YAML, JSON trace and translated diagnostics',()=>{
  const a=run(['--expand'],yaml);
  assert.equal(a.status,0);
  assert.equal(a.stdout,'seed:\n  code: "099"\n任务:\n  code: "099"\n');
  assert.equal(a.stderr,'');
  assert.equal(JSON.parse(run(['--json'],yaml).stdout).rows[3].sourceLine,2);
  assert.match(run(['--help']).stdout,/YAML/);
  assert.match(run(['--lang','zh-CN','--help']).stdout,/输入/);
  assert.match(run(['--lang','bad','--help']).stdout,/stdin/);
  const error=run(['--lang','zh-CN','--expand'],'a: 7\nb: *missing');
  assert.notEqual(error.status,0);
  assert.equal(error.stdout,'');
  assert.match(error.stderr,/2.*锚点/);
  assert.notEqual(run(['--json'],'x'.repeat(65537)).status,0);
  assert.notEqual(run(['--file','unused']).status,0);
});
for(const lang of ['en','zh-CN']) test('live stdio '+lang+' handshake, partial frame, listed schema and actual merge',{timeout:14000},async()=>{
  const p=spawn(process.execPath,[entry,...(lang==='en'?[]:['--lang',lang])]);
  const out=createInterface({input:p.stdout})[Symbol.asyncIterator]();
  let err='';
  p.stderr.on('data',b=>{err+=b});
  const end=once(p,'close');
  async function next(id){
    const r=JSON.parse((await out.next()).value);
    assert.equal(r.jsonrpc,'2.0');assert.equal(r.id,id);
    return r;
  }
  try{
    p.stdin.write(init.slice(0,24));p.stdin.write(init.slice(24));
    assert.equal((await next(1)).result.protocolVersion,'2025-11-25');
    p.stdin.write(ready+request(2,'ping')+request(3,'tools/list'));
    assert.deepEqual((await next(2)).result,{});
    const t=(await next(3)).result.tools[0];
    assert.equal(t.name,'expand_yaml');
    assert.equal(t.inputSchema.additionalProperties,false);
    assert.deepEqual(t.inputSchema.required,['yaml']);
    assert.match(t.description,lang==='en'?/Expand/:/展开/);
    p.stdin.write(call(4,{yaml:'a: 1\nb: *notHere'})+call(5,{yaml}));
    const bad=(await next(4)).result;
    assert.equal(bad.isError,true);
    const info=JSON.parse(bad.content[0].text);
    assert.equal(info.line,2);
    assert.match(info.message,lang==='en'?/anchor/:/锚点/);
    const result=(await next(5)).result;
    assert.equal(result.isError,false);
    assert.deepEqual(result.structuredContent,JSON.parse(result.content[0].text));
    assert.match(result.structuredContent.yaml,/任务:\n  code: "099"/);
    assert.equal(result.structuredContent.rows[3].via[0].line,4);
    p.stdin.end();
    assert.equal((await end)[0],0);assert.equal(err,'');
  } finally {if(p.exitCode===null) p.kill();}
});
test('invalid RPC, limits, extra paths and unknown tools cannot poison later calls',()=>{
  const r=run([],request(0,'tools/list')+init.replace('2025-11-25','older')+ready+
    'bad\n[]\n'+call(4,{yaml:1})+call(5,{yaml,path:'private'})+
    request(6,'tools/call',{name:'other',arguments:{}})+request(7,'other')+
    '1'.repeat(550000)+'\n'+request('ok','ping')+call(8,{yaml}));
  const replies=r.stdout.trim().split('\n').map(s=>JSON.parse(s));
  assert.equal(replies[0].error.code,-32002);
  assert.equal(replies[1].result.protocolVersion,'2025-11-25');
  assert.deepEqual(replies.slice(2,9).map(x=>x.error.code),[-32700,-32600,-32602,-32602,-32602,-32601,-32700]);
  assert.equal(replies[9].id,'ok');
  assert.equal(replies[10].result.structuredContent.rows[3].sourceLine,2);
  assert.equal(r.stderr,'');
});
