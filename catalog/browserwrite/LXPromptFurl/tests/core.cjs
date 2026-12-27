const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = path.join(__dirname, '..', 'extension');
const lib = fs.existsSync(path.join(src, 'core.js')) ? require('../extension/core.js') : {};

test('real line offsets include blank lines, whitespace and astral characters', () => {
  const s = '\n# Start\nA🚲\n \t\n\n第二节\nfinish\n';
  const parts = lib.sections?.(s);
  assert.deepEqual(parts?.map(p => [p.line, p.end, p.title, s.slice(p.offset, p.offset+2)]),
    [[2,3,'Start','# '],[6,7,'第二节','第二']]);
  assert.deepEqual(lib.sections('  \n\t'), []);
});
test('visible spaces and tabs are a projection, including trailing whitespace', () => {
  assert.equal(lib.mark?.(' a  \t\nb '), '·a··→\n'+'b·');
});
test('diff skips unchanged islands inside a revision', () => {
  assert.deepEqual(lib.diff?.('a\nb\nc\nd','a\nB\nc\nD').map(r => [r.sign,r.text,r.line]),
    [['-', 'b',2],['+','B',2],['-','d',4],['+','D',4]]);
});
test('line diffs preserve both inputs including repeated lines & bounded fallback', () => {
  assert.ok(lib.diff);
  for (const [before, after] of [['','x'],['x',''],['A\nB\nA','A\nA\nB\n'],['<b>\n \n',' \n\t\n'],
    ['a\n'.repeat(6000),'x\n'.repeat(6000)], ['same','same']]) {
    const changed = lib.diff(before, after);
    const old = before.split('\n'), now = after.split('\n');
    for (const {text,sign,line} of changed) {
      const source = sign === '-' ? old : now;
      assert.equal(source[line-1], text);
      source[line-1] = null;
    }
    assert.deepEqual(old.filter(v=>v!==null), now.filter(v=>v!==null));
  }
});
test('no destructive overwrite or silent truncation', () => {
  assert.equal(lib.guard?.('aa','aa','abc',3),'ok');
  assert.equal(lib.guard('aa','a','abc',3),'stale');
  assert.equal(lib.guard('aa','aa','ab🛰',3),'limit');
  assert.equal(lib.guard('aa','aa','',0),'ok');
});
test('the two language dictionaries have identical placeholders', () => {
  assert.ok(fs.existsSync(path.join(src, 'messages.js')));
  const dict = require('../extension/messages.js');
  assert.deepEqual(Object.keys(dict),['en','zh-CN']);
  assert.deepEqual(Object.keys(dict.en).sort(),Object.keys(dict['zh-CN']).sort());
  for(const k of Object.keys(dict.en)) {
    const slots = s => s.match(/\{\w+\}/g)?.sort() || [];
    assert.ok(dict.en[k] && dict['zh-CN'][k], k);
    assert.deepEqual(slots(dict.en[k]),slots(dict['zh-CN'][k]),k);
  }
});
test('minimal packaged action and original icons', () => {
  assert.ok(fs.existsSync(path.join(src, 'manifest.json')));
  const m = require('../extension/manifest.json');
  assert.equal(m.manifest_version,3);
  assert.deepEqual(m.permissions.sort(), ['activeTab','scripting']);
  for(const k of ['host_permissions','content_scripts','commands','externally_connectable','web_accessible_resources']) assert.ok(!m[k]);
  for(const [size, file] of Object.entries(m.icons)) {
    const data = fs.readFileSync(path.join(src,file));
    assert.equal(data.readUInt32BE(16),Number(size));
    assert.equal(data.readUInt32BE(20),Number(size));
  }
});
