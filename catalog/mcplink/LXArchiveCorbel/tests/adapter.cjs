'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn,spawnSync}=require('node:child_process');
const {once}=require('node:events');
const zip=require('./fixture.cjs');
const script=path.resolve(process.env.LX_ADAPTER||path.join(__dirname,'../adapter'),'main.cjs');
const dir=fs.mkdtempSync(path.join(process.env.LX_TEST_ROOT||os.tmpdir(),'archive-stdio-'));
const archive=path.join(dir,'测 试.zip');
const data=zip([{name:'info/a.txt',data:'alpha\nbeta\n末行'},{name:'abc.bin',data:Buffer.of(0,1)},
  {name:'bad.txt',crc:99,data:'wrong'},{name:'b.txt',method:0,data:'also readable'}]);
fs.writeFileSync(archive,data);
const rpc=(id,method,params={})=>({jsonrpc:'2.0',id,method,params});
const initialize=rpc(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'test',version:'1'}});
const ready={jsonrpc:'2.0',method:'notifications/initialized'};
const call=(id,name,args)=>rpc(id,'tools/call',{name,arguments:args});
const read=(id,args)=>call(id,'read_excerpt',args);
const text=r=>r.result.content[0].text;
const result=r=>JSON.parse(text(r));
async function session(params,lines) {
  const proc=spawn(process.execPath,[script,...params],{cwd:dir,windowsHide:true});
  let output='',error='';
  proc.stdout.setEncoding('utf8').on('data',s=>output+=s);
  proc.stderr.setEncoding('utf8').on('data',s=>error+=s);
  const done=once(proc,'close');
  const body=Buffer.from(lines.map(x=>typeof x==='string'?x:JSON.stringify(x)).join('\r\n')+'\n');
  proc.stdin.write(body.subarray(0,18));
  proc.stdin.end(body.subarray(18));
  const [code]=await done;
  assert.equal(code,0,error);
  assert.equal(error,'');
  assert.ok(output.endsWith('\n'));
  const replies=output.trimEnd().split('\n').map(x=>JSON.parse(x));
  for(const r of replies) assert.equal(r.jsonrpc,'2.0');
  return replies;
}
test('stdio negotiation, notifications, discovery, ping and built-in ZIP',async()=>{
  const r=await session([], [rpc(0,'tools/list'),initialize,ready,rpc(2,'ping'),rpc(3,'tools/list'),
    call(4,'list_entries',{suffix:'.json',limit:1}),read(5,{name:'config/station.json',start:2,end:3})]);
  assert.deepEqual(r.map(x=>x.id),[0,1,2,3,4,5]);
  assert.ok(r[0].error);
  assert.equal(r[1].result.protocolVersion,'2025-11-25');
  assert.deepEqual(r[2].result,{});
  assert.deepEqual(r[3].result.tools.map(t=>t.name),['list_entries','read_excerpt']);
  assert.equal(result(r[4]).next,1);
  assert.equal(result(r[5]).text,'  "station": "North Ridge",\n  "network": "Meridian",');
});
test('explicit single archive, filter, exact line contract and read-only filesystem',async()=>{
  const r=await session(['--archive',archive],[initialize,ready,
    call(2,'list_entries',{query:'info',suffix:'.txt'}),
    read('a',{name:'info/a.txt',start:2,end:3}),read(4,{name:'b.txt'})]);
  assert.equal(result(r[1]).total,1);
  assert.deepEqual(result(r[2]),{name:'info/a.txt',start:2,end:3,totalLines:3,text:'beta\n末行',truncated:true,clipped:false});
  assert.equal(result(r[3]).text,'also readable');
  assert.deepEqual(fs.readFileSync(archive),data);
  assert.deepEqual(fs.readdirSync(dir),[path.basename(archive)]);
  assert.ok(!JSON.stringify(r).includes('测 试.zip'));
});
test('invalid framing, invalid tools, bad names, binary, CRC and recovery',async()=>{
  const r=await session(['--archive',archive,'--lang','zh-CN'],[
    initialize,ready,'{bad','x'.repeat(70000),[],rpc(3,'bogus'),rpc(4,'tools/list'),
    call(5,'list_entries',{limit:0}),call(6,'other',{}),
    ...[{name:'../b.txt'},{name:'abc.bin'},{name:'bad.txt'},{name:'b.txt',archive:'other.zip'},
      {name:'b.txt',start:'1'},null,{name:'b.txt',end:0}].map((args,i)=>read(7+i,args)),
    read(14,{name:'b.txt'}),rpc(15,'ping')]);
  assert.equal(r.length,17);
  assert.deepEqual(r.slice(1,5).map(x=>x.error.code),[-32700,-32700,-32600,-32601]);
  assert.match(r[5].result.tools[0].description,/目录|列出/);
  for(const res of r.slice(6,-2)) assert.ok(res.error||res.result.isError);
  assert.equal(result(r.at(-2)).text,'also readable');
  assert.deepEqual(r.at(-1).result,{});
});
test('unsupported version uses server preference and invalid language falls back',async()=>{
  const r=await session(['--lang','es'],[rpc(1,'initialize',{...initialize.params,protocolVersion:'unknown'}),ready,rpc(3,'tools/list')]);
  assert.equal(r[0].result.protocolVersion,'2025-11-25');
  assert.match(r[1].result.tools[0].description,/List/);
});
function cli(...args) {
  return spawnSync(process.execPath,[script,...args],{cwd:dir,input:'',encoding:'utf8',windowsHide:true});
}
test('CLI help and direct read are independent of working directory',()=>{
  assert.match(cli('--help').stdout,/--archive/);
  assert.match(cli('--lang','zh-CN','--help').stdout,/读取/);
  assert.equal(JSON.parse(cli('--read','info/a.txt','--archive',archive,'--start','2','--end','2').stdout).text,'beta');
  assert.equal(JSON.parse(cli('--list').stdout).total,11);
});
test('deny implicit paths, extra files, special sources and corrupt archives',()=>{
  assert.ok(fs.existsSync(script));
  const broken=path.join(dir,'damaged.zip');
  fs.writeFileSync(broken,'not a zip');
  for(const args of [['--archive',archive,'--archive',archive],['--archive','//example.invalid/archive.zip'],
    ['--archive','\\'+'\\?\\C:\\read.zip'],['--archive',broken],['--archive',dir],
    ['--archive',script],['--unexpected'],['--archive'],['--read','b.txt','--start','0']]) {
    const r=cli(...args);
    assert.notEqual(r.status,0);
    assert.equal(r.stdout,'');
    assert.ok(r.stderr && !r.stderr.includes(dir));
  }
});
