'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const script = path.resolve(__dirname, '../extension/core.js');
const api = fs.existsSync(script) ? require(script) : {};
test('case and script / region specificity', () => {
  const p = api.classify?.(['ZH-hAnt-tw','zh-Hant-TW']);
  assert.deepEqual(p?.tags, ['zh-Hant-TW']);
  const f = {...api.defaults(), value:'zh'};
  assert.ok(api.keep(p,f));
  assert.ok(!api.keep(p,{...f,mode:'exact',value:'zh-Hans-CN'}));
  assert.ok(api.keep(p,{...f,mode:'exact',value:'zh-Hant-TW'}));
  assert.equal(api.tag('es-419'), 'es-419');
  assert.equal(api.tag('de-DE-u-co-phonebk'), 'de-DE-u-co-phonebk');
  assert.equal(api.tag('x-notes'), 'x-notes');
  assert.equal(api.tag('i-klingon'), 'i-klingon');
});
test('missing, invalid, mixed, unspecified and partial language', () => {
  for (const value of ['',null,'en_US','und','zxx','en-u','en-u-nu-u-foo','de-1901-1901']) {
    assert.equal(api.classify?.([value])?.kind,'unknown');
  }
  for (const tags of [['mul'],['zh-Hans','zh-Hant'],['de',''],['en','fr']]) {
    const post = api.classify(tags);
    assert.equal(post.kind,'mixed');
    assert.ok(api.keep(post,{...api.defaults(),value:'ja'}));
    assert.ok(!api.keep(post,{...api.defaults(),mixed:false}));
  }
  assert.equal(api.classify(['en','EN']).kind,'single');
});
test('nearest declaration stops at the post, including empty overrides', () => {
  const n = (lang,parentElement) => ({parentElement,hasAttribute:()=>lang!==null,getAttribute:()=>lang});
  const outer = n('fr'), root = n(null, outer), inside=n('pt-br',root);
  assert.equal(api.nearest?.(root,root)?.lang,null);
  assert.equal(api.nearest(n(null,inside),root).lang,'pt-br');
  assert.equal(api.nearest(n('',inside),root).lang,'');
});
test('counts are disjoint and restoring defaults includes all', () => {
  const items = [['en-US'],['EN-gb'],['ja'],['fr','de'],['']].map(t=>api.classify?.(t));
  assert.deepEqual(api.count?.(items,'base')?.rows,[['en',2],['ja',1]]);
  assert.equal(api.count(items,'exact').rows.length,3);
  assert.equal(items.filter(p=>api.keep(p,api.defaults())).length,5);
  assert.equal(items.filter(p=>api.keep(p,{...api.defaults(),value:'ja',mixed:false,unknown:false})).length,1);
});
test('local tables, exact text preservation, malformed data and draft round trip', () => {
  assert.equal(typeof api.table,'function');
  const p = api.table('lang,text\r\nEN-gb,"a, ""note""\nend"\r\n,未标注');
  assert.equal(p[0].text,'a, "note"\nend');
  assert.equal(p[1].kind,'unknown');
  assert.equal(api.table('text\tlang\nbonjour\tfr')[0].tags[0],'fr');
  const saved = api.draft(p);
  assert.equal(JSON.parse(saved)[0].lang,'EN-gb');
  assert.deepEqual(api.table(saved).map(r=>r.text),p.map(r=>r.text));
  for(const src of ['lang,text\nen,"abc','[]','[{}]','lang,text\na,b,c','{"x":0}','[{"text":"x","lang":5}]']) {
    assert.throws(()=>api.table(src));
  }
});
