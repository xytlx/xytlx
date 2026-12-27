'use strict';
const {spawn,spawnSync}=require('node:child_process');
const {createInterface}=require('node:readline');
const path=require('node:path');
const fs=require('node:fs');
const test=require('node:test');
const assert=require('node:assert/strict');
const entry=path.resolve(process.env.RELAY_ADAPTER||path.join(__dirname,'../adapter'),'main.cjs');
const version='2025-11-25';
function client(t,...args){
  assert.ok(fs.existsSync(entry),'stdio entry required');
  const child=spawn(process.execPath,[entry,...args],{stdio:['pipe','pipe','pipe']});
  const it=createInterface({input:child.stdout,crlfDelay:Infinity})[Symbol.asyncIterator]();
  let id=0;
  t.after(()=>child.stdin.end());
  const read=async()=>JSON.parse((await it.next()).value);
  const send=s=>child.stdin.write(s+'\n');
  async function rpc(method,params={},split=false){
    const line=Buffer.from(JSON.stringify({jsonrpc:'2.0',id:++id,method,params}));
    if(split) { const i=line.indexOf(0xe4); child.stdin.write(line.subarray(0,i+1));child.stdin.write(line.subarray(i+1)); send(''); }
    else send(line);
    const res=await read();
    assert.equal(res.jsonrpc,'2.0');
    assert.equal(res.id,id);
    return res;
  }
  async function init(v=version){
    const handshake=await rpc('initialize',{protocolVersion:v,capabilities:{},clientInfo:{name:'Example',version:'1'}});
    assert.equal(handshake.result.protocolVersion,version);
    assert.ok(handshake.result.capabilities.tools);
    send('{"jsonrpc":"2.0","method":"notifications/initialized"}');
  }
  async function tool(name,args={},bad=false){
    const {result}=await rpc('tools/call',{name,arguments:args});
    assert.equal(!!result.isError,bad,JSON.stringify(result.content).slice(0,160));
    return bad ? result.content[0].text : JSON.parse(result.content[0].text);
  }
  return {rpc,read,send,init,tool};
}
test('stdio lifecycle, negotiation, framing, errors and recovery',{timeout:15000},async t=>{
  const c=client(t);
  assert.ok((await c.rpc('tools/list')).error);
  await c.init('2099-01-01');
  const names=(await c.rpc('tools/list')).result.tools.map(t=>t.name);
  assert.deepEqual(names.sort(),['acknowledge','create_room','export_packet','import_packet','inbox','list_rooms','reply','send_question']);
  assert.equal((await c.rpc('other')).error.code,-32601);
  assert.equal((await c.rpc('tools/call',{name:'missing'})).error.code,-32602);
  c.send('{\n[]\n'+ 'X'.repeat(1100000));
  for(const code of [-32700,-32600,-32700])assert.equal((await c.read()).error.code,code);
  assert.deepEqual((await c.rpc('ping')).result,{});
  const split=await c.rpc('tools/call',{name:'create_room',arguments:{name:'中文',roles:['a','b']}},true);
  assert.equal(JSON.parse(split.result.content[0].text).name,'中文');
  await c.tool('create_room',{name:'X',roles:['x','y'],path:'../'},true);
  await c.tool('inbox',{room:'bad',role:[]},true);
  assert.equal((await c.tool('list_rooms')).rooms.length,1);
});
test('two isolated servers exchange question, reply and receipt through explicit packets',{timeout:15000},async t=>{
  const x=client(t), y=client(t,'--lang','zh-CN');
  await x.init(); await y.init();
  assert.match((await y.rpc('tools/list')).result.tools[0].description,/\p{Script=Han}/u);
  const roles=['Blue','Gold','Mint'];
  const {id:room}=await x.tool('create_room',{name:'Proof',roles});
  const q=await x.tool('send_question',{room,from:'Blue',to:'Gold',subject:'Size',text:'20?'});
  assert.equal((await y.tool('list_rooms')).rooms.length,0);
  const target={room,role:'Gold'};
  const packet=await x.tool('export_packet',target);
  assert.match(await y.tool('import_packet',{room,role:'Mint',packet},true),/\p{Script=Han}/u);
  assert.equal((await y.tool('import_packet',{...target,packet})).added,1);
  assert.equal((await y.tool('import_packet',{...target,packet})).duplicates,1);
  await y.tool('reply',{room,from:'Mint',parent:q.id,text:'wrong'},true);
  const a=await y.tool('reply',{room,from:'Gold',parent:q.id,text:'20.'});
  const back={room,role:'Blue'};
  await x.tool('import_packet',{...back,packet:await y.tool('export_packet',back)});
  assert.equal((await x.tool('inbox',back)).messages[0].id,a.id);
  const ack=await x.tool('acknowledge',{room,from:'Blue',parent:a.id});
  await y.tool('import_packet',{...target,packet:await x.tool('export_packet',target)});
  assert.equal(ack.root,q.id);
  assert.deepEqual((await y.tool('inbox',target)).messages,[q,ack]);
});
test('bilingual help and invalid preference fallback',()=>{
  for(const [lang,pattern] of [['en',/Usage/],['zh-CN',/用法/],['xx',/Usage/]]){
    const child=spawnSync(process.execPath,[entry,'--lang',lang,'--help'],{encoding:'utf8'});
    assert.equal(child.status,0);
    assert.match(child.stdout,pattern);
  }
});
