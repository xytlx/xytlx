'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const core = require('../src/core.js');
const file = (path, data='abc') => ({path,bytes:Buffer.from(data)});
const skill = (folder, name='atlas',version='1',content='Read maps') =>
  file(folder+'/SKILL.md','---\nname: '+name+'\ndescription: Test\nmetadata:\n  version: "'+version+'"\n---\n'+content);
const tree = (...files) => core.scan(files);
const get = (...trees) => core.compare(...trees)[0];

test('closest SKILL.md owns files, even at the selected root',()=>{
  const a=tree(file('ignore.txt'),skill('deep/a'),file('deep/a/one'),skill('deep/a/b','tide'),file('deep/a/b/data.csv'));
  assert.equal(a.length,2);
  assert.deepEqual(a.map(s=>s.files.length),[2,2]);
  assert.equal(a[0].version,'1');
  assert.equal(tree(file('SKILL.md','body'),file('docs/example'))[0].files.length,2);
  assert.throws(()=>tree(file('a.txt')),/empty/);
});
test('full bytes detect equal-length support edits, identical copies under new paths, divergent edits with base',()=>{
  const make=(folder,v)=>tree(skill(folder),file(folder+'/doc.txt',v));
  const a=make('one','abc'), b=make('two','abd');
  assert.equal(get(a,make('tmp','abc')).status,'same');
  assert.equal(get(a,b).status,'changed');
  assert.equal(get(a,b).changes.length,1);
  assert.equal(get(a,b,make('older','abe')).parallel,true);
  assert.equal(get(a,b,a).parallel,false);
  assert.equal(get(a,b).parallel,null);
  assert.equal(get(a,tree(skill('b','atlas','2'))).version,true);
});
test('case and encoding are visible even when text is equivalent',()=>{
  const a=tree(skill('atlas'),file('atlas/Guide','hello'));
  const b=tree(skill('Atlas','Atlas'),file('Atlas/guide',Buffer.from('\uFEFFhello','utf16le')));
  assert.equal(get(a,b).casing,true);
  assert.equal(get(a,b).encoding,true);
  assert.equal(get(a,b).changes.find(f=>f.r.path==='guide').r.enc,'UTF-16LE');
  assert.throws(()=>tree(file('bad/SKILL.md',[255,254,10])),/encoding/);
});
test('reject traversal, links, ambiguous outputs, private files and credential-like material',()=>{
  for (const p of ['../escape','D:/foo','a\\b','a//b','/root','a/..','a/.env','x/NUL.txt','foo.','x/Access.LNK','x/p.url','a/.git/key','x/credentials.json','a/token.txt','x/id_rsa','folder/file.pem','k/\u202Et','k/秘密.key']) {
    assert.throws(()=>tree(skill('x'),file(p)),/unsafe|private|link/,p);
  }
  for(const extra of [{type:'symlink'},{link:true},{isSymbolicLink:true},{kind:'link'},{mode:0o120777}]){
    assert.throws(()=>tree(skill('x'),{...file('x/one'),...extra}),/link/);
  }
  assert.throws(()=>tree(skill('x'),file('x/data.txt','password = "synthetic-value"')),/private/);
  assert.throws(()=>tree(skill('x'),file('x/Data/one'),file('x/data/Two')),/collision/);
  assert.throws(()=>tree(skill('x'),file('x/skill.md')),/collision/);
});
test('one-sided directions, skip, replacement and two distinct originals',()=>{
  const a=tree(skill('sub/original'),file('sub/original/guide'),skill('solo','solo'));
  const b=tree(skill('copy','atlas','2'),skill('east','east'));
  const rows=core.compare(a,b);
  const plan=core.plan(rows,['both','left','right']);
  assert.deepEqual(plan.map(r=>r.to),['right','left','right','left']);
  assert.equal(core.plan(rows,['skip']).length,0);
  assert.equal(core.plan(rows,['left'])[0].replace,true);
  assert.throws(()=>core.plan(rows,['skip','right']),/choice/);
  assert.equal(core.plan(core.compare(a,a),['left']).length,0);
});
test('duplicates on one side are separate, unambiguous routes',()=>{
  const a=tree(skill('one/map','map'),skill('two/map','map'),skill('MAP','MAP'));
  const rows=core.compare(a,[]);
  assert.equal(rows.length,3);
  assert.ok(rows.every(r=>r.duplicate));
  const routes=core.plan(rows,rows.map(()=>'left'));
  assert.equal(new Set(routes.map(x=>x.dir.toLowerCase())).size,3);
});
test('different identities targeting the same folder are flagged',()=>{
  const rows=core.compare(tree(skill('nested/atlas')),tree(skill('Atlas','other')));
  assert.ok(rows.every(r=>r.folderConflict));
  assert.ok(core.plan(rows,['left','right']).every(route=>route.review));
});
test('root skill identity, UTF-16 manifest, version-only edits and limits',()=>{
  const m=file('SKILL.md',Buffer.from('\uFEFF---\r\nname: harbor\r\nversion: 3\r\n---\r\nText','utf16le'));
  const a=core.scan([m],'one');
  assert.equal(a[0].version,'3');
  assert.equal(a[0].name,'harbor');
  assert.equal(a[0].folder,'one');
  assert.throws(()=>core.validate([{path:'a',size:8388609}]),/limit/);
  assert.throws(()=>core.validate(Array.from({length:2001},(_,i)=>({path:String(i),size:0}))),/limit/);
  assert.throws(()=>core.scan([file('SKILL.md','body')],'../unsafe'),/unsafe/);
  const l=tree(skill('a'),file('a/old.txt')),r=tree(skill('b','atlas','2'));
  assert.deepEqual(core.plan(core.compare(l,r),['right'])[0].lost,['old.txt']);
});
test('no dangling names in output paths and no sensitive material in support files',()=>{
  assert.throws(()=>tree(skill('a'),file('a/config','{"access_token": "placeholder"}')),/private/);
  assert.throws(()=>tree(skill('a'),file('a/my-login.csv')),/private/);
  assert.throws(()=>tree(skill('a'),file('a/client_secret.json')),/private/);
  assert.throws(()=>tree(skill('a'),file('a/backup','-----BEGIN OPENSSH PRIVATE KEY-----')),/private/);
  assert.throws(()=>tree(skill('a'),file('a/key','Bearer synthetic-example-abcd-1234')),/private/);
});
function readZip(raw) {
  const buf=Buffer.from(raw), data=new Map(), {crc32}=require('node:zlib');
  const end=buf.length-22;
  assert.equal(buf.readUInt32LE(end),0x06054b50);
  let off=buf.readUInt32LE(end+16);
  for(let i=0;i<buf.readUInt16LE(end+10);i++){
    assert.equal(buf.readUInt32LE(off),0x02014b50);
    const local=buf.readUInt32LE(off+42), len=buf.readUInt16LE(off+28);
    const name=buf.subarray(off+46,off+46+len).toString('utf8');
    const start=local+30+len;
    const bytes=buf.subarray(start,start+buf.readUInt32LE(off+20));
    assert.equal(buf.readUInt32LE(local),0x04034b50);
    assert.equal(crc32(bytes),buf.readUInt32LE(off+16));
    assert.ok(!data.has(name)); data.set(name,bytes);
    off+=46+len;
  }
  assert.equal(off,end);
  return data;
}
test('ZIP both directions, immutable bytes including inert scripts, no skipped paths',()=>{
  const a=tree(skill('old/atlas'),file('old/atlas/scripts/demo.py','# inert'),file('old/atlas/潮',[0,1,2,255]),skill('skip','omit'));
  const b=tree(skill('map','atlas','2'));
  const routes=core.plan(core.compare(a,b),['both','skip']);
  const zip=readZip(core.archive(routes,'说明'));
  assert.equal(zip.get('ROUTES.txt').toString(),'说明');
  assert.ok(!Array.from(zip.keys()).some(k=>/skip/.test(k)));
  for(const r of routes){
    const imported=tree(...Array.from(zip).filter(([n])=>n.startsWith(r.dir+'/')).map(([n,v])=>file('moved/'+n.slice(r.dir.length+1),v)));
    assert.equal(get([r.skill],imported).status,'same');
  }
  assert.throws(()=>core.archive([{...routes[0],dir:'../escape'}],'a'),/unsafe/);
});
test('optional disk preflight rejects linked directories and hard links',()=>{
  const check=require('../check-tree.cjs'), tmp=fs.mkdtempSync(path.join(os.tmpdir(),'lx-tree-'));
  try {
    const tree=path.join(tmp,'source'), other=path.join(tmp,'other');
    fs.mkdirSync(tree);fs.mkdirSync(other);
    fs.writeFileSync(path.join(tree,'SKILL.md'),'contents');
    assert.equal(check(tree),1);
    fs.symlinkSync(other,path.join(tree,'junction'),'junction');
    assert.throws(()=>check(tree),/link/);
    fs.unlinkSync(path.join(tree,'junction'));
    fs.linkSync(path.join(tree,'SKILL.md'),path.join(tree,'alias'));
    assert.throws(()=>check(tree),/link/);
  } finally {fs.rmSync(tmp,{recursive:true,force:true});}
});
