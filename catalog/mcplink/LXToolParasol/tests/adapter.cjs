'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {spawn,spawnSync}=require('node:child_process')
const path=require('node:path')
const main=path.resolve(process.env.PARASOL_ADAPTER || path.join(__dirname,'../adapter'),'main.cjs')
const data={server:'notes',tools:['read','edit'],current:{enabled_tools:['read','edit'],disabled_tools:['edit']}}
const plan={...data,edits:{show:['edit'],hide:['read']}}
const req=(id,method,params={})=>({jsonrpc:'2.0',id,method,params})
const init=req(1,'initialize',{protocolVersion:'future',capabilities:{},clientInfo:{name:'test',version:'1'}})
const ready={jsonrpc:'2.0',method:'notifications/initialized'}
const call=(id,args,name='plan_changes')=>req(id,'tools/call',{name,arguments:args})
const cli=(args,input)=>spawnSync(process.execPath,[main,...args],{input,encoding:'utf8',timeout:8000})
async function exchange(lines,...args){
  const p=spawn(process.execPath,[main,...args],{timeout:10000})
  let out='',err=''
  p.stdout.on('data',b=>out+=b)
  p.stderr.on('data',b=>err+=b)
  const finished=new Promise(resolve=>p.once('close',resolve))
  const text=lines.map(x=>typeof x==='string'?x:JSON.stringify(x)).join('\r\n')+'\n'
  p.stdin.write(text.slice(0,8))
  p.stdin.end(text.slice(8))
  assert.equal(await finished,0,err)
  assert.equal(err,'')
  return out.trimEnd().split('\n').map(x=>JSON.parse(x))
}
test('negotiation, notifications, tools and policy result',async()=>{
  const a=await exchange([init,ready,req('p','ping'),req(2,'tools/list'),call(3,data,'preview_policy'),call(4,plan)])
  assert.deepEqual(a.map(x=>x.id),[1,'p',2,3,4])
  assert.equal(a[0].result.protocolVersion,'2025-11-25')
  assert.deepEqual(a[1].result,{})
  assert.deepEqual(a[2].result.tools.map(x=>x.name),['preview_policy','plan_changes'])
  assert.deepEqual(a[3].result.structuredContent.visible,['read'])
  assert.deepEqual(a[4].result.structuredContent.visible,['edit'])
  assert.equal(JSON.parse(a[4].result.content[0].text).snippet,'enabled_tools = ["edit"]\ndisabled_tools = []')
})
test('invalid frames, ordering, sizes, bad arguments and recovery in Chinese',async()=>{
  const a=await exchange(['{',req(0,'tools/list'),init,req(2,'tools/list'),ready, 'a'.repeat(270000),
    call(3,plan,'unknown'),call(4,{...plan,path:'do-not-open'}),call(5,{...plan,edits:{show:['other']}}),
    req(6,'tools/list'),call(7,plan)],'--lang','zh-CN')
  for(const i of [0,1,3,4,5]) assert.ok(a[i].error)
  assert.ok(a[6].result.isError && a[7].result.isError)
  assert.match(a[8].result.tools[0].description,/工具/)
  assert.deepEqual(a[9].result.structuredContent.visible,['edit'])
})
test('CLI accepts stdin only, bilingual help and sample, errors to stderr',()=>{
  assert.match(cli(['--help']).stdout,/plan_changes/)
  assert.match(cli(['--lang','zh-CN','--help']).stdout,/工具/)
  const sample=cli(['--example'])
  assert.equal(sample.status,0)
  assert.ok(JSON.parse(cli(['plan_changes'],sample.stdout).stdout).snippet)
  assert.deepEqual(JSON.parse(cli(['preview_policy'],JSON.stringify(data)).stdout).visible,['read'])
  for(const args of [['--file','abc'],['preview_policy'],['plan_changes'],['--lang','fr']]){
    const p=cli(args,'{}')
    assert.ok(p.status>0 && p.stderr && !p.stdout)
  }
})

test('live stdio replies before EOF and handles split UTF-8 frames',{timeout:20000},async()=>{
  const p=spawn(process.execPath,[main],{timeout:15000})
  const reader=require('node:readline').createInterface({input:p.stdout})
  const lines=reader[Symbol.asyncIterator]()
  const reply=async()=>JSON.parse((await lines.next()).value)
  try {
    const start=structuredClone(init)
    start.params.protocolVersion='2025-11-25'
    start.params.clientInfo.name='示例'
    const frame=Buffer.from(JSON.stringify(start)+'\n')
    const cut=frame.indexOf('示')+1
    p.stdin.write(frame.subarray(0,cut))
    p.stdin.write(frame.subarray(cut))
    assert.equal((await reply()).result.serverInfo.name,'LXToolParasol')
    p.stdin.write(JSON.stringify(ready)+'\n')
    const sample=JSON.parse(cli(['--example']).stdout)
    p.stdin.write(JSON.stringify(call(3,sample))+'\n')
    const result=(await reply()).result.structuredContent
    assert.deepEqual(result.visible,['read'])
    assert.deepEqual(result.changes.hidden,['edit'])
    assert.equal(result.snippet,'disabled_tools = ["edit"]')
    p.stdin.write(JSON.stringify(req(4,'ping'))+'\n')
    assert.equal((await reply()).id,4)
  } finally {
    p.stdin.end()
    reader.close()
  }
})
