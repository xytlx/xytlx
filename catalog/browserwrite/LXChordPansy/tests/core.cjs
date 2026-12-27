'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = require('node:path').join(__dirname, '../extension/core.js');
const core = fs.existsSync(source) ? require(source) : {};
const at = (text, start, end = start, clip = '') => ({text, start, end, clip});
const move = (s, key) => {
  assert.equal(typeof core.edit, 'function', 'Missing field editing engine');
  return core.edit(s, key);
};
test('logical line edges including blank lines', () => {
  const s = at('Hi\nsummer\n\nsea', 5);
  assert.equal(move(s, 'a').start, 3);
  assert.equal(move(s, 'e').end, 9);
  assert.equal(move(at(s.text, 10), 'a').start, 10);
  assert.equal(move(at(s.text, 9), 'k').clip, '\n');
});
test('previous word skips intervening spaces, next word reaches end', () => {
  const s = at('a blue door', 7);
  assert.equal(move(s, 'b').start, 2);
  assert.equal(move(s, 'f').start, 11);
  const cut = move(s, 'w');
  assert.equal(cut.text, 'a door');
  assert.equal(move(cut, 'y').text, s.text);
});
test('Chinese, decomposed accents, flags and joined emoji remain whole', () => {
  for (const w of ['天空', 'e\u0301', '🇨🇳', '👩🏿‍🚀']) {
    const s = at('a '+w, w.length + 2);
    assert.equal(move(s, 'w').text, 'a ');
    assert.equal(move(at(w+'!', 0), 'f').start, w.length);
  }
  assert.equal(move(at('a👩🏿‍🚀b', 2, 4), 'k').text, 'ab');
});
test('selection crosses lines and restore replaces only the target range', () => {
  const cut = move(at('one\ntwo\nthree', 0, 7), 'k');
  assert.equal(cut.clip, 'one\ntwo');
  assert.equal(move({...cut, start:1, end:6},'y').text, '\none\ntwo');
  assert.equal(move(at('first line\nnext', 5), 'k').text, 'first\nnext');
});
test('empty operations preserve text and fragment', () => {
  const s = at('',0,0,'keep');
  for (const key of 'abefkw') assert.deepEqual(move(s,key),s);
  assert.deepEqual(move(at('ok',0,2),'y'),at('ok',0,2));
});
test('large selection round trips exactly', () => {
  const text = 'a界👨‍🚀\n'.repeat(10000);
  assert.equal(move(move(at(text,0,text.length),'w'),'y').text,text);
});
