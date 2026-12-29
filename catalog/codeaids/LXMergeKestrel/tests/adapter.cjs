'use strict';
const test=require('node:test');
const a=require('node:assert/strict');
const path=require('node:path');
const {spawn,spawnSync}=require('node:child_process');
const {createInterface}=require('node:readline');
const entry=path.join(__dirname,'../adapter/main.cjs');
const text='前\n<<<<<<< me\none\n||||||| base\nzero\n=======\ntwo\n>>>>>>> you\n后';
const call=(args,input='')=>spawnSync(process.execPath,[entry,...args],{encoding:'utf8',input});
const request=(method,id,params={})=>({jsonrpc:'2.0',method,id,params});
const init=request('initialize',1,{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'check',version:'1'}});
const ready=request('notifications/initialized');
const tool=(name,args,id=3)=>request('tools/call',id,{name,arguments:args});
const batch=rows=>rows.map(x=>typeof x==='string'?x:JSON.stringify(x)).join('\n')+'\n';
test('CLI inspects stdin, merges explicitly and rejects unknown paths',()=>{
  const res=call(['inspect'],text);
  a.equal(res.status,0); const {version,sourceId,blocks}=JSON.parse(res.stdout);
  a.equal(blocks[0].base,'zero\n');
  const args={text,version,sourceId,choices:[{id:1,choice:'theirs'}]};
  const out=call(['merge'],JSON.stringify(args));
  a.equal(out.stdout,'前\ntwo\n后');a.equal(out.stderr,'');
  a.match(call(['--lang','zh-CN','--help']).stdout,/冲突/);
  a.notEqual(call(['inspect','file.txt']).status,0);
  a.notEqual(call(['inspect'],Buffer.from([255])).status,0);
  a.notEqual(call(['merge'],'bad').status,0);
});
test('protocol covers framing, pre-init gating, negotiation, recovery and bounded payload',()=>{
  const res=call([],batch(['{',request('tools/list',0),{...init,params:{...init.params,protocolVersion:'future'}},
    ready,request('ping',2),request('tools/list',3),request('bad',4),tool('unknown',{}),
    tool('inspect_conflicts',{text,path:'ignore'}),'x'.repeat(8*1024*1024+1),request('ping',9)]));
  a.equal(res.status,0);a.equal(res.stderr,'');
  const rows=res.stdout.trim().split('\n').map(x=>JSON.parse(x));
  a.equal(rows.length,10);
  a.equal(rows[0].error.code,-32700);
  a.ok(rows[1].error);a.equal(rows[2].result.protocolVersion,'2025-11-25');
  a.deepEqual(rows[3].result,{});
  a.equal(rows[4].result.tools.length,2);
  a.equal(rows[5].error.code,-32601);
  a.ok(rows[6].error);a.ok(rows[7].error||rows[7].result.isError);
  a.ok(rows[8].error);a.equal(rows[9].id,9);
});
for(const lang of ['en','zh-CN']) test('interactive MCP decisions, rejected replay and recovery in '+lang,{timeout:15000},async t=>{
  const proc=spawn(process.execPath,[entry,'--lang',lang]);
  t.after(()=>proc.stdin.end());
  const lines=createInterface({input:proc.stdout})[Symbol.asyncIterator]();
  let errors=''; proc.stderr.on('data',c=>errors+=c);
  const send=async (...rs)=>{
    const data=Buffer.from(batch(rs));
    proc.stdin.write(data.subarray(0,5));proc.stdin.write(data.subarray(5));
    const r=await lines.next(); a.equal(r.done,false);
    return JSON.parse(r.value);
  };
  const hello=await send(init);
  a.equal(hello.result.serverInfo.version,'0.1.1');
  const list=(await send(ready,request('tools/list',2))).result.tools;
  a.deepEqual(list.map(x=>x.name),['inspect_conflicts','merge_conflicts']);
  a.match(list[0].description,lang==='en'?/conflict/:/冲突/);
  const read=(await send(tool('inspect_conflicts',{text}))).result;
  const {version,sourceId,blocks}=JSON.parse(read.content[0].text);
  a.equal(blocks[0].ours,'one\n');
  const args={text,version,sourceId,choices:[{id:1,choice:'manual',text:'三'}]};
  for(const arg of [{...args,version:2},{...args,text:text+'!'},{...args,choices:[]}]){
    const failed=(await send(tool('merge_conflicts',arg))).result;
    a.equal(failed.isError,true);
    if(lang!=='en') a.match(failed.content[0].text,/[\u4e00-\u9fff]/);
  }
  const result=(await send(tool('merge_conflicts',args))).result;
  a.deepEqual(JSON.parse(result.content[0].text),{text:'前\n三\n后'});
  a.equal(errors,'');
});
