'use strict';
const test=require('node:test');
const a=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const main=path.join(process.argv[2] || path.join(__dirname,'../adapter'),'main.cjs');
const rpc=(id,method,params)=>JSON.stringify({jsonrpc:'2.0',id,method,params});
const init=rpc(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'local',version:'1'}});
const ready=rpc(undefined,'notifications/initialized');
const call=(id,args,name='asidemallow_convert')=>rpc(id,'tools/call',{name,arguments:args});
function launch(...lines){
  const p=spawnSync(process.execPath,[main],{input:lines.join('\n')+'\n',encoding:'utf8',timeout:15000,maxBuffer:5e6});
  a.equal(p.status,0,p.stderr);
  a.equal(p.stderr,'');
  return p.stdout.trim().split('\n').map(s=>JSON.parse(s));
}
test('real stdio negotiation, inventory and bilingual selective calls',()=>{
  const markdown='> [!TIP]\n> a\n\n??? warning "周四"\n    原文';
  const [hello,list,scan,done,en,pong]=launch(init,ready,rpc(2,'tools/list'),call(3,{markdown},'asidemallow_inspect'),call(4,{markdown,target:'github',ids:[2],lang:'zh-CN'}),call(5,{markdown,target:'mkdocs'}),rpc(6,'ping'));
  a.equal(hello.result.protocolVersion,'2025-11-25');
  a.ok(hello.result.capabilities.tools);
  a.equal(list.result.tools.length,2);
  for(const t of list.result.tools) {
    a.match(t.name,/^asidemallow_[a-z]+$/);
    a.equal(t.inputSchema.additionalProperties,false);
    a.ok(t.inputSchema.required.includes('markdown'));
  }
  a.equal(scan.result.structuredContent.blocks.length,2);
  a.equal(done.result.isError,false);
  a.match(done.result.structuredContent.losses[0].message,/[\u4e00-\u9fff]/);
  a.equal(JSON.parse(done.result.content[0].text).markdown,'> [!TIP]\n> a\n\n> [!WARNING]\n> 周四\n>\n> 原文');
  a.match(en.result.structuredContent.markdown,/^!!! tip/);
  a.deepEqual(pong.result,{});
});
test('invalid frames, unknown methods/tools, limits and recovery',()=>{
  const out=launch('{','[]',init,ready,rpc(2,'notThere'),call(3,{},'bogus'),call(4,{target:'github',lang:'zh-CN'}),call(5,{target:'github',markdown:'界'.repeat(90000)}),call(6,{markdown:'x',target:'github',extra:true}),'x'.repeat(2100000),rpc(9,'ping'));
  a.deepEqual(out.slice(0,2).map(x=>x.error.code),[-32700,-32600]);
  a.equal(out[3].error.code,-32601);
  a.equal(out[4].error.code,-32602);
  for(const item of out.slice(5,8)) a.ok(item.result.isError);
  a.match(out[5].result.content[0].text,/[\u4e00-\u9fff]/);
  a.ok(out[8].error);
  a.equal(out[9].id,9);
});
