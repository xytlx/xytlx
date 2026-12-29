const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../src/core.js');

test('only first displayed, loaded, non-tiny match survives in document order', () => {
  const image = (currentSrc, extra) => ({
    currentSrc, naturalWidth: 128, naturalHeight: 80, complete: true, ...extra
  });
  const photos = [
    image('a', {hidden: true}), image('a'), image('c', {complete: false}),
    image('b', {naturalHeight: 1}), image('b'), image('a'), image(''), image('d', {naturalWidth: 0})
  ];
  const {items, more} = core.collect(photos, x => !x.hidden);
  assert.deepEqual(items, [photos[1], photos[4]]);
  assert.equal(more, false);
  assert.equal(core.collect(photos, x => !x.hidden, 1).more, true);
});

test('navigation clamps partial rows and both ends', () => {
  assert.equal(core.move('ArrowDown', 3, 6, 4), 5);
  assert.equal(core.move('ArrowUp', 3, 6, 4), 3);
  assert.equal(core.move('ArrowLeft', 0, 6, 4), 0);
  assert.equal(core.move('ArrowRight', 5, 6, 4), 5);
  assert.equal(core.move('Home', 4, 6, 4), 0);
  assert.equal(core.move('End', 2, 6, 4), 5);
});

test('only an explicit supported preference overrides English', () => {
  for (const p of [null, undefined, 'zh', 'EN', 'en', '__proto__']) assert.equal(core.language(p), 'en');
  assert.equal(core.language('zh-CN'), 'zh-CN');
});

test('sheet dimensions fit safe limits even in one column', () => {
  for (const columns of [1,2,3,4,5,6]) {
    const {width, height, rows} = core.sheet(60, columns);
    assert.equal(rows, Math.ceil(60/columns));
    assert.ok(width > 0 && height > 0 && height <= 16384 && width * height <= 24000000);
  }
});
