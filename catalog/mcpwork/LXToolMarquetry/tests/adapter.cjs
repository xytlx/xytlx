'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const path=require('node:path')
const {spawnSync,spawn}=require('node:child_process')
const {createInterface}=require('node:readline')
const main=path.resolve(process.env.ADAPTER_DIR||path.join(__dirname,'../adapter'),'main.cjs')
const args={source:'mcp',target:'responses',definitions:{tools:[{name:'demo.query',inputSchema:{type:'object'}}]}}
function run(argv,input='') {
  return spawnSync(process.execPath,[main,...argv],{input,encoding:'utf8',timeout:6000})
}
test('English default, explicit Chinese, invalid fallback, JSON only and CLI refusal',()=>{
  assert.match(run(['--help']).stdout,/convert_tools/)
  assert.match(run(['--lang','zh-CN','--help']).stdout,/转换/)
  assert.match(run(['--lang','xx','--help']).stdout,/Usage/)
  const r=run(['convert_tools'],JSON.stringify(args))
  assert.equal(r.status,0)
  const result=JSON.parse(r.stdout)
  assert.equal(result.definitions[0].name,'demo_query')
  const job={map:result.map,definitions:result.definitions}
  assert.deepEqual(JSON.parse(run(['restore_definitions'],JSON.stringify(job)).stdout),args.definitions)
  const bad=run(['--lang','zh-CN','convert_tools'],'{')
  assert.match(bad.stderr,/检查/)
  assert.equal(bad.stdout,'')
  assert.notEqual(run(['demo.query'],'{}').status,0)
})
test('live stdio initialization, discovery, conversion, both reversals and error recovery',{timeout:15000},async t=>{
  const child=spawn(process.execPath,[main,'--stdio'],{stdio:'pipe'})
  t.after(()=>child.kill())
  let stderr=''
  child.stderr.on('data',d=>stderr+=d)
  const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]()
  let id=0
  async function send(data) {
    child.stdin.write((typeof data==='string'?data:JSON.stringify(data))+'\n')
    const {value}=await lines.next()
    const body=JSON.parse(value)
    assert.equal(body.jsonrpc,'2.0')
    if(typeof data!=='string') assert.equal(body.id,data.id)
    return body
  }
  const req=(method,params)=>send({jsonrpc:'2.0',id:++id,method,params})
  const call=(name,params)=>req('tools/call',{name,arguments:params})
  assert.equal((await send('{')).error.code,-32700)
  assert.ok((await req('tools/list')).error)
  assert.ok((await req('initialize',{})).error)
  const init=await req('initialize',{protocolVersion:'2099-01-01',capabilities:{},clientInfo:{name:'test',version:'1'}})
  assert.equal(init.result.protocolVersion,'2025-11-25')
  assert.deepEqual(init.result.capabilities,{tools:{listChanged:false}})
  assert.ok((await req('tools/list')).error)
  child.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n')
  assert.deepEqual((await req('ping')).result,{})
  const list=(await req('tools/list',{})).result.tools
  assert.deepEqual(list.map(x=>x.name),['convert_tools','restore_definitions','restore_call'])
  const result=await call('convert_tools',args)
  const {map,definitions}=JSON.parse(result.result.content[0].text)
  assert.equal(definitions[0].name,'demo_query')
  const r=await call('restore_definitions',{map,definitions})
  assert.deepEqual(JSON.parse(r.result.content[0].text),args.definitions)
  const back=await call('restore_call',{map,call:{type:'function_call',name:'demo_query',arguments:'{}'}})
  assert.equal(JSON.parse(back.result.content[0].text).call.name,'demo.query')
  assert.equal((await call('demo.query',{})).error.code,-32602)
  assert.equal((await call('convert_tools',{...args,execute:true})).error.code,-32602)
  assert.equal((await call('convert_tools',{...args,definitions:[]})).result.isError,true)
  assert.equal((await req('run')).error.code,-32601)
  assert.equal((await send('x'.repeat(4194305))).error.code,-32700)
  assert.deepEqual((await req('ping')).result,{})
  child.stdin.end()
  assert.equal((await lines.next()).done,true)
  assert.equal(stderr,'')
})
test('honors a mutually supported version and localizes stdio messages',()=>{
  const input=[{jsonrpc:'2.0',id:'a',method:'initialize',params:{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'test',version:'1'}}},
    {jsonrpc:'2.0',method:'notifications/initialized'},
    {jsonrpc:'2.0',id:0,method:'tools/list'}].map(x=>JSON.stringify(x)).join('\n')
  const r=run(['--stdio','--lang','zh-CN'],input)
  const [a,b]=r.stdout.trim().split('\n').map(JSON.parse)
  assert.equal(a.result.protocolVersion,'2025-06-18')
  assert.equal(b.id,0)
  assert.match(b.result.tools[0].description,/转换/)
})
