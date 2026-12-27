'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {spawnSync,spawn} = require('node:child_process');
const {join} = require('node:path');
const {once} = require('node:events');
const main = join(process.env.ADAPTER_DIR || join(__dirname,'../adapter'),'main.cjs');
const input = {platform:'posix',command:'probe',terminal:'/kit:/sys',assistant:'/sys',files:['/kit/probe'],trial:'/kit:/sys'};
const rpc = (id,method,params={})=>({jsonrpc:'2.0',id,method,params});
const init = rpc(1,'initialize',{protocolVersion:'future',capabilities:{},clientInfo:{name:'check',version:'1'}});
const ready = rpc(undefined,'notifications/initialized');
const call = args=>rpc(3,'tools/call',{name:'compare_paths',arguments:args});
function launch(args=[],data='') {
  const p=spawnSync(process.execPath,[main,...args],{input:data,encoding:'utf8',timeout:10000});
  assert.ifError(p.error);
  return p;
}
function session(lines,flags=[]) {
  const p=launch(flags,lines.map(x=>typeof x==='string'?x:JSON.stringify(x)).join('\r\n')+'\n');
  assert.equal(p.status,0,p.stderr);
  assert.equal(p.stderr,'');
  return p.stdout.trim().split('\n').map(x=>JSON.parse(x));
}
test('negotiates version, awaits initialized, lists schema, returns real trace and trial',()=>{
  const [early,hello,wait,pong,list,ans]=session([call(input),init,call(input),ready,rpc(0,'ping'),rpc('list','tools/list'),call(input)]);
  assert.ok(early.error && wait.error);
  assert.equal(hello.result.protocolVersion,'2025-11-25');
  assert.deepEqual(pong,{jsonrpc:'2.0',id:0,result:{}});
  const tool=list.result.tools[0];
  assert.equal(tool.inputSchema.properties.files.items.type,'string');
  assert.equal(tool.inputSchema.additionalProperties,false);
  assert.ok(tool.inputSchema.required.includes('assistant'));
  assert.equal(ans.result.isError,false);
  const body=JSON.parse(ans.result.content[0].text);
  assert.equal(body.before.assistant.hit,null);
  assert.equal(body.before.terminal.rows[0].matches[0],'/kit/probe');
  assert.equal(body.after.assistant.hit,'/kit/probe');
});
test('malformed, oversized, invalid calls and notifications cannot poison the next Chinese request',()=>{
  const [bad,batch,big,hi,unknown,meth,invalid,ok]=session(['{','[]','x'.repeat(262145),init,ready,
    rpc(undefined,'tools/call'),rpc(8,'tools/call',{name:'no'}),rpc(6,'not_a_method'),
    call({...input,files:42}),call({...input,redact:true})],['--lang','zh-CN']);
  assert.equal(bad.error.code,-32700);
  assert.equal(batch.error.code,-32600);
  assert.ok(big.error);
  assert.ok(hi.result.serverInfo.name);
  assert.equal(unknown.error.code,-32602);
  assert.equal(meth.error.code,-32601);
  assert.ok(invalid.result.isError);
  assert.match(invalid.result.content[0].text,/清单/);
  assert.doesNotMatch(ok.result.content[0].text,/kit|probe/);
  assert.match(JSON.parse(ok.result.content[0].text).before.explanation,/终端/);
});
test('answers before EOF, including a split UTF-8 sequence', {timeout:10000}, async t=>{
  const p=spawn(process.execPath,[main],{stdio:['pipe','pipe','pipe']});
  t.after(()=>p.kill());
  const line = value=>Buffer.from(JSON.stringify(value)+'\n');
  const send = async value=>{
    const bytes=line(value);
    const cut=Math.max(1,bytes.indexOf(Buffer.from('文'))+1);
    p.stdin.write(bytes.subarray(0,cut));
    p.stdin.write(bytes.subarray(cut));
    let s='';
    while(!s.endsWith('\n')) s+=(await once(p.stdout,'data'))[0].toString();
    return JSON.parse(s);
  };
  assert.equal((await send(init)).id,1);
  p.stdin.write(line(ready));
  const res=await send(call({...input,command:'文',files:['/kit/文']}));
  assert.equal(JSON.parse(res.result.content[0].text).before.terminal.hit,'/kit/文');
  p.stdin.end();
});
test('Windows input over stdio reports a missing directory and excluded extensions',()=>{
  const [hello,answer]=session([{...init,params:{...init.params,protocolVersion:'2025-11-25'}},ready,
    call({command:'test',platform:'windows',terminal:'D:\\Box;C:\\Bin',assistant:'C:\\Bin',
      files:['D:\\box\\test.exe','C:\\Bin\\test.cmd'],pathext:'.exe'})]);
  assert.equal(hello.result.protocolVersion,'2025-11-25');
  const r=JSON.parse(answer.result.content[0].text);
  assert.equal(r.before.outcome,'terminalOnly');
  assert.deepEqual(r.before.assistant.rows[0].excluded,['C:\\Bin\\test.cmd']);
});
test('CLI consumes one JSON document and rejects extra input without echoing it',()=>{
  const p=launch(['compare','--lang','zh-CN'],JSON.stringify(input,null,2));
  assert.equal(p.status,0,p.stderr);
  assert.equal(JSON.parse(p.stdout).before.outcome,'terminalOnly');
  assert.match(p.stdout,/终端/);
  for(const bad of ['secret data',JSON.stringify(input)+'{}',' '.repeat(262145)]){
    const q=launch(['compare'],bad);
    assert.equal(q.status,2);
    assert.equal(q.stdout,'');
    assert.doesNotMatch(q.stderr,/secret data/);
  }
  assert.match(launch(['--help','--lang','zh-CN']).stdout,/助手/);
  assert.match(launch(['--help','--lang','invalid']).stdout,/assistant/i);
});
