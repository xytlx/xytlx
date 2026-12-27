'use strict';
const {test}=require('node:test');
const a=require('node:assert/strict');
const {spawn,spawnSync}=require('node:child_process');
const {createInterface}=require('node:readline');
const {once}=require('node:events');
const main=process.env.ADAPTER_MAIN||require('node:path').resolve(__dirname,'../adapter/main.cjs');
const v='2025-11-25';
const graph={nodes:[{id:'q',parent:null,role:'user',content:'Tea?'},{id:'r',parent:'q',role:'assistant',content:'Green.'}]};
const branch={graph,nodeId:'q',mode:'rewrite',content:'哪种茶？\n🍵'};
const args={graph,nodeId:'r'};
const msg=(id,method,params)=>JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n';
const init=version=>msg(1,'initialize',{protocolVersion:version,capabilities:{},clientInfo:{name:'fixture',version:'1'}});
const ready=msg(undefined,'notifications/initialized');
const call=(id,name,p)=>msg(id,'tools/call',{name,arguments:p});
function invoke(input,flags=[]){
  const out=spawnSync(process.execPath,[main,...flags],{encoding:'utf8',input,timeout:10000});
  a.equal(out.status,0,out.stderr);a.equal(out.stderr,'');
  return out.stdout;
}
const exchange=(input,flags)=>invoke(input,flags).trimEnd().split('\n').map(row=>JSON.parse(row));
test('interactive stdio splits UTF-8 across writes and returns a reusable branch before EOF',{timeout:12000},async t=>{
  const proc=spawn(process.execPath,[main],{stdio:'pipe'});
  t.after(()=>{if(proc.exitCode===null) proc.kill()});
  const lines=createInterface({input:proc.stdout})[Symbol.asyncIterator]();
  const read=async id=>{
    const line=await lines.next();a.ok(!line.done);
    const m=JSON.parse(line.value);a.equal(m.id,id);a.equal(m.jsonrpc,'2.0');return m.result;
  };
  proc.stdin.write(init(v).replace('\n','\r\n'));
  a.equal((await read(1)).protocolVersion,v);
  proc.stdin.write(ready+msg(2,'ping')+msg(3,'tools/list',{}));
  a.deepEqual(await read(2),{});
  const list=(await read(3)).tools;
  a.deepEqual(list.map(t=>t.name),['create_branch','extract_path']);
  a.ok(list.every(t=>t.inputSchema.properties.graph && t.inputSchema.required.includes('nodeId')));
  const wire=Buffer.from(call('new','create_branch',branch));
  const pos=wire.indexOf('🍵')+1;
  proc.stdin.write(wire.subarray(0,pos));proc.stdin.write(wire.subarray(pos));
  const out=await read('new'),data=out.structuredContent;
  a.deepEqual(JSON.parse(out.content[0].text),data);
  a.equal(data.nodes.length,3);a.equal(data.nodes[2].draft,true);
  proc.stdin.write(call(4,'extract_path',{graph:data,nodeId:data.right})+call(5,'extract_path',{graph:data,nodeId:'r'}));
  a.deepEqual((await read(4)).structuredContent.messages.map(x=>x.content),[branch.content]);
  a.deepEqual((await read(5)).structuredContent.messages.map(x=>x.id),['q','r']);
  const closed=once(proc,'close');proc.stdin.end();
  a.equal((await closed)[0],0);
});
test('recovers from lifecycle, framing, bad parameters, duplicate keys and graph failures',()=>{
  const bad={nodes:[{...graph.nodes[0],parent:'q'}]};
  const out=exchange(msg(9,'tools/list')+init('unknown')+msg(8,'tools/list')+ready+
    '[]\n{\n'+msg(10,'unknown')+call(11,'other',{})+call(12,'extract_path',{...args,path:'../ignored'})+
    call(13,'extract_path',{graph:bad,nodeId:'q'})+call(14,'create_branch',{...branch,content:3})+
    call(15,'extract_path',{...args,nodeId:'none'})+'{"x":3,"x":4}\n'+'x'.repeat(4194305)+'\n'+
    msg(undefined,'notifications/cancelled',{})+call(16,'extract_path',args));
  a.equal(out.length,14);
  a.equal(out[1].result.protocolVersion,v);
  for(const i of [0,2,3,4,5,6,7,9,11,12]) a.ok(out[i].error?.code);
  for(const i of [8,10]) a.equal(out[i].result.isError,true);
  a.equal(out[13].result.structuredContent.messages.length,2);
});
test('Chinese descriptions, help and standalone calls',()=>{
  const flags=['--lang','zh-CN'];
  a.match(exchange(init(v)+ready+msg(2,'tools/list'),flags)[1].result.tools[0].description,/分支/);
  a.match(invoke('',[...flags,'--help']),/草稿/);
  a.match(invoke('',['--help']),/extract_path/);
  a.match(invoke('',['--lang','invalid','--help']),/Usage/);
  const draft=JSON.parse(invoke(JSON.stringify({...branch,mode:'continue',role:'assistant'})+'\n',['--call','create_branch']));
  a.equal(draft.nodes[2].parent,'q');a.equal(draft.nodes[2].draft,true);
  a.equal(JSON.parse(invoke(JSON.stringify(args),['--call','extract_path'])).messages[1].content,'Green.');
});
