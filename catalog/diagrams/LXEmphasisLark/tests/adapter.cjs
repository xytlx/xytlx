'use strict';
const test=require('node:test'), a=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const entry=path.join(process.env.LX_TEST_ADAPTER || path.resolve(__dirname,'../adapter'),'main.cjs');
const req=(id,method,params)=>JSON.stringify({jsonrpc:'2.0',id,method,params});
const init=req(0,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'test',version:'1'}});
const start=req(undefined,'notifications/initialized');
const call=(id,args)=>req(id,'tools/call',{name:'emphasislark_render',arguments:args});
function run(...lines) {
  const p=spawnSync(process.execPath,[entry],{input:lines.join('\n')+'\n',encoding:'utf8',timeout:30000});
  a.equal(p.stderr,''); a.equal(p.status,0);
  return p.stdout.trim().split('\n').map(x=>JSON.parse(x));
}
test('real stdio negotiation, discovery, direct SVG & project output',()=>{
  const p={text:'Ice 冰面 Ice',marks:[{phrase:'Ice',occurrence:2},{start:5,end:6,color:'blue'}]};
  const [h,l,r,z]=run(init,start,req(1,'tools/list'),call(2,p),call(3,{language:'zh-CN',text:'河岸，河岸',marks:[{phrase:'河岸'}]}));
  a.equal(h.result.protocolVersion,'2025-11-25');
  a.equal(l.result.tools[0].inputSchema.additionalProperties,false);
  a.equal(l.result.tools[0].name,'emphasislark_render');
  a.equal(r.result.isError,false);
  a.equal(r.result.structuredContent.svg,require('../adapter/core.cjs').render(p).svg);
  a.equal(r.result.content[0].text,r.result.structuredContent.svg);
  a.deepEqual(z.result.structuredContent.counts,[2]);
  a.equal(z.result.structuredContent.project.text,'河岸，河岸');
});
test('invalid requests, size limit and recovery on same stream',()=>{
  const data=run(init,start,'{','null',req(2,'bad'),req(3,'tools/call',{name:'unknown'}),
    call(4,{text:'\u0000',language:'zh-CN'}),call(5,{text:'a'.repeat(8001)}),
    'x'.repeat(300000),call(6,{text:'Hello'}),req(7,'ping'));
  a.deepEqual(data.slice(1,5).map(x=>x.error.code),[-32700,-32600,-32601,-32602]);
  a.equal(data[5].result.isError,true);
  a.match(data[5].result.content[0].text,/\p{Script=Han}/u);
  a.ok(data[6].result.isError && data[7].error);
  a.equal(data[8].id,6); a.deepEqual(data[9].result,{});
});
