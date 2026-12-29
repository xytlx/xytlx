'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const lib = path.join(__dirname, '../extension/rules.js');
const reader = path.join(__dirname, '../web/input.js');
const { match, semantic } = fs.existsSync(lib) ? require(lib) : {};
const { parse, excerpt } = fs.existsSync(reader) ? require(reader) : {};

test('labelled fields select just the numeric run', () => {
  assert.equal(typeof match,'function');
  for (const [s,n] of [['245 likes','245'],['Like (1,202)','1,202'],['反应：2.3万','2.3万'],
    ['9 人赞了','9'],['42 个赞','42'],['  点赞 17  ','17'],['3.5K Reactions','3.5K'],
    ['1 like','1'],['赞 0','0'],['Upvotes: 3','3'],['❤️ 12','12'],['获赞 35','35']]) {
    const m=match(s);
    assert.equal(m?.value,n,s);
    assert.equal(s.slice(m.start,m.end),n);
  }
});
test('prose, malformed numbers, timestamps and other metrics stay visible',()=>{
  assert.equal(typeof match,'function');
  for (const s of ['Like 3 books','we got 5 likes','2026-03-12','12','3 comments','likes 8 replies 5',
    '12:55','A1 like','12,34 likes','赞助 3','45 关注','2 赞美','1.2 likes','+4 Likes','点赞 3 次后','1M views','like(20']) {
    assert.equal(match(s),null,s);
  }
});
test('bare digits require unambiguous control metadata',()=>{
  assert.equal(typeof semantic,'function');
  for(const s of ['Like','Unlike','点赞','取消点赞','24 likes','like-count','likeCount','reaction_count','like button','likeBtn']) assert.ok(semantic(s),s);
  for(const s of ['likely','dislike','comment-count','like 24 comments 3','you might like','count','']) assert.ok(!semantic(s),s);
  assert.equal(match(' 8,901 ',true).value,'8,901');
  assert.equal(match('Post 2024',true),null);
});
test('text, bracket tags and mixed rows keep post numbers and comments',()=>{
  assert.equal(typeof parse,'function');
  const r=parse('# Route 17\nWe saw 9 boats. [3 likes]\n点赞 32 | 4 replies\n\nNo metrics, 2026');
  assert.equal(r.posts.length,2);
  assert.equal(r.total,2);
  assert.equal(excerpt(r),'Route 17\nWe saw 9 boats.\n4 replies\n\nNo metrics, 2026');
  assert.equal(excerpt(parse('I got 22 likes in 1999.\n4 reactions')),'I got 22 likes in 1999.');
});
test('structured text is literal and cannot leak tagged measures',()=>{
  assert.equal(typeof parse,'function');
  const r=parse('[{"text":"<img> 3 likes","likes":0,"reactions":"3.2K"},{"text":"123","点赞":"12万"}]');
  assert.equal(r.total,3);
  assert.equal(excerpt(r),'<img> 3 likes\n\n123');
  assert.equal(parse('{"text":"0","likes":31}').total,1);
});
test('invalid or excessive structured input fails rather than losing fields',()=>{
  assert.equal(typeof parse,'function');
  for (const s of ['{oops','[]','[{"text":"a","likes":-1}]','{"body":"x"}','{"text":"x","views":1}',
    '{"text":"a","likes":false}','{"text":"a","likes":"plain"}','{"text":"a","likes":1.3}', 'x'.repeat(100001)]) assert.throws(()=>parse(s),undefined,s.slice(0,40));
  assert.equal(parse('   ').total,0);
});
test('extension has no unattended page access',()=>{
  const mf=path.join(__dirname,'../extension/manifest.json');
  assert.ok(fs.existsSync(mf),'No installable extension yet');
  const v=JSON.parse(fs.readFileSync(mf,'utf8'));
  assert.equal(v.manifest_version,3);
  assert.deepEqual(v.permissions.sort(),['activeTab','scripting']);
  for(const key of ['host_permissions','content_scripts','optional_host_permissions','background','externally_connectable']) assert.ok(!v[key]);
});
test('brackets do not promote nearby story text or discard separators',()=>{
  assert.equal(excerpt(parse('3 likes [8 likes]')),'3 likes');
  assert.equal(excerpt(parse('A · B | C [7 likes]')),'A · B | C');
  assert.equal(excerpt(parse('A title | 7 likes | 2 replies')),'A title | 2 replies');
});
test('sparse long lines stay intact and limits are enforced',()=>{
  const s='Day 1'+' '.repeat(8000)+'Day 2';
  assert.equal(excerpt(parse(s)),s);
  assert.throws(()=>parse('1 like\n'.repeat(1001)));
  assert.throws(()=>parse('a\n\n'.repeat(301)));
});
