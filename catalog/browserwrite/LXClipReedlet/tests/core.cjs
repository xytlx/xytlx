'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const file = path.join(__dirname, '../extension/core.js');
const core = fs.existsSync(file) ? require(file) : {};
const n = (tag,...kids) => ({tag,kids});
const render = (...items) => {
  assert.equal(typeof core.markdown,'function','A converter is required');
  return core.markdown(n('article',...items),'https://press.test/notes/day',true);
};
test('headings, emphasis, paragraphs and quoted passages',()=>{
  assert.equal(render(n('h2','Sand'),n('p','A ',n('strong','new'),' line.'),n('blockquote',n('p','Tide'))),
    '## Sand\n\nA **new** line.\n\n> Tide');
});
test('list nesting and ordered offset',()=>{
  assert.equal(render({...n('ol',n('li','Sea',n('ul',n('li','Mist'))),n('li','Air')),start:3}),
    '3. Sea\n   - Mist\n4. Air');
});
test('fences survive internal runs, literal indentation and markup',()=>{
  assert.equal(render({...n('pre','  foo < bar\n```\nx\n'),lang:'js'}),'\x60\x60\x60\x60js\n  foo < bar\n```\nx\n\x60\x60\x60\x60');
});
test('table pipes and inline code',()=>{
  assert.equal(render(n('table', n('thead',n('tr',n('th','A'),n('th','B'))),n('tr',n('td','a|b'),n('td',n('code','v'))))),
  '| A | B |\n| --- | --- |\n| a\\|b | `v` |');
});
test('relative links resolve while unsafe URLs, userinfo and tracking stay out',()=>{
  assert.equal(render(n('p',{...n('a','Read'),href:'../book?a=1#sec'},' ',{...n('a','Skip'),href:'javascript:alert(0)'})),
    '[Read](https://press.test/book) Skip');
  for(const url of ['data:text/html,x','file:///tmp','https://me:pwd@bad.test','blob:https://host','/article','https://example.test/reset/token']){
    assert.equal(core.url(url),'');
  }
});
test('plain captions, no automatic image or raw HTML',()=>{
  const md=render(n('figure',{...n('img'),alt:'Rocks',src:'https://never.test/x'},n('figcaption','Granite')),n('p','<iframe> ![x](a)'));
  assert.match(md,/Rocks/);assert.match(md,/Granite/);assert.doesNotMatch(md,/!\[|never|<iframe>/);
});
test('optional extras and Windows filenames',()=>{
  assert.equal(render(n('p','Stay'),{...n('p','Skip'),extra:true}),'Stay');
  assert.equal(core.markdown(n('p','Keep'),' ',false),'Keep');
  assert.equal(core.filename('Bay / 12:05'),'Bay - 12-05.md');
  assert.doesNotMatch(core.filename('CON'),/^CON\./i);
});
test('sensitive text, markup and headings are inert',()=>{
  const text=render(n('p','password=ExampleOnly'),n('p','# Not a heading'),n('p','[look](javascript:bad)'));
  assert.doesNotMatch(text,/ExampleOnly|^# |^\[look\]/m);
});
test('whitespace between HTML blocks does not introduce padded lines',()=>{
  assert.equal(render(n('p','a'),'\n  ',n('p','b')),'a\n\nb');
});
test('do not spill bearer values or a token query into Markdown',()=>{
  assert.doesNotMatch(render(n('p','Authorization: Bearer SyntheticValue'),n('p','api_key=FakeExample')),/SyntheticValue|FakeExample/);
});
test('offline file includes its license and self-contained scripts',()=>{
  const html=fs.readFileSync(path.join(__dirname,'../LXClipReedlet.html'),'utf8');
  assert.ok(html.includes('Copyright (c) 2026 xytlx'));
  assert.doesNotMatch(html,/<script\s[^>]*src=/i);
});
test('minimal one-shot extension',()=>{
  const f=path.join(__dirname,'../extension/manifest.json');
  assert.ok(fs.existsSync(f),'Installable manifest required');
  const m=JSON.parse(fs.readFileSync(f));
  assert.equal(m.manifest_version,3);
  assert.deepEqual(m.permissions.sort(),['activeTab','scripting','storage']);
  for(const key of ['content_scripts','host_permissions','commands','externally_connectable'])assert.ok(!m[key]);
  assert.ok(m.action.default_title.includes('LXClipReedlet'));
});
