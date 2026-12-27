'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const file = require('node:path').resolve(__dirname, '../extension/core.js');
test('standalone distribution and extension carry the MIT notice',()=>{
  const read=f=>fs.readFileSync(require('node:path').join(__dirname,'..',f),'utf8');
  assert.equal(read('extension/LICENSE'),read('LICENSE'));
  assert.ok(read('LXColorChanter.html').includes(read('LICENSE')));
});
const api = fs.existsSync(file) ? require(file) : {};
for (const [lang, code, types] of [
  ['js', 'const i = "n//"; // a\nlet x = 0xff; /* one\ntwo */', ['const','0xff','"n//"','/* one\ntwo */']],
  ['py', 'def f():\n\treturn """#\n🌕""" + 1.2e-4 # end', ['def','1.2e-4','"""#\n🌕"""','# end']],
  ['sql', "select 42, 'it''s --' from sky -- hi", ['select','42',"'it''s --'",'-- hi']]
]) test(lang+' highlights four classes without losing literal text', () => {
  assert.equal(typeof api.lex, 'function');
  assert.equal(api.detect(code), lang);
  const tokens = api.lex(code, lang);
  assert.equal(tokens.map(t => t[1]).join(''), code);
  ['keyword','number','string','comment'].forEach((type,i) =>
    assert.ok(tokens.some(t => t[0] === type && t[1] === types[i]),type));
});
test('multiple fence styles, inner fences and literal whitespace', () => {
  assert.ok(api.extract);
  const blocks=api.extract('in\n````python\n # x\n\n```\n````\nmore\n~~~SQL  \nSELECT 1;\n~~~');
  assert.deepEqual(blocks.map(b=>[b.text,b.lang]),[[' # x\n\n```','py'],['SELECT 1;','sql']]);
  assert.equal(api.extract('\tlet x\n\n')[0].text,'\tlet x\n\n');
  assert.equal(api.extract('some prose',true).length,0);
  assert.throws(()=>api.extract('```\nabc'), /fence/);
  assert.deepEqual(api.extract(' \t'),[]);
});
test('manual choice overrides hint including plain text', () => {
  assert.ok(api.language);
  const [b]=api.extract('```js\nSELECT 9\n```');
  assert.equal(api.language(b),'js');
  b.choice='plain';
  assert.equal(api.language(b),'plain');
  assert.deepEqual(api.lex(b.text,'plain'),[['',b.text]]);
});
test('limits avoid partial exports and binary decoding', () => {
  assert.ok(api.extract);
  for(const s of ['a'.repeat(120001),'a\0b','x\n'.repeat(4001),'```js\nx\n```\n'.repeat(41)])
    assert.throws(()=>api.extract(s), /limit|binary/);
});
test('token concatenation is lossless even with invalid syntax',()=>{
  assert.ok(api.lex);
  for(const lang of ['py','js','sql','plain'])
    for(const code of ["'\\","\n\r\n", '<<&>/</script>','α_1 * 3.5 + 4e+8', 'x /*broken\n', '/\\"'.repeat(4000)])
      assert.equal(api.lex(code,lang).map(t=>t[1]).join(''),code);
});
