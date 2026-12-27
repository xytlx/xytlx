'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const {spawn,spawnSync}=require('node:child_process');
const {once}=require('node:events');
const entry=process.argv[1]&&require('node:path').resolve(process.env.ROOK_ADAPTER||'adapter/main.cjs');
const diff='--- a/a.txt\n+++ b/a.txt\n@@ -1 +1,2 @@\n a\n+中文\n';
const threads=[{path:'a.txt',side:'new',start:2,text:'Review',replies:['Done?']}];
const rpc=(id,method,params={})=>JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n';
const init=rpc(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'qa',version:'1'}})
  +rpc(undefined,'notifications/initialized');
const call=(id,args)=>rpc(id,'tools/call',{name:'review_handoff',arguments:args});
async function send(s,args=[]){
  const p=spawn(process.execPath,[entry,...args],{windowsHide:true,stdio:'pipe'});
  const done=once(p,'close');
  let out='',err='';
  p.stdout.setEncoding('utf8').on('data',c=>out+=c);
  p.stderr.on('data',c=>err+=c);
  const data=Buffer.from(s),i=data.indexOf('中文')+1;
  if(i) p.stdin.write(data.subarray(0,i));
  p.stdin.end(data.subarray(i));
  const [code]=await done;
  a.equal(code,0,'stdio service must run');
  a.equal(err,'');
  a.ok(out.endsWith('\n'));
  return out.trimEnd().split('\n').map(x=>JSON.parse(x));
}
test('initialize, ping, discovery, real bilingual handoff over split UTF-8',async()=>{
  const r=await send(init+rpc(2,'ping')+rpc(3,'tools/list')+call('x',{diff,threads}),['--lang','zh-CN']);
  a.deepEqual(r.map(x=>x.id),[1,2,3,'x']);
  a.equal(r[0].result.protocolVersion,'2025-11-25');
  a.deepEqual(r[1].result,{});
  a.ok(r[2].result.tools.some(x=>x.name==='review_handoff'&&x.description.includes('审阅')));
  const x=r[3].result;
  a.equal(x.structuredContent.actionable[0].anchor.lines[0].text,'中文');
  a.match(x.content[0].text,/待解决/);
  a.match(x.content[0].text,/Done\?/);
  const changed=await send(init+call(7,{diff:diff.replace('中文','update'),threads:x.structuredContent.actionable}));
  a.equal(changed[1].result.structuredContent.rebind.length,1);
});
test('bad JSON, lifecycle, invalid arguments, oversized frame then successful request',async()=>{
  const r=await send('oops\n'+rpc(0,'tools/list')+init.replace('2025-11-25','unknown')+rpc(2,'no')+
    call(3,{diff,threads:null})+call(4,{diff,threads:[{...threads[0],path:'../a.txt'}]})+
    'x'.repeat(4300000)+'\n'+rpc(5,'tools/call',{name:'list_diff',arguments:{diff}})+rpc(6,'ping'));
  a.equal(r[0].error.code,-32700);
  a.ok(r[1].error);
  a.equal(r[2].result.protocolVersion,'2025-11-25');
  a.equal(r[3].error.code,-32601);
  a.equal(r[4].error.code,-32602);
  a.ok(r[5].result.isError);
  a.ok(r[6].error);
  a.equal(r[7].result.structuredContent.files[0].hunks[0].rows[1].new,2);
  a.deepEqual(r[8].result,{});
});
test('help and explicit standalone CLI read stdin',()=>{
  const run=(...args)=>spawnSync(process.execPath,[entry,...args],{input:JSON.stringify({diff,threads}),encoding:'utf8',windowsHide:true});
  a.match(run('--help').stdout,/--lang/);
  a.match(run('--help','--lang','zh-CN').stdout,/审阅/);
  a.match(run('--review').stdout,/a.txt/);
  a.match(run('--review').stdout,/Open/);
  a.notEqual(run('--path','bad').status,0);
});
