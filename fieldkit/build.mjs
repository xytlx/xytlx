/** Build a new copy of the offline library from the matching extracted bundle. */
import {readFileSync,writeFileSync,realpathSync,lstatSync} from 'node:fs'
import {resolve,join,sep} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const load=name=>readFileSync(new URL('./'+name,import.meta.url),'utf8').replaceAll('\r\n','\n')
const data=JSON.parse(load('apps.json'))
const {rows,groups,kinds}=data
if(!process.argv[2])throw new Error('Pass the extracted collection directory as the first argument.')
const base=realpathSync(resolve(process.argv[2]))
assert.equal(new Set(rows.map(a=>a.id.toLowerCase())).size,rows.length)
assert.deepEqual(rows.map(r=>r.number),Array.from({length:50},(_,i)=>i+1))
function verify(file,hash){
 const path=join(base,file)
 assert(realpathSync(path).startsWith(base+sep)&&lstatSync(path).isFile(),'Unexpected file location')
 assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'),hash,file)
}
const names=new Set()
for(const r of rows){
 assert.ok(Array.isArray(r.operations)&&(r.kind==='mcp'?r.operations.length>0:r.operations.length===0))
 for(const op of r.operations){
  assert.match(op.key,/^[a-z_]+$/)
  assert.ok(!names.has(op.key));names.add(op.key)
  assert.ok(Array.isArray(op.explain)&&op.explain.length===2&&op.explain.every(v=>typeof v==='string'&&v.trim()))
  assert.equal(op.memoryOnly,r.number===11&&op.key==='index_catalog')
 }
 assert.match(r.id,/^LX[A-Za-z0-9]+$/)
 assert.match(r.group,/^[a-z]+$/)
 assert.ok(groups[r.group]&&kinds[r.kind])
 assert.ok(Array.isArray(r.scope)&&r.scope.length===2&&r.scope.every(t=>typeof t==='string'&&t.length>12))
 assert.equal(r.base,'tools/'+r.group+'/'+r.id+'/')
 for(const [name,hash]of Object.entries(r.hashes))verify(r.base+name,hash)
 const f=[r.id+(r.kind==='native'?'.exe':'.html'),r.id+'-Source.zip','LICENSE','icon.svg','README.md','README.zh-CN.md','docs/preview.png','docs/action.png','docs/zh.png']
 if(r.kind==='extension'){
  f.push('extension/manifest.json')
  const manifest=JSON.parse(readFileSync(join(base,r.base,'extension/manifest.json'),'utf8'))
  assert.equal(manifest.manifest_version,3)
  assert.deepEqual(r.permissions,manifest.permissions||[])
  assert.ok(r.permissions.every(item=>['activeTab','scripting','storage','tabs','tabGroups','sidePanel','contextMenus','offscreen','clipboardWrite'].includes(item)||(r.number===32&&item==='alarms')))
  assert.ok(!manifest.host_permissions&&!manifest.optional_permissions&&!manifest.optional_host_permissions&&!manifest.content_scripts&&!manifest.externally_connectable)
 }else assert.deepEqual(r.permissions,[])
 if(r.adapter)f.push('adapter/main.cjs','adapter/README.md')
 assert.ok(['extension','mcp'].includes(r.kind)&&!r.vsix&&r.adapter===(r.kind==='mcp'))
 for(const k of f)assert.ok(r.hashes[k],k)
}
if(rows.length===50)assert.equal(names.size,50)
const payload={rows:rows.map(({hashes,...r})=>r),groups,kinds}
const script=load('library.js')
assert.ok(!/<\/script/i.test(script))
const output=load('template.html').replace('@@RECORDS@@',()=>JSON.stringify(payload).replaceAll('<','\\u003c')).replace('@@LIBRARY@@',()=>script)
const dest=join(base,'Open.rebuilt.html')
writeFileSync(dest,output,{flag:'wx'})
console.log('Rebuilt the offline directory for '+rows.length+' tools.')
