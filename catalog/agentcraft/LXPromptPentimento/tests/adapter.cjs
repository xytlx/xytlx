'use strict';
const {spawnSync,spawn}=require('node:child_process');
const {once}=require('node:events');
const test=require('node:test');
const assert=require('node:assert/strict');
const main=require('node:path').resolve(__dirname,'../adapter/main.cjs');
const cli=(flags,input='')=>spawnSync(process.execPath,[main,...flags],{encoding:'utf8',input});
const create={title:'Fixture',titleVersion:'one',prompt:'Hello'};
const rpc=(id,method,params)=>JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n';
const hello=rpc(1,'initialize',{clientInfo:{name:'fixture',version:'1'},capabilities:{},protocolVersion:'future'});
const ready=rpc(undefined,'notifications/initialized');
test('CLI reads only stdin, no host path, bilingual help and validation',()=>{
  assert.match(cli(['--help']).stdout,/compare/);
  assert.match(cli(['--lang','zh-CN','--help']).stdout,/提示词/);
  const made=cli(['create'],JSON.stringify(create));
  assert.equal(made.status,0);
  const {book}=JSON.parse(made.stdout);
  assert.equal(book.title,create.title);
  assert.equal(cli(['validate'],JSON.stringify({book})).status,0);
  const fail=cli(['--lang','zh-CN','validate'],'{"path":"secret"}');
  assert.notEqual(fail.status,0);
  assert.equal(fail.stdout,'');
  assert.doesNotMatch(fail.stderr,/secret/);
  assert.match(fail.stderr,/[\u4e00-\u9fff]/);
});
test('protocol recovers from malformed, oversized, unknown and premature requests',()=>{
  const payload=rpc(0,'tools/list')+hello+ready+'{\n'+'x'.repeat(2097153)+'\n'+
    rpc(2,'tools/call',{name:'__proto__',arguments:{}})+rpc(3,'tools/call',{name:'answer',arguments:{}})+
    rpc(4,'no_method')+rpc('ok','ping');
  const out=cli([],payload);
  assert.equal(out.stderr,'');
  const lines=out.stdout.trim().split('\n').map(s=>JSON.parse(s));
  assert.equal(lines.length,8);
  assert.ok(lines[0].error);
  assert.equal(lines[1].result.protocolVersion,'2025-11-25');
  assert.deepEqual(lines.slice(2,6).map(x=>x.error.code),[-32700,-32600,-32602,-32602]);
  assert.equal(lines[6].error.code,-32601);
  assert.deepEqual(lines[7],{jsonrpc:'2.0',id:'ok',result:{}});
});
for (const lang of ['en','zh-CN']) test('live tools over stdio '+lang,{timeout:15000},async t=>{
  const server=spawn(process.execPath,[main,'--lang',lang]);
  t.after(()=>{if(server.exitCode===null) server.kill();});
  const lines=require('node:readline').createInterface({input:server.stdout})[Symbol.asyncIterator]();
  let count=1,errors='';
  server.stderr.on('data',d=>errors+=d);
  async function send(message){
    const bytes=Buffer.from(message);
    const cut=Math.max(1,bytes.indexOf(Buffer.from('答'))+1);
    server.stdin.write(bytes.subarray(0,cut));
    server.stdin.write(bytes.subarray(cut));
    const reply=JSON.parse((await lines.next()).value);
    assert.equal(reply.id,count++);
    assert.equal(reply.jsonrpc,'2.0');
    return reply.result;
  }
  assert.ok((await send(hello)).capabilities.tools);
  server.stdin.write(ready);
  const tools=(await send(rpc(count,'tools/list',{}))).tools;
  assert.equal(tools.length,10);
  assert.equal(/[\u4e00-\u9fff]/.test(tools[0].description),lang==='zh-CN');
  let book;
  async function call(name,values,fail=false){
    const reply=await send(rpc(count,'tools/call',{name,arguments:{book,...values}}));
    if (fail) return assert.equal(reply.isError,true);
    assert.equal(reply.isError,false);
    const data=JSON.parse(reply.content[0].text);
    if (data.book) book=data.book;
    return data;
  }
  await call('create',create);
  await call('revise',{parent:1,prompt:'你好',titleVersion:'two'});
  await call('add_case',{input:'sample'});
  await call('vote',{caseId:1,a:1,b:2,winner:1,reason:''},true);
  for (const version of [1,2]) await call('answer',{caseId:1,version,text:'答案'+version});
  await call('vote',{caseId:1,a:1,b:2,winner:2,reason:'Clear'});
  const report=await call('compare',{a:1,b:2});
  assert.equal(report.cases[0].answerB,'答案2');
  assert.equal(report.summary.winsB,1);
  assert.equal(report.cases[0].diff.length,3);
  await call('freeze',{version:1});
  await call('publish',{version:2});
  await call('restore',{version:1,titleVersion:'copy'});
  await call('validate',{});
  assert.equal(book.kept,2);
  assert.equal(book.revisions[2].prompt,'Hello');
  server.stdin.end();
  assert.deepEqual(await once(server,'exit'),[0,null]);
  assert.equal(errors,'');
});
