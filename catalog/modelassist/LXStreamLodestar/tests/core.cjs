'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { existsSync } = require('node:fs')
const path = '../adapter/core.cjs'
const recover = existsSync(__dirname + '/' + path) ? require(path).recover : null
const chat = (text, index = 0, finish_reason = null) => ({index, delta: {content:text}, finish_reason})
const record = (...choices) => ({choices})
const msg = (type,index,props) => ({type,index,...props})
const start = i => msg('content_block_start',i,{content_block:{type:'text',text:''}})
const chunk = (i,text) => msg('content_block_delta',i,{delta:{type:'text_delta',text}})
const stop = i => msg('content_block_stop',i)
const lines = (...items) => items.map(v => typeof v === 'string' ? v : JSON.stringify(v)).join('\n')
const head = {type:'message_start',message:{content:[]}}
const end = {type:'message_stop'}
const done = {type:'message_delta',delta:{stop_reason:'end_turn'}}
const has = (r,c) => r.issues.some(x => x.code === c)
function read(source) {
  assert.equal(typeof recover,'function','Shared recovery entry point must be available')
  return recover(source)
}
test('SSE multiline JSON, BOM, CRLF, ping, comments, end and preserved whitespace',()=>{
  const r = read('\uFEFF: alive\r\n\r\nevent: ping\r\ndata: {"type":"ping"}\r\n\r\ndata: {"choices":\r\ndata: [{"index":0,"delta":{"content":" A🌙 "},"finish_reason":"stop"}]}\r\n\r\ndata: [DONE]\r\n\r\n')
  assert.equal(r.format,'SSE')
  assert.equal(r.status,'ended')
  assert.equal(r.marker,'[DONE]')
  assert.deepEqual(r.events.map(e=>e.line),[1,3,6,9])
  assert.equal(r.tracks[0].text,' A🌙 ')
  assert.equal(r.tracks[0].characters,4)
  assert.equal(r.tracks[0].pieces[0].event,3)
})
test('JSONL choices remain isolated even when order changes; explicit reasons suffice',()=>{
  const r=read(lines(record(chat('a'),chat('x',1)),record(chat('y',1,'stop'),chat('b',0,'stop'))))
  assert.deepEqual(r.tracks.map(t=>t.text),['ab','xy'])
  assert.equal(r.status,'ended')
  assert.equal(r.tracks[1].finish,'stop')
})
test('SSE finish alone does not imply [DONE], [DONE] alone does not prove a choice finished',()=>{
  const r=read('data: '+JSON.stringify(record(chat('x',0,'stop')))+'\n\n')
  assert.equal(r.status,'interrupted')
  assert.ok(has(r,'missing_done'))
  assert.equal(r.issues.at(-1).line,1)
  const other=read(lines(record(chat('y')),'[DONE]'))
  assert.ok(has(other,'missing_finish'))
  assert.notEqual(other.status,'ended')
})
test('EOF with valid data but no blank separator is salvaged with warning',()=>{
  const r=read('data: '+JSON.stringify(record(chat('last'))))
  assert.equal(r.tracks[0].text,'last')
  assert.ok(has(r,'open_frame'))
})
test('broken record never supplies guessed text, exposes exact source and character boundary',()=>{
  const r=read(lines(record(chat('🪐a')),'{"choices":[{"delta":{"content":"phantom'))
  assert.equal(r.status,'interrupted')
  assert.equal(r.tracks[0].text,'🪐a')
  assert.equal(r.tracks[0].pieces[0].end,2)
  assert.ok(r.issues.some(x=>x.line===2 && x.code==='invalid_json'))
})
test('sequence hole, backwards order, repeated number and repeated content stay visible',()=>{
  const data=[1,4,3,3].map((sequence_number,i)=>({...record(chat(i<2?'A':'B')),sequence_number}))
  const r=read(lines(...data))
  assert.equal(r.tracks[0].text,'AABB')
  for(const code of ['sequence_gap','order','duplicate_sequence','repeat']) assert.ok(has(r,code),code)
  assert.equal(r.issues.find(x=>x.code==='sequence_gap').detail,'2–3')
})
test('opaque SSE ids need not be consecutive and chat tool arguments stay private',()=>{
  const data={choices:[{index:0,delta:{tool_calls:[{arguments:'private'}]},finish_reason:null}]}
  const r=read('id: 1\ndata: '+JSON.stringify(data)+'\n\nid: 40\ndata: '+JSON.stringify(record(chat('yes',0,'stop')))+'\n\ndata: [DONE]\n\n')
  assert.equal(r.status,'ended')
  assert.ok(!JSON.stringify(r).includes('private'))
})
test('Claude Messages excludes tool use, thinking and partial JSON; sorts text by block',()=>{
  const r=read(lines(head,start(0),chunk(0,'night '),stop(0),msg('content_block_start',1,{content_block:{type:'tool_use',input:{a:'hidden'}}}),
    msg('content_block_delta',1,{delta:{type:'input_json_delta',partial_json:'hidden'}}),stop(1),
    msg('content_block_start',2,{content_block:{type:'thinking'}}),msg('content_block_delta',2,{delta:{type:'thinking_delta',thinking:'hidden'}}),stop(2),
    start(3),chunk(3,'sky'),stop(3),done,end))
  assert.equal(r.tracks[0].text,'night sky')
  assert.equal(r.status,'ended')
  assert.equal(r.marker,'message_stop')
  assert.deepEqual(r.tracks[0].pieces.map(p=>p.block),[0,3])
  assert.ok(!JSON.stringify(r).includes('hidden'))
})
test('missing and unordered blocks have traceable evidence independent of arrival order',()=>{
  const r=read(lines(head,start(2),chunk(2,'B'),stop(2),start(0),chunk(0,'A'),stop(0),done,end))
  assert.equal(r.tracks[0].text,'AB')
  assert.equal(r.tracks[0].pieces[0].event,6)
  assert.ok(has(r,'block_gap') && has(r,'order'))
  assert.equal(r.status,'review')
})
test('closed transport with length or content limit is still truncated',()=>{
  for(const reason of ['length','content_filter']){
    const r=read(lines(record(chat('limit',0,reason)),'[DONE]'))
    assert.equal(r.status,'truncated')
    assert.ok(has(r,'limit'))
  }
  assert.equal(read(lines(head,start(0),chunk(0,'A'),stop(0),{type:'message_delta',delta:{stop_reason:'max_tokens'}},end)).status,'truncated')
})
test('a valid later event can be recovered after a bad line, without hiding a gap',()=>{
  const r=read(lines(record(chat('a')),'!',record(chat('z',0,'stop'))))
  assert.equal(r.tracks[0].text,'az')
  assert.equal(r.status,'review')
  assert.equal(r.issues[0].event,2)
})
test('tool-only and incomplete block cases are distinguished',()=>{
  const r=read(lines(chunk(0,'ok'),{type:'error',error:{message:'hidden'}}))
  for(const c of ['missing_start','missing_block_start','open_block','stream_error','missing_stop'])assert.ok(has(r,c),c)
  assert.equal(r.tracks[0].text,'ok')
  assert.ok(!JSON.stringify(r).includes('hidden'))
  const tools=read(lines(record({index:0,delta:{tool_calls:[]},finish_reason:'tool_calls'})))
  assert.equal(tools.tracks[0].text,'')
})
test('input scope, size and record limits fail closed',()=>{
  for(const v of [null,[],{},'','  ','private.log','{"text":"no"}',':noop','[DONE]','a'.repeat(1048577),'🪐'.repeat(270000),
    lines(record(chat('test')),head),lines({...record(chat('x')),id:'one'},{...record(chat('y')),id:'two'}),
    lines(record(chat('x')),'[DONE]',record(chat('z'))),lines(head,head),lines(...Array(5001).fill(record(chat('a')))),
    lines(record(...Array.from({length:129},(_,i)=>chat('x',i))))]) assert.throws(()=>read(v), /^(Error: )?(input|size|unsupported|mixed|capacity)$/)
})
test('distinguish unconfirmed ending from damaged tail, missing choice and actual limit',()=>{
  const capture=read(lines(record(chat('A')), 'bad', record(chat('B'))))
  assert.equal(capture.termination,'unconfirmed')
  assert.equal(capture.boundaryEvent,3)
  assert.equal(read(lines(record(chat('A')),'{"broken"')).termination,'damaged_tail')
  const partial=read(lines(record(chat('Y',2,'stop'))))
  assert.ok(has(partial,'choice_gap'))
  assert.equal(partial.status,'review')
  assert.equal(partial.termination,'observed')
  assert.equal(read(lines(record(chat('Y',0,'length')))).termination,'limit')
})
test('malformed block lifecycle never gives a clean end',()=>{
  const noType=read(lines(head,{type:'content_block_start',index:0,content_block:{}},chunk(0,'a'),stop(0),done,end))
  assert.ok(has(noType,'invalid_field'))
  const r=read(lines(head,start(0),stop(0),chunk(0,'again'),done,end))
  assert.ok(has(r,'order'))
  assert.notEqual(r.status,'ended')
  const conflict=read(lines(head,msg('content_block_start',0,{content_block:{type:'tool_use'}}),chunk(0,'secret'),stop(0),done,end))
  assert.equal(conflict.tracks[0].text,'')
  assert.ok(has(conflict,'invalid_field'))
})
test('events after a Claude message_delta are flagged, ping/comment events are harmless',()=>{
  const delayed=read(lines(head,start(0),chunk(0,'Yes'),{type:'message_delta',delta:{}},chunk(0,'?'),stop(0),done,end))
  assert.ok(has(delayed,'order'))
  const sse=read('event: ping\ndata: ping\n\ndata: '+JSON.stringify(record(chat('ok',0,'stop')))+'\n\ndata: [DONE]\n\n: keep-alive\n\n')
  assert.equal(sse.status,'ended')
  assert.equal(sse.boundaryEvent,3)
})
test('malformed variants do not leak as text',()=>{
  const r=read(lines(record(chat('yes')),record(chat('no',-1),chat('no',0.5),chat({text:'no'})),record(chat('!')),null))
  assert.equal(r.tracks[0].text,'yes!')
  assert.ok(has(r,'invalid_field'))
})
