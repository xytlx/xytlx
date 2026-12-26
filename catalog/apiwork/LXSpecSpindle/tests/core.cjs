'use strict'
const test = require('node:test')
const a = require('node:assert/strict')
const fs = require('node:fs')
const engine = fs.existsSync(__dirname+'/../adapter/core.cjs') ? require('../adapter/core.cjs') : {}
const run = (...args) => engine.review(...args)
const spec = paths => ({openapi:'3.1.0',info:{title:'Survey',version:'1'},paths})
const body = example => ({content:{'application/json':{example}}})
const post = (id,value) => ({post:{operationId:id,requestBody:body(value)}})
const q = (name,example) => ({in:'query',name,example})
const round = result => JSON.parse(JSON.stringify(result.collection))
test('local escaped pointer, inherited query override, path and named body',()=>{
 const s=spec({'/rocks/{id}':{parameters:[q('n',10),{in:'path',name:'id',example:'A'}],
  post:{parameters:[q('n',0),q('tag','a & b')],requestBody:{$ref:'#/components/requestBodies/a~1b~0%20x'}}}})
 s.components={requestBodies:{'a/b~ x':{content:{'application/json':{examples:{sample:{$ref:'#/components/examples/x'}}}}}},examples:{x:{value:{m:false}}}}
 const c=run(s).collection,r=c.item[0].request
 a.match(c.info.schema,/v2\.1\.0/);a.equal(r.method,'POST')
 a.equal(r.url.raw,'{{baseUrl}}/rocks/:id?n=0&tag=a%20%26%20b')
 a.equal(r.url.variable[0].value,'A');a.deepEqual(JSON.parse(r.body.raw),{m:false})
})
test('empty examples have distinct JSON values',()=>{
 for(const v of [null,0,false,'',[],{}]) a.deepEqual(JSON.parse(run(spec({'/a':post('a',v)})).collection.item[0].request.body.raw),v)
 a.deepEqual(run(spec({})).collection.item,[])
})
test('3.0 schema fallback and all eight methods',()=>{
 const s=spec({'/':Object.fromEntries('get put post delete options head patch trace'.split(' ').map(m=>[m,{}]))})
 s.openapi='3.0.3';s.paths['/'].post.requestBody={content:{'application/json':{schema:{type:'object',properties:{n:{default:0},flag:{type:'boolean'},id:{readOnly:true}}}}}}
 const output=run(s).collection.item
 a.equal(output.length,8);a.deepEqual(JSON.parse(output.find(x=>x.request.method==='POST').request.body.raw),{n:0,flag:false})
})
test('reject YAML, unsupported versions, malformed paths and dangerous refs',()=>{
 a.throws(()=>engine.parse('openapi: 3'),/JSON/)
 a.throws(()=>run({openapi:'3.2.0',paths:{}}),/VERSION/)
 a.throws(()=>run(spec({'bad':{get:{}}})),/PATH/)
 for(const [ref,reason] of [['#/missing','POINTER'],['#/other/~2','POINTER'],['other.json#/X','EXTERNAL'],['#/other','CYCLE'],['#','CYCLE'],['#/constructor','POINTER']]){
   a.throws(()=>run({...spec({}),other:{$ref:ref}}),new RegExp(reason))
 }
 a.throws(()=>run({...spec({}),a:{$ref:'#/b'},b:{$ref:'#/a'}}),/CYCLE/)
})
test('sensitive data, servers, script and auth never carried from inputs',()=>{
 const s=spec({'/a':post('a',{secret:'private-example',nested:[{password:'private-example'}],plain:'{{vault:name}}'})})
 s.servers=[{url:'https://private-example.invalid'}];s.paths['/a'].post.parameters=[q('api_key','private-example')]
 const c=round(run(s));c.event=[{script:{exec:['private-example']}}];c.item[0].request.auth={type:'private-example'}
 a.doesNotMatch(JSON.stringify(run(s,c)),/private-example|vault:name/)
})
test('smart merge keeps edited values across route move, updates untouched ones and repeats',()=>{
 const op=post('send',{x:1});op.post.parameters=[q('a',1),q('b',2)]
 const c=round(run(spec({'/a':op})))
 c.item[0].request.body.raw='{"mine":0}';c.item[0].request.url.query[0].value='0'
 const next=post('send',{x:2});next.post.parameters=[q('a',5),q('b',6),q('c',3)]
 const s=spec({'/b':next}),before=JSON.stringify(c),r=run(s,c)
 a.equal(r.rows[0].match,'id');a.equal(r.rows[0].status,'changed')
 const item=r.collection.item[0].request
 a.equal(item.url.raw,'{{baseUrl}}/b?a=0&b=6&c=3')
 a.deepEqual(JSON.parse(item.body.raw),{mine:0})
 a.deepEqual(run(s,round(r)).collection,r.collection)
 a.equal(JSON.stringify(c),before)
 a.deepEqual(JSON.parse(run(s,c,{strategy:'spec'}).collection.item[0].request.body.raw),{x:2})
 a.equal(run(s,c,{choices:{'POST /b':'local'}}).collection.item[0].request.url.query[1].value,'2')
})
test('route fallback, old-only retained until explicit choice, invalid plans rejected',()=>{
 const c=round(run(spec({'/old':{get:{}},'/a':post('v1',1)})))
 const s=spec({'/a':post('v2',2)})
 const r=run(s,c)
 a.equal(r.rows[0].match,'route');a.equal(r.rows[1].status,'removed')
 a.equal(r.collection.item.length,2)
 a.equal(run(s,c,{choices:{'GET /old':'drop'}}).collection.item.length,1)
 a.throws(()=>run(s,c,{choices:{'GET /other':'drop'}}),/PLAN/)
 a.throws(()=>run(s,c,{choices:{'POST /a':'drop'}}),/PLAN/)
})
test('crossed, duplicate and many-to-one keys never silently overwrite',()=>{
 const c=round(run(spec({'/a':post('a',1),'/b':post('b',2)})))
 for(const paths of [{'/b':post('a',3)},{'/x':post('a',1),'/y':post('a',2)},{'/x':post('a',1),'/a':post('z',2)}]){
  const s=spec(paths),r=run(s,c)
  a.equal(r.collection,null);a.ok(r.conflicts);a.ok(r.rows.some(x=>x.status==='conflict'))
  a.deepEqual(run(s,c,{hold:true}).collection.item,c.item)
 }
})
test('nested plain collection, query and JSON body treated as manual',()=>{
 const c={item:[{name:'Folder',item:[{name:'local',request:{method:'POST',url:'https://example.invalid/a?take=2',body:{mode:'raw',raw:'false'}}}]}]}
 const r=run(spec({'/a':post('upload',true)}),c)
 a.equal(r.collection.item[0].request.body.raw,'false');a.equal(r.collection.item[0].request.url.query[0].value,'2')
 a.throws(()=>run(spec({}),{item:[{request:'garbage'}]}),/BASE/)
})
test('schema reference expansion is bounded, malformed input is rejected',()=>{
 const s=spec({});a.throws(()=>engine.parse(' '.repeat(9*1024*1024)),/LIMIT/)
 s.paths['/a']={get:{parameters:'bad'}};a.throws(()=>run(s),/SPEC/)
 const d=spec({});d.defs=[{type:'string',example:'w'}]
 for(let i=0;i<24;i++)d.defs.push({properties:{a:{$ref:'#/defs/'+i},b:{$ref:'#/defs/'+i}}})
 d.paths['/b']={post:{requestBody:{content:{'application/json':{schema:{$ref:'#/defs/24'}}}}}}
 a.throws(()=>run(d),/LIMIT/)
})
test('passes is a count, pass and password are sensitive',()=>{
 const {collection}=run(spec({'/a':post('a',{passes:3,pass:'example',password:'test'})}))
 a.deepEqual(JSON.parse(collection.item[0].request.body.raw),{passes:3,pass:'[redacted]',password:'[redacted]'})
})
test('no body is distinct from explicit null, and smart preserves a removed body',()=>{
 const s=spec({'/a':post('a',null)})
 const c=round(run(s))
 delete c.item[0].request.body
 a.equal(run(s,c).collection.item[0].request.body,undefined)
 a.equal(run(s,c,{strategy:'spec'}).collection.item[0].request.body.raw,'null')
})
test('an incoming request without metadata cannot turn a null file into an empty old collection',()=>{
 a.throws(()=>run(spec({}),null),/BASE/)
})
test('conflicting old IDs must not poison a route match with another request',()=>{
 const c=round(run(spec({'/a':post('a',1),'/b':post('b',2)})))
 c.item[1].request.description=c.item[0].request.description
 const r=run(spec({'/b':post('a',3)}),c)
 a.equal(r.conflicts,1);a.equal(r.collection,null)
})

test('external examples, unsupported media and internal pointer cycles fail before export',()=>{
 const s=spec({'/a':post('go',1)})
 s.paths['/a'].post.requestBody.content={'application/json':{examples:{p:{externalValue:'elsewhere.json'}}}}
 a.throws(()=>run(s),/EXTERNAL/)
 s.paths['/a'].post.requestBody.content={'text/plain':{example:'hi'}}
 a.throws(()=>run(s),/MEDIA/)
 a.throws(()=>run({...spec({}),data:{a:[{$ref:'#/data/a/0'}]}}),/CYCLE/)
})
test('password formats and write-only samples cannot leak examples',()=>{
 const op={requestBody:{content:{'application/json':{schema:{properties:{
   code:{format:'password',example:'mask-this'},note:{writeOnly:true,default:'mask-this'}
 }}}}}}
 a.doesNotMatch(JSON.stringify(run(spec({'/a':{post:op}}))),/mask-this/)
})
test('idempotent normalization for colon actions and path variables',()=>{
 const s=spec({'/items/{id}:find':{get:{parameters:[{in:'path',name:'id',example:'2'}]}}})
 const c=round(run(s))
 const r=run(s,c)
 a.equal(r.rows.length,1);a.equal(r.rows[0].status,'same')
 a.deepEqual(r.collection,c)
})
test('smart merge respects a hand-deleted query value and leaves new parameters available',()=>{
 const s=spec({'/a':{get:{parameters:[q('size',1)]}}})
 const c=round(run(s));c.item[0].request.url.query=[]
 s.paths['/a'].get.parameters.push(q('unit','m'))
 const r=run(s,c)
 a.equal(r.collection.item[0].request.url.raw,'{{baseUrl}}/a?unit=m')
 a.ok(r.rows[0].manual.includes('query.size'))
})
test('refuse disabled query input instead of silently enabling it',()=>{
 const c=round(run(spec({'/a':{get:{parameters:[q('size',1)]}}})))
 c.item[0].request.url.query[0].disabled=true
 a.throws(()=>run(spec({}),c),/BASE/)
})
test('export can be reloaded within operation limits',()=>{
 const lots=prefix=>spec(Object.fromEntries(Array.from({length:501},(_,i)=>['/'+prefix+i,{get:{}}])))
 a.throws(()=>run(lots('a'),round(run(lots('b')))),/LIMIT/)
})
