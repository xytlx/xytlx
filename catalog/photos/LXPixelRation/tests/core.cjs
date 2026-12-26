const test = require('node:test')
const assert = require('node:assert/strict')
const { crc32 } = require('node:zlib')
const core = require('../src/core.js')
const c = (bytes, score) => ({ bytes, score })
const sets = [[c(80, 2), c(12, 1)], [c(10, 1), c(18, 2)]]

test('reserves every file even when the first image could consume the limit', () => {
  assert.deepEqual(core.allocate(sets, 30).map(x => x.bytes), [12, 18])
})
test('one byte below fails without dropping an image', () => {
  assert.equal(core.allocate(sets, 21), null)
  assert.deepEqual(core.allocate(sets, 22).map(x => x.bytes), [12, 10])
})
test('handles non-monotone encoders and equal byte costs', () => {
  assert.equal(core.allocate([[c(12, 1), c(10, 2), c(10, 3)]], 12)[0].score, 3)
  assert.equal(core.allocate([[c(80, 6), c(90, 5)]], 100)[0].score, 6)
})
test('allocates only measured candidates across a range of limits', () => {
  for (let cap = 1; cap <= 100; cap++) {
    const picks = core.allocate(sets, cap)
    if (cap < 22) assert.equal(picks, null)
    else {
      assert.ok(picks.every((x, i) => sets[i].includes(x)))
      assert.ok(picks[0].bytes + picks[1].bytes <= cap)
    }
  }
})
test('strict decimal units with whole byte limits and explicit floors', () => {
  assert.deepEqual(core.settings('0.29', 'MB', '640', '62'), {cap:290000, edge:640, quality:62})
  assert.equal(core.settings('1.025', 'KB', '64', '95').cap, 1025)
  for (const v of ['0', '1e3', '', '0.0001', '-1', '100001']) assert.equal(core.settings(v,'KB','640','62'), null)
  for (const v of ['0','63','640.2','12001']) assert.equal(core.settings('100','KB',v,'62'), null)
  assert.equal(core.settings('100','KB','640','99'), null)
})
test('sample grid includes the exact floor and never upscales', () => {
  const grid = core.grid(1280, 640, 62, false)
  assert.ok(grid.some(x => x.edge === 640 && x.q === 62))
  assert.ok(grid.every(x => x.edge <= 1280 && x.edge >= 640 && x.q >= 62))
  assert.deepEqual(core.grid(512, 512, 95, true), [{edge:512,q:null}])
  assert.deepEqual(core.grid(511, 512, 60, false), [])
})
test('numbered copy names do not include private input names', () => {
  assert.equal(core.copyName(0, false), 'photo-001.jpg')
  assert.equal(core.copyName(12, true), 'photo-013.png')
})
test('actual ZIP matches reserved bytes, CRC, local and central offsets', async () => {
  const entries = ['a.jpg','蓝.png'].map((name,i) => ({name, blob:new Blob([Uint8Array.of(i,8,7)])}))
  const zip = await core.zip(entries)
  assert.equal(zip.size, 22 + 2*76 + 2*(5+7) + 6)
  assert.equal(zip.size, core.overhead(entries.map(e=>e.name)) + 6)
  const b = Buffer.from(await zip.arrayBuffer())
  const end = b.length - 22
  assert.equal(b.readUInt32LE(end), 0x06054b50)
  assert.equal(b.readUInt16LE(end+10), 2)
  let dir = b.readUInt32LE(end+16)
  for (const [i,e] of entries.entries()) {
    assert.equal(b.readUInt32LE(dir), 0x02014b50)
    const p = b.readUInt32LE(dir+42)
    assert.equal(b.readUInt32LE(p), 0x04034b50)
    assert.equal(b.readUInt16LE(p+6), 2048)
    const n = Buffer.byteLength(e.name)
    assert.equal(b.toString('utf8', p+30, p+30+n), e.name)
    assert.equal(b.readUInt32LE(p+14), crc32(Buffer.from([i,8,7])))
    dir += 46+n
  }
  assert.equal(dir, end)
})
test('rejects unsupported signatures and malformed headers', () => {
  for (const bytes of [[71,73,70],[255,216,255,225,0,1],[137,80,78,71]]) {
    assert.throws(() => core.inspect(Uint8Array.from(bytes)), /unsupported/)
  }
})
