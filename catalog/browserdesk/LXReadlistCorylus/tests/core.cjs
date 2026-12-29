'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const src = path.join(__dirname,'../extension/core.js');
const lib = fs.existsSync(src) ? require(src) : {};
const item = (suffix, title='Paper', hasBeenRead=false) =>
  ({url:'https://example.org/'+suffix, title, hasBeenRead});
const a = item('a'), b = item('b'), c = item('c'), changed = item('a','新标题',true);
const input = data => lib.parse(JSON.stringify(data));

test('match whole canonical URLs, show four outcomes, preserve source text and both dates', () => {
  assert.equal(typeof lib.compare,'function');
  const source = {...a,url:'https://EXAMPLE.org:443/a',creationTime:125,lastUpdateTime:162};
  const base = input([source,b,c]);
  const other = input([changed,b,item('a?q=1'),item('a#part')]);
  const rows = lib.compare(base,other);
  assert.deepEqual(rows.map(r=>r.kind).sort(), ['add','add','conflict','keep','same']);
  assert.deepEqual(lib.merge(rows,new Set()),[source,b,c]);
  const approved = new Set([a.url,'https://example.org/a#part']);
  const display = lib.merge(rows,approved);
  assert.deepEqual(display,[changed,b,c,item('a#part')]);
  assert.deepEqual(lib.parse(lib.encode(display)),display);
  assert.equal(base[0].title,'Paper');
  assert.deepEqual(lib.parse(lib.encode(base)),[source,b,c]);
});

test('read alone or title alone is a conflict', () => {
  assert.equal(typeof lib.compare,'function');
  for(const x of [{...a,hasBeenRead:true},{...a,title:'Edited'}])
    assert.equal(lib.compare([a],[x])[0].kind,'conflict');
});

test('reject malformed data, ambiguous duplicates and non-web URLs as a whole', () => {
  assert.equal(typeof lib.parse,'function');
  for(const bad of [null,{}, {format:'LXReadlistCorylus',version:2,entries:[]},[a,null],[a,{...a,url:'https://EXAMPLE.ORG/a'}],
    [item('a','x'.repeat(4097))],[item('a','x','false')],[{...a,url:'javascript:alert(1)'}],
    [{...a,url:'https://a:b@example.org/'}],[item('a\nb')],[item('b'.repeat(8193))],
    [a,{...b,creationTime:-1}],Array(10001).fill(a)]) assert.throws(()=>input(bad));
  assert.throws(()=>lib.parse('['));
  assert.throws(()=>lib.parse(' '.repeat(10485761)));
  assert.deepEqual(lib.parse('\ufeff[]'),[]);
  assert.deepEqual(input([{...a,secret:'hidden'}]),[a]);
});

test('do not emit unreadable merged output when limits would be exceeded', () => {
  assert.equal(typeof lib.encode,'function');
  assert.throws(()=>lib.encode(Array.from({length:10001},(_,i)=>item(i))));
  assert.throws(()=>lib.encode(Array.from({length:1000},(_,i)=>item(i,'文'.repeat(4000)))));
});

test('a change after preview blocks stale overwrites and an already restored item is idempotent',async()=>{
  assert.equal(typeof lib.apply,'function');
  const rows=lib.compare([a],[changed,b,c]);
  const live=[{...a,title:'Another edit'},b];
  const api={
    query:async ({url})=>live.filter(x=>x.url===url),
    addEntry:async x=>{live.push(x)},
    updateEntry:async x=>Object.assign(live[0],x)
  };
  const first=await lib.apply(api,rows,new Set([a.url,b.url]));
  assert.deepEqual(first.failed.map(x=>x.reason),['stale']);
  assert.deepEqual(live,[{...a,title:'Another edit'},b]);
  assert.deepEqual(first.done,[b.url]);
});

test('partial failure retains only retryable choices and read-back detects silent failures', async()=>{
  assert.equal(typeof lib.apply,'function');
  const rows=lib.compare([a],[changed,b,c]);
  const live=[{...a}];
  let offline=true;
  const api={
    query:async ({url})=>live.filter(x=>x.url===url),
    addEntry:async x=>{if(offline && x.url===b.url)throw Error('private'); live.push(x)},
    updateEntry:async x=>{if(!offline)Object.assign(live[0],x)}
  };
  const result=await lib.apply(api,rows,new Set([a.url,b.url,c.url]));
  assert.deepEqual(result.done,[c.url]);
  assert.deepEqual(result.failed.map(x=>x.reason).sort(),['api','verify']);
  assert.ok(!JSON.stringify(result).includes('private'));
  offline=false;
  const retry=await lib.apply(api,rows,new Set(result.failed.map(x=>x.key)));
  assert.deepEqual(retry.failed,[]);
  assert.deepEqual(live,[changed,c,b]);
});
test('standalone policy authorizes the HTML parser’s normalized script and style text',()=>{
  const html=fs.readFileSync(path.join(__dirname,'../LXReadlistCorylus.html'),'utf8').replace(/\r\n?/g,'\n');
  const blocks=[...html.matchAll(/<(script|style)>([\s\S]*?)<\/\1>/g)];
  assert.ok(blocks.length>=2);
  for(const [,tag,body] of blocks){
    const digest=require('node:crypto').createHash('sha256').update(body).digest('base64');
    assert.ok(html.includes("'sha256-"+digest+"'"),tag+' would be blocked');
  }
});
