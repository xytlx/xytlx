'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs'), path = require('node:path'), os=require('node:os')
const {spawnSync} = require('node:child_process')
const main = path.join(process.env.ADAPTER_DIR || path.join(__dirname,'../adapter'),'main.cjs')
function run(...args) {
  return spawnSync(process.execPath,[main,...args],{encoding:'utf8',timeout:15000,env:{...process.env,LX_REPO_BOUGHLET_LANG:'invalid'}})
}
function fixture(t) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sprig-'))
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
  for (const n of ['one','two','outside','one/node_modules','one/.git']) fs.mkdirSync(path.join(dir,n))
  for(const [p,v] of Object.entries({'one/code.md':'树\n```','two/code.md':'leaf','one/a.txt':'not picked',
    'outside/raw':'never read','one/.env':'private','one/a.log':'password=dummy9876','one/node_modules/b':'private',
    'one/.git/z':'private','one/data':Buffer.of(0,4,8)})) fs.writeFileSync(path.join(dir,p),v)
  return {dir,a:path.join(dir,'one'),b:path.join(dir,'two')}
}
test('CLI exists and both help languages work without input',()=>{
  assert.ok(fs.existsSync(main))
  assert.match(run('--help').stdout,/--repo/)
  assert.match(run('--lang','zh-CN','--help').stdout,/目录/)
})
test('explicit picks across roots and JSON accounting agree with Markdown',t=>{
  const {dir,a,b}=fixture(t), args=['--repo','server='+a,'--repo','web='+b,'--pick','server/code.md','--pick','web/code.md']
  const md=run(...args), json=run(...args,'--format','json')
  assert.equal(md.status,0)
  assert.ok(md.stdout.includes('树\n```') && md.stdout.includes('leaf'))
  for(const s of [dir,'dummy9876','private','not picked','never read']) assert.ok(![md.stdout,json.stdout].join('').includes(s))
  const index=JSON.parse(json.stdout)
  assert.equal(index.bytes,Buffer.byteLength(md.stdout))
  assert.deepEqual(index.files.filter(f=>f.status==='included').map(f=>f.alias),['server','web'])
  assert.equal(run(...args,'--limit','1').stdout,'')
  assert.match(run('--repo','x='+a,'--all').stdout,/not picked/)
})
test('linked folders, ancestors and hard-linked files never enter a pack',t=>{
  const {dir,a}=fixture(t), link=path.join(a,'link')
  fs.symlinkSync(path.join(dir,'outside'),link,process.platform==='win32'?'junction':'dir')
  fs.mkdirSync(path.join(dir,'outside','deep'))
  fs.linkSync(path.join(dir,'outside','raw'),path.join(a,'hard'))
  const out=run('--repo','x='+a,'--all','--format','json')
  assert.equal(out.status,0)
  assert.ok(!out.stdout.includes('raw'))
  assert.equal(JSON.parse(out.stdout).files.filter(f=>f.status==='link').length,2)
  for(const p of [link,path.join(link,'deep'),path.join(a,'.git'),path.join(a,'node_modules')]) assert.notEqual(run('--repo','x='+p,'--all').status,0)
  fs.writeFileSync(path.join(a,'local.txt'),a)
  assert.ok(!run('--repo','x='+a,'--all').stdout.includes(a))
})
test('malformed requests fail without partial output or local paths',t=>{
  const {a,dir}=fixture(t)
  for(const args of [[],['--repo','X='+a,'--all'],['--pick','x/../outside/raw'],['--pick','x/missing'],['--limit','1.5','--all'],['--format','csv','--all'],['--all','--pick','x/code.md'],['--wat'],['--repo','q='+path.join(dir,'none'),'--all']]){
    const r=run('--repo','x='+a,...args)
    assert.equal(r.status,2)
    assert.equal(r.stdout,'')
    assert.ok(r.stderr && !r.stderr.includes(dir))
  }
})
