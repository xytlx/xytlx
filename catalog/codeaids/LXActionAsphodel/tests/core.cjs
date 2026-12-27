'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const {feed, wire, restore, pack} = require('../adapter/core.cjs')
const input = 'Job: matrix\r\nStep: build\r\n2026-02-10T08:02:14.1234567Z ##[group]pack\n::group::cli\n::warning file=x,line=1::中文\n##[endgroup]\n\x1b[31mERROR: failed\x1b[0m\n::endgroup::\ntail'
const all = text => feed(text, undefined, true)
test('line identity, ISO, actions annotations, nested scope and ANSI', () => {
  const {events:e,summary:s}=all(input)
  assert.equal(e[2].time,'2026-02-10T08:02:14.1234567Z')
  assert.deepEqual([e[4].job,e[4].step,e[4].group,e[4].level],['matrix','build','pack / cli','warning'])
  assert.equal(e[6].group,'pack')
  assert.equal(e[6].raw,'\x1b[31mERROR: failed\x1b[0m')
  assert.equal(e[8].group,'')
  assert.deepEqual([s.lines,s.warnings,s.errors,s.first.line],[9,1,1,5])
  assert.deepEqual(s.context.map(r=>r.line),[3,4,5,6,7])
})
test('every split and explicit resume produce the same events and summary',()=>{
  for(let i=0;i<=input.length;i++){
    const a=feed(input.slice(0,i)),b=feed(input.slice(i),restore(pack(a.state)),true)
    assert.deepEqual([...a.events,...b.events],all(input).events)
    assert.deepEqual(b.summary,all(input).summary)
  }
})
test('parallel jobs keep their own step and group, including tab-separated exports',()=>{
  const e=all('[job: A] [step: install] ::group::cache\n[job: B] [step: test] ok\n[job: A] ##[error]bad\nB\ttest\t2026-10-12T01:02:03Z [warning] retry\n[job: B] done').events
  assert.deepEqual(e.map(x=>x.step),['install','test','install','test','test'])
  assert.deepEqual(e.map(x=>x.group),['cache','','cache','',''])
  assert.equal(e[3].level,'warning')
  assert.equal(e[3].time,'2026-10-12T01:02:03Z')
})
test('partial line is deferred, blanks kept, no phantom trailing line',()=>{
  const a=feed('line\n\n::er')
  assert.equal(a.events.length,2)
  assert.equal(feed('ror::bad\n',a.state,true).events[0].level,'error')
  assert.equal(all('').events.length,0)
})
test('literal text is preserved by JSON and never sent as a raw command',()=>{
  const raw='##[warning]x ::add-mask::y <svg> 你好'
  assert.equal(JSON.parse(wire({raw})).raw,raw)
  assert.doesNotMatch(wire({raw}),/::|##\[/)
  assert.deepEqual(all('0 errors\nno warnings\nbuild failed\nProcess completed with exit code 1.\n警告：慢\n错误：停止').events.map(x=>x.level),['info','info','error','error','warning','error'])
})
test('limits and malformed continuations fail closed',()=>{
  assert.throws(()=>feed('a'.repeat(8193)))
  assert.throws(()=>restore('{}'))
  assert.throws(()=>restore('not JSON'))
  assert.throws(()=>all('::group::a\n'.repeat(9)))
  assert.throws(()=>all('a\0b'))
})
test('early line cap and bracket labels',()=>{
  assert.throws(()=>feed('a\nb\nc',undefined,true,2))
  assert.deepEqual(all('[job linux] [step smoke] WARNING: slow\n[job=linux] Error: retry').events.map(e=>[e.job,e.step]),[['linux','smoke'],['linux','smoke']])
})
