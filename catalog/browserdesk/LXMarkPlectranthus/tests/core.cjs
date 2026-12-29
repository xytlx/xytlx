const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../extension/core.js');
test('Netscape direct children, Unicode, entities, empty folders and URL limits', () => {
  const folders = core.parse('<!DOCTYPE NETSCAPE-Bookmark-file-1><DL><p><DT><H3>Work &amp; 研</H3><DL>'+
    '<DT><A HREF="https://a.test/?a=1&amp;b=2" ICON="https://bad.test/">星&#x661f;</A>'+
    '<DT><H3>Sub</H3><DL><DT><A href=http://b.test/x>Sub link</A></DL>'+
    '<A href="javascript:alert(1)">X</A></DL><H3>Empty</H3><DL></DL></DL>');
  assert.deepEqual(folders.map(f=>f.items.length),[0,1,1,0]);
  assert.equal(folders[1].name,'Work & 研');
  assert.equal(folders[1].items[0].title,'星星');
  assert.equal(folders[1].items[0].url,'https://a.test/?a=1&b=2');
  assert.equal(folders[2].name,'Work & 研 / Sub');
  assert.equal(folders[1].skipped,1);
});
test('reject unsupported, empty and oversized input', () => {
  for (const u of ['data:text/plain,x','javascript:alert(1)','file:///x','https://a:b@test.invalid','/path','https://x.test/\n']) {
    assert.equal(core.link({title:'a',url:u},0),null);
  }
  for (const doc of ['<a href="file:///x">X</a>','a'.repeat(8*1024*1024+1),'<dl>'.repeat(80)]) assert.throws(()=>core.parse(doc));
});
test('folder IDs only, never a URL to fetch', () => {
  for(const v of ['42','chrome://bookmarks/?id=42','edge://favorites/?id=42']) assert.equal(core.folderId(v),'42');
  for(const v of ['0','1.2','-2','https://example.org/?id=42','chrome://settings/?id=42','']) assert.equal(core.folderId(v),null);
});
test('disambiguation survives filtering and reordering', () => {
  const a=core.parse('<DL><A href="https://b.test/a">Twin</A><A HREF="https://a.test/b">Twin</A><A HREF="https://z.test/">Alpha</A></DL>')[0].items;
  assert.deepEqual(core.view(a,'title','').map(i=>i.title),['Alpha','Twin','Twin']);
  assert.equal(core.view(a,'host','')[0],a[1]);
  assert.equal(core.view(a,'host','a.TEST')[0].ordinal,2);
  assert.equal(a[0].total,2);
  assert.equal(core.view(a,'manual','')[0].host,'b.test');
});
test('MV3 has just one optional permission and no background access',()=>{
  const m=require('../extension/manifest.json');
  assert.equal(m.manifest_version,3);
  assert.deepEqual(m.optional_permissions,['bookmarks']);
  for (const k of ['permissions','host_permissions','content_scripts','optional_host_permissions']) assert.ok(!m[k]);
  const fs=require('node:fs');
  const src=fs.readFileSync(require.resolve('../extension/app.js'),'utf8');
  assert.deepEqual([...src.matchAll(/chrome\.bookmarks\.(\w+)/g)].map(m=>m[1]),['getChildren']);
});
