
'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const file = require('node:path').join(__dirname, '../adapter/core.cjs')
function load(text) {
  assert.ok(fs.existsSync(file), 'The shared text index must be available')
  const { Transcript } = require(file)
  return new Transcript(text)
}

test('one-based inclusive ranges preserve mixed separators and the final terminator', () => {
  const t = load('a\r\n\n界😀\rZ\n')
  assert.equal(t.lines, 4)
  assert.equal(t.bytes, 14)
  assert.equal(t.characters, 9)
  assert.equal(t.range(2, 3), '\n界😀\r')
  assert.equal(t.range(4, 4), 'Z\n')
  assert.equal(load('\n').lines, 1)
  for (const a of [[0, 1], [2, 1], [1, 5], [1, 1.5], ['1', 2]]) {
    assert.throws(() => t.range(...a), /range/)
  }
})

test('continuations reconstruct exact Unicode lines even when a cut bisects a pair', () => {
  const part = 'a😀\r\n'.repeat(2300)
  const t = load('skip\n' + part + 'trailer')
  let offset = 0, got = ''
  do {
    const r = t.read(2, 2301, offset, 12)
    assert.ok(r.text.isWellFormed() && r.text.length <= 12 && r.text.length > 0)
    got += r.text
    offset = r.nextOffset
    assert.equal(r.complete, offset === null)
  } while (offset !== null)
  assert.equal(got, part)
  for (const bad of [-1, 2, 99999, null, 0.7]) assert.throws(() => t.read(2, 2, bad), /offset/)
})

test('search pages include literal matches on the same line and bounded adjacent context', () => {
  const t = load('hi\n😀[.][.]\r\n下\n' + 'q'.repeat(40000) + '[.]')
  const r = t.search('[.]', 0, 1, 1)
  assert.equal(r.matches.length, 1)
  assert.equal(r.matches[0].line, 2)
  assert.equal(r.matches[0].column, 3)
  assert.deepEqual(r.matches[0].context.map(c => c.text), ['hi','😀[.][.]','下'])
  assert.equal(r.nextOffset, 8)
  const more = t.search('[.]', r.nextOffset, 5, 0)
  assert.deepEqual(more.matches.map(x => x.column), [6, 40001])
  assert.ok(more.matches[1].context[0].text.endsWith('[.]'))
  assert.ok(more.matches[1].context[0].clippedStart)
  assert.equal(more.nextOffset, null)
  assert.deepEqual(t.search('HI').matches, [])
  for (const q of ['', 'a\rb', '\ud800', 'a'.repeat(129)]) assert.throws(() => t.search(q), /query/)
})

test('nonempty well-formed inputs only, with explicit byte and line budgets', () => {
  for (const text of [null, '', 3, '\ud800']) assert.throws(() => load(text), /input/)
  assert.throws(() => load('界'.repeat(1400000)), /bytes/)
  assert.throws(() => load('\n'.repeat(200001)), /lines/)
  assert.equal(load('\n'.repeat(200000)).lines, 200000)
  assert.equal(load(' '.repeat(4194304)).bytes, 4194304)
})

test('previews disclose omission and do not cut Unicode', () => {
  const t = load('a' + '😀'.repeat(500) + 'z')
  const p = t.preview()
  assert.equal(p.previewOnly, true)
  assert.ok(p.head.startsWith('a') && p.tail.endsWith('z'))
  assert.ok(p.head.isWellFormed() && p.tail.isWellFormed() && p.head.length <= 160)
  assert.equal(p.omitted, true)
  assert.equal(load('x').preview().omitted, false)
})
