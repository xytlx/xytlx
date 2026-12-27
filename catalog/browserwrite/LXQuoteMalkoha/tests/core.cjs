const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const core = fs.existsSync(path.join(__dirname,'../extension/core.js')) ? require('../extension/core.js') : {};
const first = () => core.item('How?\n\nWhen?', 'https://forum.example/t/4#comment-24', 'anchor');
test('multiline blockquotes, blank line and source', () => {
  const a = first();
  a.reply = 'Friday.';
  assert.match(core.output([a],'md'), /^> How\?\n>\n> When\?\n>\n> \[.*https:\/\/forum.example\/t\/4#comment-24.*\n\nFriday\.$/);
  assert.ok(!core.output([a],'txt').includes('>'));
});
test('empty or explicitly flagged replies need attention', () => {
  const a = first();
  assert.ok(core.open(a));
  a.reply = '  '; assert.ok(core.open(a));
  a.reply = 'ok'; assert.ok(!core.open(a));
  a.flag = true; assert.ok(core.open(a));
  assert.match(core.output([a],'txt','zh-CN'),/未答/);
});
test('draft v1 keeps unicode, original, order, flags and provenance', () => {
  const a = first(); a.quote='How?'; a.reply='周五 🌱'; a.flag = true;
  const b = core.item('Next?'); const list=[a,b];
  core.move(list,0,1); assert.equal(list[1],a);
  core.move(list,1,1); assert.equal(list[1],a);
  const json=core.output(list,'json');
  assert.deepEqual(core.read(json),[b,a]); assert.equal(a.original,'How?\n\nWhen?');
  assert.equal(core.output(list,'json','zh-CN'),json);
});
test('unsafe source URLs, credentials and control characters rejected', () => {
  for(const url of ['javascript:void(1)','data:text/html,text','//a','file:///test','https://a:b@x.test/','https://x.test/\nunsafe','http://x.example/ a']){
    assert.throws(()=>core.item('question',url));
  }
});
test('import is bounded and rejects invalid kinds, types and versions', () => {
  const a=first();
  for(const data of [null,{}, {version:2,items:[a]}, ...[[null],[{...a,flag:0}],[{...a,kind:'script'}],[{...a,source:'javascript:1'}],[{...a,quote:' '}],[{...a,reply:'x'.repeat(8001)}],Array(51).fill(a)].map(items=>({version:1,items}))]){
    assert.throws(()=>core.read(JSON.stringify(data)));
  }
  assert.throws(()=>core.item(' '.repeat(4000)));
  assert.throws(()=>core.item('a'.repeat(4001)));
});
test('quoted Markdown cannot embed images or raw tags', () => {
  const a=core.item('![x](https://img.example/1)\n<img> **test**');
  const md=core.output([a],'md');
  assert.ok(!md.includes('![x]')); assert.ok(!md.includes('<img>'));
  assert.equal(core.read(core.output([a],'json'))[0].quote,a.quote);
});
test('language preference has an English fallback', () => {
  for(const val of ['zh','auto',null,'zh-TW',{}]) assert.equal(core.language(val),'en');
  assert.equal(core.language('zh-CN'),'zh-CN');
});
test('no fabricated source on manual input, page level explicitly labeled', () => {
  assert.equal(core.item('Q').source,'');
  assert.match(core.output([core.item('Q','https://thread.example/','page')],'txt'),/Page/);
});
test('same path and anchor belong together, other origins or paths do not', () => {
  assert.ok(core.same(first().source,'https://forum.example/t/4#comment-29'));
  assert.ok(!core.same(first().source,'https://forum.example/t/5'));
  assert.ok(!core.same(first().source,'https://else.example/t/4'));
});
