'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), os=require('node:os'), path=require('node:path');
const {spawnSync,spawn}=require('node:child_process');
const {once}=require('node:events');
const dir=process.env.ADAPTER_DIR || path.join(__dirname,'../adapter');
const main=path.join(dir,'main.cjs');
const fixture=(t,p)=>{
  const d=fs.mkdtempSync(path.join(os.tmpdir(),'lx-catalog-'));
  const file=path.join(d,'测试 1.json');
  fs.writeFileSync(file,typeof p==='string'?p:JSON.stringify(p));
  t.after(()=>{fs.unlinkSync(file); fs.rmdirSync(d);});
  return file;
};
const resources=Array.from({length:70},(_,i)=>({name:'岛 #'+i,mimeType:'text/plain',text:'水🌲\r\n'+i}));
const init={protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'test',version:'1'}};
const msg=(id,method,params)=>({jsonrpc:'2.0',...(id===undefined?{}:{id}),method,params});
const start=[msg(0,'initialize',init),msg(undefined,'notifications/initialized')];
const tool=(id,name,args={})=>msg(id,'tools/call',{name,arguments:args});
const read=(id,params)=>tool(id,'read_resource',params);
const run=(args,lines=[])=>spawnSync(process.execPath,[main,...args],{encoding:'utf8',
  input:lines.map(l=>typeof l==='string'?l:JSON.stringify(l)).join('\r\n')+'\r\n',timeout:8000});
function parse(s) {
  assert.equal(s.status,0,s.stderr);
  assert.equal(s.stderr,'');
  return s.stdout.trimEnd().split('\n').map(line=>{
    const m=JSON.parse(line); assert.equal(m.jsonrpc,'2.0'); return m;
  });
}
test('CLI help, exactly one validated local snapshot', t=>{
  assert.match(run(['--help']).stdout,/--catalog/);
  assert.match(run(['--lang','zh-CN','--help']).stdout,/目录/);
  const bad=fixture(t,{version:1,resources:[resources[0],resources[0]]});
  for(const args of [[],['--catalog',bad],['--catalog',bad,'--catalog',bad],
    ['--catalog',fixture(t,'{}')],['--catalog',fixture(t,'{')],['--catalog','https://invalid.local/test.json'],
    ['--catalog','//invalid.local/share/a.json'],['--catalog','-'],['--catalog',dir],['--cmd','echo']]){
    const r=run(args);assert.equal(r.status,1);assert.equal(r.stdout,'');assert.ok(r.stderr&&!r.stderr.includes(bad));
  }
});
test('stdio negotiation and tools-only client, no resource calls required',t=>{
  const file=fixture(t,{version:1,resources});
  const [a,b,c,d,e]=parse(run(['--catalog',file,'--lang','zh-CN'],[
    msg('hello','initialize',{...init,protocolVersion:'2099-10-01'}),start[1],msg(1,'ping'),
    msg(2,'tools/list'),tool(3,'list_resources'),read(4,{uri:'cairn://catalog/%E5%B2%9B%20%230'})]));
  assert.equal(a.result.protocolVersion,init.protocolVersion);
  assert.deepEqual(Object.keys(a.result.capabilities).sort(),['resources','tools']);
  assert.deepEqual(b.result,{});
  assert.deepEqual(c.result.tools.map(x=>x.name),['list_resources','read_resource']);
  assert.match(c.result.tools[0].description,/目录/);
  assert.equal(JSON.parse(d.result.content[0].text).resources[0].name,'岛 #0');
  assert.equal(e.result.content[0].text,resources[0].text);
});
test('all 70 documents identical across channels, snapshot and split frames', {timeout:15000},async t=>{
  const file=fixture(t,{version:1,resources});
  const cp=spawn(process.execPath,[main,'--catalog',file],{stdio:'pipe'});
  t.after(()=>{if(cp.exitCode===null) cp.kill();});
  const lines=require('node:readline').createInterface({input:cp.stdout})[Symbol.asyncIterator]();
  async function rpc(m) {
    const buf=Buffer.from(JSON.stringify(m)+'\n');
    const at=buf.indexOf(0xe5);
    cp.stdin.write(buf.subarray(0,at+1));cp.stdin.write(buf.subarray(at+1));
    if(m.id===undefined)return;
    const {value}=await lines.next(), response=JSON.parse(value);
    assert.equal(response.id,m.id); assert.ok(response.result,JSON.stringify(response.error));
    return response.result;
  }
  await rpc({...start[0],id:'岛'});await rpc(start[1]);
  fs.writeFileSync(file,'{}');
  let cursor,id=1,index=0;
  do {
    const list=await rpc(msg(id++,'resources/list',{cursor}));
    const other=await rpc(tool(id++,'list_resources',{cursor}));
    assert.deepEqual(JSON.parse(other.content[0].text),list);
    for (const meta of list.resources){
      const args={uri:meta.uri};
      const a=await rpc(msg(id++,'resources/read',args)), b=await rpc(read(id++,args));
      assert.deepEqual(a,b.structuredContent);
      assert.equal(a.contents[0].text,resources[index++].text);
      assert.equal(b.content[0].text,a.contents[0].text);
    }
    cursor=list.nextCursor;
  } while(cursor);
  assert.equal(index,70);
  const closed=once(cp,'close');cp.stdin.end();assert.equal((await closed)[0],0);
});
test('invalid lines, bounds, unauthorized paths, unknown methods and recovery',t=>{
  const file=fixture(t,{version:1,resources}), uri='cairn://catalog/%E5%B2%9B%20%230';
  const range={uri,offset:1,limit:1};
  const out=parse(run(['--catalog',file],['{','[]','x'.repeat(70000),msg(1,'tools/list'),...start,
    msg(2,'resources/list',{cursor:'32'}),tool(3,'list_resources',{cursor:''}),
    msg(4,'resources/read',{uri:'file:///bad'}),read(5,{uri:'https://invalid.local'}),
    read(6,{uri,path:'other'}),tool(7,'shell'),msg(8,'prompts/list'),read(9,{uri,limit:-1}),
    msg(10,'resources/read',{uri:'cairn://catalog/missing'}),msg(11,'resources/read',range),read(12,range),
    msg(13,'resources/templates/list'),msg(14,'ping')]));
  assert.equal(out.length,18);
  for (const r of out.slice(0,3)) assert.ok(r.error);
  for (const r of out.filter(x=>x.id>=1 && x.id<=10)) assert.ok(r.error||r.result?.isError);
  assert.equal(out.at(-4).result.contents[0].text,'🌲');
  assert.equal(out.at(-3).result.content[0].text,'🌲');
  assert.deepEqual(out.at(-2).result.resourceTemplates,[]);
  assert.deepEqual(out.at(-1).result,{});
});
