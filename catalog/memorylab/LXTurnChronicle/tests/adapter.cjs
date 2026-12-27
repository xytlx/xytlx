'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const path=require('node:path')
const {spawnSync,spawn}=require('node:child_process')
const {once}=require('node:events')
const {createInterface}=require('node:readline')
const entry=path.join(process.env.ADAPTER_DIR || path.resolve(__dirname,'../adapter'),'main.cjs')
const request=(id,method,params={})=>({jsonrpc:'2.0',id,method,params})
const init=request(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'check',version:'1'}})
const ready=request(undefined,'notifications/initialized')
const call=(id,name,args)=>request(id,'tools/call',{name,arguments:args})
const rows=[
  {role:'user',timestamp:'2026-04-02T23:56:00Z',content:'before'},
  {role:'assistant',timestamp:'2026-04-03T00:04:00Z',content:'答复\n+new\n-old'},
  {role:'user',content:'after'}]
const transcript=rows.map(x=>JSON.stringify(x)).join('\n')
function exchange(seq,flags=[]) {
  const input=seq.map(x=>typeof x==='string'?x:JSON.stringify(x)).join('\n')+'\n'
  const res=spawnSync(process.execPath,[entry,...flags],{input,encoding:'utf8',timeout:30000})
  assert.equal(res.status,0,res.stderr)
  assert.equal(res.stderr,'')
  assert.ok(res.stdout.endsWith('\n'))
  return res.stdout.trimEnd().split('\n').map(line=>{
    const obj=JSON.parse(line)
    assert.equal(obj.jsonrpc,'2.0')
    return obj
  })
}
test('CLI help and rejected flags are separate from protocol traffic',()=>{
  for(const flags of [['--help'],['--lang','zh-CN','--help']]){
    const result=spawnSync(process.execPath,[entry,...flags],{encoding:'utf8'})
    assert.equal(result.status,0)
    assert.match(result.stdout,/conversation_slice/)
    assert.match(result.stdout,flags.length>1?/时间/:/time/)
  }
  const bad=spawnSync(process.execPath,[entry,'--source','anything'],{encoding:'utf8'})
  assert.notEqual(bad.status,0)
  assert.equal(bad.stdout,'')
})
test('real process responds without EOF, accepts fragmented and coalesced frames', {timeout:30000},async t=>{
  const child=spawn(process.execPath,[entry],{stdio:'pipe'})
  t.after(()=>{if(child.exitCode==null) child.kill()})
  const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]()
  const send=x=>child.stdin.write(x)
  const receive=async()=>JSON.parse((await lines.next()).value)
  send('{"jsonrpc":')
  send(JSON.stringify(init).slice('{"jsonrpc":'.length)+'\r\n')
  const greeting=await receive()
  assert.equal(greeting.result.protocolVersion,'2025-11-25')
  assert.ok(greeting.result.capabilities.tools)
  send([ready,request(0,'ping'),request('L','tools/list')].map(x=>JSON.stringify(x)).join('\n')+'\n')
  assert.deepEqual(await receive(),{jsonrpc:'2.0',id:0,result:{}})
  const list=await receive()
  assert.deepEqual(list.result.tools.map(x=>x.name),['conversation_range','conversation_gaps','conversation_slice'])
  const closed=once(child,'close')
  child.stdin.end()
  assert.equal((await closed)[0],0)
})
test('all three tools return real range, adjacent intervals and unchanged inclusive records',()=>{
  const [hello,a,b,c]=exchange([init,ready,call(2,'conversation_range',{transcript}),
    call(3,'conversation_gaps',{transcript}), call(4,'conversation_slice',{transcript,from:rows[1].timestamp,to:rows[1].timestamp})])
  assert.equal(hello.result.serverInfo.version,'0.1.0')
  const [range,gaps,slice]=[a,b,c].map(r=>{
    assert.equal(r.result.isError,false)
    assert.deepEqual(JSON.parse(r.result.content[0].text),r.result.structuredContent)
    return r.result.structuredContent
  })
  assert.equal(range.timed,2)
  assert.equal(range.end,'2026-04-03T00:04:00.000Z')
  assert.deepEqual(gaps.items.map(x=>x.gapMs),[480000,null])
  assert.equal(gaps.items[0].newDay,true)
  assert.equal(gaps.items[1].reason,'missing')
  assert.deepEqual(slice.records,[rows[1]])
})
test('unknown version, parse errors, malformed params, path rejection and recovery in Chinese',()=>{
  const replies=exchange(['{',[],request(0,'tools/list'),{...init,params:{...init.params,protocolVersion:'next'}},ready,
    request(2,'tools/list'),request(3,'unknown'),call(4,'bad',{}),call(5,'conversation_range',{transcript,path:'file.json'}),
    call(6,'conversation_range',{transcript:'file.json'}),call(7,'conversation_range',{transcript:[]}),
    call(8,'conversation_slice',{transcript,from:rows[1].timestamp,to:rows[0].timestamp}),
    call(9,'conversation_gaps',{transcript,limit:1,timeZone:'Asia/Shanghai'})],['--lang','zh-CN'])
  const [syntax,batch,early,hello,list,unknown,tool,pathError,data,typed,order,last]=replies
  assert.equal(syntax.error.code,-32700)
  assert.equal(batch.error.code,-32600)
  assert.ok(early.error)
  assert.equal(hello.result.protocolVersion,'2025-11-25')
  assert.match(list.result.tools[0].description,/时间/)
  assert.equal(unknown.error.code,-32601)
  for (const x of [tool,pathError,typed]) assert.equal(x.error.code,-32602)
  for (const x of [data,order]) assert.equal(x.result.isError,true)
  assert.equal(last.result.structuredContent.items[0].newDay,false)
  assert.equal(last.result.structuredContent.nextOffset,1)
})
test('overlong frame discarded once, then ping works',()=>{
  const [,error,pong]=exchange([init,ready,'x'.repeat(9*1024*1024),request(7,'ping')])
  assert.ok(error.error)
  assert.equal(pong.id,7)
  assert.deepEqual(pong.result,{})
})
