'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {spawn,spawnSync}=require('node:child_process');
const {createInterface}=require('node:readline');
const {once}=require('node:events');
const path=require('node:path');
const fs=require('node:fs');
const core=require('../adapter/core.cjs');
const root=process.env.ADAPTER_DIR || path.join(__dirname,'..','adapter');
const entry=path.join(root,'main.cjs');
const rpc=(id,method,params={})=>({jsonrpc:'2.0',id,method,params});
const init=rpc(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'test',version:'1'}});
const ready={jsonrpc:'2.0',method:'notifications/initialized'};
const call=(name,args={})=>rpc(4,'tools/call',{name,arguments:args});
const sample=()=>core.seal('Hidden prefix\n原句🙂 end',[{id:'n8',text:'简述',refs:[{start:14,end:18,quote:'原句🙂'}]}]);
function session(t,...args){
  assert.ok(fs.existsSync(entry),'stdio entry point required');
  const p=spawn(process.execPath,[entry,...args],{stdio:'pipe'});
  const lines=createInterface({input:p.stdout})[Symbol.asyncIterator]();
  const done=once(p,'close');
  let err='';
  p.stderr.on('data',s=>err+=s);
  t.after(()=>{if(p.exitCode===null)p.kill()});
  const send=x=>p.stdin.write((typeof x==='string'?x:JSON.stringify(x))+'\n');
  const ask=async x=>{send(x); const msg=JSON.parse((await lines.next()).value);
    assert.equal(msg.jsonrpc,'2.0');return msg;};
  const hello=async()=>{assert.equal((await ask(init)).result.protocolVersion,'2025-11-25');send(ready)};
  const finish=async()=>{p.stdin.end();assert.equal((await done)[0],0,err);assert.ok((await lines.next()).done);assert.equal(err,'')};
  return {send,ask,hello,finish,p};
}
test('handshake, demo, fragmented frames, notification silence, error recovery',{timeout:60000},async t=>{
  const s=session(t,'--demo');
  assert.ok((await s.ask(rpc(0,'tools/list'))).error);
  await s.hello();
  assert.deepEqual((await s.ask(rpc(2,'ping'))).result,{});
  const tools=(await s.ask(rpc(3,'tools/list'))).result.tools;
  assert.deepEqual(tools.map(x=>x.name),['list_notes','recall_note']);
  assert.match(tools[0].description,/notes/i);
  assert.equal((await s.ask('{')).error.code,-32700);
  assert.equal((await s.ask('x'.repeat(8500000))).error.code,-32700);
  for(const bad of [[],rpc(6,'no'),rpc(7,'tools/call'),call('other'),call('list_notes',{path:'any.json'}),call('recall_note',{id:'n1',context:'2'})])
    assert.ok((await s.ask(bad)).error);
  for(const bad of [{id:'n9'},{id:'n1',passage:10}])
    assert.equal((await s.ask(call('recall_note',bad))).result.isError,true);
  s.p.stdin.write('{"jsonrpc":"2.0",');
  assert.equal((await s.ask('"id":"ok","method":"ping"}\r')).id,'ok');
  const answer=(await s.ask(call('recall_note',{id:'n1',passage:1}))).result;
  assert.equal(JSON.parse(answer.content[0].text).passages[0].quote,'Keep the gate open until noon.');
  await s.finish();
});
test('inline data validation, Chinese mode and exact retrieval',{timeout:45000},async t=>{
  const archive=await sample();
  const s=session(t,'--lang','zh-CN');
  await s.hello();
  assert.match((await s.ask(rpc(3,'tools/list'))).result.tools[0].description,/摘要/);
  for(const bad of [undefined,{...archive,source:'other'}, {...archive,digest:'changed'}])
    assert.match((await s.ask(call('list_notes',{archive:bad}))).result.content[0].text,/归档|失配/);
  const res=await s.ask(call('recall_note',{id:'n8',archive,context:2}));
  const p=JSON.parse(res.result.content[0].text).passages[0];
  assert.equal(p.quote,'原句🙂');assert.equal(p.after,' e');
  assert.ok(!JSON.stringify(res).includes('Hidden'));
  await s.finish();
});
test('one startup snapshot, no client override, no arbitrary path', {timeout:45000},async t=>{
  const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'recall-'));
  const file=path.join(dir,'one file.json');
  t.after(()=>{fs.unlinkSync(file);fs.rmdirSync(dir)});
  const archive=await sample();
  fs.writeFileSync(file,JSON.stringify(archive));
  const s=session(t,'--archive',file);
  await s.hello();
  fs.writeFileSync(file,'{}');
  const res=await s.ask(call('list_notes'));
  assert.equal(JSON.parse(res.result.content[0].text).notes[0].text,'简述');
  assert.ok(!JSON.stringify(res).includes('原句'));
  assert.ok((await s.ask(call('list_notes',{archive}))).error);
  assert.ok((await s.ask(call('recall_note',{id:'n8',file}))).error);
  await s.finish();
  for(const args of [['--archive',file],['--archive',entry],['--archive','//server/share/a.json'],['--archive'],['--demo','--archive',file]]){
    const r=spawnSync(process.execPath,[entry,...args],{encoding:'utf8',timeout:12000});
    assert.equal(r.status,1);assert.equal(r.stdout,'');assert.ok(!r.stderr.includes(dir));
  }
});
test('help is bilingual, invalid preference falls back to English',()=>{
  for(const lang of ['zh-CN','fr']){
    const r=spawnSync(process.execPath,[entry,'--lang',lang,'--help'],{encoding:'utf8'});
    assert.equal(r.status,0);assert.match(r.stdout,lang==='zh-CN'?/归档/:/archive/);
  }
});
