const test = require('node:test');
const assert = require('node:assert/strict');
const {parse, format, strip, tag, content} = require('../extension/core.js');
test('fences preserve indent, empty lines, body fences and order', () => {
  const answer = parse('Intro\r\n  ~~~js example\r\n    a\r\n\r\n  ```\r\n  ~~~\r\nnext\r\n```C++\r\n\tb\r\n```');
  assert.deepEqual(answer.blocks.map(b=>[b.language,b.start,b.raw]), [['js',3,'  a\n\n```'],['C++',9,'\tb']]);
  assert.equal(format(answer.blocks,new Set([1,0]),'md',false),'````js\n  a\n\n```\n````\n\n```C++\n\tb\n```');
  assert.equal(format(answer.blocks,new Set([1]),'txt',false),'\tb');
});
test('literal mode, malformed ending and empty input', () => {
  assert.equal(parse(' \t\r\n').blocks.length,0);
  const input='```js\n  z\n\n';
  assert.equal(parse(input,'literal').blocks[0].raw,input);
  assert.equal(parse(input).open,true);
  assert.equal(parse(input).blocks[0].raw,'  z\n\n');
  assert.deepEqual(parse('```\n \n```').blocks,[]);
  assert.equal(parse('````md\n```\n````').blocks[0].raw,'```');
  assert.equal(parse('```\nhi\n\n```').blocks[0].raw,'hi\n');
  assert.equal(parse('  hi\n\n\t<x>').blocks[0].raw,'  hi\n\n\t<x>');
});
test('remove consecutive gutters only on request, retain indentation', () => {
  const raw=' 9 | one\n10 |   two\n\n11 | end';
  assert.equal(strip(raw),'one\n  two\n\nend');
  assert.equal(strip('1  a\n2    b'),' a\n   b');
  for(const v of ['123','1 x\n3 y','2\n3','0.36\n1.25','1st\n2nd']) assert.equal(strip(v),v);
  assert.equal(content({raw},false),raw);
  assert.equal(content({raw,clean:'example'},true),'example');
});
test('unsafe info is not injected, body is always plain data', () => {
  assert.equal(tag('javascript\n```'),'');
  assert.equal(tag('{.python}'),'python');
  assert.equal(format([{raw:'<b>````</b>',language:'js\nhtml'}],new Set([0]),'md',false),'`````\n<b>````</b>\n`````');
  assert.equal(format([{raw:'a'}],new Set(),'txt',false),'');
});
test('limits fail closed rather than silently exporting a partial result', () => {
  assert.throws(()=>parse('a'.repeat(1000001)),/limit/);
  assert.throws(()=>parse('~~~\nx\n~~~\n'.repeat(301)),/limit/);
});
