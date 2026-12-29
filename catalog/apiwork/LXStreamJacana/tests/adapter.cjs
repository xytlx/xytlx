'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {spawnSync}=require('node:child_process')
const path=require('node:path')
const call=(id,method,params={})=>({jsonrpc:'2.0',id,method,params})
const init=call(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'local-test',version:'1'}})
const ready={jsonrpc:'2.0',method:'notifications/initialized'}
const tool=(id,name,args)=>call(id,'tools/call',{name,arguments:args})
function run(...requests){
 const input=requests.map(q=>typeof q==='string'?q:JSON.stringify(q)).join('\n')+'\n'
 const p=spawnSync(process.execPath,[process.env.JACANA_TEST_MAIN||path.join(__dirname,'../adapter/main.cjs')],{input,encoding:'utf8',timeout:90000})
 assert.equal(p.status,0,p.stderr)
 assert.equal(p.stderr,'')
 assert.doesNotMatch(p.stdout,/private-fixture/)
 return p.stdout.trim().split(/\r?\n/).map(s=>JSON.parse(s))
}
const text='{"session":"s","direction":"out","ts":5,"token":"private-fixture"}\n{"session":"s","direction":"in","ts":35,"data":"你好"}'
test('Real stdio lifecycle, schema, inline JSONL, clipping, replay and bilingual output',()=>{
 const [a,b,c,d,e]=run(init,ready,call(2,'tools/list'),tool(3,'jacana_pack',{text}),tool(4,'jacana_replay',{text,speed:2,language:'zh-CN'}),tool(5,'jacana_pack',{text,clips:[{session:'s',from:2,to:2}]}))
 assert.equal(a.result.protocolVersion,'2025-11-25')
 assert.deepEqual(b.result.tools.map(t=>t.name),['jacana_pack','jacana_replay'])
 assert.equal(b.result.tools[0].inputSchema.additionalProperties,false)
 assert.equal(c.result.structuredContent.set.sessions[0].frames.length,2)
 assert.equal(d.result.structuredContent.schedule[0].steps[1].atMs,15)
 assert.match(d.result.structuredContent.message,/回放/)
 assert.equal(e.result.structuredContent.set.sessions[0].frames[0].record.data,'你好')
})
test('Isolation after invalid input, limits, notification silence and unknown tools',()=>{
 const responses=run('bad',init,ready,call(2,'unknown'),tool(3,'other',{}),tool(4,'jacana_pack',{text:'private-fixture',language:'zh-CN'}),tool(5,'jacana_pack',{text,path:'no'}),tool(6,'jacana_replay',{text,speed:99}),'x'.repeat(8500000),call(7,'ping'))
 assert.deepEqual(responses.slice(2,4).map(r=>r.error.code),[-32601,-32602])
 assert.equal(responses[0].error.code,-32700)
 assert.ok(responses[4].result.isError)
 assert.match(responses[4].result.content[0].text,/[\u4e00-\u9fa5]/)
 for(const r of responses.slice(5,7))assert.ok(r.error||r.result.isError)
 assert.ok(responses[7].error)
 assert.deepEqual(responses[8].result,{})
})
