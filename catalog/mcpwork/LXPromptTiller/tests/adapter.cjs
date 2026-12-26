'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const pack = require('./fixture.cjs');
const main=path.resolve(process.env.ADAPTER_MAIN || path.join(__dirname,'../adapter/main.cjs'));
const info={name:'LocalTest',version:'1'};
const request=(id,method,params)=>({jsonrpc:'2.0',id,method,params});
const start=(protocolVersion='2025-11-25')=>[request(0,'initialize',{protocolVersion,clientInfo:info,capabilities:{}}),request(undefined,'notifications/initialized')];
function run(t,frames=[],options=[],data=JSON.stringify(pack)){
  const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'lx-test-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const file=path.join(dir,'test pack.json');
  if(data!==null) fs.writeFileSync(file,data);
  const result=spawnSync(process.execPath,[main,...options,...(data===null?[]:[file])],{
    encoding:'utf8',timeout:8000,input:frames.map(x=>typeof x==='string'?x:JSON.stringify(x)).join('\n')+'\n'});
  assert.ifError(result.error);
  return result;
}
function exchange(t,frames){
  const r=run(t,frames);
  assert.equal(r.status,0,r.stderr);
  assert.equal(r.stderr,'');
  return r.stdout.trim().split('\n').map(s=>JSON.parse(s));
}
test('English and Chinese help go only to stderr, bad pack does not start',t=>{
  for(const lang of ['en','zh-CN']){
    const r=run(t,[],['--lang',lang,'--help'],null);
    assert.equal(r.status,0);
    assert.equal(r.stdout,'');
    assert.match(r.stderr,lang==='en'?/Usage/:/用法/);
  }
  for(const data of [null,'{}','{','x'.repeat(1048577)]){
    const r=run(t,[],[],data);
    assert.equal(r.status,2);
    assert.equal(r.stdout,'');
  }
});
test('actual stdio handshake, notifications silent, discovery excludes message bodies, exact get',t=>{
  const out=exchange(t,[...start(),request('p','ping'),request(2,'prompts/list'),request(3,'prompts/get',{name:'gallery',arguments:{work:'星\n$&{{hint}}'}})]);
  assert.deepEqual(out.map(x=>x.id),[0,'p',2,3]);
  assert.deepEqual(out[0].result.capabilities,{prompts:{listChanged:false}});
  assert.deepEqual(out[1].result,{});
  assert.deepEqual(out[2].result.prompts,pack.prompts.map(({messages,...rest})=>rest));
  assert.deepEqual(out[3].result.messages.map(m=>m.content.text),['Show 星\n$&{{hint}}.','Which part?','星\n$&{{hint}}:']);
});
test('invalid client data cannot terminate the process or leak values',t=>{
  const frames=['{','null',request(1,'prompts/list'),...start('2099-01-01'),
    request(2,'other'),request(3,'prompts/get',{name:'nope'}),
    ...[{},[],{work:3},{work:'red',ghost:'SECRET'}].map((args,i)=>request(i+4,'prompts/get',{name:'gallery',arguments:args})),
    '{"jsonrpc":"2.0","id":8,"method":"prompts/get","params":{"name":"gallery","arguments":{"work":"x","work":"y"}}}',
    request(9,'prompts/list',{cursor:'bad'}),request(10,'ping')];
  const out=exchange(t,frames);
  assert.equal(out[3].result.protocolVersion,'2025-11-25');
  assert.deepEqual(out.map(x=>x.error?.code||0),[-32700,-32600,-32002,0,-32601,-32602,-32602,-32602,-32602,-32602,-32602,-32602,0]);
  assert.doesNotMatch(JSON.stringify(out),/SECRET/);
});
test('older handshake and modern per-request metadata both support discovery',t=>{
  assert.equal(exchange(t,start('2024-11-05'))[0].result.protocolVersion,'2024-11-05');
  const meta=v=>({'io.modelcontextprotocol/protocolVersion':v,'io.modelcontextprotocol/clientInfo':info,'io.modelcontextprotocol/clientCapabilities':{}});
  const _meta=meta('2026-07-28');
  const out=exchange(t,[request(1,'server/discover',{_meta:meta('2099-07-28')}),request(2,'server/discover',{_meta}),
    request(3,'prompts/list',{_meta}),request(4,'prompts/get',{_meta,name:'second',arguments:{work:'ok'}})]);
  assert.equal(out[0].error.code,-32022);
  assert.ok(out[1].result.supportedVersions.includes('2026-07-28'));
  assert.equal(out[2].result.cacheScope,'private');
  assert.equal(out[3].result.resultType,'complete');
  assert.equal(out[3].result.messages[0].content.text,'Show ok.');
});
