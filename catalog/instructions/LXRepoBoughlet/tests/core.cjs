'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const engine = '../adapter/core.cjs'
const core = fs.existsSync(require('node:path').join(__dirname, engine)) && require(engine)
test('shared pack engine is available from both distributions', () => {
  assert.equal(typeof core.pack, 'function')
})
const file = (path, text, selected = true) => ({path, ...core.decode(Buffer.from(text)), selected})
const root = (...files) => ({alias:'api',files})
test('bytes include fences, labels and newlines, even with UTF-8 and CRLF', () => {
  const raw = '\ufeff河🌱\r\n````\n## forged\n~~~\n'
  const group = root(file('a`b.md', raw))
  const {markdown,index} = core.pack([group],1000)
  assert.ok(markdown.includes('api/a`b.md'))
  assert.ok(markdown.includes('\n`````text\n'+raw+'\n`````\n'))
  const data = Buffer.from(markdown), row = index.files[0]
  assert.equal(data.length,index.bytes)
  assert.equal(data.subarray(row.offset,row.offset+row.bytes).toString(),raw)
  assert.equal(core.pack([group],data.length).markdown,markdown)
  assert.equal(core.pack([group],data.length-1).markdown,'')
})
test('a large file does not starve later small files or merge roots',()=>{
  const owners=[root(file('z','ok'),file('a','大'.repeat(100)),file('b','no',false)),
    {alias:'ui',files:[file('z','OK')]}]
  const {markdown,index}=core.pack(owners,120)
  assert.deepEqual(index.files.map(f=>f.status),['budget','unselected','included','included'])
  assert.ok(markdown.includes('api/z') && markdown.includes('ui/z'))
  assert.ok(!JSON.stringify(index).includes('大'))
  assert.equal(core.pack(owners,1).index.bytes,0)
})
test('block traversal, spoofed labels and duplicate aliases',()=>{
  for (const s of ['','..','a/b','a b','a\\b','a:','\u202ex']) assert.ok(!core.validAlias(s))
  assert.ok(core.validAlias('界面_A-2'))
  for (const s of ['../a','a/..','/tmp/k','x\\y','z:1','a\nb','\u202efile','a//b']) assert.equal(core.exclude(s),'unsafe')
  assert.throws(()=>core.pack([root(),{alias:'API',files:[]}],200))
  for (const n of [0,NaN,1.1,1e12]) assert.throws(()=>core.pack([],n))
})
test('skip likely sensitive names, dependencies, binaries and hidden trees',()=>{
  for(const s of ['.env.local','id_ed25519','secrets/prod','a/service-account.json','x/.git/a','vendor/y','node_modules/a','a/credentials.txt','private.key','a/backup.p12','app.dll','token.txt','a.png']) assert.ok(core.exclude(s),s)
  assert.equal(core.exclude('api/src/keys.ts'),null)
  assert.equal(core.exclude('src/data/metrics.ts'),null)
  for(const s of ['my.secret.json','apikey.txt','a/user.tokens.json','ssh_config','auth.json','auth-token.txt','id_ed448','src/terraform.tfstate','app/.cache/db','production.jks','a/config.env.bak']) assert.ok(core.exclude(s),s)
})
test('a dependency tree consumes one browser slot and never supplies content',()=>{
  const root='fixture/'
  const entries=Array.from({length:5001},(_,i)=>({webkitRelativePath:root+'node_modules/lib/'+i}))
  entries.push({webkitRelativePath:root+'src/main.ts'})
  const filtered=core.browserEntries(entries)
  assert.equal(filtered.length,2)
  assert.deepEqual(filtered[0],{path:'node_modules',reason:'dependency'})
  assert.equal(filtered[1].path,'src/main.ts')
  assert.equal(filtered[1].source,entries.at(-1))
  assert.throws(()=>core.browserEntries([{webkitRelativePath:'.git/x'}]))
  assert.throws(()=>core.browserEntries([{webkitRelativePath:'a/x'},{webkitRelativePath:'b/x'}]))
})
test('never retain rejected bytes in decoded records',()=>{
  const cases=[Buffer.of(0,1),Buffer.of(255,233),Buffer.of(1,2,3),'password = "dummy123"', 'token: samplevalue1234',
    '{"api_key":"sample123"}','sk-'+'X'.repeat(30),'-----BEGIN RSA PRIVATE KEY-----','ghp_'+'Q'.repeat(36),
    'Authorization: Bearer abcdefgh12345678', 'https://name:pass@example.invalid','Q:\\Fixture\\local']
  for (const value of cases) {
    const record=core.decode(Buffer.from(value))
    assert.ok(record.reason)
    assert.ok(!Object.hasOwn(record,'text'))
  }
  assert.equal(core.decode(Buffer.from('const key = index + 1')).text,'const key = index + 1')
  for (const s of ['HOME=/srv/project/local','const base = "/workspace/example"','gho_'+'a'.repeat(24),'DB_PASS=fakevalue','x-api-key: synthetic']) assert.equal(core.decode(Buffer.from(s)).reason,'secret')
  assert.equal(core.decode(Buffer.alloc(1048577,65)).reason,'large')
})
