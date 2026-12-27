const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const core = require('../extension/core.js');
const {parse, compare, review} = core;
const patch = '--- a/plant.js\n+++ b/plant.js\n@@ -7,4 +3,4 @@\n root\n-old  \n- x\n-a = 2\n+old\n+\tx\n+a=2\n';
const types = (d, mode) => review(d, mode).groups.flatMap(g => g.rows.map(r => r.kind));
const check = (a,b) => types(compare(a,b),'all');

test('trailing is conservative and originals survive every policy', () => {
  const doc = parse(patch.replaceAll('\n','\r\n'));
  assert.deepEqual(types(doc), ['same','space','change','change']);
  assert.deepEqual(types(doc,'edges'), ['same','space','space','change']);
  assert.deepEqual(types(doc,'all'), ['same','space','space','space']);
  const report = review(doc);
  assert.equal(report.groups[0].file, 'plant.js');
  assert.deepEqual(report.groups[0].rows[1].before, {line:8,text:'old  ',noLF:false});
  assert.equal(report.groups[0].rows[1].after.line,4);
  assert.deepEqual(report.counts,{space:1,change:2,unpaired:0,same:1});
});
test('never hide changed words, joined tokens or non-ASCII whitespace', () => {
  for (const [a,b] of [['a b','ab'],['流 量','流量'],['foo','Foo'],['cat','car'],
    ['foo\u00a0','foo'],['\u200bx','x'],['let n = 1','let n = 2'],['x\u2028','x']]) {
    assert.deepEqual(check(a,b),['change']);
  }
});
test('repeated and shifted lines preserve exact anchors and unpaired items', () => {
  assert.deepEqual(check('red\nblue\nblue','green\nred \nblue\nblue'),['add','space','same','same']);
  assert.deepEqual(check('alpha\nbeta','alpha\n'),['same','remove']);
  assert.deepEqual(check('','q'),['add']);
  assert.deepEqual(check('a\nb\n','a\n\nb\n'),['same','add','same']);
  assert.deepEqual(check('a\nb\n','b\na\n').sort(),['add','remove','same']);
});
test('no pairing across context, files or separate hunks', () => {
  const d = parse('@@ -2,2 +1,2 @@\n-x \n a\n+x\n@@ -7 +8,0 @@\n-abc\n--- a/x\n+++ b/x\n@@ -1,0 +1 @@\n+abc ');
  assert.deepEqual(types(d,'all'),['remove','same','add','remove','add']);
  assert.equal(d.length,3);
});
test('final newline changes stay visible', () => {
  assert.deepEqual(check('q\n','q'),['change']);
  assert.deepEqual(types(parse('@@ -1 +1 @@\n-q \n+q\n\\ No newline at end of file')),['change']);
  assert.deepEqual(types(parse('@@ -1 +1 @@\n-q \n\\ No newline at end of file\n+q\n\\ No newline at end of file')),['space']);
});
test('line resembling a file header remains content', () => {
  assert.deepEqual(types(parse('@@ -1 +1 @@\n--- a \n+++ a')), ['change']);
});
test('invalid and partial patches fail closed', () => {
  for (const p of ['hello\n-world\n+hello','@@ -2,3 +1 @@\n-a\n+b',patch+'+overflow',
    '@@ -1 +1 @@\n-a\n+b\nignored','@@ -1 +1 @@\n \0', 'Binary files a and b differ',patch+'diff --git a/z b/z\n',
    '@@ -1,2 +1,2 @@\n-a\n\\ No newline at end of file\n+b\n x']) {
    assert.throws(()=>parse(p));
  }
  assert.throws(()=>compare('',''));
  assert.throws(()=>compare('a'.repeat(300000),'b'));
  assert.throws(()=>review(parse(patch),'random'));
});
test('text report round-trips heterogeneous edits without changing either side', () => {
  let seed = 38;
  const gen = () => {seed = (seed * 16807) % 2147483647;return seed};
  const make = () => Array.from({length:1+gen()%24},()=>['q','x ',' x','abc','x','a b','ab','😀','\t'][gen()%9]).join('\n');
  for (let i=0;i<160;i++) {
    const a=make(), b=make();
    const rows=review(compare(a,b),'all').groups[0].rows;
    for (const [side,s] of [['before',a],['after',b]]) {
      assert.equal(rows.map(r=>r[side]).filter(Boolean).map(l=>l.text+(l.noLF?'':'\n')).join(''),s);
    }
    for (const r of rows.filter(r=>r.kind==='space')) {
      assert.equal(r.before.text.replace(/[ \t]/g,''),r.after.text.replace(/[ \t]/g,''));
      assert.equal(r.before.noLF,r.after.noLF);
    }
  }
});
test('MV3 package is bounded to two explicit permissions and four icons',()=>{
  const manifest = require('../extension/manifest.json');
  assert.deepEqual(manifest.permissions.sort(),['activeTab','scripting']);
  assert.equal(manifest.manifest_version,3);
  for(const key of ['host_permissions','content_scripts','background','optional_permissions','commands']) assert.ok(!(key in manifest));
  for(const size of [16,32,48,128]){
    const png=fs.readFileSync(path.join(__dirname,'../extension',manifest.icons[size]));
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[size,size]);
  }
});
