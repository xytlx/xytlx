'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {spawn,spawnSync}=require('node:child_process')
const main=require('node:path').join(__dirname,'../adapter/main.cjs')
const data={now:'2027-01-01T00:00Z',entries:[
  {id:'p1',service:'Example 北',kind:'reset',startsAt:'2026-12-31T18:00Z',expiresAt:'2027-01-01T10:00+08:00'}
],alarmMinutes:15}
const run=(args,input=data)=>spawnSync(process.execPath,[main,...args],
  {input:typeof input==='string'?input:JSON.stringify(input),encoding:'utf8',timeout:10000})
const req=(id,method,params)=>({jsonrpc:'2.0',id,method,params})
const init=req(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'test',version:'1'}})
const ready=req(undefined,'notifications/initialized')
const call=(id,name='quota_schedule',args=data)=>req(id,'tools/call',{name,arguments:args})
function session(lines,args=[]) {
  const r=run(args,lines.map(line=>typeof line==='string'?line:JSON.stringify(line)).join('\r\n')+'\r\n')
  assert.equal(r.status,0,r.stderr)
  assert.equal(r.stderr,'')
  return r.stdout.trim().split('\n').map(s=>JSON.parse(s))
}
test('CLI pipes JSON or calendar, bad input reports on stderr only',()=>{
  const r=run(['schedule'])
  assert.equal(r.status,0)
  assert.equal(JSON.parse(r.stdout).rows[0].remainingSeconds,7200)
  assert.match(run(['calendar','--lang','zh-CN']).stdout,/重置券失效/)
  assert.match(run(['--help']).stdout,/schedule/)
  assert.match(run(['--lang','zh-CN','--help']).stdout,/日历/)
  for(const input of ['{','x'.repeat(270000),{...data,file:'bad'}]) {
    const bad=run(['schedule','--lang','zh-CN'],input)
    assert.notEqual(bad.status,0)
    assert.equal(bad.stdout,'')
    assert.match(bad.stderr,/[\u4e00-\u9fff]/)
  }
  assert.match(run(['--lang','bad','--help']).stdout,/Usage/)
})
test('stdio responds before EOF, accepts split buffers and ignores notifications',async()=>{
  const p=spawn(process.execPath,[main])
  const lines=require('node:readline').createInterface({input:p.stdout})[Symbol.asyncIterator]()
  const timer=setTimeout(()=>p.kill(),8000)
  try {
    const send=async v=>{
      const b=Buffer.from(JSON.stringify(v)+'\n')
      for(let i=0;i<b.length;i+=7)p.stdin.write(b.subarray(i,i+7))
      return JSON.parse((await lines.next()).value)
    }
    assert.equal((await send(init)).result.protocolVersion,'2025-11-25')
    p.stdin.write(JSON.stringify(ready)+'\n')
    const result=(await send(call('x'))).result
    assert.equal(JSON.parse(result.content[0].text).events[0].seconds,7200)
    assert.equal(result.structuredContent.rows[0].service,'Example 北')
  } finally {clearTimeout(timer);p.stdin.end()}
})
test('negotiate, list full schemas and produce real ICS in both languages',()=>{
  for(const lang of ['en','zh-CN']) {
    const [hello,ping,list,ics]=session([{...init,params:{...init.params,protocolVersion:'older'}},ready,
      req(2,'ping'),req(3,'tools/list'),call(4,'quota_calendar')],['--lang',lang])
    assert.equal(hello.result.protocolVersion,'2025-11-25')
    assert.deepEqual(ping.result,{})
    assert.deepEqual(list.result.tools.map(t=>t.name),['quota_schedule','quota_calendar'])
    const t=list.result.tools[0]
    assert.match(t.description,lang==='en'?/schedule/i:/排程/)
    assert.deepEqual(t.inputSchema.required,['now','entries'])
    assert.equal(t.inputSchema.properties.entries.maxItems,200)
    assert.equal(ics.result.isError,false)
    assert.match(ics.result.content[0].text,/DTSTART:20270101T020000Z\r\n/)
    assert.match(ics.result.content[0].text,lang==='en'?/Reset expires/:/失效/)
  }
})
test('invalid requests, line limits, lifecycle, type errors and recovery',()=>{
  const r=session(['{','x'.repeat(270000),[],call(0),init,call(2),ready,req(3,'missing'),req(4,'tools/call',{}),
    call(5,'other'),call(6,'quota_schedule',{...data,now:'invalid'}),call(7),req(8,'ping')],['--lang','zh-CN'])
  assert.deepEqual(r.map(x=>x.error?.code??0),[-32700,-32700,-32600,-32002,0,-32002,-32601,-32602,-32602,0,0,0])
  assert.equal(r[9].result.isError,true)
  assert.match(r[9].result.content[0].text,/日期/)
  assert.equal(r[10].result.structuredContent.events[0].seconds,7200)
  assert.deepEqual(r[11].result,{})
})
