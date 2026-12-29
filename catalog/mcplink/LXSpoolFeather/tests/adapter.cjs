
'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { spawn } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const { createInterface } = require('node:readline')
const { once } = require('node:events')
const main = path.join(process.env.SPOOL_ADAPTER || path.join(__dirname, '../adapter'), 'main.cjs')

function client(t, ...argv) {
  assert.ok(fs.existsSync(main), 'The stdio entry must be available')
  const child = spawn(process.execPath, [main, ...argv], { windowsHide: true })
  let stderr = '', id = 0
  child.stderr.on('data', b => { stderr += b })
  const out = createInterface({ input: child.stdout })[Symbol.asyncIterator]()
  const closed = once(child, 'close')
  t.after(async () => {
    child.stdin.end()
    const [code] = await closed
    assert.equal(stderr, '')
    assert.equal(code, 0)
  })
  async function wire(data) {
    child.stdin.write(data)
    const { value } = await out.next()
    const msg = JSON.parse(value)
    assert.equal(msg.jsonrpc, '2.0')
    return msg
  }
  async function rpc(method, params = {}) {
    const msg = await wire(JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) + '\n')
    assert.equal(msg.id, id)
    return msg
  }
  async function init() {
    const hello = await rpc('initialize', {
      protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'local-test', version: '1' }
    })
    assert.equal(hello.result.protocolVersion, '2025-11-25')
    assert.ok(hello.result.capabilities.tools)
    child.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n')
    return (await rpc('tools/list')).result.tools
  }
  async function call(action, args, bad = false) {
    const { result } = await rpc('tools/call', { name: 'spoolfeather_' + action, arguments: args })
    assert.equal(result.isError, bad)
    if (bad) return result.content[0].text
    assert.deepEqual(JSON.parse(result.content[0].text), result.structuredContent)
    return result.structuredContent
  }
  return { init, call, wire, rpc }
}

test('initialize, discover schemas, find a single middle record, read, release', { timeout: 90000 }, async t => {
  const { init, call } = client(t)
  const tools = await init()
  assert.deepEqual(tools.map(x => x.name).sort(),
    ['spoolfeather_read','spoolfeather_release','spoolfeather_search','spoolfeather_store'])
  for (const tool of tools) {
    assert.ok(tool.description.length > 12)
    assert.equal(tool.inputSchema.additionalProperties, false)
    assert.ok(tool.inputSchema.required.length)
  }
  const rows = Array.from({ length: 20000 }, (_, i) => 'row-' + (i + 1) + ' abc '.repeat(21))
  rows[10000] = '目标😀 unique-MID'
  const text = rows.join('\r\n')
  const saved = await call('store', { text })
  const { handle } = saved
  assert.equal(saved.lines, 20000)
  assert.equal(saved.bytes, Buffer.byteLength(text))
  assert.ok(saved.preview.previewOnly && saved.preview.omitted)
  assert.ok(!JSON.stringify(saved).includes('unique-MID'))
  const hit = await call('search', { handle, query: 'unique-MID' })
  assert.equal(hit.matches[0].line, 10001)
  assert.equal(hit.matches[0].context[0].text, rows[9999])
  const read = await call('read', { handle, start: 10000, end: 10002 })
  assert.equal(read.text, rows.slice(9999, 10002).join('\r\n') + '\r\n')
  assert.equal((await call('release', { handle })).released, true)
  assert.match(await call('read', { handle, start: 1, end: 1 }, true), /handle/i)
  await call('release', { handle }, true)
})

test('Chinese client reconstructs a long line, preserves literal payload and cannot request paths', async t => {
  const { init, call } = client(t, '--lang=zh-CN')
  assert.match((await init())[0].description, /[\u4e00-\u9fff]/)
  const text = '中文😀'.repeat(6800) + '<script>x</script>'
  const { handle } = await call('store', { text })
  let got = '', offset = 0
  do {
    const r = await call('read', { handle, start: 1, end: 1, offset })
    got += r.text
    offset = r.nextOffset
  } while (offset !== null)
  assert.equal(got, text)
  const hit = await call('search', { handle, query: '中文', limit: 2 })
  assert.equal(hit.nextOffset, 8)
  assert.match(await call('read', { handle, start: 0, end: 2 }, true), /[\u4e00-\u9fff]/)
  for (const args of [{ path: 'private.log' }, { text: 'x', path: 'private.log' }, { text: '' }, { text: '\udfff' }]) {
    await call('store', args, true)
  }
  await call('search', { handle, query: 'x', context: 3 }, true)
  await call('read', { handle, start: 1, end: 1, limit: 8193 }, true)
  await call('release', { handle: '../private.log' }, true)
})

test('no silent eviction, capacity recovers only after explicit release', { timeout: 90000 }, async t => {
  const { init, call } = client(t)
  await init()
  const text = 'x'.repeat(4194304)
  await call('store', { text: text + 'x' }, true)
  const a = await call('store', { text })
  const b = await call('store', { text })
  await call('store', { text: 'x' }, true)
  await call('release', { handle: b.handle })
  for (let i = 0; i < 7; i++) await call('store', { text: 'x' })
  await call('store', { text: 'x' }, true)
  const r = await call('read', { handle: a.handle, start: 1, end: 1, limit: 4 })
  assert.equal(r.text, 'xxxx')
})

test('protocol errors, oversize frame recovery, notifications and per-process isolation', { timeout: 90000 }, async t => {
  const { init, wire, rpc, call } = client(t, '--lang=invalid')
  assert.equal((await wire('{\n')).error.code, -32700)
  assert.equal((await wire('[]\n')).error.code, -32600)
  assert.ok((await rpc('tools/list')).error)
  assert.match((await init())[0].description, /text/i)
  assert.equal((await rpc('invalid')).error.code, -32601)
  assert.equal((await rpc('tools/call', { name: 'other' })).error.code, -32602)
  assert.equal((await wire(Buffer.from([0xff,10]))).error.code, -32700)
  assert.ok((await wire(' '.repeat(8388609) + '\n')).error)
  assert.deepEqual((await rpc('ping')).result, {})
  const { handle } = await call('store', { text: 'kept' })
  const other = client(t)
  await other.init()
  await other.call('read', { handle, start: 1, end: 1 }, true)
})
