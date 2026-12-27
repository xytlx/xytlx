'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {spawnSync,spawn}=require('node:child_process')
const {once}=require('node:events')
const {createInterface}=require('node:readline')
const main=require('node:path').resolve(__dirname,'../adapter/main.cjs')
const args={schema:{type:'object',required:['age'],properties:{age:{type:'integer'}}},
  replies:['{"age":3}','{"age":"3"}','{}','oops']}
const call=(a,input='')=>spawnSync(process.execPath,[main,...a],{input,encoding:'utf8',timeout:8000})
test('CLI reads one object, validates parameters, explains usage and localizes',()=>{
  assert.match(call(['--help']).stdout,/check/)
  assert.match(call(['--help','--lang','zh-CN']).stdout,/验收/)
  const out=call(['check','--lang','zh-CN'],JSON.stringify(args))
  assert.equal(out.status,0)
  const data=JSON.parse(out.stdout)
  assert.equal(data.failed,3)
  assert.match(data.results[1].issues[0].message,/类型/)
  assert.equal(call(['check'],'{').status,2)
  assert.equal(call(['check'],JSON.stringify({...args,file:'x'})).status,2)
  assert.equal(call(['--lang','bad','--help']).stdout,call(['--help']).stdout)
})
for(const lang of ['en','zh-CN']) test('interactive MCP lifecycle, UTF-8 fragmentation, errors and recovery '+lang,{timeout:18000},async t=>{
  const p=spawn(process.execPath,[main,...(lang==='en'?[]:['--lang',lang])])
  t.after(()=>{if(p.exitCode===null)p.kill()})
  const lines=createInterface({input:p.stdout})[Symbol.asyncIterator]()
  let err=''
  p.stderr.on('data',b=>err+=b)
  let seq=0
  async function ask(method,params) {
    const id=++seq
    const data=Buffer.from(JSON.stringify({id,jsonrpc:'2.0',method,params})+'\r\n')
    const cut=data.indexOf('植')+1||5
    p.stdin.write(data.subarray(0,cut))
    p.stdin.write(data.subarray(cut))
    const reply=JSON.parse((await lines.next()).value)
    assert.equal(reply.id,id)
    assert.equal(reply.jsonrpc,'2.0')
    return reply
  }
  assert.ok((await ask('tools/list',{})).error)
  const init=await ask('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'test',version:'1'}})
  assert.equal(init.result.protocolVersion,'2025-11-25')
  assert.ok(init.result.capabilities.tools)
  p.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n')
  const tool=(await ask('tools/list',{})).result.tools[0]
  assert.equal(tool.name,'validate_replies')
  assert.deepEqual(tool.inputSchema.required,['schema','replies'])
  assert.match(tool.description,lang==='en'?/replies/:/回答/)
  const run=a=>ask('tools/call',{name:tool.name,arguments:a})
  assert.ok((await run({...args,replies:[42]})).result.isError)
  assert.ok((await run({...args,schema:{properties:{x:{pattern:'bad'}}}})).result.isError)
  assert.ok((await ask('tools/call',{name:'unknown'})).error)
  assert.equal((await ask('other')).error.code,-32601)
  p.stdin.write('!\n'+'x'.repeat(1048577)+'\n')
  for(let i=0;i<2;i++) assert.ok(JSON.parse((await lines.next()).value).error)
  assert.deepEqual((await ask('ping')).result,{})
  const result=(await run({...args,replies:[...args.replies,'{"植物":true}']})).result
  assert.equal(result.isError,false)
  const r=JSON.parse(result.content[0].text)
  assert.deepEqual(r,result.structuredContent)
  assert.equal(r.passed,1)
  assert.equal(r.failed,4)
  assert.equal(r.results[1].issues[0].path,'/age')
  assert.match(r.results[1].issues[0].message,lang==='en'?/type/:/类型/)
  const done=once(p,'close')
  p.stdin.end()
  assert.equal((await done)[0],0)
  assert.equal((await lines.next()).done,true)
  assert.equal(err,'')
})
