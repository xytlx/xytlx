'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const path=require('node:path')
const {spawnSync}=require('node:child_process')
const server=process.env.LXTQ_ADAPTER || path.join(__dirname,'../adapter/main.cjs')
const rpc=(id,method,params={})=>({jsonrpc:'2.0',id,method,params})
const init=rpc(0,'initialize',{clientInfo:{name:'fixture',version:'1'},protocolVersion:'2025-11-25',capabilities:{}})
const ready=rpc(undefined,'notifications/initialized')
const call=(id,name,args)=>rpc(id,'tools/call',{name,arguments:args})
function run(lines,...args){
  const result=spawnSync(process.execPath,[server,...args],{input:lines.map(x=>typeof x==='string'?x:JSON.stringify(x)).join('\n')+'\n',encoding:'utf8',timeout:15000,maxBuffer:16*1024*1024})
  assert.equal(result.status,0,'stdio server must start and exit normally')
  assert.equal(result.stderr,'')
  return result.stdout.trim().split('\n').map(x=>JSON.parse(x))
}
test('stdio handshake, rule preview, update, snapshot query and language',()=>{
  const args={sessions:[{id:'007',title:'Survey',project:'P'},{id:'ab',title:'地图'}],edits:[{id:'ab',name:'手绘',aliases:['搜索'],color:'blue'}],rule:{template:'{project} {title}'}}
  const out=run([init,ready,rpc(1,'tools/list'),call(2,'tquill_update',{...args,preview:true}),call(3,'tquill_query',{}),
    call(4,'tquill_update',args),call(5,'tquill_update',{sessions:[{id:'ab',title:'新图'}]}),call(6,'tquill_query',{query:'搜索',language:'zh-CN'})])
  assert.equal(out.length,7)
  assert.equal(out[0].result.protocolVersion,'2025-11-25')
  assert.ok(out[0].result.capabilities.tools)
  assert.deepEqual(out[1].result.tools.map(x=>x.name),['tquill_update','tquill_query'])
  for(const t of out[1].result.tools)assert.equal(t.inputSchema.type,'object')
  const data=i=>JSON.parse(out[i].result.content[0].text)
  assert.equal(data(2).snapshot.sessions[0].name,'P Survey')
  assert.equal(data(3).total,0)
  assert.equal(data(4).snapshot.sessions[1].name,'手绘')
  assert.equal(data(6).matches[0].source,'新图')
  assert.equal(data(6).total,1)
  assert.match(data(6).message,/[\u4e00-\u9fff]/)
  const again=run([init,ready,call(7,'tquill_query',{id:'007',snapshot:data(5).snapshot})],'--lang','zh-CN')
  assert.equal(again[1].result.structuredContent.matches[0].name,'P Survey')
  assert.match(again[1].result.structuredContent.message,/[\u4e00-\u9fff]/)
})
test('query filtering and invalid edits preserve a previously accepted index',()=>{
  const initial={sessions:[{id:'x',title:'Notes'},{id:'X',title:'NOTES'},{id:'z',title:'Other'}]}
  const out=run([init,ready,call(1,'tquill_update',initial),
    call(2,'tquill_update',{edits:[{id:'x',name:'Changed'},{id:'bad',aliases:[]}]}),
    call(3,'tquill_query',{conflictsOnly:true,limit:1,offset:1}),call(4,'tquill_query',{id:'x'}),
    call(5,'tquill_query',{limit:101}),call(6,'tquill_query',{language:'fr'})])
  assert.equal(out[2].result.isError,true)
  assert.equal(out[3].result.structuredContent.total,2)
  assert.deepEqual(out[3].result.structuredContent.matches.map(r=>r.id),['X'])
  assert.equal(out[4].result.structuredContent.matches[0].name,'Notes')
  assert.equal(out[5].result.isError,true)
  assert.equal(out[6].result.isError,true)
})

test('bad JSON, lifecycle, unexpected tools, bad arguments, oversized frame and recovery',()=>{
  const r=run(['{',rpc(5,'tools/list'),init,ready,rpc(1,'other'),call(2,'other',{}),
    call(3,'tquill_update',{sessions:[{title:'private'}],language:'zh-CN'}),
    call(4,'tquill_query',{path:'private'}),'x'.repeat(4194305),rpc(6,'ping'),call(7,'tquill_query',{})])
  assert.equal(r[0].error.code,-32700)
  assert.ok(r[1].error)
  assert.equal(r[3].error.code,-32601)
  assert.equal(r[4].error.code,-32602)
  assert.equal(r[5].result.isError,true)
  assert.match(r[5].result.content[0].text,/[\u4e00-\u9fff]/)
  assert.equal(r[6].result.isError,true)
  assert.ok(r[7].error)
  assert.deepEqual(r[8].result,{})
  assert.equal(r[9].result.structuredContent.total,0)
  assert.doesNotMatch(JSON.stringify(r),/private/)
})
