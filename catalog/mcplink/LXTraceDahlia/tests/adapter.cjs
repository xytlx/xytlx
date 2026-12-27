'use strict';
const {spawn}=require('node:child_process');
const test=require('node:test'), a=require('node:assert/strict');
const file=process.env.DAHLIA_MAIN || require('node:path').resolve(__dirname,'../adapter/main.cjs');
function run(args,data) {
 return new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,[file,...args],{stdio:'pipe',timeout:15000});
  let out='',err='';
  child.stdout.setEncoding('utf8').on('data',b=>out+=b);
  child.stderr.setEncoding('utf8').on('data',b=>err+=b);
  child.on('error',reject);
  child.on('close',code=>resolve({code,out,err}));
  const bytes=Buffer.from(data);
  child.stdin.write(bytes.subarray(0,11));
  child.stdin.end(bytes.subarray(11));
 });
}
const req=(id,method,params={})=>({jsonrpc:'2.0',id,method,params});
const init=[req(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'test',version:'1'}}),req(undefined,'notifications/initialized')];
const pack=xs=>xs.map(x=>typeof x==='string'?x:JSON.stringify(x)).join('\n');
const data=pack([req(22,'tools/call',{name:'index',_meta:{progressToken:'a'}}),
 req(undefined,'notifications/progress',{progressToken:'a',progress:0.5,total:3,message:'扫描'}),
 {jsonrpc:'2.0',id:22,result:{}}]);
const call=(i,t,jsonl=data,extra={})=>req(i,'tools/call',{name:'analyze_progress',arguments:{jsonl,...extra},_meta:{progressToken:t}});
async function rpc(xs,args=[]) {
 const p=await run(args,pack(xs)+'\n');
 a.equal(p.code,0);a.equal(p.err,'');
 const out=p.out.trim().split('\n').map(s=>JSON.parse(s));
 a.ok(out.every(x=>x.jsonrpc==='2.0'));return out;
}
const result=(out,id)=>JSON.parse(out.find(x=>x.id===id).result.content[0].text);
test('discovery, ping and real interleaved batches before results',async()=>{
 const out=await rpc([...init,req(2,'tools/list'),call(3,0),call(4,'0'),req(5,'ping')]);
 a.equal(out[0].result.protocolVersion,'2025-11-25');
 a.equal(out[1].result.tools[0].inputSchema.additionalProperties,false);
 a.deepEqual(out.find(x=>x.id===5).result,{});
 const notes=out.filter(x=>x.method==='notifications/progress');
 for(const [id,t] of [[3,0],[4,'0']]) {
   const arr=notes.filter(x=>x.params.progressToken===t);
   a.deepEqual(arr.map(x=>x.params.progress),[1,2,3]);
   a.ok(arr.every(x=>x.params.total===3 && x.params.message && !('id' in x)));
   a.ok(out.indexOf(arr.at(-1))<out.findIndex(x=>x.id===id));
   a.equal(result(out,id).calls[0].message,'扫描');
 }
 a.deepEqual(notes.slice(0,2).map(x=>x.params.progressToken),[0,'0']);
});
test('no token no events, localized text, prefix replay, append',async()=>{
 const [base,...rest]=data.split('\n');
 const out=await rpc([...init,req(2,'tools/list'),call(3,undefined,base,{appendJsonl:rest.join('\n'),throughLine:2})],['--lang','zh-CN']);
 a.equal(out.filter(x=>x.method).length,0);a.match(out[1].result.tools[0].description,/进度/);
 a.equal(result(out,3).calls[0].status,'running');
});
test('reject invalid frames, parameters, duplicates and malformed input then recover',async()=>{
 const out=await rpc(['{','x'.repeat(2097153),req(0,'tools/list'),...init,call(2,{}),call(3,1,data,{path:'private'}),call(4,1,'bad'),req(5,'nope'),call(6,8),call(7,8),req(8,'ping')]);
 a.deepEqual(out.slice(0,2).map(x=>x.error.code),[-32700,-32700]);
 for(const id of [0,2,3,5,7]) a.ok(out.find(x=>x.id===id)?.error);
 a.equal(out.find(x=>x.id===4).result.isError,true);
 a.equal(result(out,6).calls[0].count,1);a.deepEqual(out.find(x=>x.id===8).result,{});
 a.ok(!JSON.stringify(out).includes('private'));
});
test('cancel before first batch and negotiate version',async()=>{
 const out=await rpc([req(1,'initialize',{protocolVersion:'unknown'}),init[1],call(3,'t'),req(undefined,'notifications/cancelled',{requestId:3}),req(4,'ping')]);
 a.equal(out[0].result.protocolVersion,'2025-11-25');a.deepEqual(out.map(x=>x.id),[1,4]);
});
test('CLI summary, follow, diagnostics, help, and error codes',async()=>{
 const p=await run(['--analyze'],data);a.equal(p.code,0);a.equal(JSON.parse(p.out).calls[0].status,'complete');
 const f=await run(['--follow'],data);a.equal(f.out.trim().split('\n').length,3);
 const help=await run(['--lang','zh-CN','--help'],'');a.match(help.out,/进度/);
 const bad=await run(['--analyze'],'not-a-record');a.notEqual(bad.code,0);a.ok(!bad.err.includes('not-a-record'));
});
test('probe captures a real response after progress, second control without a token',()=>{
 const {execFileSync}=require('node:child_process');
 const capture=execFileSync(process.execPath,[require('node:path').join(require('node:path').dirname(file),'probe.cjs')],{encoding:'utf8'});
 const r=require('../adapter/core.cjs').analyze(capture);
 a.equal(r.calls.length,2);
 a.equal(r.calls[0].status,'complete');
 a.ok(r.calls[0].count>=3);a.equal(r.calls[1].count,0);a.ok(r.calls[1].flags.includes('noToken'));
 a.equal(r.calls[0].elapsedMs>=0,true);
});
test('follow delivers an event while stdin remains open',async()=>{
 const child=spawn(process.execPath,[file,'--follow'],{stdio:'pipe',timeout:12000});
 const read=require('node:readline').createInterface({input:child.stdout})[Symbol.asyncIterator]();
 try {
   for (const [i,line] of data.split('\n').entries()) {
     child.stdin.write(line+'\n');
     const result=await read.next();
     a.ok(!result.done);a.equal(JSON.parse(result.value).event.line,i+1);
   }
 } finally {child.stdin.end();}
});
test('adapter example and Chinese batch messages, tool flags, arbitrary invalid token types',async()=>{
 const text=require('node:fs').readFileSync(require('node:path').join(require('node:path').dirname(file),'example.jsonl'),'utf8');
 const out=await rpc([...init,call(2,true,text),call(3,null,text),call(4,0.1,text),call(5,'demo',text)],['--lang','zh-CN']);
 a.deepEqual(out.filter(x=>x.error).map(x=>x.id),[2,3,4]);
 const frames=out.filter(x=>x.method);
 a.deepEqual(frames.map(x=>x.params.progress),[1,2,3]);
 a.ok(frames.every(x=>x.params.progressToken==='demo'&&x.params.message.includes('已分析')));
 a.equal(result(out,5).calls[0].elapsedMs,900);
});
test('larger trace is processed in bounded batches and unsupported framing recovers',async()=>{
 const lines=Array(32).fill(data).join('\n');
 const out=await rpc([...init,'[]',call(3,'bulk',lines),req(4,'ping')]);
 a.ok(out.find(x=>x.error?.code===-32600));a.deepEqual(out.find(x=>x.id===4).result,{});
 const notes=out.filter(x=>x.method).map(x=>x.params.progress);
 a.deepEqual(notes,Array.from({length:32},(_,i)=>3*(i+1)));
 a.equal(result(out,3).calls.length,32);
});
