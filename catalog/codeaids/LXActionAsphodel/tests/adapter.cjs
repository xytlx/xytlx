'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {spawn,spawnSync}=require('node:child_process')
const {createInterface}=require('node:readline')
const {once}=require('node:events')
const main=process.env.TEST_ADAPTER || require.resolve('../adapter/main.cjs')
function session(t,...args) {
  const p=spawn(process.execPath,[main,...args],{windowsHide:true})
  t.after(()=>{if(p.exitCode===null) p.kill()})
  const lines=createInterface({input:p.stdout})[Symbol.asyncIterator]()
  const write=s=>p.stdin.write(s)
  const recv=async()=>{
    const {value,done}=await lines.next()
    assert.equal(done,false)
    assert.doesNotMatch(value,/::|##\[/)
    return JSON.parse(value)
  }
  const send=(method,params,id)=>write(JSON.stringify({jsonrpc:'2.0',method,id,params})+'\r\n')
  async function call(method,params,id=1) {
    send(method,params,id)
    const r=await recv()
    assert.equal(r.id,id)
    return r
  }
  async function init(){
    const {result}=await call('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'local',version:'1'}})
    assert.equal(result.protocolVersion,'2025-11-25')
    assert.ok(result.capabilities.tools)
    send('notifications/initialized',{})
  }
  return {p,write,recv,call,init}
}
const opts={timeout:15000}
test('CLI returns before EOF, UTF-8 split, CRLF and partial final line',opts,async t=>{
  const {p,write,recv}=session(t,'--stream')
  write('Job: docs\r\n')
  assert.equal((await recv()).job,'docs')
  const buf=Buffer.from('::error::测试##[warning]\n')
  write(buf.subarray(0,10))
  write(buf.subarray(10))
  assert.equal((await recv()).text,'测试##[warning]')
  const exit=once(p,'exit')
  p.stdin.end('done')
  assert.equal((await recv()).line,3)
  assert.equal((await exit)[0],0)
})
test('bounded CLI help and safe failure',()=>{
  const run=(a,input='')=>spawnSync(process.execPath,[main,...a],{encoding:'utf8',input,windowsHide:true})
  assert.match(run(['--help']).stdout,/--stream/)
  assert.match(run(['--lang','zh-CN','--help']).stdout,/日志/)
  assert.equal(run(['--open','unexpected']).status,2)
  const bad=run(['--stream'],'a'.repeat(9000))
  assert.equal(bad.status,1)
  assert.doesNotMatch(bad.stderr,/aaa/)
})
const tool=args=>({name:'segment_log',arguments:args})
for(const lang of ['en','zh-CN']) test('MCP lifecycle, incremental output and isolation '+lang,opts,async t=>{
  const {init,call,recv,write}=session(t,'--lang',lang)
  assert.ok((await call('ping',{})).result)
  await init()
  const d=(await call('tools/list',{})).result.tools[0]
  assert.equal(d.name,'segment_log')
  assert.equal(d.inputSchema.additionalProperties,false)
  assert.match(d.description,lang==='en'?/log/:/日志/)
  write('{"jsonrpc":"2.0","id":"a","method":"tools/')
  write('call","params":'+JSON.stringify(tool({chunk:'job: A\nstep: upload\nok\n::err'}))+'}\n')
  const r=await recv()
  assert.equal(r.id,'a')
  const a=JSON.parse(r.result.content[0].text)
  assert.equal(a.events.length,3)
  const b=(await call('tools/call',tool({chunk:'or::late\nend',state:a.state,final:true}))).result.structuredContent
  assert.deepEqual([b.summary.first.step,b.summary.first.line,b.summary.errors],['upload',4,1])
  assert.deepEqual(b.summary.context.map(e=>e.line),[2,3,4,5])
  assert.equal(b.events.length,2)
  assert.equal((await call('tools/call',tool({chunk:'ok\n'}))).result.structuredContent.summary.lines,1)
  assert.ok((await call('tools/call',tool({chunk:'x',state:'{}'}))).result.isError)
  assert.ok((await call('tools/call',tool({chunk:'\0'}))).result.isError)
  for(const a of [{chunk:1},{chunk:'',path:'x'},{chunk:'a'.repeat(16385)},{chunk:'x',final:'true'}]){
    assert.equal((await call('tools/call',tool(a))).error.code,-32602)
  }
  assert.equal((await call('tools/call',{name:'other'})).error.code,-32602)
  assert.equal((await call('unknown',{})).error.code,-32601)
  write('bad\n[]\n')
  assert.equal((await recv()).error.code,-32700)
  assert.equal((await recv()).error.code,-32600)
  assert.ok((await call('ping',{})).result)
})
test('protocol version fallback, frame size rejection and recovery',opts,async t=>{
  const {call,write,recv}=session(t)
  assert.equal((await call('initialize',{protocolVersion:'2099-12-01',capabilities:{},clientInfo:{name:'sample',version:'1'}})).result.protocolVersion,'2025-11-25')
  write('x'.repeat(4200000)+'\n')
  assert.ok((await recv()).error)
  assert.ok((await call('ping',{})).result)
})
test('CLI preserves earlier events when a later line in the same write is rejected',()=>{
  const r=spawnSync(process.execPath,[main,'--stream'],{input:'ok\n'+'x'.repeat(8200),encoding:'utf8',windowsHide:true})
  assert.equal(r.status,1)
  assert.equal(JSON.parse(r.stdout).text,'ok')
})
