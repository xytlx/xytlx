'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawn,spawnSync}=require('node:child_process');
const {once}=require('node:events');
const path=require('node:path');
const main=process.env.KYANITE_ADAPTER || path.resolve(__dirname,'../adapter/main.cjs');
const rpc=(method,id,params={})=>({jsonrpc:'2.0',id,method,params});
const init=(protocolVersion='2025-11-25')=>rpc('initialize',1,{
  protocolVersion,capabilities:{},clientInfo:{name:'local-test',version:'1'}
});
const ready=rpc('notifications/initialized');
const call=(args,id=3)=>rpc('tools/call',id,{name:'inspect_arguments',arguments:args});
const args={source:'{"msg":"A\\\\n中🚀","path":"C:\\\\new"}',expected:'A\n中🚀'};
async function exchange(lines,...flags){
  const child=spawn(process.execPath,[main,...flags],{windowsHide:true});
  const closed=once(child,'close');
  let stdout='',stderr='';
  child.stdout.setEncoding('utf8').on('data',c=>stdout+=c);
  child.stderr.setEncoding('utf8').on('data',c=>stderr+=c);
  const input=Buffer.from(lines.map(x=>typeof x==='string'?x:JSON.stringify(x)).join('\r\n')+'\n');
  const split=input.indexOf(Buffer.from('中'))+1;
  if(split>0){
    child.stdin.write(input.subarray(0,split));
    await new Promise(resolve=>setImmediate(resolve));
  }
  child.stdin.end(input.subarray(split));
  const [status]=await closed;
  assert.equal(status,0,stderr);
  assert.equal(stderr,'');
  assert.ok(stdout.endsWith('\n'));
  return stdout.trimEnd().split('\n').map(x=>JSON.parse(x));
}
test('real stdio negotiates, discovers and returns decoded text, first offset and one-step suggestion',async()=>{
  const answers=await exchange([init(),ready,rpc('ping',0),rpc('tools/list',2),call(args)]);
  assert.deepEqual(answers.map(x=>x.id),[1,0,2,3]);
  assert.equal(answers[0].result.protocolVersion,'2025-11-25');
  assert.deepEqual(answers[1].result,{});
  assert.equal(answers[2].result.tools[0].name,'inspect_arguments');
  const r=JSON.parse(answers[3].result.content[0].text);
  assert.equal(r.selected.value,'A\\n中🚀');
  assert.equal(r.strings[1].path,'/path');
  assert.equal(r.first.actual.code,'U+005C');
  assert.equal(r.first.expected.code,'U+000A');
  assert.equal(r.first.start,9);
  assert.equal(r.first.end,11);
  assert.equal(r.candidates[0].after,'\n');
});
test('line recovery across bad messages, wrong handshake, invalid arguments and malformed source',async()=>{
  const out=await exchange(['{',[],call(args),init('unknown'),ready,rpc('unknown','x'),
    call({...args,index:-1}),call({...args,index:3}),call({...args,path:'fake'}),call({source:'"\\q"'}),
    call({source:42}),call({source:' '.repeat(32769)}),call({source:'""',expected:4}),
    'a'.repeat(530000),rpc('ping',9),call({source:'[null,"\\uD55C"]',expected:'한'},10)]);
  assert.equal(out.length,15);
  assert.deepEqual(out.slice(0,3).map(x=>x.error.code),[-32700,-32600,-32002]);
  assert.equal(out[3].result.protocolVersion,'2025-11-25');
  assert.equal(out[4].error.code,-32601);
  for(const i of [5,6,7,8,9,10,11]) assert.ok(out[i].result?.isError||out[i].error);
  assert.equal(out[12].error.code,-32700);
  assert.equal(out[13].id,9);
  assert.equal(JSON.parse(out[14].result.content[0].text).count,0);
});
test('Chinese discovery, errors, index selection and no-string source',async()=>{
  const out=await exchange([init(),ready,rpc('tools/list',2),call({source:'['}),
    call({...args,index:1}),call({source:'{}'})],'--lang','zh-CN');
  assert.match(out[1].result.tools[0].description,/[\u4e00-\u9fff]/);
  assert.match(out[2].result.content[0].text,/[\u4e00-\u9fff]/);
  assert.equal(JSON.parse(out[3].result.content[0].text).selected.value,'C:\\new');
  assert.equal(JSON.parse(out[4].result.content[0].text).selected,null);
});
test('MCP responds before EOF and recovers from invalid bytes and unknown tools',async t=>{
  const child=spawn(process.execPath,[main],{windowsHide:true});
  const lines=require('node:readline').createInterface({input:child.stdout});
  t.after(()=>{child.stdin.end();lines.close();});
  async function request(message){
    const line=once(lines,'line',{signal:AbortSignal.timeout(5000)});
    child.stdin.write(Buffer.isBuffer(message)?message:JSON.stringify(message)+'\n');
    return JSON.parse((await line)[0]);
  }
  assert.equal((await request(init())).id,1);
  child.stdin.write(JSON.stringify(ready)+'\n');
  assert.equal((await request(Buffer.from([0xff,10]))).error.code,-32700);
  assert.equal((await request(rpc('tools/call','test',{name:'other'}))).error.code,-32602);
  const reply=await request(call({source:'{"x":"\\uD83D\\uDE80한"}',expected:'🚀中'}));
  const report=JSON.parse(reply.result.content[0].text);
  assert.equal(report.first.actual.code,'U+D55C');
  assert.equal(report.first.start,18);
  assert.equal(report.first.column,2);
});
test('standalone CLI accepts a single envelope, reports failures and has bilingual help',()=>{
  function run(flags,input=''){return spawnSync(process.execPath,[main,...flags],{input,encoding:'utf8',windowsHide:true});}
  assert.match(run(['--help']).stdout,/--inspect/);
  assert.match(run(['--help','--lang','zh-CN']).stdout,/参数/);
  assert.equal(run(['--inspect'],'{}').status,1);
  assert.equal(JSON.parse(run(['--inspect'],JSON.stringify(args)).stdout).selected.path,'/msg');
  assert.equal(run(['--source','not-a-file']).status,2);
});
