'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {spawnSync}=require('node:child_process')
const fs=require('node:fs')
const path=require('node:path')
const os=require('node:os')
function setup(t) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'beryl-'))
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
  const base=process.env.BERYL_ADAPTER || path.join(__dirname,'../adapter')
  for(const f of ['main.cjs','core.cjs']) fs.copyFileSync(path.join(base,f),path.join(dir,f))
  const run=(...args)=>spawnSync(process.execPath,['main.cjs',...args],{cwd:dir,encoding:'utf8',timeout:10000})
  const file=name=>path.join(dir,name)
  return {run,read:name=>fs.readFileSync(file(name),'utf8'),write:(name,s)=>fs.writeFileSync(file(name),s),
    exists:name=>fs.existsSync(file(name))}
}
test('real file export and mapped reconstruction never run code or replace files',t=>{
  const {read,write,run,exists}=setup(t)
  const original=JSON.stringify({nbformat:4,nbformat_minor:5,metadata:{title:'一'},
    cells:[{cell_type:'code',source:'raise ValueError("完成")',metadata:{},id:'xy',
      outputs:[{output_type:'stream',name:'stdout',text:'cached'}],execution_count:7}]})
  write('手稿.ipynb',original)
  const out=run('手稿.ipynb','a.py','--map','a.json')
  assert.equal(out.status,0,out.stderr)
  assert.match(out.stdout,/output/i)
  assert.equal(read('手稿.ipynb'),original)
  assert.match(read('a.py'),/完成/)
  assert.equal(run('a.py','b.ipynb','--map','a.json').status,0)
  assert.deepEqual(JSON.parse(read('b.ipynb')),JSON.parse(original))
  write('x.py',read('a.py').replace('完成','变化'))
  assert.equal(run('x.py','edit.ipynb','--map','a.json').status,0)
  assert.deepEqual(JSON.parse(read('edit.ipynb')).cells[0].outputs,[])
  assert.equal(run('a.py','safe.ipynb','--map','a.json','--clear-outputs').status,0)
  assert.equal(JSON.parse(read('safe.ipynb')).cells[0].execution_count,null)
  assert.notEqual(run('手稿.ipynb','new.py','--map','a.json').status,0)
  assert.ok(!exists('new.py'))
  assert.notEqual(run('x.py','手稿.ipynb').status,0)
  assert.equal(read('手稿.ipynb'),original)
})
test('language, help, invalid arguments, corrupt UTF-8 and JSON, no partial outputs',t=>{
  const {run,write,exists}=setup(t)
  assert.match(run('--help').stdout,/Usage/)
  assert.match(run('--lang','zh-CN','--help').stdout,/用法/)
  assert.match(run('--help').stdout,/用法/)
  assert.match(run('--lang','en','--help').stdout,/Usage/)
  write('.beryl-language','other')
  assert.match(run('--help').stdout,/Usage/)
  write('a.ipynb','{')
  assert.match(run('a.ipynb','z.py','--lang','zh-CN').stderr,/格式/)
  write('bad.py',Buffer.from([255,254]))
  for(const args of [['bad.py','z.ipynb'],['a.ipynb','z.ipynb'],['--map'],['--bad'],['--lang','fr']]){
    assert.notEqual(run(...args).status,0)
  }
  assert.ok(!exists('z.ipynb') && !exists('z.py'))
})
