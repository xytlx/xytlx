'use strict'
const test = require('node:test')
const a = require('node:assert/strict')
const { review, trim } = require('../adapter/core.cjs')
const js = 'javascript'
const inspect = s => review(s, js)
const lines = s => inspect(s).suggestions.map(x => x.line)
const pick = (line, original) => ({ line, original })

test('repetition names a peer, echo identifies a token, density counts a bounded window', () => {
  const code = 'let x;\n// Load items\nloadItems();\n// Fresh data\nx = 1;\n// load  ITEMS.\nloadItems();'
  const [first, middle, last] = inspect(code).suggestions
  a.deepEqual(first.signals, ['repeat','echo'])
  a.equal(first.identifier, 'loadItems')
  a.equal(first.peer, 6)
  a.equal(last.peer, 2)
  a.equal(last.repeatCount, 2)
  a.deepEqual(middle.signals, ['dense'])
  a.deepEqual(middle.density, { first:1, last:7, count:3 })
  a.deepEqual(lines('// Save the order\nsave_order();'), [1])
  a.deepEqual(lines('// Save the order in case of outage\nsaveOrder();'), [])
  a.deepEqual(lines('// do not save order\nsaveOrder();'), [])
  a.deepEqual(lines('// valid words\nsend("validWords");'), [])
  a.deepEqual(lines('// 应用配置\n应用配置();'), [1])
})
test('signals combine without duplicate suggestions and inline comments never qualify', () => {
  const s = '// Save order\nsaveOrder(); // Save order\n// Save order\nsaveOrder();\n// Write audit\nwriteAudit();'
  const r = inspect(s)
  a.deepEqual(r.suggestions[1].signals, ['repeat','echo','dense'])
  a.deepEqual(r.commentLines,[1,3,5])
  a.deepEqual(lines(s),[1,3,5])
})
test('keeps tasks, directives, license paragraphs, documentation and nearby text', () => {
  for (const sacred of ['//! Legal','/// docs','// @ts-ignore','// eslint-disable-next-line',
    '// prettier-ignore','// TODO fix','// FIXME','// SPDX-License-Identifier: MIT','// Copyright 2026',
    '//# sourceMappingURL=a.map','// istanbul ignore next','// biome-ignore lint','// region cache',
    '// HACK','// @param input','// 许可证','// 待办','// Generated file. Do not edit.',
    '// noinspection JSUnusedLocalSymbols','// c8 ignore start','// NOSONAR','// 提醒：原因','// https://example.org']) {
    const s = sacred+'\n// Load items\nloadItems();\n'+sacred+'\n// Load items\nloadItems();'
    a.deepEqual(lines(s),[],sacred)
    a.throws(()=>trim(s,js,[pick(2,'// Load items')]))
  }
  a.deepEqual(lines('/*\n// Save order\nsaveOrder();\n*/\n/** docs */\n// Save order\nsaveOrder();'),[])
})
test('a directive on a previous line cannot silently retarget', () => {
  for (const marker of ['run(); // eslint-disable-next-line','/* istanbul ignore next */','// @ts-expect-error']) {
    a.deepEqual(lines(marker+'\n// Load items\nloadItems();'),[])
  }
})
test('ignores raw templates, nested interpolation, escapes, strings, blocks and regex', () => {
  const s = ['const x = "ok // here";', "const y = 'hi\\", '// Load items\\', "end';",
    'const r = /[/*]/g;', '/*','// Load items','loadItems();','*/','const z = `data',
    '// Load items','loadItems();','${{f:`hey ${x}`}.f}', '// Load items','`;',
    'const avg = n / m;', '  // Load items','  loadItems();'].join('\n')
  a.equal(inspect(s).readOnly,null)
  a.deepEqual(lines(s),[17])
})
test('unknown language and uncertain lexical state are read only', () => {
  const code = '// Load items\nloadItems();\n'
  a.equal(review(code,'unknown').readOnly,'language')
  for (const suffix of ['/*', '`hi', '"fail', "'x", '`${', 'if (x) /[u]/.test(x);', '<!-- hi']) {
    a.equal(inspect(code+suffix).readOnly,'context',suffix)
    a.deepEqual(lines(code+suffix),[])
  }
  a.throws(()=>trim(code,'python',[pick(1,'// Load items')]))
})
test('atomic decisions preserve BOM, CRLF, CR, LF, Unicode endings, spaces and final newline status', () => {
  const s = '\uFEFF// Load items\r\nloadItems();\r\t// Save order  \nsaveOrder();\u2028// Load items\u2029loadItems();'
  const selected = [pick(3,'\t// Save order  '),pick(1,'// Load items')]
  a.deepEqual(trim(s,js,selected),{source:'\uFEFFloadItems();\rsaveOrder();\u2028// Load items\u2029loadItems();',removed:[1,3]})
  a.deepEqual(trim(s,js,[]),{source:s,removed:[]})
  for(const bad of [pick(1,'// changed'),pick(2,'loadItems();'),pick(3,'// Save order'),pick('1','// Load items'),
    pick(0,''),pick(99,'x'),null,{},selected[0],{...selected[1],path:'x'}]) a.throws(()=>trim(s,js,[selected[0],bad]))
  a.equal(inspect('').lineCount,0)
  a.deepEqual(lines('const name = "entry";\n'),[])
})
test('limits fail safely and a new review is independent', () => {
  for(const x of [null,{},'x\0y','\uD800','a'.repeat(4097),'\n'.repeat(5001),('a'.repeat(1000)+'\n').repeat(201)]) a.throws(()=>inspect(x))
  a.deepEqual(lines('// Load items\nloadItems()'),[1])
})
test('one name after an explicit action must agree with the code operation',()=>{
  a.deepEqual(lines('// Initialize counter\nlet counter = 0;'),[1])
  a.deepEqual(lines('// Return the result\nreturn result;'),[1])
  a.deepEqual(lines('// Call render\nrender();'),[1])
  a.deepEqual(lines('// Increment count\ncount++;'),[1])
  a.deepEqual(lines('// Increment count\ncount--;'),[])
  a.deepEqual(lines('// Initialize counter\nreport(counter);'),[])
  a.deepEqual(lines('// Return the result\nif (result) save();'),[])
})
test('an inline marker inside a template cannot expose a false suggestion',()=>{
  const source = ['const message = \x60one \x24{(() => {','// Load items','loadItems();','})()}\x60;',
    '// Load items','loadItems();'].join('\n')
  a.deepEqual(lines(source),[5])
})
test('one bad decision aborts a batch even when all indices exist',()=>{
  const s='// Save order\nsaveOrder();\n// Save order\nsaveOrder();'
  a.throws(()=>trim(s,js,[pick(1,'// Save order'),pick(3,' // Save order')]))
  a.deepEqual(trim(s,js,[pick(3,'// Save order')]),{source:'// Save order\nsaveOrder();\nsaveOrder();',removed:[3]})
})
