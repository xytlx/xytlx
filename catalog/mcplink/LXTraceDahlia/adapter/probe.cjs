'use strict';
// Independent test client. Only launches the sibling server, with local synthetic input.
const {spawn}=require('node:child_process');
const {join}=require('node:path');
const {createInterface}=require('node:readline');
const zh=process.argv.includes('zh-CN');
const child=spawn(process.execPath,[join(__dirname,'main.cjs'),'--lang',zh?'zh-CN':'en'],{stdio:['pipe','pipe','inherit']});
const msg=(id,method,params)=>({jsonrpc:'2.0',id,method,params});
const sample=[msg(7,'tools/call',{name:'catalog',_meta:{progressToken:'run'}}),
  ...Array.from({length:10},(_,i)=>msg(undefined,'notifications/progress',{progressToken:'run',progress:i+1,total:10})),
  {jsonrpc:'2.0',id:7,result:{}}].map(x=>JSON.stringify(x)).join('\n');
const record=x=>console.log(JSON.stringify({ts:Date.now(),...x}));
const send=x=>child.stdin.write(JSON.stringify(x)+'\n');
const pending=new Set([21,22]);
const timer=setTimeout(()=>child.kill(),15000);
let count=0, failed=false;
child.on('close',code=>{
 clearTimeout(timer);
 if(code!==0||pending.size||failed||count!==12) {
   process.stderr.write(zh?'未收到全部预期消息。\n':'Missing or unexpected messages.\n');
   process.exitCode=1;
 }
});
createInterface({input:child.stdout}).on('line',line=>{
 const x=JSON.parse(line);
 if (x.id===1 && x.result) {
   send(msg(undefined,'notifications/initialized',{}));
   for (const id of pending) {
     const req=msg(id,'tools/call',{name:'analyze_progress',arguments:{jsonl:sample},
       _meta:id===21?{progressToken:'probe-21'}:{}});
     record(req);
     send(req);
   }
   return;
 }
 record(x);
 if(x.method==='notifications/progress') {
   if(!pending.has(21)||x.params.progressToken!=='probe-21'||x.params.progress!==++count||x.params.total!==12) failed=true;
 } else {
   if(!pending.delete(x.id)||x.error||x.result?.isError) failed=true;
   if (!pending.size) child.stdin.end();
 }
});
send(msg(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'DahliaProbe',version:'0.1.1'}}));
