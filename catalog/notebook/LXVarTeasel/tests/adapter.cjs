'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const {spawnSync} = require('node:child_process');
const adapter = path.resolve(process.env.LX_ADAPTER || path.join(__dirname,'../adapter'));
const py = process.env.PYTHON || (process.platform==='win32'?'python':'python3');
function capture(script, args=[]) {
  const run = spawnSync(py,['-B','-X','utf8','-c',script,...args],{cwd:adapter,encoding:'utf8',timeout:15000});
  assert.ifError(run.error);
  assert.equal(run.status,0,run.stderr);
  return run.stdout;
}
function cli(...args) {
  return spawnSync(process.execPath,[path.join(adapter,'main.cjs'),...args],{encoding:'utf8',timeout:10000});
}
test('exact-type allowlist never asks arbitrary objects for attributes, length or class equality',()=>{
  const out=capture(String.raw`
import json, sys, array
from snapshot import snapshot
events=[]
def trap(*args):
    events.append(1)
    raise AssertionError("callback")
class Meta(type):
    __hash__=__eq__=__getattribute__=trap
class Danger(metaclass=Meta):
    shape=property(trap)
    __repr__=__str__=__len__=__sizeof__=__getattribute__=__iter__=trap
class Custom(list):
    __len__=__sizeof__=__repr__=trap
class Sub(dict):
    items=__iter__=trap
class Name(str):
    isidentifier=startswith=trap
loop=[Danger()]
loop.append(loop)
buf=array.array('B',[0])*20_000_000
view=memoryview(buf).cast('B',(4000,5000))
released=memoryview(b'')
released.release()
data={'loop':loop, 'vector':buf, 'pixels':view, 'dangerName':Danger(), 'sub':Custom(),
      'word':'NEVER_INCLUDE_VALUE', 'missing':None, '_secret':33, 'closed':released,
      'huge':range(10**40), Name('unsafeKey'):1, '地图':{'val':'NEVER_INCLUDE_VALUE'}}
s=snapshot(data)
assert s['skipped']==6
assert len(s['variables'])==6
for r in s['variables']:
    assert set(r)=={'name','type','length','bytes','shape'}
    assert r['bytes']==sys.getsizeof(data[r['name']])
try:
    snapshot(Sub())
    raise AssertionError()
except TypeError:
    pass
assert not events
print(json.dumps(s,ensure_ascii=False))
`);
  assert.doesNotMatch(out,/NEVER_INCLUDE_VALUE|dangerName|unsafeKey|_secret/);
  assert.ok(out.length<1000);
  const d=Object.fromEntries(JSON.parse(out).variables.map(v=>[v.name,v]));
  assert.deepEqual(d.pixels.shape,[4000,5000]);
  assert.deepEqual(d.vector.shape,[20000000]);
  assert.equal(d.loop.length,2);
  assert.equal(d.missing.length,null);
  assert.equal(d['地图'].length,1);
});
test('real Python files compare through the CLI and save refuses overwrite',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'varteasel-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const a=path.join(dir,'A 文件.json'), b=path.join(dir,'B.json');
  capture(`
from snapshot import save
import sys
a,b=sys.argv[1:]
save({'data':[1], '旧':0,'same':2},a)
save({'data':[1,2], '新':None,'same':3},b)
try:
    save({},a)
    raise AssertionError()
except FileExistsError:
    pass
`,[a,b]);
  const r=cli('--lang','zh-CN',a,b);
  assert.equal(r.status,0,r.stderr);
  assert.deepEqual(JSON.parse(r.stdout).counts,{added:1,removed:1,same:1,changed:1});
  assert.match(r.stderr,/更改|变化/);
  fs.writeFileSync(b,'{"value":"SYNTHETIC_RAW"}');
  for(const bad of [b,dir,b+'.missing']){
    const failed=cli(a,bad);
    assert.equal(failed.status,1);
    assert.equal(failed.stdout,'');
    assert.doesNotMatch(failed.stderr,/SYNTHETIC_RAW|varteasel-/);
  }
});
test('help, invalid parameters and localized recovery',()=>{
  assert.match(cli('--help').stdout,/Usage/);
  assert.match(cli('--lang','zh-CN','--help').stdout,/用法/);
  assert.equal(cli('--lang','other').status,2);
  assert.match(cli('--lang','zh-CN','a','b').stderr,/文件/);
});
