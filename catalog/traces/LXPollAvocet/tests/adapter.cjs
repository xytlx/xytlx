'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const request=(id,method,params)=>JSON.stringify({jsonrpc:'2.0',id,method,params});
const init=request(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'probe',version:'1'}});
const tool='pollavocet_analyze';
const call=(id,args,name=tool)=>request(id,'tools/call',{name,arguments:args});
function invoke(...lines){
 const result=spawnSync(process.execPath,[process.env.AVOCET_MAIN||path.resolve(__dirname,'../adapter/main.cjs')],{input:lines.join('\n')+'\n',encoding:'utf8',timeout:90000});
 a.equal(result.stderr,'');a.equal(result.status,0);
 return result.stdout.trim().split('\n').map(x=>JSON.parse(x));
}
const log=JSON.stringify([{task:'甲',at:1,type:'start'},{task:'甲',at:15,type:'complete'},{task:'甲',at:4,type:'poll',id:'tick',tokens:71}]);
test('initialize, list, localized calls with custom settings',()=>{
 const rows=invoke(init,request(undefined,'notifications/initialized'),request(2,'tools/list',{}),call(3,{log,options:{fixed:7}}),call('甲',{log,language:'zh-CN'}));
 a.equal(rows.length,4);a.equal(rows[0].result.protocolVersion,'2025-11-25');a.equal(rows[1].result.tools[0].name,tool);
 a.ok(rows[1].result.tools[0].inputSchema.properties.options.properties.cap);
 a.equal(rows[2].result.structuredContent.simulation.fixed.requests,2);a.equal(rows[2].result.structuredContent.observed.knownTokens,71);
 a.equal(rows[3].id,'甲');a.match(rows[3].result.content[0].text,/轮询/);
});
test('summary mode avoids sending request IDs and task identifiers back to the host',()=>{
 const [,r,bad]=invoke(init,call(2,{log,detail:'summary'}),call(3,{log,detail:'other'}));
 const report=r.result.structuredContent;
 a.equal(report.observed.knownTokens,71);a.equal(report.simulation.included,1);
 a.ok(!JSON.stringify(r).includes('甲'));a.equal(bad.error.code,-32602);
});
test('malformed frames and bad arguments recover without leaking raw input',()=>{
 const out=invoke(init,'{','x'.repeat(2200000),request(4,'oops'),call(5,{},'other'),call(6,{log:'private-thing',language:'zh-CN'}),call(7,{log,options:{cap:-2}}),request(8,'ping'));
 a.deepEqual(out.slice(1,5).map(r=>r.error.code),[-32700,-32600,-32601,-32602]);
 a.equal(out[5].result.isError,true);a.match(out[5].result.content[0].text,/第/);a.ok(!JSON.stringify(out).includes('private-thing'));
 a.ok(out[6].result?.isError||out[6].error);a.deepEqual(out[7].result,{});
});
