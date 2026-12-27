const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const api = () => {
  assert.ok(fs.existsSync(path.join(root,'studio/core.js')), 'Missing direction model');
  return require('../studio/core.js');
};
test('manifest asks only for an action and temporary execution', () => {
  const file = path.join(root,'extension/manifest.json');
  assert.ok(fs.existsSync(file),'Missing MV3 action');
  const m = JSON.parse(fs.readFileSync(file));
  assert.equal(m.manifest_version,3);
  assert.deepEqual(m.permissions.sort(),['activeTab','scripting']);
  for (const k of ['background','host_permissions','content_scripts','commands','optional_permissions','web_accessible_resources','content_security_policy']) assert.ok(!(k in m));
  for (const s of [16,32,48,128]) {
    const b = fs.readFileSync(path.join(root,'extension',m.icons[s]));
    assert.equal(b.readUInt32BE(16),s);
    assert.equal(b.readUInt32BE(20),s);
  }
});
test('all standalone distributions carry the same license',()=>{
  const license=fs.readFileSync(path.join(root,'LICENSE'),'utf8');
  assert.equal(fs.readFileSync(path.join(root,'extension/LICENSE'),'utf8'),license);
  assert.ok(fs.readFileSync(path.join(root,'LXScriptKalmia.html'),'utf8').includes(license.trim()));
});
test('offline document pins its own script and style',()=>{
  const html=fs.readFileSync(path.join(root,'LXScriptKalmia.html'),'utf8');
  assert.ok(!html.includes("unsafe-inline"));
  for(const tag of ['style','script']){
    const body=html.split('<'+tag+'>')[1].split('</'+tag+'>')[0];
    const hash=require('node:crypto').createHash('sha256').update(body).digest('base64');
    assert.ok(html.includes("'sha256-"+hash+"'"));
  }
});
test('preserve empty lines, punctuation and literal markup', () => {
  const {markup} = api();
  assert.equal(markup(['<a & "b">\'','', 'שלום + 山'],['ltr','rtl','auto']),
    '<p dir="ltr">&lt;a &amp; &quot;b&quot;&gt;&#39;</p>\n<p dir="rtl"></p>\n<p dir="auto">שלום + 山</p>');
  assert.throws(()=>markup(['hi'],['onload=1']));
});
test('recognize each Unicode Bidi_Control, with one-based code point columns', () => {
  const {scan} = api();
  assert.deepEqual(scan(['🌿\u200e','ab\u202eX']),[{line:1,col:2,code:'U+200E'},{line:2,col:3,code:'U+202E'}]);
  assert.equal(scan(['\u061c\u200e\u200f\u202a\u202b\u202c\u202d\u202e\u2066\u2067\u2068\u2069']).length,12);
  assert.deepEqual(scan(['2026 العربية + עברית']),[]);
});
test('keep unchanged edges after insertion and preserve overrides on single-line edits', () => {
  const {reconcile} = api();
  assert.deepEqual(reconcile(['one','two'],['rtl','ltr'],['one','new','two']),['rtl','auto','ltr']);
  assert.deepEqual(reconcile(['a','b'],['rtl','ltr'],['c','b']),['rtl','ltr']);
});
test('guard both size limits and empty document',()=>{
  const {problem} = api();
  assert.equal(problem(''),'empty');
  assert.equal(problem('a'.repeat(50000)),null);
  assert.equal(problem('a'.repeat(50001)),'large');
  assert.equal(problem('a\n'.repeat(500)),'large');
});
test('language keys agree and fall back to English',()=>{
  for(const file of ['../studio/messages.js','../extension/messages.js']){
    assert.ok(fs.existsSync(path.join(__dirname,file)),'Missing bilingual copy');
    const copy=require(file);
    assert.deepEqual(Object.keys(copy),['en','zh-CN']);
    assert.deepEqual(Object.keys(copy.en).sort(),Object.keys(copy['zh-CN']).sort());
    assert.ok(Object.values(copy.en).every(Boolean)&&Object.values(copy['zh-CN']).every(Boolean));
  }
});
