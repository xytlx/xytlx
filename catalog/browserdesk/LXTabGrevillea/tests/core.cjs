const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const modulePath = __dirname + '/../extension/core.js';
const api = fs.existsSync(modulePath) ? require(modulePath) : {};
const find = api.find || (() => []);
const samples = [
  {id: 'a', text: '🧭 Tide. tide pool. [A]'},
  {id: 'b', text: '两次潮汐\nTIDE 潮汐'},
  {id: 'c', text: 'Tide', excluded: true}
];
test('literal offsets across included pages, preserved case and order', () => {
  assert.deepEqual(find(samples, ' Tide ').map(h => [h.page.id,h.start,h.end]), [['a',3,7],['a',9,13],['b',5,9]]);
  assert.equal(find(samples, 'Tide', true).length, 1);
  assert.equal(find(samples, '[A]').length, 1);
  assert.equal(find(samples, '潮汐').length, 2);
  assert.equal(find(samples, '  ').length, 0);
  assert.equal(find(samples, '.*').length, 0);
});
test('literal Unicode, end bounds, newlines, no overlapping matches', () => {
  const page={id:'one',text:'İ abcabc\n🌊🌊🌊'};
  const [h] = find([page],'ABC');
  assert.equal(h?.start,2);
  assert.equal(find([page],'🌊🌊').length,1);
  assert.equal(find([page],'abc\n🌊').length,1);
  assert.equal(find([page],'a'.repeat(257)).length,0);
});
test('limit is per page, with accurate overflow notice', () => {
  const a = find([{text:'x'.repeat(301)},{text:'x'}],'x');
  assert.equal(a.length,301);
  assert.equal(a.limited,true);
  assert.equal(find([{text:'x'.repeat(300)}],'x').limited,false);
});
test('wrap both directions and handle empty', () => {
  assert.equal(api.step?.(0,-1,3),2);
  assert.equal(api.step?.(2,1,3),0);
  assert.equal(api.step?.(0,1,0),-1);
});
test('short excerpts respect paragraph boundaries',()=>{
  const source={text:'Previous paragraph.\nOne blue beacon.\nNext paragraph.'};
  const match=find([source],'beacon')[0];
  assert.equal(api.excerpt(match).join(''),'One blue beacon.');
});
test('release uses temporary access without site grants or automatic readers', () => {
  const path = __dirname + '/../extension/manifest.json';
  const m = fs.existsSync(path) ? JSON.parse(fs.readFileSync(path)) : {};
  assert.equal(m.manifest_version,3);
  assert.deepEqual(m.permissions.sort(),['activeTab','scripting','storage']);
  for (const k of ['host_permissions','optional_host_permissions','content_scripts','externally_connectable']) assert.equal(m[k],undefined);
});
