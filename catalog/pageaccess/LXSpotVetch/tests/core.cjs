const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const file = path.resolve(__dirname, '../extension/core.js');
const core = fs.existsSync(file) ? require(file) : {};
test('compensate residual motion, not the full height inserted', () => {
  assert.equal(typeof core.adjustment, 'function');
  assert.equal(core.adjustment('held', 100, 230, 250), 380);
  assert.equal(core.adjustment('held', 100, 100, 380), null);
  assert.equal(core.adjustment('held', 100, -20, 40), 0);
  assert.equal(core.adjustment('held', 100, 100.4, 12), null);
});
test('no snap while paused, visiting, lost or stopped', () => {
  assert.equal(typeof core.adjustment, 'function');
  for (const mode of ['paused','visiting','lost','off'])
    assert.equal(core.adjustment(mode, 155, 777, 200), null);
});
test('English is the fallback for every unsupported preference', () => {
  assert.equal(typeof core.language, 'function');
  for (const invalid of [null,undefined,{},'zh','EN','fr',false,'']) assert.equal(core.language(invalid),'en');
  assert.equal(core.language('zh-CN'),'zh-CN');
});
test('keep pasted lines literal, including spaces, and reject oversized input', () => {
  assert.equal(typeof core.lines, 'function');
  assert.deepEqual(core.lines('  \r\nHi <a>\r\n 中文 \rmore'), ['Hi <a>',' 中文 ','more']);
  assert.throws(() => core.lines(' \n '), /empty/);
  assert.throws(() => core.lines('a'.repeat(20001)), /large/);
  assert.throws(() => core.lines('a\n'.repeat(201)), /large/);
});
