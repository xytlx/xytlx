'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
function compile(...args) {
  assert.ok(fs.existsSync(require('node:path').join(__dirname, '../adapter/core.cjs')), 'Markdown compiler is required');
  return require('../adapter/core.cjs').compile(...args);
}
test('number in definition order, resolve forward mentions and keep the same target after reordering', () => {
  const head = 'See [@fig:b], [@tbl:a], [@sec:a] and [@fig:b].\r\n## Water {#sec:a}\r\n';
  const a = '![Ice](a.png) {#fig:a}\r\n', b = 'Flow {#fig:b}\r\n';
  const end = 'Levels {#tbl:a}\r\n\r\n| A |\r\n|---|\r\n| 1 |';
  const r = compile(head+a+b+end);
  assert.deepEqual(r.issues, []);
  assert.equal(r.markdown, 'See [Figure 2](#fig-b), [Table 1](#tbl-a), [Section 1](#sec-a) and [Figure 2](#fig-b).\r\n## <a id="sec-a"></a>1. Water\r\n<a id="fig-a"></a>**Figure 1.** ![Ice](a.png)\r\n<a id="fig-b"></a>**Figure 2.** Flow\r\n<a id="tbl-a"></a>**Table 1.** Levels\r\n\r\n| A |\r\n|---|\r\n| 1 |');
  assert.equal(r.index.definitions[2].uses, 2);
  assert.equal(r.index.references[0].targetLine,4);
  assert.ok(compile(head+b+a+end).markdown.startsWith('See [Figure 1](#fig-b)'));
  assert.equal(compile(r.markdown).markdown, r.markdown);
});
test('ambiguity, missing keys and malformed markers stay editable with exact ranges', () => {
  const doc = 'A {#fig:x}\nB {#fig:x}\n🍃 [@fig:x], [@tbl:y]\nText {#fig:bad key}\n[@sec:]\nNo heading {#sec:w}';
  const r = compile(doc);
  assert.equal(r.markdown,doc);
  assert.deepEqual(r.issues.map(i=>i.code), ['duplicate','duplicate','ambiguous','missing','invalid','invalid','heading']);
  assert.deepEqual(r.issues.map(i=>doc.slice(i.start,i.end)),['{#fig:x}','{#fig:x}','[@fig:x]','[@tbl:y]','{#fig:bad key}','[@sec:]','{#sec:w}']);
  assert.equal(r.issues[2].column,4);
  assert.equal(r.issues[2].line,3);
});
test('preserve literal code, addresses, comments, escaped markers and handwritten links', () => {
  const keep = [
    '~~~md','F {#fig:x}','[@fig:x]','~~~~',
    '```js','[@fig:x]','```','    [@fig:x]','\t[@fig:x]',
    '`[@fig:x]` and `` ` [@fig:x] ``','`start','[@fig:x] end`',
    '\\[@fig:x] \\{#fig:x}', '<!-- [@fig:x] -->',
    '[@fig:x](https://example.org/a(b)[@fig:x]) [@fig:x][key]',
    '[key]: https://example.org/[@fig:x]', '![[@fig:x]](file.png)',
    '[note [@fig:x]](#here)', 'https://example.org/a/[@fig:x]','<https://example.org/[@fig:x]>',
    '<a href="x">[@fig:x]</a>', '<code>[@fig:x]</code>', '[@smith2020] {#part}'
  ].join('\n');
  const r=compile(keep+'\nMap {#fig:x}\n[@fig:x]');
  assert.deepEqual(r.issues,[]);
  assert.equal(r.index.references.length,1);
  assert.ok(r.markdown.startsWith(keep+'\n'));
  assert.ok(r.markdown.endsWith('[Figure 1](#fig-x)'));
});
test('manual anchor conflicts and extra definitions never create duplicate destinations',()=>{
  const doc='<span id="fig-x">old</span>\nMap {#fig:x}\n[@fig:x]\nPair {#tbl:y} {#tbl:z}';
  const r=compile(doc);
  assert.equal(r.markdown,doc);
  assert.ok(r.issues.some(i=>i.code==='collision'));
  assert.equal(r.index.definitions.length,0);
});
test('localized generated labels, compact Chinese punctuation, stable ASCII and Unicode keys',()=>{
  const doc='## 记录 {#sec:记录}\n色带 {#fig:谱-1}\n见[@fig:谱-1]和[@sec:记录]。';
  const r=compile(doc,'zh-CN');
  assert.ok(r.markdown.endsWith('见[图 1](#fig-谱-1)和[第 1 节](#sec-记录)。'));
  assert.equal(r.index.definitions[0].title,'记录');
  assert.equal(r.index.references[1].line,3);
});
test('empty and unrelated documents pass through; oversized or unsafe requests fail explicitly',()=>{
  for(const s of ['','other\r\n\r\n','\uFEFFno markers','a'.repeat(500000)]) assert.equal(compile(s).markdown,s);
  for(const s of ['a'.repeat(500001),'[@fig:a]'.repeat(5001), 'x\0y',42]) assert.throws(()=>compile(s));
  assert.throws(()=>compile('text','fr'));
});
test('unclosed fences and quoted fences do not leak into the index',()=>{
  const doc='> ```md\n> [@fig:x]\n> ```\n~~~\n[@tbl:x]\n';
  assert.equal(compile(doc).index.references.length,0);
});
test('a manual link definition reserves its matching shortcut even when it comes last',()=>{
  const keep='[Manual][@fig:x] and [@fig:x]\n[@fig:x]: ./map.jpg';
  const r=compile(keep+'\nStation {#fig:x}\nPlot {#fig:y}\n[@fig:y]');
  assert.ok(r.markdown.startsWith(keep));
  assert.equal(r.index.references.length,1);
  assert.ok(r.markdown.endsWith('[Figure 2](#fig-y)'));
});
test('honor Markdown fragment ids alongside HTML ids and ignore lookalikes in code',()=>{
  const doc='## Original {#fig-x}\nMap {#fig:x}\nSee [@fig:x].';
  assert.equal(compile(doc).markdown,doc);
  const keep='`{#fig-x}`\n```\n[@fig:x]: manual\n```\n';
  assert.ok(compile(keep+'Image {#fig:x}\n[@fig:x]').markdown.endsWith('[Figure 1](#fig-x)'));
});
test('preserve multiline link destinations and inline links in Markdown quotations',()=>{
  const keep='[Map](\n  folder/[@fig:x].png\n)\n>     [@fig:x]\n> \t[@fig:x]';
  const r=compile(keep+'\nMap {#fig:x}\n[@fig:x]');
  assert.ok(r.markdown.startsWith(keep));
  assert.equal(r.index.references.length,1);
});
test('table and section counters also follow source order in a long manuscript',()=>{
  const part=i=>'## Site '+i+' {#sec:k'+i+'}\nData {#tbl:k'+i+'}\n';
  const doc='[@sec:k0] [@tbl:k0]\n'+Array.from({length:1200},(_,i)=>part(1199-i)).join('');
  const r=compile(doc);
  assert.ok(r.markdown.startsWith('[Section 1200](#sec-k0) [Table 1200](#tbl-k0)'));
  assert.equal(r.index.references[1].targetLine,2401);
  assert.equal(r.index.definitions.length,2400);
});
