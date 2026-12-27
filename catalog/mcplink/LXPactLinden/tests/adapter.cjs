'use strict'
const {test} = require('node:test')
const a = require('node:assert/strict')
const {spawnSync,spawn} = require('node:child_process')
const path = require('node:path')
const {once} = require('node:events')
const {createInterface} = require('node:readline')
const main = process.env.LINDEN_MAIN || path.join(__dirname,'../adapter/main.cjs')
const invoke = (args,input) => spawnSync(process.execPath,[main,...args],
  {input,encoding:'utf8',timeout:12000,maxBuffer:5e6})
const record = {content:[{type:'text',text:'第一段\nA'}],structuredContent:{pending:3},
  _meta:{test:'do-not-echo'}}
const req=(id,method,params)=>({jsonrpc:'2.0',id,method,params})
const init=req(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},
  clientInfo:{name:'fixture',version:'1'}})
const ready=req(undefined,'notifications/initialized')
const call=(id,name,data=record)=>req(id,'tools/call',{name,arguments:{record:data}})
const wire=items=>items.map(i=>typeof i==='string'?i:JSON.stringify(i)).join('\r\n')+'\n'
test('CLI stdin returns views and a reusable draft, independent of process directory',()=>{
  const first=invoke(['check'],JSON.stringify(record))
  a.equal(first.status,0)
  a.deepEqual(JSON.parse(first.stdout).views.structured.lost,[0])
  const copy=invoke(['draft','--lang','zh-CN'],JSON.stringify(record))
  a.equal(copy.status,0)
  a.equal(JSON.parse(copy.stdout).content[1].text,'{"pending":3}')
  a.doesNotMatch(copy.stdout,/do-not-echo/)
  a.equal(invoke(['draft'],copy.stdout).stdout,copy.stdout)
})
test('localized help and bounded errors never echo user data',()=>{
  a.match(invoke(['--help'],'').stdout,/stdin/)
  a.match(invoke(['--lang','zh-CN','--help'],'').stdout,/标准输入/)
  for (const [args,input] of [[['check'],'bad-private'],[['draft'],'x'.repeat(270000)],[['check','bad-private'],'{}']]) {
    const r=invoke([...args,'--lang','zh-CN'],input)
    a.equal(r.status,2)
    a.equal(r.stdout,'')
    a.match(r.stderr,/[\u4e00-\u9fff]/)
    a.doesNotMatch(r.stderr,/bad-private/)
  }
})
test('live split writes and responses without closing stdin, including UTF-8', {timeout:15000}, async t=>{
  const p=spawn(process.execPath,[main],{stdio:'pipe'})
  t.after(()=>p.kill())
  const lines=createInterface({input:p.stdout})[Symbol.asyncIterator]()
  const read=async()=>{ const out=await lines.next(); a.equal(out.done,false); return JSON.parse(out.value) }
  p.stdin.write(wire([init]))
  const hello=await read()
  a.equal(hello.result.protocolVersion,'2025-11-25')
  a.ok(hello.result.capabilities.tools)
  p.stdin.write(wire([ready,req(2,'tools/list')]))
  const list=(await read()).result.tools
  a.deepEqual(list.map(t=>t.name),['inspect_result','draft_result'])
  a.equal(list[0].inputSchema.additionalProperties,false)
  a.deepEqual(list[0].inputSchema.required,['record'])
  const buf=Buffer.from(wire([call('a','inspect_result'),call('b','draft_result')]))
  const cut=buf.indexOf('第')+1
  p.stdin.write(buf.subarray(0,cut))
  p.stdin.write(buf.subarray(cut))
  for (const id of ['a','b']) {
    const reply=await read()
    a.equal(reply.id,id)
    const result=reply.result
    a.equal(result.isError,false)
    a.doesNotMatch(JSON.stringify(result),/do-not-echo/)
    a.deepEqual(JSON.parse(result.content[0].text),result.structuredContent)
    if(id==='a') {
      a.equal(result.structuredContent.blocks[0].text,'第一段\nA')
      a.deepEqual(result.structuredContent.views.text.lost,['structuredContent'])
    } else {
      a.equal(result.structuredContent.content[1].text,'{"pending":3}')
    }
  }
  p.stdin.end()
  a.equal((await once(p,'close'))[0],0)
})
test('version fallback, protocol errors, no notification reply and continued Chinese calls',()=>{
  const bad=call(8,'draft_result')
  bad.params.arguments.path='do-not-echo'
  const batch=wire([req(0,'tools/list'),'bad-private',req(1,'initialize',{...init.params,protocolVersion:'future'}),
    ready,req(2,'tools/list'),req(3,'unsupported'),call(4,'absent'),call(5,'inspect_result',{}),
    req(6,'ping'),call(7,'draft_result',{structuredContent:{_meta:{token:'do-not-echo'}}}),bad,
    'z'.repeat(525000),req(undefined,'notifications/test'),call(9,'inspect_result',record)])
  const run=invoke(['--lang','zh-CN'],batch)
  a.equal(run.status,0)
  a.equal(run.stderr,'')
  a.doesNotMatch(run.stdout,/do-not-echo|bad-private/)
  const replies=run.stdout.trimEnd().split('\n').map(line=>JSON.parse(line))
  a.deepEqual(replies.map(r=>r.id),[0,null,1,2,3,4,5,6,7,8,null,9])
  a.equal(replies[0].error.code,-32002)
  a.equal(replies[1].error.code,-32700)
  a.equal(replies[2].result.protocolVersion,'2025-11-25')
  a.match(replies[3].result.tools[0].description,/[\u4e00-\u9fff]/)
  a.equal(replies[4].error.code,-32601)
  a.equal(replies[5].error.code,-32602)
  a.equal(replies[6].result.isError,true)
  a.deepEqual(replies[7].result,{})
  a.equal(replies[8].result.isError,true)
  a.equal(replies[9].error.code,-32602)
  a.ok(replies[10].error)
  a.equal(replies[11].result.structuredContent.blocks[0].text,'第一段\nA')
})

test('wrapped error result stays distinct from protocol failure, malformed UTF-8 is recoverable',()=>{
  const wrapped={jsonrpc:'2.0',id:'local-id',result:{...record,isError:true}}
  const input=Buffer.concat([Buffer.from(wire([init,ready])),Buffer.from([255,10]),
    Buffer.from(wire([call(2,'draft_result',wrapped),call(3,'inspect_result','file.json'),req(4,'ping')]))])
  const r=invoke([],input)
  a.equal(r.status,0)
  const lines=r.stdout.trim().split('\n').map(s=>JSON.parse(s))
  a.equal(lines[1].error.code,-32700)
  a.equal(lines[2].result.isError,false)
  a.equal(lines[2].result.structuredContent.result.isError,true)
  a.equal(lines[2].result.structuredContent.id,'local-id')
  a.equal(lines[3].error.code,-32602)
  a.deepEqual(lines[4].result,{})
})
