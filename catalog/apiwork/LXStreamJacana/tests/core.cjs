'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const {pack, schedule} = require('../adapter/core.cjs')
const logs = [
 {session:'abc',ts:100,direction:'send',payload:{op:'join',title:'示例'},metadata:{authorization:'hide-me',tag:'v1'}},
 {session:'rpc',timestamp:'2026-01-01T00:00:00Z',protocol:'grpc',direction:'request',method:'Read',headers:[['x-api-key','hide-me']]},
 {session:'abc',ts:180,direction:'received',data:false},
 {session:'abc',ts:160,direction:'in',error:{code:13},extra:0},
 {session:'rpc',timestamp:'2026-01-01T00:00:01.500Z',direction:'response',status:0},
 {session:'abc',direction:'other',data:null}
]
const input = logs.map(r=>JSON.stringify(r)).join('\r\n')
test('Interleaved sessions, ISO and signed gaps, metadata, unknowns and faults',()=>{
 const out = pack('\uFEFF'+input)
 assert.deepEqual(out,pack(JSON.stringify(logs,null,2)))
 const [a,b]=out.sessions
 assert.equal(a.id,'abc')
 assert.deepEqual(a.frames.map(f=>f.deltaMs),[0,80,-20,null])
 assert.deepEqual(a.frames.map(f=>f.direction),['out','in','in','unknown'])
 assert.equal(a.frames[1].record.data,false)
 assert.equal(a.frames[0].record.metadata.tag,'v1')
 assert.ok(a.frames[2].flags.includes('fault')&&a.frames[2].flags.includes('reverse'))
 assert.ok(a.frames[3].flags.includes('time')&&a.frames[3].flags.includes('flow'))
 assert.equal(b.frames[1].waitMs,1500)
 assert.doesNotMatch(JSON.stringify(out),/hide-me/)
 assert.deepEqual(out,pack(JSON.stringify(out)))
})
test('Cuts preserve original gaps while skipping waits at splices and backwards steps',()=>{
 const clips=[{session:'rpc',from:2,to:2},{session:'abc',from:2,to:3}]
 const reel=pack(input,clips)
 const f=reel.sessions[0].frames
 assert.deepEqual(f.map(x=>x.source),['rpc','abc','abc'])
 assert.deepEqual(f.map(x=>x.index),[2,2,3])
 assert.deepEqual(f.map(x=>x.deltaMs),[1500,80,-20])
 assert.deepEqual(f.map(x=>x.waitMs),[0,0,0])
 assert.deepEqual(pack(JSON.stringify(reel)),reel)
 assert.equal(schedule(pack(input),2)[0].steps[1].atMs,40)
 assert.equal(schedule(pack(input),2)[1].steps[1].atMs,750)
})
test('Header pairs, text, nested JSON, URLs and inert extra data',()=>{
 const item={direction:'out',ts:0,payload:{nested:'{"password":"hide-me","keep":1}',s:'Bearer hide-me',headers:[{key:'Cookie',value:'sid=hide-me'},{name:'Authorization',value:'hide-me'}],url:'wss://user:hide-me@demo.invalid/a?access_token=hide-me&x=1',login:'Basic hide-me',refreshToken:'hide-me',text:'Cookie: a=1; b=hide-me',msg:'<svg onload="x()">'},meta:{'Set-Cookie':'hide-me','X-Auth-Token':'hide-me'}}
 const out=pack(JSON.stringify(item))
 assert.doesNotMatch(JSON.stringify(out),/hide-me/)
 assert.match(JSON.stringify(out),/REDACTED/)
 assert.equal(out.sessions[0].frames[0].record.payload.msg,item.payload.msg)
 assert.deepEqual(out,pack(JSON.stringify(out)))
})
test('Explicit deltas, protocol and shared session metadata',()=>{
 const s=pack(JSON.stringify({session:'例',protocol:'grpc',metadata:{n:1},frames:[{direction:'out',deltaMs:0},{direction:'in',deltaMs:22}]})).sessions[0]
 assert.equal(s.id,'例')
 assert.equal(s.frames[1].offsetMs,22)
 assert.equal(s.frames[1].record.metadata.n,1)
 assert.equal(s.frames[1].record.protocol,'grpc')
})
test('Reject invalid, excessive, malformed and empty data without echoing content',()=>{
 for(const raw of ['','[]','[0]','{}','{"payload":"hide-me"}\nBAD',' '.repeat(2100000),'['.repeat(40)+'0'+']'.repeat(40),JSON.stringify(Array(5001).fill({ts:1}))]){
  assert.throws(()=>pack(raw),e=>!e.message.includes('hide-me'))
 }
 assert.throws(()=>pack(input,[{session:'abc',from:0,to:2}]))
 assert.throws(()=>pack(input,[{session:'abc',from:3,to:2}]))
 assert.throws(()=>pack(input,[{session:'rpc',from:1,to:4}]))
 assert.throws(()=>schedule(pack(input),0))
})
test('First query parameter is independent of URL scheme and credentials',()=>{
 for(const prefix of ['?','wss://example.invalid/?','https://example.invalid/?x=1&']){
  const payload=prefix+'access_token=hide-me&keep=y'
  assert.equal(pack(JSON.stringify({payload})).sessions[0].frames[0].record.payload,payload.replace('hide-me','[REDACTED]'))
 }
})
test('Preserve envelope headers and distinct per-frame metadata, including trailer status',()=>{
 const raw={sessionId:'g',protocol:'grpc',metadata:{service:'east',authorization:'hide-me'},frames:[
  {direction:'C->S',ts:1,metadata:{trace:'xy'},data:1},
  {direction:'S->C',ts:10,trailers:{'grpc-status':'14'},data:2}
 ]}
 const out=pack(JSON.stringify(raw)), [a,b]=out.sessions[0].frames
 assert.equal(a.record.metadata.service,'east')
 assert.equal(a.record.metadata.trace,'xy')
 assert.deepEqual([a.direction,b.direction],['out','in'])
 assert.ok(b.flags.includes('fault'))
 assert.doesNotMatch(JSON.stringify(out),/hide-me/)
 assert.deepEqual(out,pack(JSON.stringify(out)))
})
test('Redact alternating gRPC headers, auth strings and key aliases without changing ordinary values',()=>{
 const r={session:'x',ts:1000,headers:['accept','json','authorization','hide-me','request-id','kept'],metadata:{credentials:'hide-me',cookie:'hide-me'},data:'token=hide-me&status=ok'}
 const out=pack(JSON.stringify(r))
 assert.doesNotMatch(JSON.stringify(out),/hide-me/)
 assert.equal(out.sessions[0].frames[0].record.headers[5],'kept')
})
test('Malformed JSONL reports the broken physical line. No silent empty or invalid sets',()=>{
 assert.throws(()=>pack('{"ts":0}\n\n??'),e=>e.code==='syntax'&&e.n===3)
 assert.throws(()=>pack('{"format":"jacana/1","sessions":[{"id":"b","frames":[{}]}]}'))
 assert.throws(()=>pack('{"session":"x","payload":1e500}'))
 const noisy=JSON.stringify({payload:'x'.repeat(1200000)})
 assert.throws(()=>pack(noisy,[{session:'default',from:1,to:1},{session:'default',from:1,to:1}]),{code:'size'})
})
