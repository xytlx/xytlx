'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const file=path.join(process.env.ADAPTER_DIR||path.join(__dirname,'../adapter'),'main.cjs');
function run(input,args=[]) {
  const p=spawnSync(process.execPath,[file,...args],{input,encoding:'utf8',timeout:10000,maxBuffer:4*1024*1024});
  assert.equal(p.status,0,p.stderr);
  assert.equal(p.stderr,'');
  return p.stdout;
}
const req=(id,method,params)=>JSON.stringify({jsonrpc:'2.0',id,method,params});
const init=(v='2025-11-25')=>req(1,'initialize',{protocolVersion:v,capabilities:{},clientInfo:{name:'demo',version:'1'}});
const ready=req(undefined,'notifications/initialized');
const ping=req('p','ping');
const call=(args,name='generate_types')=>req(3,'tools/call',{name,arguments:args});
const ask={json:'{"tools":[{"id":"read"},{"id":"写"}],"other":42}',path:'$.tools[*].id'};
const exchange=(lines,args)=>run(lines.join('\r\n')+'\n',args).trimEnd().split('\n').map(s=>JSON.parse(s));
test('stdio negotiates, discovers, responds to ping and returns only the requested declaration',()=>{
  const replies=exchange([init(),ready,ping,req(2,'tools/list',{}),call(ask),call({json:'[{"a":true},{}]',mode:'array'})]);
  assert.equal(replies.length,5);
  const [a,b,c,d,e]=replies;
  assert.equal(a.result.protocolVersion,'2025-11-25');
  assert.ok(a.result.capabilities.tools);
  assert.deepEqual(b,{jsonrpc:'2.0',id:'p',result:{}});
  assert.equal(c.result.tools[0].name,'generate_types');
  assert.deepEqual(c.result.tools[0].inputSchema.required,['json']);
  assert.equal(d.result.content[0].text,'export type SelectedValue = "read" | "写";');
  assert.match(e.result.content[0].text,/readonly a\?: true/);
});
test('malformed input, lifecycle, validation and tool errors are recoverable',()=>{
  const replies=exchange(['{', '[]',call(ask),init('future'),ready,req(9,'missing'),call(ask,'missing'),
    call({json:'1',file:'not-read'}),call({json:123}),call({json:'{"x":1,"x":2}'}),call({...ask,path:'../outside'}),
    call({json:'1e999'}),call({json:' '.repeat(262145)}),req(undefined,'notifications/example'),ping]);
  assert.deepEqual(replies.slice(0,3).map(r=>r.error.code),[-32700,-32600,-32002]);
  assert.equal(replies[3].result.protocolVersion,'2025-11-25');
  assert.deepEqual(replies.slice(4,8).map(r=>r.error.code),[-32601,-32602,-32602,-32602]);
  for (const r of replies.slice(8,-1)) assert.equal(r.result.isError,true);
  assert.equal(replies.at(-1).id,'p');
  assert.equal(replies.length,13);
});
test('line size guard drains a bad frame, then accepts another valid call',()=>{
  const reply=exchange([init('2025-06-18'),ready,'a'.repeat(2100000),call(ask)]);
  assert.equal(reply[0].result.protocolVersion,'2025-06-18');
  assert.equal(reply[1].error.code,-32700);
  assert.match(reply[2].result.content[0].text,/写/);
});
test('explicit Chinese changes help, descriptions and errors, never generated code',()=>{
  assert.match(run('',['--help']),/Usage/);
  assert.match(run('',['--lang','zh-CN','--help']),/用法/);
  const [,list,bad,ok]=exchange([init(),ready,req(2,'tools/list'),call({json:'[1,]'}),call(ask)],['--lang','zh-CN']);
  assert.match(list.result.tools[0].description,/类型/);
  assert.match(bad.result.content[0].text,/行/);
  assert.equal(ok.result.content[0].text,'export type SelectedValue = "read" | "写";');
});
