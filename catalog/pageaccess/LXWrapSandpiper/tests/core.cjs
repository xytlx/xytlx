const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ext = path.resolve(__dirname, '../extension');
const api = fs.existsSync(path.join(ext,'rules.js')) ? require('../extension/rules.js') : {};

test('language defaults to English for missing and invalid preferences', () => {
  assert.equal(api.language?.(null), 'en');
  assert.equal(api.language('zh-TW'), 'en');
  assert.equal(api.language('zh-CN'), 'zh-CN');
});
test('settings export contains no input data and keeps units explicit', () => {
  assert.deepEqual(api.layout?.({mode:'word',width:300,tabSize:8,lineHeight:1.4,source:'unused'}), {
    version:1,mode:'word',widthPx:300,tabSize:8,lineHeight:1.4
  });
});
test('layout rejects unexpected CSS, non-numbers and out-of-range settings', () => {
  assert.equal(typeof api.layout,'function');
  const valid = {mode:'anywhere',width:400,tabSize:4,lineHeight:1.6};
  for (const change of [{mode:'normal;display:none'},{width:NaN},{tabSize:0},{lineHeight:6},{width:'300'}])
    assert.throws(()=>api.layout({...valid,...change}), RangeError);
});
test('contains only a toolbar action with temporary access and real icons', () => {
  const file = path.join(ext,'manifest.json');
  assert.ok(fs.existsSync(file),'manifest required');
  const manifest = JSON.parse(fs.readFileSync(file));
  assert.equal(manifest.manifest_version,3);
  assert.deepEqual(manifest.permissions.slice().sort(),['activeTab','scripting']);
  for(const key of ['background','content_scripts','host_permissions','optional_host_permissions','externally_connectable','commands'])
    assert.equal(manifest[key],undefined);
  assert.ok(fs.existsSync(path.join(ext,manifest.action.default_popup)));
  for (const size of [16,32,48,128]) {
    const png = fs.readFileSync(path.join(ext, manifest.icons[size]));
    assert.equal(png.readUInt32BE(16),size);
    assert.equal(png.readUInt32BE(20),size);
  }
});
test('both languages have complete UI labels', () => {
  assert.ok(api.labels);
  assert.deepEqual(Object.keys(api.labels).sort(), ['en','zh-CN']);
  assert.deepEqual(Object.keys(api.labels.en).sort(),Object.keys(api.labels['zh-CN']).sort());
  for(const group of Object.values(api.labels))
    for(const label of Object.values(group)) assert.ok(label.trim());
});
