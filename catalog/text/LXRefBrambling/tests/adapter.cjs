'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {existsSync}=require('node:fs');
const path=require('node:path'), {once}=require('node:events');
const server=path.resolve(process.argv[2]||path.join(__dirname,'../adapter'),'main.cjs');
const tool='lxrefbrambling_compile';
const message=(id,method,params={})=>({jsonrpc:'2.0',id,method,params});
const init=message(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'writer',version:'1'}});
const ready={jsonrpc:'2.0',method:'notifications/initialized'};
const call=(id,args)=>message(id,'tools/call',{name:tool,arguments:args});
async function run(...rows){
  assert.ok(existsSync(server),'standalone stdio entry required');
  const child=spawn(process.execPath,[server],{stdio:'pipe',windowsHide:true,cwd:__dirname,env:{...process.env,NODE_PATH:''}});
  let out='',err='';
  child.stdout.setEncoding('utf8').on('data',d=>out+=d);
  child.stderr.setEncoding('utf8').on('data',d=>err+=d);
  const timer=setTimeout(()=>child.kill(),120000);
  try {
    for(const row of rows) child.stdin.write((typeof row==='string'?row:JSON.stringify(row))+'\r\n');
    child.stdin.end();
    assert.equal((await once(child,'close'))[0],0,err);
    assert.equal(err,'');
    return out.trim().split('\n').map(s=>JSON.parse(s));
  } finally {clearTimeout(timer);}
}
test('real stdio handshake, list and custom manuscript with English and Chinese output',async()=>{
  const input='[@fig:b]\nNorth {#fig:a}\nSouth {#fig:b}';
  const res=await run(init,ready,message(2,'tools/list'),call(3,{markdown:input}),
    call('汉',{markdown:'见[@tbl:月]。\n统计 {#tbl:月}',language:'zh-CN'}),message(5,'ping'));
  assert.deepEqual(res.map(r=>r.id),[1,2,3,'汉',5]);
  const [a,b,c,d,e]=res.map(r=>r.result);
  assert.equal(a.protocolVersion,'2025-11-25');assert.ok(a.capabilities.tools);
  assert.equal(b.tools[0].name,tool);
  assert.deepEqual(b.tools[0].inputSchema.required,['markdown']);
  assert.equal(c.isError,false);
  assert.ok(c.structuredContent.markdown.startsWith('[Figure 2](#fig-b)'));
  assert.deepEqual(JSON.parse(c.content[0].text),c.structuredContent);
  assert.ok(d.structuredContent.markdown.startsWith('见[表 1](#tbl-月)。'));
  assert.equal(d.structuredContent.index.definitions[0].uses,1);
  assert.deepEqual(e,{});
});
test('invalid framing, schema, lifecycle and size are recoverable; diagnostics are successful tool results',async()=>{
  const res=await run('bad',[],message(0,'tools/list'),init,ready,message(2,'unknown'),
    message(3,'tools/call',{name:'unknown',arguments:{}}),
    call(4,{markdown:7}),call(5,{markdown:'',url:'x'}),call(6,{markdown:'',language:'xx'}),
    call(7,{markdown:'文'.repeat(500001)}),call(8,{markdown:'[@fig:x]'.repeat(5001),language:'zh-CN'}),
    'z'.repeat(4194305),call(9,{markdown:'[@fig:missing]'}));
  assert.deepEqual(res.slice(0,3).map(x=>x.error.code),[-32700,-32600,-32600]);
  assert.deepEqual(res.slice(4,9).map(x=>x.error.code),[-32601,-32602,-32602,-32602,-32602]);
  assert.ok(res[9].result.isError);assert.ok(res[10].result.isError);
  assert.match(res[10].result.content[0].text,/标记/);
  assert.equal(res[11].error.code,-32700);
  assert.equal(res[12].result.structuredContent.issues[0].code,'missing');
  assert.equal(res[12].result.isError,false);
});
