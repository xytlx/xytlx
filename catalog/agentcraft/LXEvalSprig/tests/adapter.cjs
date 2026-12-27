'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {spawn,spawnSync}=require('node:child_process');
const {once}=require('node:events');
const path=require('node:path');
const entry=path.resolve(process.env.SPRIG_ENTRY || path.join(__dirname,'../adapter/main.cjs'));
const data={cases:[{id:'合成',rules:[{kind:'forbid',tool:'send'}]}],
  baseline:{合成:[]}, candidate:{合成:[{tool:'read'},{tool:'send'}]}};
const cli=(input,...args)=>spawnSync(process.execPath,[entry,...args],{input,encoding:'utf8',timeout:8000});
test('CLI evaluates redirected JSON and keeps errors off stdout',()=>{
  const r=cli(JSON.stringify(data),'--check');
  assert.equal(r.status,0);
  assert.equal(JSON.parse(r.stdout).cases[0].candidate.first.index,2);
  assert.match(cli('','--help','--lang','zh-CN').stdout,/标准输入/);
  assert.match(cli('','--help','--lang','fr').stdout,/stdin/);
  const bad=cli('{"private-value"','--check','--lang','zh-CN');
  assert.equal(bad.status,1); assert.equal(bad.stdout,''); assert.doesNotMatch(bad.stderr,/private-value/);
  assert.equal(cli('','--file','unused').status,2);
});
const request=(id,method,params={})=>({jsonrpc:'2.0',id,method,params});
const init=version=>request(1,'initialize',{protocolVersion:version,capabilities:{},clientInfo:{name:'test',version:'1'}});
const ready={jsonrpc:'2.0',method:'notifications/initialized'};
const call=(id,args)=>request(id,'tools/call',{name:'evaluate_suite',arguments:args});
for(const lang of ['en','zh-CN']) test('real stdio handshake, errors and recovery '+lang,async()=>{
  const messages=[request(0,'tools/list'),init('2025-11-25'),ready,request(2,'tools/list'),'{',
    request(3,'unknown'),request(4,'tools/call',{name:'other'}),call(5,{path:'private-value'}),
    'x'.repeat(1048577),call(6,data),request(7,'ping'),call(8,{...data,candidate:{合成:[]}})];
  const wire=messages.map(m=>typeof m==='string'?m:JSON.stringify(m)).join('\r\n')+'\n';
  const r=cli(wire,'--lang',lang);
  assert.equal(r.status,0);assert.equal(r.stderr,'');assert.doesNotMatch(r.stdout,/private-value/);
  const rows=r.stdout.trim().split('\n').map(JSON.parse);
  assert.equal(rows.length,11);
  assert.ok(rows[0].error);
  assert.equal(rows[1].result.protocolVersion,'2025-11-25');
  const tool=rows[2].result.tools[0];
  assert.equal(tool.name,'evaluate_suite');assert.ok(tool.inputSchema.properties.cases.items.properties.rules);
  assert.match(tool.description,lang==='en'?/recorded/i:/记录/);
  assert.equal(rows[3].error.code,-32700);assert.equal(rows[4].error.code,-32601);
  assert.equal(rows[5].error.code,-32602);assert.equal(rows[6].result.isError,true);
  assert.ok(rows[7].error);
  const output=rows[8].result;
  assert.equal(output.isError,false);
  assert.equal(output.structuredContent.cases[0].candidate.first.index,2);
  assert.equal(JSON.parse(output.content[0].text).summary.regression,1);
  assert.deepEqual(rows[9].result,{});assert.equal(rows[10].result.structuredContent.summary.stable,1);
});
test('split UTF-8 frames, fallback version and tool response before EOF',{timeout:12000},async()=>{
  const proc=spawn(process.execPath,[entry]);
  const out=[];let buffer='';
  proc.stdout.setEncoding('utf8');
  proc.stdout.on('data',chunk=>{
    buffer+=chunk;
    while(buffer.includes('\n')){
      const i=buffer.indexOf('\n');
      out.push(JSON.parse(buffer.slice(0,i)));buffer=buffer.slice(i+1);
      if(out.length===2) proc.stdin.end();
    }
  });
  const end=once(proc,'exit');
  const bytes=Buffer.from([init('future'),ready,call('x',data)].map(x=>JSON.stringify(x)).join('\n')+'\n');
  const n=bytes.indexOf('合')+1;
  proc.stdin.write(bytes.subarray(0,n));
  proc.stdin.write(bytes.subarray(n));
  const timer=setTimeout(()=>proc.kill(),6500);
  try{
    assert.equal((await end)[0],0);
    assert.equal(out[0].result.protocolVersion,'2025-11-25');
    assert.equal(out[1].result.structuredContent.cases[0].id,'合成');
  } finally {clearTimeout(timer);}
});
test('published synthetic suite reproduces all changes through tools/call',()=>{
  const example=JSON.parse(require('node:fs').readFileSync(path.join(path.dirname(entry),'example.json'),'utf8'));
  const payload=[init('2025-11-25'),ready,call(21,example)].map(x=>JSON.stringify(x)).join('\n')+'\n';
  const r=cli(payload);
  assert.equal(r.status,0);
  const out=JSON.parse(r.stdout.trim().split('\n')[1]).result.structuredContent;
  assert.deepEqual(out.summary,{total:8,baseline:7,candidate:5,regression:2,improved:1,missing:1,invalid:0,stable:4,persistent:0});
  assert.equal(out.cases[0].candidate.first.index,3);
  assert.equal(out.cases[4].candidate.first.reason,'forbidden');
});
