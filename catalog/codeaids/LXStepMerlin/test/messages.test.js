'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const messages = require('../src/messages.json');
test('two complete sets of messages with matching substitutions', () => {
  assert.deepEqual(Object.keys(messages), ['en','zh-CN']);
  const zh = messages['zh-CN'];
  assert.deepEqual(Object.keys(messages.en).sort(),Object.keys(zh).sort());
  const tokens = s => (s.match(/\{\w+\}/g)||[]).sort();
  for (const [key,value] of Object.entries(messages.en)) {
    assert.ok(value.trim() && zh[key].trim());
    assert.deepEqual(tokens(value),tokens(zh[key]));
  }
});
