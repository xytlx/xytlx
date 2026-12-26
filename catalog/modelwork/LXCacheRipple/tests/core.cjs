'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const api = require('../src/core.js');
const pair=(...x)=>api.compare(...api.parse(x.join('\n')));
const msg=s=>({role:'user',content:s});
const a=JSON.stringify({system:'海',messages:[msg('b')]});
const b=JSON.stringify({system:'海',messages:[msg('c')]});
test('UTF-8 first difference and field path in JSONL',()=>{
  const d=pair(a,b);
  assert.equal(d.prefix,Buffer.byteLength('{"system":"海","messages":[{"role":"user","content":"'));
  assert.equal(d.path,'/messages/0/content');
  assert.equal(d.rows.length,2);
  assert.deepEqual(d.rows.map(row=>row.same),[true,false]);
});
test('byte difference can split one character',()=>{
  assert.equal(pair('{"system":"水"}','{"system":"永"}').prefix,13);
});
test('array, BOM, insignificant white space, role and escape spelling',()=>{
  const [x,y]=api.parse('\ufeff[ '+a+', '+JSON.stringify(JSON.parse(a),null,2)+']');
  assert.equal(api.compare(x,y).kind,'equal');
  assert.equal(pair(a,a.replace('user','system')).path,'/messages/0/role');
  assert.equal(pair(a,a.replace('海','\\u6d77')).kind,'value');
  assert.equal(pair(a,a.replace('海','海 ')).kind,'value');
});
test('numeric tool keys retain source order, including nested objects',()=>{
  const x='{"tools":[{"name":"echo","schema":{"10":1,"2":2}}]}';
  const d=pair(x,x.replace('"10":1,"2":2','"2":2,"10":1'));
  assert.equal(d.kind,'order');
  assert.equal(d.path,'/tools/0/schema');
  assert.deepEqual(d.orders[0],['10','2']);
  assert.equal(pair(a,'{"messages":[{"role":"user","content":"b"}],"system":"海"}').kind,'order');
});
test('append, remove and equal blocks after a difference',()=>{
  const longer=JSON.stringify({system:'海',messages:[msg('b'),msg('c')]});
  assert.equal(pair(a,longer).kind,'append');
  assert.equal(pair(longer,a).kind,'remove');
  assert.equal(pair(a,longer).path,'/messages/1');
  assert.equal(pair(a,a.replace('海','x')).rows[1].same,true);
  assert.equal(pair(a,a.replace('海','x')).prefix,11);
});
test('individual system and message content blocks',()=>{
  const x='{"system":[{"text":"a"},{"text":"b"}],"messages":[{"role":"user","content":[{"type":"text","text":"a"},{"type":"text","text":"b"}]}]}';
  const d=pair(x,x.replace('b"}]}','z"}]}'));
  assert.equal(d.path,'/messages/0/content/1/text');
  assert.ok(d.rows.some(r=>r.path==='/messages/0/content/1'&&!r.same));
  assert.ok(d.rows.some(r=>r.path==='/system/1'&&r.same));
});
test('bad lines, invalid structure, duplicates and malicious text',()=>{
  for(const s of ['','[]','{}','{"messages":[]}','{"messages":[1]}','{"messages":[{"role":"user"}]}','{"system":1}','{"tools":[null]}','{"system":"s","system":"d"}','{"system":"x",}',a+'\n\n?']){
    assert.throws(()=>api.parse(s),e=>Boolean(e.code));
  }
  assert.throws(()=>api.parse(a+'\n\n?'),e=>e.line===3);
  assert.equal(pair(a,a.replace('海','<img src=x>')).path,'/system');
  assert.throws(()=>api.parse('['.repeat(100)+']'.repeat(100)));
});
test('recorded counts, zero and unknown are distinct, envelopes stay out of prefix',()=>{
  const raw='{"timestamp":"2026-02-03T11:00:00Z","request":'+a+',"response":{"usage":{"cache_read_input_tokens":0,"cache_creation_input_tokens":314}}}';
  const [x,y]=api.parse(raw+'\n'+a);
  assert.equal(x.read,0); assert.equal(x.write,314);
  assert.equal(y.read,null);
  assert.equal(api.compare(x,y).kind,'equal');
  assert.equal(api.parse('{"body":'+a+',"usage":{"cache_read_input_tokens":-2}}')[0].read,null);
  assert.equal(api.parse('{"request":{"body":'+a+'},"cache_read_input_tokens":42}')[0].read,42);
});
test('TTL boundary, timezone, invalid date and out-of-order',()=>{
  const at=t=>api.parse(JSON.stringify({timestamp:t,request:JSON.parse(a)}))[0];
  const x=at('2026-02-02T10:00:00Z'), y=at('2026-02-02T18:05:00+08:00');
  assert.deepEqual(api.time(x,y,300),{gap:300,state:'outside'});
  assert.equal(api.time(x,y,3600).state,'inside');
  assert.deepEqual(api.time(y,x,300),{gap:-300,state:'reversed'});
  for(const t of [null,'2026-02-30T10:00:00Z','yesterday','2026-01-01T10:00:00']) assert.equal(api.time(at(t),x,300).state,'unknown');
  assert.equal(api.time(at(1760000000),at(1760000001000),300).gap,1);
});
test('trial leaves original and counters untouched, report only contains numeric positions',()=>{
  const [x,y]=api.parse(a+'\n{"request":'+b+',"usage":{"cache_read_input_tokens":900}}');
  const trial=api.trial(a);
  assert.equal(api.compare(x,trial).kind,'equal');
  assert.equal(trial.read,null);assert.equal(y.read,900);
  assert.equal(api.compare(x,y).kind,'value');
  const d=pair('{"tools":[{"name":"s","secret":"alpha"}]}','{"tools":[{"name":"s","secret":"beta"}]}');
  assert.deepEqual(api.report(d,1,2),{requests:[1,2],firstByte:32,blocks:[1]});
  assert.deepEqual(api.report(api.compare(x,x),1,1).blocks,[]);
  assert.equal(api.report(api.compare(x,x),1,1).firstByte,null);
});
test('field spelling changes belong to the actual block',()=>{
  const d=pair(a,a.replace('messages','\\u006dessages'));
  assert.equal(d.first,1);
  assert.deepEqual(d.rows.map(r=>r.same),[true,false]);
});
test('real scalar lexemes are available for the inspector without normalizing text',()=>{
  assert.deepEqual(pair(a,b).values,['"b"','"c"']);
});
test('file combining preserves source ordering, spelling and key order',()=>{
  const raw=api.combine(['[\n'+a+',\n'+b+']','{"tools":[{"name":"x","10":1,"2":2}]}\n'+a]);
  const logs=api.parse(raw);
  assert.equal(logs.length,4);assert.equal(logs[2].body.raw,'{"tools":[{"name":"x","10":1,"2":2}]}');
  assert.throws(()=>api.combine([a,'{}']),e=>e.file===2);
});
test('source data remains valid across formatting of nested content',()=>{
  const [x]=api.parse('{"system":[{"type":"text","text":"🚣‍♀️\\nΔ"}],"messages":[{"role":"assistant","content":null,"tool_calls":[{"id":"1"}]}]}');
  assert.equal(api.trial(api.format(x.body)).prompt.raw,x.prompt.raw);
});
test('bounds and invalid counter types are explicit',()=>{
  assert.throws(()=>api.parse(' '.repeat(api.limit+1)),e=>e.code==='large');
  assert.throws(()=>api.parse(Array(501).fill(a).join('\n')),e=>e.code==='large');
  assert.equal(api.parse('{"request":'+a+',"usage":{"cache_read_input_tokens":"33","cache_creation_input_tokens":1.3}}')[0].read,null);
});
test('standalone file keeps the distribution notice and has no external script tags',()=>{
  const fs=require('node:fs'),path=require('node:path');
  const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8').replace(/\r\n/g,'\n');
  const html=read('LXCacheRipple.html');
  assert.ok(html.includes(read('LICENSE').trim()));
  assert.doesNotMatch(html,/<script\b[^>]*\bsrc=/i);
});
