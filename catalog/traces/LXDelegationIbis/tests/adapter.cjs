'use strict'
const test=require('node:test')
const a=require('node:assert/strict')
const {spawnSync}=require('node:child_process')
const path=require('node:path')
const main=process.env.IBIS_ADAPTER || path.join(__dirname,'../adapter/main.cjs')
const rpc=(id,method,params={})=>JSON.stringify({jsonrpc:'2.0',id,method,params})
const init=rpc(0,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'unit',version:'1'}})
const ready=rpc(undefined,'notifications/initialized')
const run=(...lines)=>{
  const p=spawnSync(process.execPath,[main],{input:lines.join('\n')+'\n',encoding:'utf8',timeout:30000})
  a.equal(p.stderr,'');a.equal(p.status,0)
  return p.stdout.trim().split('\n').map(s=>JSON.parse(s))
}
const call=(id,args,name='ibis_audit')=>rpc(id,'tools/call',{name,arguments:args})
const jsonl='{"type":"root","id":"A","task":"review"}\n{"type":"delegate","id":"B","parent":"A","by":"Kai","task":"核对"}\n{"type":"return","id":"B","result":"ok"}'
test('actual MCP stdio, initialize, list, English and Chinese execution',()=>{
  const [i,l,r,z,p]=run(init,ready,rpc('l','tools/list'),call(1,{jsonl}),call(2,{jsonl,language:'zh-CN'}),rpc(3,'ping'))
  a.equal(i.result.protocolVersion,'2025-11-25');a.ok(i.result.capabilities.tools)
  a.equal(l.result.tools[0].name,'ibis_audit');a.equal(l.result.tools[0].inputSchema.additionalProperties,false)
  a.equal(r.result.isError,false);a.equal(r.result.structuredContent.nodes[1].depth,1)
  a.match(r.result.content[0].text,/Kai/);a.match(z.result.content[0].text,/原始任务/);a.deepEqual(p.result,{})
})
test('errors, opaque input and recovery across a large frame',()=>{
  const rows=run(init,ready,'{','[]',rpc(1,'other'),call(2,{},'other'),call(3,{jsonl,extra:true}),call(4,{jsonl:' ',language:'zh-CN'}),call(5,{jsonl:'x'.repeat(2097153)}),'x'.repeat(4300000),call(6,{jsonl:'{"type":"delegate","id":"x","encrypted":true,"task":"MASK"}'}),call(7,{jsonl}))
  a.deepEqual(rows.slice(1,6).map(r=>r.error.code),[-32700,-32600,-32601,-32602,-32602])
  a.ok(rows[6].result.isError);a.match(rows[6].result.content[0].text,/输入/);a.ok(rows[7].error||rows[7].result.isError)
  a.ok(rows[8].error);a.doesNotMatch(JSON.stringify(rows),/MASK/);a.equal(rows.at(-1).result.structuredContent.summary.returned,1)
})
