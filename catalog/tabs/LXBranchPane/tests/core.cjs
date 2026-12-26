const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const C = require('../extension/core.js')
const tab = (id, openerTabId, windowId=1) => ({
  id, openerTabId, windowId, title:'Title '+id, url:'https://user:pass@a.example/hidden?q=secret#fragment'
})
const sample = () => C.observe([tab(10),tab(22,10),tab(33,22),tab(44,10),tab(55)],1,99)
test('scope, unknown vs missing, restricted content',()=>{
  const a=C.observe([tab(2,3),tab(3,undefined,2),tab(4),tab(7),{...tab(8),url:'chrome://settings/',title:'Hidden'}],1,7)
  assert.deepEqual(a.map(n=>n.id),[2,4,8])
  assert.deepEqual(a.map(n=>n.status),['missing','unknown','unknown'])
  assert.equal(a[2].restricted,true)
  assert.equal(a[2].title,'')
  assert.equal(a[0].host,'a.example')
})
test('only observed removal permits closed, fresh opener wins',()=>{
  const before=sample()
  const now=C.observe([tab(22),tab(33,22)],1,99,before,new Set([10]))
  assert.equal(now[0].status,'closed')
  assert.equal(C.observe([tab(22)],1,99,now)[0].status,'closed')
  assert.equal(C.observe([tab(22)],1,99,before)[0].status,'missing')
  assert.equal(C.observe([tab(22,33),tab(33)],1,99,now)[0].parent,33)
})
test('retain witnessed closure even when the browser reassigns a child',()=>{
  const a=C.observe([tab(10),tab(33,10)],1,99,sample(),new Set([22]))
  assert.equal(a[1].parent,10)
  assert.equal(a[1].reassigned,true)
  const b=C.observe([tab(10),tab(33,10)],1,99,a)
  assert.equal(b[1].reassigned,true)
  assert.equal(C.read(C.save(b,new Map(),new Set(),33,true)).records[1].reassigned,true)
})
test('break all cycle edges, preserve other edges and reject duplicate identity',()=>{
  const n=C.observe([tab(1,2),tab(2,1),tab(3,3),tab(4,3)],1,99)
  assert.deepEqual(n.map(x=>x.status),['cycle','cycle','cycle','linked'])
  assert.deepEqual(C.tree(n).rows.map(x=>x.depth),[0,0,0,1])
  assert.throws(()=>C.observe([tab(1),tab(1)],1,99))
})
test('title search crosses a fold with ancestors, no changes to folds',()=>{
  const f=new Set([10]), t=C.tree(sample())
  assert.deepEqual(C.visible(t,f,'').map(x=>x.id),[10,55])
  assert.deepEqual(C.visible(t,f,'tITLE 33').map(x=>x.id),[10,22,33])
  assert.equal(f.size,1)
  assert.equal(t.nodes.get(10).count,3)
})
test('manual changes cannot modify evidence, loop or target absent tab',()=>{
  const a=sample(), m=new Map([[22,55]])
  assert.deepEqual(C.path(C.tree(a,m),33).map(x=>x.id),[55,22,33])
  assert.equal(a[1].parent,10)
  assert.throws(()=>C.tree(a,new Map([[10,33]])))
  assert.throws(()=>C.tree(a,new Map([[10,77]])))
  assert.equal(C.tree(a,new Map([[22,null]])).nodes.get(22).depth,0)
})
test('portable remapped snapshot preserves overrides, selected and folds, no sensitive URL components',()=>{
  const a=sample()
  const raw=C.save(a,new Map([[22,55]]),new Set([10]),33,true)
  assert.doesNotMatch(raw,/user|pass|secret|hidden|fragment|windowId|openerTabId|https:/i)
  const b=C.read(raw)
  assert.equal(b.selected,3)
  assert.deepEqual([...b.folded],[1])
  assert.equal(b.manual.get(2),5)
  assert.equal(b.records[1].parent,1)
  assert.equal(C.save(b.records,b.manual,b.folded,b.selected,true),raw)
  assert.doesNotMatch(C.save(a,new Map(),new Set(),10,false),/Title/)
})
test('protect URL-like titles and reject malformed snapshots',()=>{
  const n=C.observe([{...tab(1),title:'https://u:p@a.example/a?QUERY#xx'},{...tab(2),title:'Results?auth=QUERY'}],1,99)
  assert.doesNotMatch(JSON.stringify(n),/QUERY|u:p|#xx/)
  const s=JSON.parse(C.save(n,new Map(),new Set(),1,true))
  for(const x of [{}, {...s,version:2},{...s,tabs:[s.tabs[0],s.tabs[0]]},{...s,tabs:[{...s.tabs[0],host:'x.example/?q=t'}]}]) assert.throws(()=>C.read(JSON.stringify(x)))
  assert.throws(()=>C.read('['))
})
test('preserve ordinary titles, suppress query strings and unsafe non-web title fallbacks',()=>{
  const a=C.observe([{...tab(1),title:'Guide #3 — What grows here?'},{...tab(2),title:'site.example/path?topic=private'},{...tab(3),title:'data:text/plain,hidden-data'}],1,99)
  assert.equal(a[0].title,'Guide #3 — What grows here?')
  assert.doesNotMatch(JSON.stringify(a),/private|hidden-data/)
})
test('import repairs raw missing links and cycles but rejects broken manual edits',()=>{
  const s=JSON.parse(C.save(sample(),new Map(),new Set(),10,true))
  s.tabs[0].parent=2
  s.tabs[0].status='linked'
  s.tabs[3].parent=99
  const {records}=C.read(JSON.stringify(s))
  assert.deepEqual(records.map(x=>x.status),['cycle','cycle','linked','missing','unknown'])
  s.tabs[0].view=1
  assert.throws(()=>C.read(JSON.stringify(s)))
  s.tabs[0].view=99
  assert.throws(()=>C.read(JSON.stringify(s)))
})
test('iterative deep paths, no stack overflow',()=>{
  const a=C.observe(Array.from({length:5000},(_,i)=>tab(i+1,i||undefined)),1,0)
  const t=C.tree(a)
  assert.equal(C.path(t,5000).length,5000)
  assert.equal(C.visible(t,new Set([1]),'Title 5000').length,5000)
})
test('only declared local scripts with tabs permission',()=>{
  const dir=path.join(__dirname,'../extension')
  const m=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json')))
  assert.equal(m.manifest_version,3)
  assert.deepEqual(m.permissions,['tabs'])
  assert.ok(!m.host_permissions&&!m.content_scripts)
  for(const k of [m.background.service_worker,'live.js','app.js']){
    assert.doesNotMatch(fs.readFileSync(path.join(dir,k),'utf8'),/tabs\.(move|remove|discard|duplicate)\(|\bfetch\(|XMLHttpRequest|\.innerHTML\s*=/)
  }
})
