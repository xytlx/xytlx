'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawnSync,spawn}=require('node:child_process');
const {createInterface}=require('node:readline');
const path=require('node:path');
const fs=require('node:fs');
const main=path.resolve(process.env.ORCHID_ADAPTER || path.join(__dirname,'../adapter/main.cjs'));
const data={runs:[{model:{name:'量子叶',version:'9b',key:'leaf'}, software:{name:'Kernel',version:'4'},params:'seed=800'},
  {model:{name:'Cloud'},software:{name:'Runner'},params:'batch=4'}]};
function cli(args,input='') {
  return spawnSync(process.execPath,[main,...args],{input,encoding:'utf8',timeout:12000});
}
const req=(id,method,params)=>({jsonrpc:'2.0',id,method,params});
const init=req(1,'initialize',{protocolVersion:'2025-11-25',clientInfo:{name:'test',version:'1'},capabilities:{}});
const ready=req(undefined,'notifications/initialized');
const call=(id,args=data)=>req(id,'tools/call',{name:'format_citations',arguments:args});
function session(lines,args=[]){
  const source=lines.map(x=>typeof x==='string'?x:JSON.stringify(x)).join('\r\n')+'\n';
  const r=cli(args,source);
  assert.equal(r.status,0,r.stderr);
  assert.equal(r.stderr,'');
  return r.stdout.trim().split('\n').map(x=>JSON.parse(x));
}
test('interactive handshake before EOF, discovery and two-run batch output',async t=>{
  assert.ok(fs.existsSync(main),'adapter entry required');
  const p=spawn(process.execPath,[main],{stdio:'pipe'});
  t.after(()=>p.kill());
  const lines=createInterface({input:p.stdout})[Symbol.asyncIterator]();
  async function ask(x) {
    p.stdin.write(JSON.stringify(x)+'\n');
    return JSON.parse((await lines.next()).value);
  }
  const a=await ask(init);
  assert.equal(a.result.protocolVersion,'2025-11-25');
  assert.ok(a.result.capabilities.tools);
  p.stdin.write(JSON.stringify(ready)+'\n');
  const list=await ask(req('list','tools/list',{}));
  const tool=list.result.tools[0];
  assert.equal(tool.name,'format_citations');
  assert.equal(tool.inputSchema.properties.runs.items.properties.model.properties.author.type,'string');
  assert.equal(tool.inputSchema.additionalProperties,false);
  const reply=await ask(call(3));
  assert.equal(reply.result.isError,false);
  const r=reply.result.structuredContent;
  assert.match(r.methods,/量子叶.*9b.*Kernel.*seed=800/);
  assert.equal(r.entries.length,4);
  assert.ok(r.entries[1].issues.some(i=>i.field==='author'));
  assert.match(r.bibtex,/@misc\{leaf,/);
  assert.match(r.ris,/TI  - Runner/);
  assert.deepEqual(JSON.parse(reply.result.content[0].text),r);
  p.stdin.end();
});
test('framing, invalid requests and oversize recovery in one live process',()=>{
  const r=session(['{',[],call(0),init,ready,req(2,'abc'),req(3,'tools/call',{name:'missing',arguments:{}}),
    call(4,{runs:[],path:'do-not-read'}),'x'.repeat(1048577),req(5,'ping'),call(6)]);
  assert.deepEqual(r.slice(0,3).map(x=>x.error.code),[-32700,-32600,-32002]);
  assert.equal(r.length,10);
  assert.equal(r[4].error.code,-32601);
  assert.equal(r[5].error.code,-32602);
  assert.equal(r[6].result.isError,true);
  assert.ok(r[7].error);
  assert.deepEqual(r[8].result,{});
  assert.equal(r[9].result.structuredContent.entries[0].info.name,'量子叶');
});
test('negotiation, localized guidance and corrected payload',()=>{
  const r=session([{...init,params:{...init.params,protocolVersion:'2099-12-31'}},ready,
    req(3,'tools/list'),call(4,{runs:[{model:{},software:null}]}),call(5)],['--lang','zh-CN']);
  assert.equal(r[0].result.protocolVersion,'2025-11-25');
  assert.match(r[1].result.tools[0].description,/模型/);
  assert.match(r[2].result.content[0].text,/无效/);
  assert.match(r[3].result.structuredContent.methods,/运行参数/);
});
test('CLI stdin, formats, help, bad values, no path options',()=>{
  const source=JSON.stringify(data,null,2);
  assert.match(cli(['--help']).stdout,/--format/);
  assert.match(cli(['--lang','zh-CN','--help']).stdout,/引用/);
  assert.match(cli(['--format','methods','--lang','zh-CN'],source).stdout,/运行参数/);
  assert.match(cli(['--format','methods','--lang','bad'],source).stdout,/We ran/);
  assert.deepEqual(JSON.parse(cli(['--format','json'],source).stdout),data);
  assert.match(cli(['--format','bibtex'],source).stdout,/Cloud/);
  assert.match(cli(['--format','ris'],source).stdout,/TI  - 量子叶/);
  assert.equal(JSON.parse(cli(['--format','report'],source).stdout).entries.length,4);
  for (const [args,text] of [[['--path','secret'],''],[['--format','ris'],'{}'],[['--format','json'],'x'.repeat(1048577)]]){
    const r=cli(args,text);
    assert.notEqual(r.status,0);
    assert.equal(r.stdout,'');
    assert.doesNotMatch(r.stderr,/secret|xxxxxx/);
  }
});
