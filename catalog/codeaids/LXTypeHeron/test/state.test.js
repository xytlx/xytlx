'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const { snapshot, compare, preference, remember } = require('../src/baseline');
const item = (line, file='a/foo.ts', anchor='one') => ({
  file, line, anchor, column: 1, code: 2322, message: 'private text', source: 'private source'
});

test('line shifts, repeated messages, duplicates and same basenames preserve multiplicity', () => {
  const base = snapshot([item(1),item(2),item(4,'b/foo.ts'),item(5,'a/foo.ts','two')]);
  assert.ok(!JSON.stringify(base).includes('private'));
  assert.ok(!JSON.stringify(base).includes('one'));
  const now = [item(50), item(60, 'a/foo.ts','two'),item(31,'c/foo.ts'),item(61,'a/foo.ts','three')];
  const result = compare(now, JSON.parse(JSON.stringify(base)));
  assert.deepEqual(result.existing, now.slice(0,2));
  assert.deepEqual(result.added, now.slice(2));
  assert.equal(result.resolved.length, 2);
  assert.deepEqual(result.resolved.map(i=>i.file), ['a/foo.ts','b/foo.ts']);
  assert.equal(compare([], snapshot([])).resolved.length, 0);
  assert.equal(compare(now, null).current.length, 4);
});

test('English default, invalid values, explicit persistence and storage refusal', async () => {
  const values = new Map();
  const store = { get: k=>values.get(k), update:(k,v)=>values.set(k,v) };
  assert.equal(preference(store),'en');
  assert.equal(await remember(store,'zh-CN'), true);
  assert.equal(preference(store),'zh-CN');
  await remember(store,'fr');
  assert.equal(preference(store),'en');
  assert.equal(preference({}), 'en');
  assert.equal(await remember({},'zh-CN'), false);
});

test('a surviving repeated line keeps its own position, including after earlier shifts', () => {
  const base = snapshot([item(2),item(20)]);
  assert.deepEqual(compare([item(2)],base).resolved.map(d=>d.line), [20]);
  assert.deepEqual(compare([item(21)],base).resolved.map(d=>d.line), [2]);
  const extra = compare([item(1),item(2),item(20)],base);
  assert.deepEqual(extra.added.map(d=>d.line), [1]);
});