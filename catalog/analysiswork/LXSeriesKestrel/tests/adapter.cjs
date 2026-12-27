'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawn,spawnSync}=require('node:child_process');
const {createInterface}=require('node:readline');
const path=require('node:path');
const {render}=require('../adapter/core.cjs');
const main=path.resolve(__dirname,'../adapter/main.cjs');
const example={x:'Month',data:[{Month:'May',Sales:10,Rate:2},{Month:'Jun',Sales:20,Rate:4}],
  series:[{field:'Sales',type:'bar',axis:'left',unit:'pcs'},{field:'Rate',type:'line',axis:'right',unit:'%'}]};
function msg(id,method,params={}){return JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n';}
const init=(version='2025-11-25')=>msg(1,'initialize',{protocolVersion:version,capabilities:{},clientInfo:{name:'probe',version:'1'}});
const ready=msg(undefined,'notifications/initialized');
const call=(id,args=example,name='render_chart')=>msg(id,'tools/call',{name,arguments:args});
function run(input,...args){
  const p=spawnSync(process.execPath,[main,...args],{input,encoding:'utf8',timeout:8000});
  assert.equal(p.status,0,p.stderr);
  assert.equal(p.stderr,'');
  return p.stdout.trim().split('\n').map(s=>JSON.parse(s));
}
test('actual subprocess: fragmented request, initialized notification, discovery, exact chart, ping', {timeout:12000},async t=>{
  const proc=spawn(process.execPath,[main]);
  t.after(()=>proc.kill());
  const lines=createInterface({input:proc.stdout})[Symbol.asyncIterator]();
  const next=async()=>JSON.parse((await lines.next()).value);
  proc.stdin.write(init().slice(0,12));
  proc.stdin.write(init().slice(12));
  const first=await next();
  assert.equal(first.result.protocolVersion,'2025-11-25');
  assert.ok(first.result.capabilities.tools);
  proc.stdin.write(ready+msg(2,'tools/list')+call('chart')+msg(4,'ping'));
  const tool=(await next()).result.tools[0];
  assert.equal(tool.name,'render_chart');
  assert.equal(tool.inputSchema.additionalProperties,false);
  const r=await next();
  assert.equal(r.id,'chart');
  assert.equal(r.result.content[0].text,render(example).svg);
  assert.deepEqual((await next()).result,{});
  proc.stdin.end();
  assert.equal((await lines.next()).done,true);
});
test('negotiation, lifecycle, invalid messages, limits and resynchronization',()=>{
  const replies=run('bad\n'+msg(0,'tools/list')+init('unknown')+ready+'x'.repeat(530000)+'\n'+
    msg(2,'not/mcp')+call(3,{},'other')+call(4,{...example,path:'file.txt'})+
    call(5,{...example,data:[{Month:'x',Sales:'1e999',Rate:0}]})+msg(undefined,'notifications/cancelled')+
    '[]\n'+call(6));
  assert.equal(replies.length,10);
  const [parse,early,hello,large,unknown,badTool,pathArg,number,batch,ok]=replies;
  assert.equal(parse.error.code,-32700);
  assert.ok(early.error);
  assert.equal(hello.result.protocolVersion,'2025-11-25');
  assert.ok(large.error);
  assert.equal(unknown.error.code,-32601);
  assert.equal(badTool.error.code,-32602);
  assert.ok(pathArg.error||pathArg.result.isError);
  assert.ok(number.error||number.result.isError);
  assert.equal(batch.error.code,-32600);
  assert.match(ok.result.content[0].text,/^<svg /);
});
test('Chinese service, hostile labels, help and standalone rendering',()=>{
  const r={...example,title:'<script> & "中"'};
  const [,list,out]=run(init()+ready+msg(2,'tools/list')+call(3,r),'--lang','zh-CN');
  assert.match(list.result.tools[0].description,/柱/);
  assert.match(out.result.content[0].text,/&lt;script&gt;.*双轴/s);
  const start=(args,input='')=>spawnSync(process.execPath,[main,...args],{input,encoding:'utf8'});
  assert.match(start(['--help']).stdout,/render_chart/);
  assert.match(start(['--lang','zh-CN','--help']).stdout,/用法/);
  assert.equal(start(['--render'],JSON.stringify(example)).stdout.trim(),render(example).svg);
  assert.notEqual(start(['--render'],'{}').status,0);
  assert.match(start(['--lang','fr','--help']).stdout,/Usage/);
});
