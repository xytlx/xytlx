'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Recorder, preview, language, choose, wholeLines } = require('../src/engine');

function record(line, changes) {
  const rec = new Recorder(line);
  for (const [start, end, text] of changes) rec.edit(start, end, text);
  return rec.finish();
}

function example() {
  // Remove prefix, change both separators, cut the second field with its tab, paste first.
  return record('LOG:oak|ash|elm', [
    [0, 4, ''], [3, 4, '\t'], [7, 8, '\t'], [4, 8, ''], [0, 0, 'ash\t']
  ]);
}

test('field moves replay the target, even with repeated sample text and other indentation', () => {
  const plan = example();
  assert.equal(plan.length, 4);
  const src = ' \tLOG:🐳|中文|2';
  assert.equal(preview(plan, src, 1).after, ' \t🐳|中文|2');
  assert.equal(preview(plan, src, 3).after, ' \t🐳\t中文\t2');
  assert.equal(preview(plan, src).after, ' \t中文\t🐳\t2');
  const repeat = record('x|x|x', [[2, 4, ''], [0, 0, 'x|']]);
  assert.equal(preview(repeat, 'a|b|c').after, 'b|a|c');
});

test('skip reasons keep the complete original even when a later step fails', () => {
  const plan = example();
  for (const [input, reason] of [['', 'empty'], [' \t', 'empty'], ['LOG:a|b', 'fields'],
    ['LOG:a||c', 'missing'], ['LOG:a,b,c', 'separator'], ['a|b|c', 'mismatch'],
    ['LOG:a|b|c|d', 'fields']]) {
    const row = preview(plan, input);
    assert.equal(row.reason, reason);
    assert.equal(row.after, input);
    assert.ok(row.at >= 1);
  }
  const p = record('LOG:red|x', [[0,4,''], [0,3,'blue']]);
  assert.deepEqual(preview(p, 'LOG:green|x'), {after:'LOG:green|x', reason:'mismatch', at:2});
});

test('compose Chinese text and coalesce adjacent typing without cutting a surrogate pair', () => {
  const p = record('🐳', [[2,2,'z'], [3,3,'h'], [2,4,'中'], [3,3,'文']]);
  assert.equal(p.length, 1);
  assert.equal(preview(p,'abc').after, 'abc中文');
  assert.throws(() => record('🐳', [[1,1,'!']]), /unsafe/);
  assert.throws(() => record('a', [[0,0,'x\n']]), /unsafe/);
});

test('backspace, repeated interior anchors and ambiguous insertions', () => {
  const p = record('pre:z', [[3,4,''],[2,3,''],[1,2,''],[0,1,'']]);
  assert.equal(preview(p,'  pre:sample').after,'  sample');
  assert.throws(() => record('aaab', [[1,1,'?']]), /unsafe/);
  assert.throws(() => record('ababa', [[1,2,'!']]), /unsafe/);
  assert.throws(() => record('abc', []), /noSteps/);
});

test('single field edits use structure, not the absolute column number', () => {
  const p = record('a|B|C', [[2,3,'two']]);
  assert.equal(preview(p,'other|B|B').after,'other|two|B');
  assert.equal(preview(p,'a|BB|C').reason,'mismatch');
  assert.equal(preview(p,'a|two|C').reason,'mismatch');
});

test('10,000 independent outputs match a separate formatting oracle', () => {
  const p = example();
  for (let n = 1; n <= 10000; n++) {
    const input = n % 10 ? 'LOG:' + n + '|火星|🌊' : 'LOG:' + n;
    const out = preview(p, input);
    assert.equal(out.after, n % 10 ? '火星\t' + n + '\t🌊' : input);
    assert.equal(!!out.reason, n % 10 === 0);
  }
});

test('whole-line bounds include a partial selection only when it ends at EOL', () => {
  const length = () => 8;
  const bounds = (a,b,c,d) => wholeLines({start:{line:a,character:b},end:{line:c,character:d}},length);
  assert.deepEqual(bounds(0,0,1,0),[0,0]);
  assert.deepEqual(bounds(1,0,4,8),[1,4]);
  assert.throws(() => bounds(1,1,4,8),/whole/);
  assert.throws(() => bounds(1,0,4,7),/whole/);
});

test('only explicit valid local preference survives, session fallback on storage failure', async () => {
  assert.equal(language({get:()=> 'zh-CN'}),'zh-CN');
  for (const raw of [undefined,null,'zh','fr',true]) assert.equal(language({get:()=> raw}),'en');
  const unavailable = { get(){throw Error()}, update(){throw Error()} };
  assert.equal(language(unavailable),'en');
  assert.deepEqual(await choose(unavailable,'zh-CN'),{lang:'zh-CN', saved:false});
  assert.deepEqual(await choose({update:async()=>{}},'en'),{lang:'en',saved:true});
});
