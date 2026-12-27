'use strict';
const {test}=require('node:test'), a=require('node:assert/strict');
const {spawnSync,spawn}=require('node:child_process');
const cmd=require('node:path').join(__dirname,'../adapter/main.cjs');
const args={data:[1,2,3,4,30].map((value,i)=>({group:'测试',value,id:'u'+i,secret:'unrelated'}))};
const cli=(params,input='')=>spawnSync(process.execPath,[cmd,...params],{input,encoding:'utf8',timeout:12000,maxBuffer:5000000});
const packet=(method,id,params)=>JSON.stringify({jsonrpc:'2.0',method,id,params});
const init=packet('initialize',1,{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'sample',version:'1'}});
const ready=packet('notifications/initialized');
const call=(id,x)=>packet('tools/call',id,{name:'analyze_runs',arguments:x});
for(const lang of ['en','zh-CN']){
  test('CLI help, invalid data and sample evidence '+lang,()=>{
    const opt=['--lang',lang], c=cli([...opt,'--help']);
    a.equal(c.status,0);
    a.match(c.stdout,lang==='en'?/analysis/i:/分析/);
    const r=cli([...opt,'--analyze'],JSON.stringify(args));
    a.equal(r.status,0);
    a.equal(JSON.parse(r.stdout).outliers[0].row,5);
    a.doesNotMatch(r.stdout,/unrelated/);
    a.notEqual(cli(['--analyze'],'{}').status,0);
    a.notEqual(cli(['--file','foo']).status,0);
  });
  test('MCP framing, discovery, negotiation, recovery '+lang,()=>{
    const msgs=['{',packet('tools/list',0,{}),init,ready,packet('ping',2),packet('tools/list',3,{}),
      packet('tools/call',4,{name:'other',arguments:{}}),call(5,{path:'file'}),call(6,args),
      packet('invalid',7),packet('ping',8),call(9,{data:'group,value\na,1\na,2\na,2\na,3\na,30'}),
      call(10,{data:[]}),call(11,{...args,groups:42}),packet('ping',12)];
    const r=cli(['--lang',lang],msgs.join('\r\n')+'\n');
    a.equal(r.status,0); a.equal(r.stderr,''); a.doesNotMatch(r.stdout,/unrelated/);
    const out=r.stdout.trim().split('\n').map(x=>JSON.parse(x));
    a.deepEqual(out.map(x=>x.id),[null,0,1,2,3,4,5,6,7,8,9,10,11,12]);
    a.equal(out[0].error.code,-32700);a.ok(out[1].error);
    a.equal(out[2].result.protocolVersion,'2025-11-25');
    const t=out[4].result.tools[0];
    a.match(t.description,lang==='en'?/quartile/i:/分位/);
    a.ok(t.inputSchema.required.includes('data'));
    a.equal(out[5].error.code,-32602);a.ok(out[6].result.isError);
    a.equal(out[7].result.structuredContent.groups[0].median,3);
    a.equal(out[7].result.structuredContent.outliers[0].id,'u4');
    a.equal(out[8].error.code,-32601);
    a.equal(out[10].result.structuredContent.outliers[0].row,6);
    a.ok(out[11].result.isError && out[12].result.isError);
    a.deepEqual(out.at(-1).result,{});
  });
}
test('stream before EOF, multibyte splits and bounded framing',async()=>{
  const p=spawn(process.execPath,[cmd],{stdio:['pipe','pipe','pipe']});
  const read=require('node:readline').createInterface({input:p.stdout})[Symbol.asyncIterator]();
  const timer=setTimeout(()=>p.kill(),12000);
  try{
    p.stdin.write(init.replace('2025-11-25','2030-01-01')+'\n'+ready+'\n');
    a.equal(JSON.parse((await read.next()).value).result.protocolVersion,'2025-11-25');
    const bytes=Buffer.from(call(2,args)+'\n'), at=bytes.indexOf('测')+1;
    p.stdin.write(bytes.subarray(0,at));p.stdin.write(bytes.subarray(at));
    a.equal(JSON.parse((await read.next()).value).result.structuredContent.outliers[0].group,'测试');
    p.stdin.write('x'.repeat(2200000)+'\n'+packet('ping',3)+'\n');
    a.ok(JSON.parse((await read.next()).value).error);
    a.equal(JSON.parse((await read.next()).value).id,3);
  } finally {p.stdin.end();clearTimeout(timer);}
});
