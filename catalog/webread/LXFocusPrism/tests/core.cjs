const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '../extension');
const core = () => require(path.join(root,'core.js'));
test('manual MV3 action only, no site or persistent content grants', () => {
  assert.ok(fs.existsSync(path.join(root, 'manifest.json')), 'need a real extension');
  const m = require(path.join(root,'manifest.json'));
  assert.equal(m.manifest_version,3);
  assert.deepEqual(m.permissions.sort(),['activeTab','scripting']);
  assert.equal(m.commands._execute_action.suggested_key.default,'Alt+Shift+L');
  for (const key of ['content_scripts','host_permissions','optional_permissions','web_accessible_resources']) assert.ok(!(key in m));
  for (const file of Object.values(m.icons)) assert.ok(fs.statSync(path.join(root,file)).size>80);
});
test('plain text with optional heading, list and code markers',()=>{
  assert.ok(fs.existsSync(path.join(root,'core.js')), 'need text parser');
  const parsed = core().parse('# Title\r\n## Steps\n- One\n2. Two\n```\n  if (a < b)\n    go()\n```');
  assert.deepEqual(parsed.map(b=>b.kind),['h1','h2','li','li','pre']);
  assert.deepEqual(parsed.slice(2,4).map(b=>b.list),['ul','ol']);
  assert.equal(parsed.at(-1).text,'  if (a < b)\n    go()');
});
test('empty, binary and oversized text fail explicitly',()=>{
  const {parse}=core();
  for(const input of ['  ','a\0b','a'.repeat(1000001)]) assert.throws(()=>parse(input),/^Error: (emptyText|invalid|tooLong)$/);
});
test('literal text is data, not markup',()=>{
  const text='<a href="example">reader</a> <script>noop()</script> 中文';
  assert.equal(core().parse(text)[0].text,text);
});
test('language keys match, unsupported preferences fall back',()=>{
  const {messages,language}=core();
  assert.deepEqual(Object.keys(messages.en).sort(), Object.keys(messages['zh-CN']).sort());
  for(const v of [null,'en','de','zh','ja',undefined]) assert.equal(language(v),'en');
  assert.equal(language('zh-CN'),'zh-CN');
});
