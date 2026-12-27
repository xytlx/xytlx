'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const target = path.resolve(__dirname, '../adapter/core.cjs')
const core = () => require(target)
const row = (timestamp, content = 'hello') => ({ role: 'user', timestamp, content })
const read = (...times) => core().parse(JSON.stringify(times.map(t => row(t)))).rows
const iso = t => '2026-07-05T' + t + 'Z'

test('the same time reader ships for browser and stdio', () => {
  assert.ok(require('node:fs').existsSync(target), 'shared parser missing')
})
test('nested Claude Code JSONL keeps ordered text and Edit arguments, skips metadata', () => {
  const source = [{type:'summary',summary:'summary'}, {type:'user',timestamp:iso('12:00'),message:{role:'user',content:'中文'}},
    {type:'assistant',timestamp:iso('12:01'),message:{role:'assistant',content:[
      {type:'text',text:'Intro'}, {type:'tool_use', name:'Edit',input:{new_string:'<x>\nnew',old_string:'old'}}]}},
    {type:'user',message:{role:'user',content:[{type:'tool_result',content:'done'}]}}]
  const {rows, skipped} = core().parse('\ufeff'+source.map(r=>JSON.stringify(r)).join('\r\n'))
  assert.equal(skipped,1)
  assert.deepEqual(rows.map(r=>r.role),['user','assistant','tool'])
  assert.equal(rows[0].parts[0].text,'中文')
  assert.equal(rows[1].parts[0].text,'Intro')
  assert.ok(rows[1].parts[1].fold)
  assert.deepEqual(rows[1].raw,source[2])
  assert.equal(rows[2].parts[0].text,'done')
})
test('generic envelopes, seconds and milliseconds, null gaps and ordered reversals', () => {
  const {rows} = core().parse(JSON.stringify({messages:[
    {role:'user',text:'text',time:1700000000},row(1700000001500),row(null),
    row(iso('12:34:55')),row(iso('12:32:55')),row(iso('12:32:55'))]}))
  assert.deepEqual(rows.map(r=>r.gap),[null,1500,null,null,-120000,0])
  assert.equal(rows[0].parts[0].text,'text')
  assert.equal(rows[2].reason,'missing')
})
test('invalid or unzoned values never inherit machine settings', () => {
  const rows=read('2026-02-29T12:00:00Z','2026-02-28T12:00:00','bad',iso('24:00'),'2026-07-05T10:10+28:00',{})
  assert.deepEqual(rows.map(r=>r.reason),['invalid','unzoned','invalid','invalid','invalid','invalid'])
  assert.equal(core().range(rows).start,null)
  assert.throws(()=>core().bound('2026-05-10T11:00'), /time/)
})
test('DST spring and autumn compare instants, different zones change calendar cuts only', () => {
  const c=core()
  const rows=read('2026-03-08T01:55:00-05:00','2026-03-08T03:05:00-04:00',
    '2026-11-01T01:55:00-04:00','2026-11-01T01:05:00-05:00')
  assert.equal(rows[1].gap,600000)
  assert.equal(rows[3].gap,600000)
  const ny=c.view(rows,'America/New_York')
  assert.equal(ny[0].stamp,'2026-03-08T01:55:00-05:00')
  assert.equal(ny[3].stamp,'2026-11-01T01:05:00-05:00')
  const evening=read(iso('15:59:59.950'),iso('16:00:00.050'))
  assert.equal(c.view(evening,'Asia/Shanghai')[1].newDay,true)
  assert.equal(c.view(evening,'UTC')[1].newDay,false)
  assert.equal(evening[1].gap,100)
  assert.throws(()=>c.view(evening,'../nowhere'),/zone/)
})
test('jump uses chronological minimum, slice is inclusive, stable and ignores undated turns', () => {
  const c=core(), rows=read(iso('12:30'),iso('12:20'),null,iso('12:10'),iso('12:20'))
  const lo=c.bound(iso('12:10')), hi=c.bound(iso('12:20'))
  assert.equal(c.jump(rows,lo+1),1)
  assert.equal(c.jump(rows,hi+3600000),-1)
  assert.deepEqual(c.slice(rows,lo,hi).map(x=>x.pos),[2,4,5])
  assert.throws(()=>c.slice(rows,hi,lo),/order/)
  assert.equal(c.range(rows).start,'2026-07-05T12:10:00.000Z')
  assert.equal(c.range(rows).end,'2026-07-05T12:30:00.000Z')
})
test('folding a diff leaves surrounding prose and all edit text intact', () => {
  const text='Why\n```diff\n-old\n'+('+new\n'.repeat(20))+'```\nDone'
  const [r]=core().parse(JSON.stringify([row(iso('00:00'),text)])).rows
  assert.equal(r.parts.length,3)
  assert.equal(r.parts[1].fold,true)
  assert.equal(r.parts.map(p=>p.text).join(''),text)
  assert.equal(r.raw.content,text)
  assert.ok(core().parse(JSON.stringify(row(null,'@@ -1 +1 @@\n-old\n+new'))).rows[0].parts[0].fold)
})
test('bad lines, empty, unrelated objects, excessive depth, length and record counts fail safely', () => {
  const c=core()
  for (const input of ['[]','   ','{}','null','{"role":"user","content":12}','not json','/sample.json','['.repeat(80)+']'.repeat(80)]) {
    assert.throws(()=>c.parse(input))
  }
  assert.throws(()=>c.parse(JSON.stringify(row(null))+'\n{broken'),/json:2/)
  assert.throws(()=>c.parse('a'.repeat(8388609)),/size/)
  assert.throws(()=>c.parse(JSON.stringify(Array(30001).fill(row(null)))),/count/)
})
test('long transcripts retain the final record and gap', () => {
  const c=core(), {rows}=c.parse(JSON.stringify(Array.from({length:20000},(_,i)=>row(1700000000+i))))
  assert.equal(rows[19999].gap,1000)
  assert.equal(c.view(rows,'UTC').at(-1).pos,20000)
})

test('structured tool edits stay folded with readable before and after lines',()=>{
  const input={type:'assistant',message:{role:'assistant',content:[
    {type:'tool_use',name:'Edit',input:{old_string:'line\nold',new_string:'line\nnew'}}]}}
  const [r]=core().parse(JSON.stringify(input)).rows
  assert.ok(r.parts[0].fold)
  assert.ok(r.parts[0].text.includes('-old\n+line\n+new'))
  assert.deepEqual(r.raw,input)
})
test('avoid changing integer identifiers during JSON export',()=>{
  assert.throws(()=>core().parse('{"id":9007199254740993,"role":"user","content":"Hi"}'),/number/)
})
test('unclosed patch fences and ordinary text still round trip',()=>{
  const content='```diff\n'.repeat(2000)
  const [r]=core().parse(JSON.stringify(row(null,content))).rows
  assert.ok(r.parts[0].fold)
  assert.equal(r.parts.map(p=>p.text).join(''),content)
})
