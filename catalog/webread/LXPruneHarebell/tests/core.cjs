const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const core = () => require('../src/core.js');

test('split a personal document, retaining text and order', () => {
  const {parse,lang} = core();
  assert.deepEqual(parse('# 自己的标题\r\n\r\n  Body <x>  \ncontinued\n\n## Last').map(x=>[x.kind,x.text]),
    [['h1','自己的标题'],['p','  Body <x>  \ncontinued'],['h2','Last']]);
  assert.equal(lang('zh-CN'),'zh-CN');
  for (const input of ['ZH','fr',{},null,undefined]) assert.equal(lang(input),'en');
});
test('reject empty, binary, excess bytes or too many sections without truncating',()=>{
  const {parse} = core();
  for(const [text,error] of [['  ','empty'],['a\0b','binary'],['一'.repeat(350000),'large'],['a\n\n'.repeat(501),'many']])
    assert.throws(()=>parse(text),new RegExp(error));
});
test('out-of-order restoration preserves visible sequence',()=>{
  const state=core().selection(5);
  state.toggle(3); state.toggle(1); state.toggle(3);
  assert.deepEqual(state.kept(),[0,2,3,4]);
  state.toggle(0);state.undo();
  assert.deepEqual(state.kept(),[0,2,3,4]);
  state.clear();
  assert.deepEqual(state.kept(),[0,1,2,3,4]);
});
test('manifest has only action-scoped permissions and packaged icons',()=>{
  const manifest=require('../extension/manifest.json');
  assert.equal(manifest.manifest_version,3);
  assert.deepEqual(manifest.permissions.sort(),['activeTab','scripting','storage']);
  for(const key of ['host_permissions','optional_permissions','content_scripts','web_accessible_resources','externally_connectable']) assert.ok(!(key in manifest));
  for(const [size,name] of Object.entries(manifest.icons)){
    const data=fs.readFileSync(path.join(root,'extension',name));
    assert.equal(data.readUInt32BE(16),+size);
    assert.equal(data.readUInt32BE(20),+size);
  }
  assert.ok(fs.readFileSync(path.join(root,'LICENSE')).equals(fs.readFileSync(path.join(root,'extension/LICENSE'))));
});
test('generated page is self-contained with no network access',()=>{
  const html=fs.readFileSync(path.join(root,'LXPruneHarebell.html'),'utf8');
  assert.match(html,/default-src 'none'/);
  assert.doesNotMatch(html,/<script[^>]+src=|<link[^>]+https?:|eval\(|new Function\(/i);
});
