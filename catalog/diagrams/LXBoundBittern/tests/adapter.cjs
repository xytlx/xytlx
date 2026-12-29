const {test}=require('node:test'), a=require('node:assert/strict'),example=require('./example.cjs')
const {spawnSync}=require('node:child_process'),path=require('node:path')
const req=(id,method,params={})=>({jsonrpc:'2.0',id,method,params})
const init=req(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'check',version:'1'}})
const ready=req(undefined,'notifications/initialized')
const call=(model,locale='en')=>req(3,'tools/call',{name:'bittern_map',arguments:{model,locale}})
function run(...items){
 const input=items.map(x=>typeof x==='string'?x:JSON.stringify(x)).join('\n')+'\n'
 const p=spawnSync(process.execPath,[process.env.BITTERN_ADAPTER||path.join(__dirname,'../adapter/main.cjs')],{encoding:'utf8',input,timeout:20000,maxBuffer:16000000})
 a.equal(p.status,0,p.stderr);a.equal(p.stderr,'')
 return p.stdout.trim().split(/\r?\n/).map(line=>JSON.parse(line))
}
test('handshake, schema, custom calls in both languages, ping',()=>{
 const m=example();m.title='江岸铁路'
 const [i,l,r,z,p]=run(init,ready,req(2,'tools/list'),call(example()),call(m,'zh-CN'),req('ping','ping'))
 a.equal(i.result.protocolVersion,'2025-11-25');a.ok(i.result.capabilities.tools)
 const tool=l.result.tools[0];a.equal(tool.name,'bittern_map')
 a.equal(tool.inputSchema.properties.model.properties.contexts.maxItems,24)
 a.equal(r.result.isError,false);a.match(r.result.content[0].text,/Port &amp; rail/)
 a.match(z.result.structuredContent.svg,/江岸铁路/);a.match(z.result.structuredContent.termsCsv,/术语/)
 a.match(z.result.structuredContent.contractsCsv,/Group by booking/);a.deepEqual(p.result,{})
})
test('protocol errors, notification silence, bad data, oversized line, recovery',()=>{
 const replies=run(init,ready,'{','[]',req(4,'bad'),req(5,'tools/call',{name:'other'}),call({},'zh-CN'),call(example(),'fr'),'a'.repeat(1048577),call(example()))
 a.equal(replies.length,9)
 a.deepEqual(replies.slice(1,5).map(x=>x.error.code),[-32700,-32600,-32601,-32602])
 a.ok(replies[5].result.isError);a.match(replies[5].result.content[0].text,/[\u4e00-\u9fff]/)
 a.ok(replies[6].result.isError||replies[6].error);a.ok(replies[7].error);a.equal(replies[8].result.isError,false)
})
