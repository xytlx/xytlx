'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {spawnSync,spawn}=require('node:child_process');
const {once}=require('node:events');
const {createInterface}=require('node:readline');
const fs=require('node:fs');
const path=require('node:path');
const folder=path.resolve(process.env.PARTERRE_ADAPTER || path.join(__dirname,'../adapter'));
const main=path.join(folder,'main.cjs');
const file=path.join(folder,'sample.json');
const args=['--catalog',file,'--role','Reviewer'];
function run(argv,input='') {
  const res=spawnSync(process.execPath,[main,...argv],{input,encoding:'utf8',timeout:8000});
  assert.ifError(res.error);
  return res;
}
const req=(id,method,params={})=>JSON.stringify({jsonrpc:'2.0',id,method,params});
const init=req(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'test',version:'1'}});
const ready=JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'});
const call=(id,name,a)=>req(id,'tools/call',{name,arguments:a});
const read=call('doc','read_skill',{id:'s1'});
function rpc(lines,argv=args){
  const out=run(argv,lines.join('\r\n')+'\n');
  assert.equal(out.status,0,out.stderr);
  assert.equal(out.stderr,'');
  return out.stdout.trimEnd().split('\n').map(line=>JSON.parse(line));
}
test('help and fallback are local, in the chosen language',()=>{
  assert.match(run(['--help']).stdout,/--catalog/);
  assert.match(run(['--lang','zh-CN','--help']).stdout,/角色/);
  assert.match(run(['--lang','xx','--help']).stdout,/Usage/);
});
test('startup refuses absent, wrong, repeated or unsafe options without stdout',()=>{
  for(const a of [[],args.slice(0,2),args.concat('--role','Other'),[...args.slice(0,3),'reviewer'],
    ['--catalog','//server/share/x.json','--role','X'],['--catalog',main,'--role','X'],args.concat('--read')]) {
    const out=run(a,init+'\n');
    assert.equal(out.status,2);
    assert.equal(out.stdout,'');
    assert.ok(!out.stderr.includes(folder));
  }
});
test('handshake then discovery, metadata only and exact body',()=>{
  const replies=rpc([init,ready,req(2,'ping'),req(3,'tools/list'),call(4,'list_skills',{}),read]);
  assert.deepEqual(replies.map(r=>r.id),[1,2,3,4,'doc']);
  assert.equal(replies[0].result.protocolVersion,'2025-11-25');
  assert.deepEqual(replies[1].result,{});
  assert.deepEqual(replies[2].result.tools.map(t=>t.name),['list_skills','read_skill']);
  assert.deepEqual(JSON.parse(replies[3].result.content[0].text),{role:'Reviewer',skills:[
    {id:'s1',name:'Evidence review',description:'Check claims against supplied notes.'}]});
  assert.equal(JSON.parse(replies[4].result.content[0].text).body,'Pair each claim with a supporting note. Mark gaps explicitly.');
});
test('bad JSON, overlong lines, foreign tools, role/path overrides and unknown IDs recover',()=>{
  const bad=[req(8,'tools/list'),'{','x'.repeat(69000),init,ready,req(10,'missing'),
    call(11,'constructor',{}),call(12,'list_skills',{role:'Writer'}),
    call(13,'read_skill',{id:'s1',file:'other'}),call(14,'read_skill',{id:1}),
    call(15,'read_skill',{id:'s2'}),call(16,'read_skill',{id:'../x'}),
    call(17,'list_skills',null),req(18,'tools/call',{name:'list_skills',role:'X'}),read];
  const out=rpc(bad);
  assert.equal(out.length,bad.length-1);
  for(const r of out.filter(r=>![1,'doc'].includes(r.id))) {
    assert.ok(r.error || r.result?.isError);
    assert.doesNotMatch(JSON.stringify(r),/supporting note/);
  }
  assert.equal(out[1].error.code,-32700);
  assert.match(out.at(-1).result.content[0].text,/supporting note/);
});
test('negotiation, Chinese tools and unchanged source data',()=>{
  const [hello,list,result]=rpc([init.replace('2025-11-25','1999-01-01'),ready,req(2,'tools/list'),read],
    [...args,'--lang','zh-CN']);
  assert.equal(hello.result.protocolVersion,'2025-11-25');
  assert.match(list.result.tools[0].description,/技能/);
  assert.match(result.result.content[0].text,/Evidence review/);
});
test('empty catalog, invalid encoding, duplicate ids and wrong shapes',t=>{
  const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'parterre-'));
  const temp=path.join(dir,'test.json');
  t.after(()=>{fs.unlinkSync(temp);fs.rmdirSync(dir);});
  const argv=['--catalog',temp,'--role','Editor'];
  const sample=JSON.parse(fs.readFileSync(file,'utf8'));
  for(const raw of [Buffer.from([255]),'{}','{',JSON.stringify({...sample,role:'Editor',skills:sample.skills.concat(sample.skills)}),
    Buffer.alloc(8388609)]) {
    fs.writeFileSync(temp,raw);
    assert.equal(run(argv).status,2);
  }
  fs.writeFileSync(temp,JSON.stringify({version:1,role:'Editor',skills:[]}));
  const out=rpc([init,ready,call(2,'list_skills',{}),read],argv);
  assert.deepEqual(JSON.parse(out[1].result.content[0].text).skills,[]);
  assert.equal(out[2].result.isError,true);
});
test('interactive pipe responds before EOF and survives split messages', {timeout:8000},async t=>{
  const child=spawn(process.execPath,[main,...args]);
  t.after(()=>{if(child.exitCode===null)child.kill();});
  const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]();
  child.stdin.write(init.slice(0,20));
  child.stdin.write(init.slice(20)+'\n');
  assert.equal(JSON.parse((await lines.next()).value).id,1);
  child.stdin.write(ready+'\n'+read+'\n');
  assert.equal(JSON.parse((await lines.next()).value).id,'doc');
  const exit=once(child,'exit');
  child.stdin.end();
  assert.equal((await exit)[0],0);
});
