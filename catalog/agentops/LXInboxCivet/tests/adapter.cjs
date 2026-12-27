'use strict';
const test=require('node:test');
const a=require('node:assert/strict');
const {spawnSync,spawn}=require('node:child_process');
const {createInterface}=require('node:readline');
const entry=require('node:path').join(__dirname,'../adapter/main.cjs');
const input={owner:'Mia',data:[{id:'T-2',title:'加速',assignee:'mia',state:'open',body:'external text'}]};
const start={protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'reader',version:'1'}};
const msg=(id,method,params={})=>JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n';
const cli=(args,data)=>spawnSync(process.execPath,[entry,...args],{input:JSON.stringify(data),encoding:'utf8'});
for(const lang of ['en','zh-CN']){
  test(lang+' CLI help, filter and safe error',()=>{
    const args=['--lang',lang],help=cli([...args,'--help']);
    a.equal(help.status,0); a.match(help.stdout,lang==='en'?/stdin/:/输入/);
    const ok=cli([...args,'screen'],input);
    a.equal(ok.status,0);a.equal(JSON.parse(ok.stdout).review.rows[0].source.title,'加速');
    const err=cli([...args,'screen'],{path:'private-value'});
    a.notEqual(err.status,0);a.doesNotMatch(err.stderr,/private-value/);
    a.match(err.stderr,lang==='en'?/input/i:/输入/);
  });
  test(lang+' CLI compare and MCP compare_issues agree on changed issues',()=>{
    const args=['--lang',lang];
    const {review}=JSON.parse(cli([...args,'screen'],input).stdout);
    const changes={review,data:[{...input.data[0],title:'更快的列表'}]};
    const cliResult=cli([...args,'compare'],changes);
    a.equal(cliResult.status,0);
    const expected=JSON.parse(cliResult.stdout);
    a.equal(expected.review.rows[0].change,'updated');
    a.deepEqual(expected.review.rows[0].fields,['title']);
    a.notEqual(cli([...args,'compare_issues'],changes).status,0);
    const rpc=msg(1,'initialize',start)+msg(undefined,'notifications/initialized')+
      msg(2,'tools/call',{name:'compare',arguments:changes})+
      msg(3,'tools/call',{name:'compare_issues',arguments:changes})+msg(4,'ping');
    const child=spawnSync(process.execPath,[entry,...args],{input:rpc,encoding:'utf8'});
    a.equal(child.status,0);a.equal(child.stderr,'');
    const replies=child.stdout.trim().split('\n').map(JSON.parse);
    a.deepEqual(replies.map(r=>r.id),[1,2,3,4]);
    a.deepEqual(replies.slice(1,3).map(r=>r.error?.code??r.result?.isError),[-32602,false]);
    a.deepEqual(replies[2].result.structuredContent,expected);
    a.deepEqual(JSON.parse(replies[2].result.content[0].text),expected);
    a.deepEqual(replies[3].result,{});
  });
  test(lang+' interactive discovery, filter, approval, claim, compare_issues and retry',{timeout:25000},async t=>{
    const proc=spawn(process.execPath,[entry,'--lang',lang]);
    t.after(()=>{if(proc.exitCode===null)proc.kill()});
    let errors='';proc.stderr.on('data',b=>errors+=b);
    const lines=createInterface({input:proc.stdout})[Symbol.asyncIterator]();
    let n=0;
    async function request(method,params){
      const line=msg(++n,method,params);
      proc.stdin.write(line.slice(0,10));proc.stdin.write(line.slice(10));
      const out=await lines.next();a.ok(!out.done,'expected a protocol response');
      const r=JSON.parse(out.value);a.equal(r.jsonrpc,'2.0');a.equal(r.id,n);return r;
    }
    const tool=async(name,args)=>(await request('tools/call',{name,arguments:args})).result;
    a.ok((await request('tools/list')).error);
    const init=(await request('initialize',start)).result;
    a.equal(init.protocolVersion,start.protocolVersion);a.ok(init.capabilities.tools);
    proc.stdin.write(msg(undefined,'notifications/initialized'));
    a.deepEqual((await request('ping')).result,{});
    const list=(await request('tools/list')).result.tools;
    a.deepEqual(list.map(x=>x.name).sort(),['claim','compare_issues','prepare','screen']);
    const schema=list.find(x=>x.name==='compare_issues').inputSchema;
    a.deepEqual(schema.required.slice().sort(),['data','review']);
    a.deepEqual(Object.keys(schema.properties).sort(),['data','mapping','review']);
    for(const item of list){
      a.equal(item.inputSchema.type,'object');
      a.match(item.description,lang==='en'?/review/i:/审阅/);
    }
    a.equal((await request('unknown')).error.code,-32601);
    a.ok((await request('tools/call',{name:'bad',arguments:{}})).error);
    a.equal((await tool('screen',{...input,owner:1})).isError,true);
    const {review}=(await tool('screen',input)).structuredContent;
    a.equal(review.rows.length,1);
    const p={review,id:'T-2',goal:'更快',scope:'列表',checks:['低于一秒'],confirm:true};
    a.equal((await tool('prepare',{...p,confirm:'true'})).isError,true);
    const ok=await tool('prepare',p);
    a.equal(JSON.parse(ok.content[0].text).packet.task.goal,'更快');
    a.match(ok.structuredContent.packet.trust,lang==='en'?/untrusted/i:/不可信/);
    const result=(await tool('claim',{review:ok.structuredContent.review,id:p.id})).structuredContent;
    a.equal(result.packet.claimed,true);
    a.equal((await tool('claim',{review:result.review,id:p.id})).isError,true);
    a.equal((await tool('compare_issues',{review:result.review})).isError,true);
    const again=await tool('compare_issues',{review:result.review,data:[{...input.data[0],state:'closed'}]});
    a.equal(again.structuredContent.review.rows[0].change,'withdrawn');
    proc.stdin.end();a.equal((await lines.next()).done,true);a.equal(errors,'');
  });
}
test('invalid framing, oversized message and wrong version recover on next line',()=>{
  const s='{oops\n'+ 'x'.repeat(4*1024*1024+1)+'\n'+msg('a','initialize',{...start,protocolVersion:'2099-01-01'})+msg(8,'ping');
  const p=spawnSync(process.execPath,[entry],{input:s,encoding:'utf8'});
  a.equal(p.status,0);
  const lines=p.stdout.trim().split('\n').map(JSON.parse);
  a.equal(lines.length,4);a.equal(lines[0].error.code,-32700);
  a.ok(lines[1].error);a.equal(lines[2].result.protocolVersion,start.protocolVersion);
  a.deepEqual(lines[3].result,{});
});
