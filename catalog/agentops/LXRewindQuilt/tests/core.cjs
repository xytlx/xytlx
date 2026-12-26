'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const q = require('../adapter/core.js');
const a = Uint8Array.of(0, 255, 4);
const list = new Map([['src/a',a],['lost',new Uint8Array()],['skip',null],['keep',a]]);
const input = {root:'demo',created:123,files:list,filtered:2};

test('round trip, byte-level status, metadata-only omissions, selective recovery', async () => {
  const data = await q.decode(await q.encode(input));
  assert.deepEqual(data,input);
  const rows = q.compare(data,new Map([['src/a',Uint8Array.of(0,254,4)],['keep',a],['new',null]]));
  assert.deepEqual(Object.fromEntries(rows.map(r=>[r.path,r.status])),
    {'src/a':'changed',lost:'deleted',new:'added',skip:'excluded',keep:'unchanged'});
  const out = q.recovery(data,rows,['lost','src/a'],'zh-CN');
  assert.deepEqual(out.get('originals/src/a'),a);
  assert.equal(out.get('originals/lost').length,0);
  const report = JSON.parse(new TextDecoder().decode(out.get('manifest.json')));
  assert.equal(report.entries.length,5);
  assert.equal(report.entries.find(e=>e.path==='lost').selected,true);
  assert.match(report.note,/原/);
  for(const selection of [[],['new'],['skip'],['../lost'],['lost','lost']])
    assert.throws(()=>q.recovery(data,rows,selection,'en'));
});
test('portable paths, clashes across directories and snapshots',()=>{
  for (const p of ['','/etc','../x','a//b','x/.','a\\b','x:y','C:/x','c:a','file.','x ',
      'nul','CoN .txt','lpt¹.dll','aux/x','COM0','prn','conin$','bad?x','a\nb','a\u202ex','a\u0000','\ud800','x'.repeat(256)])
    assert.throws(()=>q.checkPaths([p]),JSON.stringify(p));
  for (const pair of [['a','a'],['a','A'],['A/x','a/y'],['a/b','a'],['z','z/k'],['é','e\u0301'],['ss','ß']])
    assert.throws(()=>q.checkPaths(pair));
  assert.throws(()=>q.compare(input,new Map([['SRC/a',a]])));
  q.checkPaths(['a/b','a/c','源/文件 1.ts']);
});
test('filter path components before content access',()=>{
  for(const p of ['.env','.ENV.local','.git/config','dist/app','node_modules/x','dir/token.json',
    'a/.ssh/id_rsa','private.key','foo.pem','.npmrc','secrets.yaml','.aws/config','credentials.json',
    '.codex/sessions/a','a/build/b','old.lxq','id_ed25519','auth.json','service-account.json'])
    assert.ok(q.blocked(p),p);
  assert.equal(q.blocked('src/设计.ts'),false);
});
test('refuse damaged, truncated and oversized packages',async()=>{
  const raw = await q.encode(input);
  for(const i of [0,8,37,raw.length-1]){
    const altered = raw.slice(); altered[i]^=1;
    await assert.rejects(q.decode(altered));
  }
  for(const raw2 of [raw.slice(1),raw.slice(0,-1),new Uint8Array(q.MAX_PACK+1)])
    await assert.rejects(q.decode(raw2));
  await assert.rejects(q.encode({...input,files:new Map([['large',new Uint8Array(q.MAX_FILE+1)]])}));
  assert.throws(()=>q.checkPaths(Array.from({length:2001},(_,i)=>'f'+i)));
});
test('even checksummed input must satisfy schema, paths and exact data bounds',async()=>{
  // Build invalid synthetic fixtures using the published LXQ1 envelope.
  function pack(entries,root='demo',extra=''){
    const meta=Buffer.from(JSON.stringify([root,123,0,entries])+extra);
    const block=Buffer.alloc(4+meta.length); block.writeUInt32LE(meta.length); meta.copy(block,4);
    return Buffer.concat([Buffer.from('LXQ1'),crypto.createHash('sha256').update(block).digest(),block]);
  }
  for(const entry of [['../file',0],['.env',0],['node_modules/a',0],['ok',-1],['ok',1],['ok',0.5],
    ['a',null],['a','0'],['a',0,0],['a',2**45],['a',0,{}]])
    await assert.rejects(q.decode(pack([entry])));
  for(const b of [pack([['a',0],['A',0]]),pack([['a',0]],'../x'),pack([['a',0]],'demo',' '),pack([])])
    await assert.rejects(q.decode(b));
  assert.equal((await q.decode(pack([['ok',0]]))).files.get('ok').length,0);
});
test('stored ZIP exports Unicode paths and an end record',()=>{
  const zip=require('../web/zip.js');
  const b=Buffer.from(zip(new Map([['originals/色.ts',a]])));
  assert.equal(b.readUInt32LE(0),0x04034b50);
  assert.ok(b.includes('originals/色.ts'));
  assert.equal(b.readUInt32LE(b.length-22),0x06054b50);
});
test('credential variants and local history never enter a checkpoint',()=>{
  for(const p of ['key.p8','my-token.txt','service_account-prod.json','firebase-adminsdk-123.json',
    '.chat/history','my.env','client_secret.json','privateKey.txt','settings.keystore','rsa.key'])
    assert.ok(q.blocked(p),p);
});
test('reject excess payload and protect zero-length originals',async()=>{
  const chunk=new Uint8Array(q.MAX_FILE);
  const files=new Map(Array.from({length:5},(_,i)=>['src/f'+i,chunk]));
  await assert.rejects(q.encode({...input,files}),e=>e.issue==='limit');
  const full=await q.encode({...input,files:new Map([['a',chunk],['b',chunk],['c',chunk],['d',chunk]])});
  assert.equal((await q.decode(full)).files.size,4);
  const paths=['a/'.repeat(32)+'b','a/'+'界'.repeat(90),'FILE~1.TS','dev/LPT9.log'];
  for(const p of paths)assert.throws(()=>q.checkPaths([p]));
  const rows=q.compare(input,new Map([['lost',new Uint8Array()]]));
  assert.equal(rows.find(r=>r.path==='lost').status,'unchanged');
});
