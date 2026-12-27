'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {spawn,spawnSync} = require('node:child_process');
const {join} = require('node:path');
const {existsSync} = require('node:fs');
const entry = join(process.env.DUPLEX_ADAPTER || join(__dirname,'../adapter'),'main.cjs');
const input = {messages:[{role:'user',content:'检索'},{role:'assistant',tool_calls:[
  {id:'u',type:'function',function:{name:'find',arguments:'{}'}}]}],
  events:[{role:'tool',tool_call_id:'u',content:'found'}]};
const init={protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'fixture',version:'1'}};
const request=(id,method,params={})=>({jsonrpc:'2.0',id,method,params});
const start=[request(1,'initialize',init),request(undefined,'notifications/initialized')];
const call=(id,args=input)=>request(id,'tools/call',{name:'rebuild_transcript',arguments:args});

async function exchange(lines,args=[]) {
  assert.ok(existsSync(entry),'Adapter must supply a stdio entry point');
  const child=spawn(process.execPath,[entry,...args],{timeout:10000});
  let out='',err='';
  child.stdout.setEncoding('utf8').on('data',s=>out+=s);
  child.stderr.setEncoding('utf8').on('data',s=>err+=s);
  const done=new Promise((resolve,reject)=>{child.on('error',reject);child.on('close',resolve);});
  const buf=Buffer.from(lines.map(l=>typeof l==='string'?l:JSON.stringify(l)).join('\r\n')+'\n');
  const cut=Math.max(5,buf.indexOf('检')+1);
  child.stdin.write(buf.subarray(0,cut));
  child.stdin.end(buf.subarray(cut));
  assert.equal(await done,0,err);
  assert.equal(err,'');
  assert.ok(out.endsWith('\n'));
  return out.trimEnd().split('\n').map(l=>JSON.parse(l));
}
test('responds on an open pipe before EOF and handles a UTF-8 split across separate writes',async()=>{
  const {createInterface}=require('node:readline');
  const proc=spawn(process.execPath,[entry],{timeout:15000});
  const replies=createInterface({input:proc.stdout})[Symbol.asyncIterator]();
  const receive=async()=>JSON.parse((await replies.next()).value);
  try {
    proc.stdin.write(JSON.stringify(start[0])+'\n');
    assert.equal((await receive()).id,1);
    proc.stdin.write(JSON.stringify(start[1])+'\n');
    const frame=Buffer.from(JSON.stringify(call(7))+'\n');
    const split=frame.indexOf('检')+1;
    proc.stdin.write(frame.subarray(0,split));
    await new Promise(resolve=>setImmediate(resolve));
    proc.stdin.write(frame.subarray(split));
    assert.equal((await receive()).result.structuredContent.source.messages[0].content,'检索');
    proc.stdin.write('not JSON\n'+JSON.stringify(request(8,'ping'))+'\n');
    assert.equal((await receive()).error.code,-32700);
    assert.equal((await receive()).id,8);
  } finally {proc.stdin.end();}
});
test('real stdio negotiation, silent notification, discovery, ping and structured reconstruction',async()=>{
  const rows=await exchange([...start,request(2,'tools/list'),request('p','ping'),call(3)]);
  assert.deepEqual(rows.map(x=>x.id),[1,2,'p',3]);
  assert.equal(rows[0].result.protocolVersion,'2025-11-25');
  assert.ok(rows[0].result.capabilities.tools);
  assert.equal(rows[1].result.tools[0].name,'rebuild_transcript');
  assert.deepEqual(rows[2].result,{});
  const r=rows[3].result;
  assert.deepEqual(r.structuredContent.messages[2],input.events[0]);
  assert.deepEqual(r.structuredContent,JSON.parse(r.content[0].text));
  assert.deepEqual(r.structuredContent,require('../adapter/core.cjs').rebuild(input));
});
test('malformed JSON, protocol misuse, bad arguments and unknown requests recover',async()=>{
  const rows=await exchange(['{','[]',call(0),request(9,'initialize',{}),...start,
    request(2,'other'),request(3,'tools/call',{name:'nope'}),call(4,{path:'unused'}),call(5,{messages:'x'}),call(6)]);
  assert.deepEqual(rows.slice(0,4).map(x=>x.error.code),[-32700,-32600,-32002,-32602]);
  assert.equal(rows[5].error.code,-32601);
  assert.equal(rows[6].error.code,-32602);
  assert.ok(rows[7].result.isError && rows[8].result.isError);
  assert.equal(rows[9].result.structuredContent.summary.matched,1);
});
test('oversized frame discarded once, bounded nesting, fallback version and Chinese descriptions',async()=>{
  const rows=await exchange([request(1,'initialize',{...init,protocolVersion:'2099-01-01'}),start[1],
    'x'.repeat(1200000),'['.repeat(42)+']'.repeat(42),request(2,'tools/list'),call(3)],['--lang','zh-CN']);
  assert.equal(rows[0].result.protocolVersion,'2025-11-25');
  assert.ok(rows[1].error && rows[2].error);
  assert.match(rows[3].result.tools[0].description,/\p{Script=Han}/u);
  assert.equal(rows[4].result.structuredContent.source.messages[0].content,'检索');
});
test('CLI receives explicit input, no path mode, bilingual help and JSON errors',()=>{
  assert.ok(existsSync(entry));
  const cli=(args,data='')=>spawnSync(process.execPath,[entry,...args],{input:data,encoding:'utf8',timeout:4000});
  assert.match(cli(['--help']).stdout,/--stdin/);
  assert.match(cli(['--lang','zh-CN','--help']).stdout,/工具/);
  assert.equal(cli(['--source','file']).status,2);
  assert.equal(cli(['--stdin'],'{').status,1);
  const data=cli(['--stdin'],JSON.stringify(input,null,2));
  assert.equal(data.status,0);
  assert.equal(JSON.parse(data.stdout).pairs[0].id,'u');
});
