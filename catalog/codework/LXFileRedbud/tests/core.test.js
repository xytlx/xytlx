'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');
const os = require('node:os');
const c = require('../core');
const base = path.resolve('fixture');
const a = path.join(base, 'north', '同名.txt');
const b = path.join(base, 'south', '同名.txt');
const view = { column:2, top:3, selections:[[3,8,3,2], [8,0,9,4]] };
const make = () => c.add([], [a,b,a], 'Review');
test('one entry per path, independent namesakes, group and stable order', () => {
  const rows = make();
  assert.deepEqual(rows.map(x=>x.file), [a,b]);
  const moved = c.move(rows, b, -1);
  assert.equal(moved[0].file, b);
  assert.equal(rows[0].file, a);
  const regrouped = c.group(rows, a, '中文');
  assert.deepEqual(regrouped.map(x=>x.group), ['Review','中文']);
  assert.deepEqual(c.moveGroup(regrouped,'中文',-1).map(x=>x.file), [a,b]);
  assert.throws(()=>c.group(rows,b,'\u202ex'));
});
test('a root migration matches whole segments only and preserves selections', () => {
  const rows = c.add(make(), [path.join(base,'northern','同名.txt')], '');
  rows[0].views=[view];
  const dest = path.join(base,'new');
  const moved = c.remap(rows,path.dirname(a),dest);
  assert.equal(moved[0].file, path.join(dest,'同名.txt'));
  assert.equal(moved[2].file,rows[2].file);
  assert.equal(moved[0].views[0].selections[0][1],8);
  assert.throws(()=>c.remap(rows,path.dirname(a),path.dirname(b)), /duplicate/);
  assert.throws(()=>c.redirect(rows,a,b), /duplicate/);
  assert.equal(rows[0].file,a);
});
test('portable manifests redact absolute prefixes and bind user-selected roots', () => {
  const rows = make(); rows[0].views=[view];
  const data=c.encode({name:'稿件',rows}, [base]);
  assert.ok(!data.includes(base));
  const manifest=c.parse(data);
  assert.deepEqual(c.bind(manifest,[base]),{name:'稿件',rows});
  assert.equal(c.parse(c.encode({name:'稿件',rows},[])).roots.length,2);
  assert.throws(()=>c.bind(manifest,[]));
});
test('hostile paths, flags, duplicated mappings and excessive input fail closed', () => {
  const raw = () => JSON.parse(c.encode({name:'Notes',rows:make()}, [base]));
  const reject = edit => {const data=raw();edit(data);assert.throws(()=>c.parse(JSON.stringify(data)));};
  for (const file of ['../a','ok/../a','file:///etc/passwd','\\\\share\\x','D:/a','/root',
    'a//b','a/./b','foo:bar','a/COM¹.log','x/nul.txt','a/aux ','a/.. ','a.','x\u0000x','a\u202eb','x\\y']) {
    reject(data => {data.rows[0].path=file;});
  }
  reject(d=>{d.rows[0].root=7;});
  reject(d=>{d.trusted=true;});
  reject(d=>{d.rows[1]=d.rows[0];});
  reject(d=>{d.rows[0].views=[{...view,column:10}];});
  reject(d=>{d.rows[0].views=[{...view,selections:[[1,-1,1,3]]}];});
  reject(d=>{d.rows[0].views=[view,view];});
  reject(d=>{d.rows[0].views=[{...view,selections:Array(501).fill([1,2,3,4])}];});
  assert.throws(()=>c.parse(' '.repeat(1048577)));
  assert.throws(()=>c.parse('{'));
  assert.throws(()=>c.bind(c.parse(c.encode({name:'N',rows:make()},[])),[base,base]));
});
test('no overwrite, no folder as file, no link traversal or missing-file creation',async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'redbud-'));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const file=path.join(dir,'set.json');
  await assert.rejects(c.inspect(file));
  await c.writeNew(file,'{}');
  await assert.rejects(c.writeNew(file,'changed'));
  assert.equal(await c.read(file),'{}');
  assert.equal(await c.inspect(file),file);
  await assert.rejects(c.inspect(dir));
  await fs.symlink(dir,path.join(dir,'alias'),'junction');
  await assert.rejects(c.inspect(path.join(dir,'alias','set.json')));
  await assert.rejects(c.writeNew(path.join(dir,'alias','other.json'),'{}'));
  assert.deepEqual((await fs.readdir(dir)).sort(),['alias','set.json']);
});
test('language defaults, bad preference and storage failure', async()=>{
  assert.equal(c.language(undefined),'en');
  assert.equal(c.language('zh'),'en');
  assert.equal(c.language('zh-CN'),'zh-CN');
  let fallback=false;
  const storage={get(){throw Error()},async update(){throw Error()}};
  assert.equal(c.load(storage,'key','en',()=>{fallback=true;}),'en');
  assert.ok(fallback);
  assert.equal(await c.persist(storage,'key','zh-CN'),false);
});
