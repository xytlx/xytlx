'use strict';
const {test}=require('node:test');
const a=require('node:assert/strict');
const {spawn,spawnSync}=require('node:child_process');
const {once}=require('node:events');
const path=require('node:path');
const main=path.resolve(process.env.LX_ADAPTER || path.join(__dirname,'../adapter'),'main.cjs');
const input='a.ts(2,1): error TS100: 顶层\n  left\n    child\n  right';
const source={file:'a.ts',text:'first\nsecond\nprivate'};
const init={protocolVersion:'2025-11-25',clientInfo:{name:'check',version:'1'},capabilities:{}};
const frame=(id,method,params)=>JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n';
const start=frame(1,'initialize',init)+frame(undefined,'notifications/initialized');
const call=(id,name,args)=>frame(id,'tools/call',{name,arguments:args});
function cli(args,buf='') {
  const r=spawnSync(process.execPath,[main,...args],{input:buf,encoding:'utf8',timeout:10000,maxBuffer:8*1024*1024});
  a.ifError(r.error);
  return r;
}
function send(msg,args=[]) {
  const r=cli(args,msg);
  a.equal(r.status,0,r.stderr); a.equal(r.stderr,'');
  return r.stdout.trimEnd().split('\n').map(line=>{const m=JSON.parse(line); a.equal(m.jsonrpc,'2.0'); return m;});
}
test('live fragmented UTF-8 handshake, discovery, tree then exact path before EOF',{timeout:15000},async t=>{
  const p=spawn(process.execPath,[main],{stdio:'pipe'});
  t.after(()=>{if (p.exitCode===null) p.kill();});
  let err=''; p.stderr.on('data',s=>err+=s);
  const lines=require('node:readline').createInterface({input:p.stdout})[Symbol.asyncIterator]();
  async function reply(id) {const line=await lines.next(); a.ok(!line.done,err);
    const m=JSON.parse(line.value); a.equal(m.id,id); return m.result;}
  p.stdin.write(frame(1,'initialize',init).replace('\n','\r\n'));
  a.equal((await reply(1)).protocolVersion,init.protocolVersion);
  p.stdin.write(frame(undefined,'notifications/initialized')+frame('ok','ping')+frame(2,'tools/list'));
  a.deepEqual(await reply('ok'),{});
  const list=(await reply(2)).tools;
  a.deepEqual(list.map(x=>x.name),['diagnostic_tree','diagnostic_path']);
  a.ok(list[0].description.includes('TypeScript'));
  const b=Buffer.from(call(3,list[0].name,{input,source})), at=b.indexOf('顶')+1;
  p.stdin.write(b.subarray(0,at)); p.stdin.write(b.subarray(at));
  const report=await reply(3);
  a.equal(report.structuredContent.roots[0].message,'顶层');
  a.ok(!JSON.stringify(report).includes('private'));
  const id=report.structuredContent.roots[0].children[0].children[0].id;
  p.stdin.write(call(4,list[1].name,{input,source,id,radius:0}));
  const result=await reply(4);
  a.deepEqual(result.structuredContent.path.map(x=>x.message),['顶层','left','child']);
  a.deepEqual(JSON.parse(result.content[0].text).excerpt,[{line:2,text:'second'}]);
  a.doesNotMatch(JSON.stringify(result),/right|private/);
  p.stdin.end(); a.equal((await once(p,'close'))[0],0); a.equal(err,'');
});
test('bad frames, bad types, unknown tools, unsupported version and recovery',()=>{
  const messages=send('bad\n[]\n'+frame(0,'tools/list')+frame(1,'initialize',{...init,protocolVersion:'other'})+
    frame(undefined,'notifications/initialized')+frame(2,'other')+call(3,'bad',{})+
    call(4,'diagnostic_tree',{input:1})+call(5,'diagnostic_path',{input,id:'2'})+
    call(6,'diagnostic_tree',{input,path:'fake.ts'})+call(7,'diagnostic_tree',{input,source:{file:'x\n',text:''}})+
    call(8,'diagnostic_path',{input,id:'1',radius:300})+frame(9,'ping'));
  a.equal(messages.length,12);
  a.deepEqual(messages.slice(0,3).map(x=>x.error.code),[-32700,-32600,-32002]);
  a.equal(messages[3].result.protocolVersion,init.protocolVersion);
  a.equal(messages[4].error.code,-32601);
  for (const m of messages.slice(5,-1)) a.ok(m.error?.code===-32602||m.result?.isError);
  a.deepEqual(messages.at(-1).result,{});
});
test('discard oversize and malformed UTF-8, resync at next LF',()=>{
  const b=Buffer.concat([Buffer.from(start+'x'.repeat(2200000)+'\n'),Buffer.from([255,10]),Buffer.from(frame(2,'ping'))]);
  const m=send(b);
  a.equal(m.length,4); a.ok(m[1].error&&m[2].error); a.deepEqual(m[3].result,{});
});
test('stdio localized descriptions, public JSON object, no response to notifications',()=>{
  const m=send(start+frame(undefined,'notifications/cancelled')+frame(2,'tools/list')+
    call(3,'diagnostic_path',{input:{messageText:'x',next:[{messageText:'y'}]},id:'1.1'}),['--lang','zh-CN']);
  a.equal(m.length,3);a.match(m[1].result.tools[0].description,/诊断/);
  a.equal(m[2].result.structuredContent.path[1].message,'y');
});
test('CLI tree, filtered path, language, validation and no stray stdout',()=>{
  a.match(cli(['--help']).stdout,/--path/);
  a.match(cli(['--lang','zh-CN','--help']).stdout,/诊断/);
  a.equal(JSON.parse(cli(['--tree'],input).stdout).roots[0].code,100);
  const out=cli(['--path','1.2','--request'],JSON.stringify({input,source,radius:0}));
  a.equal(JSON.parse(out.stdout).excerpt[0].text,'second');
  a.doesNotMatch(out.stdout,/left|private/);
  for(const args of [['--tree','fake.ts'],['--path','8'],['--lang','zh-CN','--tree']]) {
    const r=cli(args,args[0]==='--lang'?'':input);
    a.notEqual(r.status,0); a.equal(r.stdout,'');a.ok(r.stderr);
  }
});
