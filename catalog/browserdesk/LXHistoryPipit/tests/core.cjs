'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ready = fs.existsSync(require('node:path').join(__dirname,'../extension/core.js'));
const core = ready ? require('../extension/core.js') : {};
const scope = {from:'2026-04-01',to:'2026-04-01',include:'atlas.test',exclude:'map.atlas.test',strip:true};
const at = new Date(2026,3,1).getTime();
const row = {title:'Tide table',url:'https://atlas.test/chart',at};
const snap = visits => JSON.stringify({format:'LXHistoryPipit/1',visits});
test('Local civil range includes midnight and ends before next midnight',()=>{
  assert.equal(typeof core.range,'function');
  assert.deepEqual(core.range(scope.from,scope.to),[at,new Date(2026,3,2).getTime()]);
  for(const f of ['2026-02-30','2026-04-02','', '12/01/2025']) assert.throws(()=>core.range(f,scope.to));
});
test('Domain suffix boundaries, subdomains, credentials, sensitive hosts and schemes',()=>{
  const check = core.policy(scope);
  assert.equal(check('https://notes.atlas.test/x?a=b#ref'),'https://notes.atlas.test/x');
  for(const u of ['https://atlas.test.evil.test','https://badatlas.test','https://map.atlas.test./x','https://a.map.atlas.test','https://bank.atlas.test','https://atlas.test/login','https://atlas.test/%61ccounts','https://u:p@atlas.test','file:///note','javascript:void(0)']) assert.equal(check(u),null,u);
  assert.equal(core.policy({...scope,strip:false})('https://atlas.test/?a=1#part'),'https://atlas.test/?a=1');
  for(const include of ['*',',','atlas.test/path','@atlas.test','https://atlas.test','*.atlas.test','foo..test']) assert.throws(()=>core.policy({...scope,include}));
});
test('Collect every in-scope local visit, never look up blocked URLs, ignore lastVisitTime', async()=>{
  let calls = 0;
  const visits=await core.collect({
    async search(q){ assert.equal(q.startTime,at);return [{url:'https://mail.atlas.test/'},{url:'https://other.test/'},{...row,url:row.url+'?a#b',lastVisitTime:at+1e9}]; },
    async getVisits({url}){calls++;assert.equal(url,row.url+'?a#b');return [at-1,at,at+250,at+86400000].map(visitTime=>({visitTime,isLocal:true})).concat({visitTime:at+123,isLocal:false})}
  },scope);
  assert.equal(calls,1);
  assert.deepEqual(visits,[{...row,at:at+250},row]);
});
test('Split a saturated search and reject unresolved overflow or interruption',async()=>{
  let calls=0;
  const history={async search(q){calls++; return calls===1 ? Array(q.maxResults).fill(row) : [row]},async getVisits(){return [{visitTime:at,isLocal:true},{visitTime:at+100}]}};
  assert.deepEqual(await core.collect(history,scope),[row]);assert.equal(calls,3);
  await assert.rejects(core.collect({search:async q=>Array(q.maxResults).fill(row)},scope),/limit/);
  await assert.rejects(core.collect(history,scope,()=>{},()=>true),/cancel/);
});
test('Merge idempotently and keep same-page revisits even if the title changes',()=>{
  const copy=core.decode(snap([row,{...row,at:at+1}]));
  assert.deepEqual(core.merge([row],copy,[{...row,title:'other'}]),[{...row,at:at+1},row]);
  assert.deepEqual(core.decode(core.encode(copy)),copy);
  assert.equal(core.merge(copy,copy).length,2);
});
test('Discard no individual bad entry silently, reject unsafe and oversized input',()=>{
  assert.equal(typeof core.decode,'function');
  for(const x of ['{','[]','{}',snap([row,null]),snap([{...row,url:'javascript:alert(1)'}]),snap([{...row,at:'1'}]),snap([{...row,at:-1}]),snap([{...row,title:'x'.repeat(2049)}]),snap([{...row,url:'https://x:y@atlas.test'}])]) assert.throws(()=>core.decode(x));
  assert.deepEqual(core.decode(snap([{...row,title:'<svg onload=alert(1)>',extra:42}])),[{...row,title:'<svg onload=alert(1)>'}]);
});
test('Keyword, date and domain filters combine without altering the input',()=>{
  const copy=[row,{...row,at:at-1},{...row,url:'https://badatlas.test/'}];
  assert.deepEqual(core.filter(copy,{...scope,keyword:'TiDE'}),[row]);
  assert.equal(copy.length,3);
});
test('Never merge an exported sample silently with a personal batch',()=>{
  const sample=core.encode([row],true);
  assert.equal(JSON.parse(sample).sample,true);
  assert.equal(core.unpack(sample).sample,true);
  assert.equal(core.unpack(snap([row])).sample,false);
});
test('Reject ambiguous host spellings instead of allowing an excluded domain',()=>{
  const clean=core.policy({include:'',exclude:'atlas.test'});
  assert.equal(clean('https://atlas.test../'),null);
  assert.equal(clean('http://127.0.0.1/'),null);
  assert.equal(clean('https://ok.test./'), 'https://ok.test./');
});
test('The distribution has no history writes or remote data transports',()=>{
  for (const f of ['core','worker','app']){
    const code=fs.readFileSync(require('node:path').join(__dirname,'../extension',f+'.js'),'utf8');
    assert.doesNotMatch(code,/\b(addUrl|deleteAll|deleteRange|deleteUrl|onVisited|fetch|XMLHttpRequest|WebSocket|sendBeacon)\b/);
  }
});
