'use strict';
const test=require('node:test');
const a=require('node:assert/strict');
const {spawnSync,spawn}=require('node:child_process');
const {createInterface}=require('node:readline');
const path=require('node:path');
const main=path.resolve(process.env.SEDGE_ADAPTER || path.join(__dirname,'../adapter/main.cjs'));
const files=['view.js','操作.md'];
const finding={id:'u1',file:files[0],start:1,end:2,rule:'width',severity:'low',summary:'Clipped',evidence:'测试文本'};
const session={files,rounds:[{name:'First',reviewed:['view.js'],findings:[finding]},
  {name:'Second',reviewed:['view.js'],findings:[{...finding,id:'u2',severity:'medium'}]}]};
const run=(args,input='')=>spawnSync(process.execPath,[main,...args],{input,encoding:'utf8',timeout:10000});
const msg=(id,method,params={})=>({jsonrpc:'2.0',id,method,params});
const init=msg('i','initialize',{protocolVersion:'2099-01-01',capabilities:{},clientInfo:{name:'probe',version:'1'}});
const ready=msg(undefined,'notifications/initialized');
const call=(id,args)=>msg(id,'tools/call',{name:'review_rounds',arguments:args});
function batch(args,lines){
  const p=run(args,lines.map(x=>typeof x==='string'?x:JSON.stringify(x)).join('\r\n')+'\r\n');
  a.equal(p.status,0,'server should exit cleanly');
  a.equal(p.stderr,'');
  return p.stdout.trimEnd().split('\n').map(x=>JSON.parse(x));
}
test('CLI returns real JSON and localized Markdown, rejects bad arguments without echo',()=>{
  const p=run(['--cli'],JSON.stringify(session,null,2));
  a.equal(p.status,0,'expected working CLI');
  a.equal(JSON.parse(p.stdout).groups[0].occurrences.length,2);
  a.match(run(['--cli','--markdown','--lang','zh-CN'],JSON.stringify(session)).stdout,/复核清单/);
  a.match(run(['--help']).stdout,/--cli/);
  a.match(run(['--lang','zh-CN','--help']).stdout,/标准输入/);
  const bad=run(['--cli'],'secret line');
  a.notEqual(bad.status,0); a.equal(bad.stdout,'');a.doesNotMatch(bad.stderr,/secret/);
  a.notEqual(run(['--other']).status,0);
});
test('handshake, strict ID, malformed line, protocol errors, recovery and tool schema',()=>{
  const r=batch([],['{',null,msg(null,'ping'),msg(0,'tools/list'),init,ready,msg(2,'ping'),
    msg(3,'tools/list'),msg(4,'unknown'),msg(5,'tools/call',{name:'no'}),call(6,{files:['../a'],rounds:[]}),call(7,session)]);
  a.equal(r.length,11);
  a.deepEqual(r.slice(0,4).map(x=>x.error.code),[-32700,-32600,-32600,-32002]);
  a.equal(r[4].id,'i'); a.equal(r[4].result.protocolVersion,'2025-11-25');
  a.deepEqual(r[5].result,{});
  const tool=r[6].result.tools[0];
  a.equal(tool.name,'review_rounds');
  a.ok(tool.inputSchema.properties.rounds.items.properties.findings.items.required.includes('evidence'));
  a.equal(r[7].error.code,-32601);
  a.equal(r[8].error.code,-32602);
  a.equal(r[9].result.isError,true);
  a.deepEqual(r[10].result.structuredContent.next.files,['操作.md']);
  a.equal(JSON.parse(r[10].result.content[0].text).groups[0].severity,'medium');
});
test('localized service recovers after oversized frame, recomputes subsequent cumulative input',()=>{
  const r=batch(['--lang','zh-CN'],[init,ready,'x'.repeat(1048580),msg(2,'tools/list'),call(3,{}),call(4,session),
    call(5,{...session,rounds:[...session.rounds,{name:'第三轮',reviewed:files,findings:[]}]})]);
  a.equal(r[1].error.code,-32600);a.match(r[2].result.tools[0].description,/审查/);
  a.match(r[3].result.content[0].text,/无效/);
  a.equal(r[4].result.structuredContent.next.stop,false);
  a.equal(r[5].result.structuredContent.next.reason,'goals');
});
test('interactive requests work before EOF with fragmented UTF-8 and no notification reply',{timeout:12000},async()=>{
  const p=spawn(process.execPath,[main],{stdio:['pipe','pipe','pipe']});
  const stream=createInterface({input:p.stdout})[Symbol.asyncIterator]();
  async function get(){const line=await stream.next();a.equal(line.done,false);return JSON.parse(line.value);}
  try{
    p.stdin.write(JSON.stringify(init)+'\n');a.equal((await get()).id,'i');
    const wire=Buffer.from(JSON.stringify(ready)+'\n'+JSON.stringify(call('ok',session))+'\n');
    const at=wire.indexOf(Buffer.from('操'))+1;
    p.stdin.write(wire.subarray(0,at));p.stdin.write(wire.subarray(at));
    a.equal((await get()).result.structuredContent.uncovered[0],'操作.md');
  }finally{p.stdin.end();}
});
