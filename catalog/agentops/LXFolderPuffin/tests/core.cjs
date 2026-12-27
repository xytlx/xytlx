'use strict'
const test=require('node:test'), a=require('node:assert/strict')
const D=require('../adapter/core.cjs')
test('conflicting alphabetic case and malformed metadata cannot bypass visibility',()=>{
 const input=[{full_name:'bay/risk',visibility:'public',Private:true},{full_name:'bay/hide',VISIBILITY:'internal',private:false}]
 a.equal(D.build({inventory:JSON.stringify(input)}).skipped,2)
})
test('level six stays distinct from its Markdown parent',()=>{
 const inventory='bay/last'
 const r=D.build({inventory,confirmLinks:true,rules:[{field:'name',value:'last',folder:'a/b/c/d/e/f'}]})
 a.match(r.markdown,/###### e[^\n]+f/)
})
test('caps and boundary codes do not truncate valid data',()=>{
 const rows=Array.from({length:1000},(_,i)=>({full_name:'bay/r'+i,private:false}))
 const r=D.build({inventory:JSON.stringify(rows)})
 a.equal(r.unclassified.length,1000)
 a.match(r.markdown,/bay\/r999/)
 const project=D.create({inventory:JSON.stringify(rows)}).project
 a.deepEqual(D.restore(JSON.parse(JSON.stringify(project))),project)
})
const row=(n,extra={})=>({full_name:'bay/'+n,private:false,...extra})
const sample=JSON.stringify([row('reef',{language:'Rust',topics:['map']}), row('reef-kit'),row('ice',{language:'Rust'}),row('mist')])
const rules=[{field:'topic',value:'map',folder:'Ocean/Charts'},{field:'name',value:'KIT',folder:'Tools'},{field:'language',value:'rust',folder:'Ocean'}]
test('only explicit public rows, never a conflicting duplicate',()=>{
 const inventory=JSON.stringify([row('ok'),row('secret',{private:true}),{full_name:'bay/unknown'},row('ok2',{visibility:'internal'}),row('copy'),row('COPY',{private:true}),row('null',{private:null}),row('bad',{isPrivate:true})])
 const r=D.build({inventory})
 a.deepEqual(r.unclassified,['bay/ok']);a.equal(r.skipped,7)
 a.doesNotMatch(JSON.stringify(r),/secret|unknown|copy/i)
})
test('CSV quotes, BOM, embedded line break and topic',()=>{
 const r=D.build({inventory:'\uFEFFfull_name,visibility,description,topics\r\nbay/log,public,"wind, ""north""\nwest","ice,map"\r\n',rules})
 a.deepEqual(r.tree[0].children[0].repos,['bay/log'])
 a.match(r.markdown,/north/);a.match(r.markdown,/west/)
 for(const s of ['full_name,private\nbay/a,"false','full_name,private,private\nbay/a,true,false','full_name,private\nbay/a'])a.throws(()=>D.build({inventory:s}))
})
test('strict bare link confirmation and safe origin',()=>{
 const inventory='https://github.com/bay/deep/\nbay/sand'
 a.equal(D.build({inventory}).skipped,2)
 a.deepEqual(D.build({inventory,confirmLinks:true}).unclassified,['bay/deep','bay/sand'])
 for(const url of ['https://github.com.evil/bay/a','https://github.com/bay/..','javascript:foo','bay/a?x','bay/a#x','bay/%20','bay/a/tree','bay/a](x)','../a','bay/..'])a.throws(()=>D.build({inventory:url,confirmLinks:true}))
 a.equal(D.build({inventory:'[{"full_name":"bay/maybe"}]',confirmLinks:true}).skipped,1)
})
test('rules produce ordered nested folders and Markdown',()=>{
 const r=D.build({inventory:sample,rules})
 a.deepEqual(r.tree,[{name:'Ocean',repos:['bay/ice'],children:[{name:'Charts',repos:['bay/reef'],children:[]}]},{name:'Tools',repos:['bay/reef-kit'],children:[]}])
 a.deepEqual(r.unclassified,['bay/mist'])
 a.match(r.markdown,/Charts[\s\S]*\[bay\/reef\]\(https:\/\/github.com\/bay\/reef\)/)
})
test('manual placement wins, save and merge retain order, revoked entries disappear',()=>{
 const p=D.create({inventory:sample,rules}).project
 p.repos[0].manual=p.folders[2].id
 p.repos[3].manual=''
 D.shift(p.repos,p.repos[1],-1)
 const q=D.restore(JSON.parse(JSON.stringify(p)))
 const r=D.merge(q,JSON.stringify([row('reef',{topics:['map']}),row('mist',{language:'Rust'}),row('ice',{private:true}),row('new')])).project
 a.equal(r.folders.length,3);a.deepEqual(D.output(r).tree.map(f=>f.name),['Tools'])
 a.deepEqual(D.output(r).tree[0].repos,['bay/reef-kit','bay/reef'])
 a.deepEqual(D.output(r).unclassified,['bay/mist','bay/new'])
 a.doesNotMatch(D.output(r).markdown,/bay\/ice/)
 a.equal(q.repos.length,4)
})
test('cycle, depth, duplicate siblings, dangling and unsafe projects rejected',()=>{
 const p=D.create({inventory:sample,rules}).project
 for(const patch of [x=>x.folders[0].parent=x.folders[1].id,x=>x.folders[2].name=' ocean ',x=>x.folders[1].id=x.folders[0].id,x=>x.repos[0].manual='missing',x=>x.repos[0].private=true,x=>x.repos[0].full_name='bay/a?x',x=>x.rules[0].folder='absent']) {
  const q=structuredClone(p);patch(q);a.throws(()=>D.restore(q))
 }
 a.throws(()=>D.build({inventory:sample,rules:[{...rules[0],folder:'a/b/c/d/e/f/g'}]}))
})
test('user text cannot add a link, image, script or Markdown heading',()=>{
 const attack='</script><img src=x> [x](javascript:evil)\n# Bad'
 const p=D.create({inventory:JSON.stringify([row('reef',{description:attack})]),title:'[bad](https://evil)'}).project
 const md=D.output(p).markdown
 a.doesNotMatch(md,/<img|\]\(javascript:|\]\(https:\/\/evil|\n# Bad/)
 a.doesNotMatch(D.page(p,'en'),/<img|\]\(javascript:evil\)<script|<\/script><img/)
})
test('invalid or oversized data rejected atomically',()=>{
 for (const inventory of ['',null,'{}','{','[]','x'.repeat(2000001),JSON.stringify(Array(1001).fill(row('a')))])a.throws(()=>D.build({inventory}))
 a.throws(()=>D.build({inventory:sample,rules:[{...rules[0],field:'path'}]}))
})
test('no invented owner or conflicting metadata',()=>{
 for(const r of [{name:'log',private:false},{full_name:'bay/a',html_url:'https://github.com/bay/b',private:false},{name:'a',owner:null,private:false}])a.throws(()=>D.build({inventory:JSON.stringify([r])}))
})
test('ordinary sentence endings remain readable in the Markdown source',()=>{
 a.match(D.build({inventory:JSON.stringify([row('x',{description:'Measure tide.'})])}).markdown,/Measure tide\./)
})
