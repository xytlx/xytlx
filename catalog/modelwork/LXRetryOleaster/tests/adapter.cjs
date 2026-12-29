'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process'),path=require('node:path'),fs=require('node:fs');
const {sample}=require('./fixture.cjs');
const main=process.env.LX_ADAPTER_ENTRY||path.join(__dirname,'../adapter/main.cjs');
const req=(id,method,params={})=>({jsonrpc:'2.0',id,method,params});
const init=req(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'tests',version:'1'}});
const ready=req(undefined,'notifications/initialized');
const tool='lxretryoleaster_compare';
const call=(args,id=3)=>req(id,'tools/call',{name:tool,arguments:args});
function run(...messages){return invoke([], ...messages)}
function invoke(options,...messages){
  assert.ok(fs.existsSync(main),'stdio entry point must exist');
  const input=messages.map(m=>typeof m==='string'?m:JSON.stringify(m)).join('\r\n')+'\n';
  const p=spawnSync(process.execPath,[main,...options],{input,encoding:'utf8',timeout:8000,maxBuffer:2000000});
  assert.equal(p.status,0);assert.equal(p.stderr,'');
  return p.stdout.trim().split('\n').map(s=>JSON.parse(s));
}
test('handshake, notification silence, ping and complete tool schema',()=>{
  const rows=run(init,ready,req('x','ping'),req(2,'tools/list'));
  assert.equal(rows.length,3);
  assert.equal(rows[0].result.protocolVersion,'2025-11-25');
  assert.ok(rows[0].result.capabilities.tools);
  assert.deepEqual(rows[1],{jsonrpc:'2.0',id:'x',result:{}});
  const [t]=rows[2].result.tools;
  assert.equal(t.name,tool);assert.deepEqual(t.inputSchema.required,['models','A','B']);
  assert.equal(t.inputSchema.properties.models.items.properties.events.maxItems,21);
});
test('actual English and Chinese calls differ on custom data and match core',()=>{
  const a=sample(),b=sample();b.language='zh-CN';b.models[0].events[0]={outcome:'ok',ms:77};
  const [,en,zh]=run(init,ready,call(a),call(b,4));
  for(const [row,data,time] of [[en,a,194],[zh,b,77]]){
    assert.equal(row.result.isError,false);
    assert.deepEqual(row.result.structuredContent,require('../adapter/core.cjs').compare(data));
    assert.equal(row.result.structuredContent.A.elapsedMs,time);
    assert.deepEqual(JSON.parse(row.result.content[0].text),row.result.structuredContent);
  }
  assert.match(en.result.content[1].text,/attempt/);
  assert.match(zh.result.content[1].text,/次/);
});
test('Chinese launch localizes tool descriptions and honors an explicit English call',()=>{
  const d=sample();
  d.models[0].events=[{outcome:'ok',ms:4}];
  const [,list,zh,en]=invoke(['--lang=zh-CN'],init,ready,req(2,'tools/list'),call(d),call({...d,language:'en'},4));
  assert.match(list.result.tools[0].inputSchema.properties.models.description,/模型/);
  assert.match(zh.result.content[1].text,/1 次尝试/);
  assert.match(en.result.content[1].text,/1 attempt$/);
});
test('RPC vs domain errors, no echo of unknown input, recover after oversized line',()=>{
  const bad=sample();bad.language='zh-CN';bad.A.retries=-1;bad.private='secret-value';
  const r=run('{',[],req(0,'tools/list'),init,ready,req(2,'bad'),
    req(3,'tools/call',{name:'other'}),call(bad), 'x'.repeat(300000),call(sample(),7));
  assert.deepEqual(r.slice(0,3).map(x=>x.error.code),[-32700,-32600,-32002]);
  assert.equal(r[4].error.code,-32601);assert.equal(r[5].error.code,-32602);
  assert.ok(r[6].result.isError);assert.match(r[6].result.content[0].text,/字段/);
  assert.ok(!JSON.stringify(r).includes('secret-value'));
  assert.equal(r[7].error.code,-32600);assert.equal(r[8].result.structuredContent.B.elapsedMs,20);
});
test('maximum timeline remains usable and malformed calls cannot exit the service',()=>{
  const d=sample();d.A.retries=20;d.A.backoffMs=0;d.B=d.A;
  d.models=Array.from({length:12},(_,i)=>({name:'中'.repeat(62)+i,events:Array(21).fill({outcome:'network',ms:1})}));
  const [,bad,invalid,full]=run(init,ready,req(4,'tools/call',{name:tool,arguments:[]}),call({}),call(d,6));
  assert.equal(bad.error.code,-32602);assert.equal(invalid.result.isError,true);
  assert.equal(full.result.structuredContent.B.attempts,252);
});
