'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {spawnSync}=require('node:child_process')
const path=require('node:path')
const entry=process.env.LX_DAPHNE_MAIN||path.resolve(__dirname,'../adapter/main.cjs')
const rpc=(id,method,params={})=>JSON.stringify({jsonrpc:'2.0',id,method,params})
const init=rpc(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'tester',version:'1'}})
const ready=rpc(undefined,'notifications/initialized')
const name='lxinvokedaphne_audit'
const args={documents:[{file:'一.md',text:'---\nname: sample\ndescription: Test\ndisable-model-invocation: true\nuser-invocable: true\n---\nprivate-body'}],hosts:[{name:'One',model:true,manual:true,visible:true,honorModel:false}]}
function exchange(...messages){
  const r=spawnSync(process.execPath,[entry],{input:messages.join('\n')+'\n',encoding:'utf8',timeout:10000})
  assert.equal(r.status,0,r.stderr)
  assert.equal(r.stderr,'')
  assert.doesNotMatch(r.stdout,/private-body/)
  return r.stdout.trim().split('\n').map(JSON.parse)
}
test('stdio discovery, real calls in two languages and changed policy',()=>{
  const out=exchange(init,ready,rpc(2,'tools/list'),rpc(3,'tools/call',{name,arguments:args}),
    rpc(4,'tools/call',{name,arguments:{...args,lang:'zh-CN',hosts:[{...args.hosts[0],honorModel:true}]}}))
  assert.equal(out.length,4)
  assert.equal(out[0].result.protocolVersion,'2025-11-25')
  const t=out[1].result.tools[0]
  assert.equal(t.name,name)
  assert.equal(t.inputSchema.properties.documents.maxItems,40)
  assert.equal(t.inputSchema.properties.hosts.items.additionalProperties,false)
  assert.equal(out[2].result.structuredContent.skills[0].rows[0].status,'conflict')
  assert.equal(out[3].result.structuredContent.skills[0].rows[0].model,false)
  assert.match(out[3].result.content[0].text,/迁移/)
})
test('bad frames, method, tool, arguments, byte limit and recovery',()=>{
  const out=exchange('{',init,ready,rpc(2,'bad'),rpc(3,'tools/call',{name:'wrong',arguments:{}}),
    rpc(4,'tools/call',{name,arguments:{...args,lang:'zh-CN',hosts:[]}}),
    rpc(5,'tools/call',{name,arguments:{...args,documents:[{file:'x',text:'x'.repeat(131073)}]}}),
    'a'.repeat(1048577),rpc('ok','ping'))
  assert.equal(out[0].error.code,-32700)
  assert.equal(out[2].error.code,-32601)
  assert.equal(out[3].error.code,-32602)
  assert.equal(out[4].result.isError,true)
  assert.match(out[4].result.content[0].text,/宿主/)
  assert.equal(out[5].result.isError,true)
  assert.ok(out[6].error)
  assert.deepEqual(out[7].result,{})
})

test('framing, initialization errors and duplicate policies never poison the next call',()=>{
  const duplicate=rpc(3,'tools/call',{name,arguments:args}).replace('"honorModel":false','"honorModel":true,"honorModel":false')
  const out=exchange(rpc(1,'tools/list'),rpc(2,'initialize'),init,ready,duplicate,rpc(4,'tools/call',{name,arguments:args}))
  assert.equal(out[0].error.code,-32002)
  assert.equal(out[1].error.code,-32602)
  assert.equal(out[3].error.code,-32700)
  assert.equal(out[4].result.structuredContent.skills[0].rows[0].model,true)
})
