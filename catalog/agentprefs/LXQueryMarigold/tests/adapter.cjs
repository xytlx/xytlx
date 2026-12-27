'use strict';
const {spawnSync,spawn} = require('node:child_process');
const path=require('node:path');
const assert=require('node:assert/strict');
const test=require('node:test');
const main=path.resolve(process.argv[2] || process.env.MARIGOLD_MAIN || path.join(__dirname,'../adapter/main.cjs'));
const rpc=(id,method,params={})=>({jsonrpc:'2.0',...(id===undefined?{}:{id}),method,params});
const init=(protocolVersion='2025-11-25')=>rpc(1,'initialize',{protocolVersion,capabilities:{},clientInfo:{name:'test',version:'1'}});
const ready=rpc(undefined,'notifications/initialized');
const call=(id,name,args)=>rpc(id,'tools/call',{name,arguments:args});
const sheet={id:'a',version:'3',title:'桌面 🍊',questions:[{id:'q',version:'1',prompt:'Size?',options:['A5','A4']}]};
function run(lines,args=[]){
  const child=spawnSync(process.execPath,[main,...args],{input:lines.map(x=>typeof x==='string'?x:JSON.stringify(x)).join('\r\n')+'\n',encoding:'utf8',timeout:30000,windowsHide:true});
  assert.equal(child.status,0,child.stderr);assert.equal(child.stderr,'');
  return child.stdout.trim().split('\n').map(line=>JSON.parse(line));
}
test('live creation and verification over a single, fragmented stdio stream',{timeout:45000},async t=>{
  const child=spawn(process.execPath,[main],{windowsHide:true});
  t.after(()=>child.kill());
  const lines=require('node:readline').createInterface({input:child.stdout})[Symbol.asyncIterator]();
  const read=async()=>JSON.parse((await lines.next()).value);
  const send=x=>child.stdin.write(JSON.stringify(x)+'\n');
  send(init());assert.equal((await read()).result.protocolVersion,'2025-11-25');
  send(ready);send(rpc(2,'ping'));assert.deepEqual((await read()).result,{});
  send(rpc(3,'tools/list'));const tools=(await read()).result.tools;
  assert.deepEqual(tools.map(x=>x.name),['create_sheet','check_reply']);
  const raw=Buffer.from(JSON.stringify(call('four','create_sheet',{sheet}))+'\n');
  const cut=raw.indexOf('🍊')+2;
  child.stdin.write(raw.subarray(0,cut));child.stdin.write(raw.subarray(cut));
  const res=await read();assert.equal(res.id,'four');assert.deepEqual(res.result.structuredContent,sheet);
  assert.deepEqual(JSON.parse(res.result.content[0].text),sheet);
  const reply={sheet:res.result.structuredContent,answers:[{id:'q',choice:'A4'}]};
  send(call(5,'check_reply',{original:sheet,reply}));
  assert.equal((await read()).result.structuredContent.items[0].answer.choice,'A4');
  reply.sheet.questions[0].options.reverse();
  send(call(6,'check_reply',{original:sheet,reply}));
  assert.equal((await read()).result.structuredContent.items[0].status,'conflict');
  child.stdin.end();
});
test('protocol, size and validation errors recover with clean stdout',()=>{
  const out=run(['{','[]',rpc(0,'tools/list'),init('unknown'),ready,rpc(undefined,'notifications/other'),rpc(2,'unknown'),call(3,'other',{}),call(4,'create_sheet',{sheet,path:'no'}),call(5,'create_sheet',{sheet:{...sheet,questions:[]}}),'x'.repeat(2100000),rpc(6,'ping')]);
  assert.equal(out.length,10);assert.equal(out[0].error.code,-32700);
  assert.equal(out[1].error.code,-32600);assert.ok(out[2].error);
  assert.equal(out[3].result.protocolVersion,'2025-11-25');
  assert.equal(out[4].error.code,-32601);assert.equal(out[5].error.code,-32602);
  for(const i of [6,7])assert.ok(out[i].result?.isError||out[i].error);
  assert.ok(out[8].error);assert.deepEqual(out.at(-1).result,{});
});
test('language flag, fallback and help',()=>{
  const out=run([init(),ready,rpc(2,'tools/list')],['--lang','zh-CN']);
  assert.match(out.at(-1).result.tools[0].description,/问题/);
  for(const [lang,expect] of [['zh-CN',/用法/],['en',/Usage/],['xx',/Usage/]]){
    const r=spawnSync(process.execPath,[main,'--lang',lang,'--help'],{encoding:'utf8',windowsHide:true});
    assert.equal(r.status,0);assert.match(r.stdout,expect);
  }
});
