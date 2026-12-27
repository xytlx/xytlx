'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Q = require('../extension/core.js');
const a = {url:'https://atlas.test/a', title:'A'};
const b = {url:'https://atlas.test/b', title:'B'};
const c = {url:'http://b.test/c', title:'C'};

test('reject credentials, controls, backslashes, malformed and non-web schemes even with a base', () => {
  for (const url of ['//user:x@a.test', 'https://@a.test','https://a@b.test', 'https://a.test\\@b',
    'javascript:alert(1)', 'data:,hi','file:///tmp','chrome://newtab','http:/bad','http:bad',
    'https://a.test/\tfoo','', '///host','https://x.test/\u202efile','https://a.test/'+ 'x'.repeat(2050)]) {
    assert.equal(Q.safe(url, a.url), null, url);
  }
});
test('relative links stay off without a valid base and are resolved before deduplication', () => {
  assert.equal(Q.safe('../a'), null);
  assert.equal(Q.safe('../a', 'https://u:p@atlas.test/d/'), null);
  assert.equal(Q.safe('../a', 'https://atlas.test/d/'), a.url);
  assert.equal(Q.safe('//atlas.test/a', b.url), a.url);
  assert.equal(Q.safe('HTTP://例子.测试:80/p#part'), 'http://xn--fsqu00a.xn--0zwm56d/p#part');
});
test('canonical duplicates keep first label, anchors and queries stay distinct', () => {
  const result = Q.review([a,{url:'/a',title:'other'},b,{url:'https://ATLAS.test:443/b'},
    {url:'javascript:alert(1)'}, {url:'/a#here'}, {url:'/a?q=1'}], a.url, [b]);
  assert.deepEqual(result?.items, [a,{url:a.url+'#here',title:''},{url:a.url+'?q=1',title:''}]);
  assert.equal(result.duplicates,3);
  assert.equal(result.invalid,1);
});
test('paste parses separate lines and space-separated absolute addresses; caps workload', () => {
  assert.deepEqual(Q.lines('  '+a.url+' '+b.url+'\r\n/c\n'), [{url:a.url},{url:b.url},{url:'/c'}]);
  assert.throws(()=>Q.lines('x\n'.repeat(2001)));
  assert.throws(()=>Q.review(Array(501).fill(0).map((_,i)=>({url:a.url+i}))));
});
test('exact domain selection excludes misleading suffixes and keeps order', () => {
  assert.deepEqual(Q.filter([c,b,a,{url:'https://atlas.test.evil.test/a'}],'atlas.test'), [b,a]);
});
test('skip, reorder, open, and undo restore the right item without duplicating', () => {
  const state = {pending:[a,b,c], done:[]};
  Q.advance(state,'skipped');
  assert.deepEqual(state.pending,[b,c]);
  Q.move(state,1,-1);
  Q.advance(state,'opened');
  assert.deepEqual(state.done,[{item:a,kind:'skipped'},{item:c,kind:'opened'}]);
  Q.undo(state);Q.undo(state);Q.undo(state);
  assert.deepEqual(state.pending,[a,c,b]);
});
test('versioned export round trip preserves progress, rejects corrupt inputs atomically', () => {
  const state = {pending:[a,b],done:[{item:c,kind:'opened'}]};
  const raw=Q.pack(state);
  assert.deepEqual(Q.unpack(raw),state);
  for (const payload of [null,{}, {format:'future',...state}, {pending:[a,a]}, {pending:[c]},
    {pending:[{url:'https://user@site.test/',title:''}]},{done:[{item:b,kind:'x'}]},
    {pending:[{url:a.url,title:4}]},{pending:[{url:'javascript:alert(1)',title:''}]}]) {
    assert.throws(()=>Q.unpack(JSON.stringify({format:'LXTabSamara/1',...state,...payload,
      ...(payload===null || !Object.keys(payload).length ? {pending:null}:{})})));
  }
  assert.throws(()=>Q.unpack('oops'));
});
