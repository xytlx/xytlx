'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const core = fs.existsSync(__dirname + '/../adapter/core.cjs') ? require('../adapter/core.cjs') : {}
const req = (id, endpoint = '/a') => ({ id, name:'List', method:'GET', endpoint, headers:[] })
const coll = (...requests) => ({name:'North', folders:[], requests})
const pack = value => core.split(JSON.stringify(value))
const original = [coll(req('one'), req('one','/b'), req(null)), {...coll(), folders:[coll(req(null),req('two'))]}]
const bad = (p, code) => assert.rejects(p, e=>e.code===code)
test('exact bytes including BOM, duplicate ids, scripts as text, escaped strings and large numbers', async()=>{
  assert.equal(typeof core.split, 'function')
  const input = '\uFEFF \n'+JSON.stringify(original,null,2).replaceAll('\n','\r\n')
    .replace('"headers"', '"x":900719925474099388,"testScript":"throw 1","note":"\\u00e9 } ] \\"","headers"')+'\n'
  const p = await core.split(input)
  assert.equal(p.rows.length,5)
  assert.equal(p.duplicates,2)
  assert.equal(new Set(p.rows.map(r=>r.path)).size,5)
  const result = await core.check(p.parts)
  assert.equal(result.text,input)
  assert.deepEqual(result.changes,[])
})
test('changing one endpoint leaves every other part and all paths alone', async()=>{
  const a = await pack(original)
  const b = await pack(JSON.parse(JSON.stringify(original).replace('/b','/books')))
  assert.deepEqual([...a.parts.keys()],[...b.parts.keys()])
  assert.deepEqual([...a.parts.keys()].filter(k=>a.parts.get(k)!==b.parts.get(k)).sort(),['index.json',a.rows[1].path])
  const changed = new Map(a.parts).set(a.rows[1].path,b.parts.get(b.rows[1].path))
  const r = await core.check(changed)
  assert.deepEqual(r.changes,[a.rows[1].path])
  assert.deepEqual(JSON.parse(r.text),JSON.parse(b.text))
})
test('empty folders, special keys, path-like names, unnamed id and reordered requests', async()=>{
  const obj = {...coll(req('blue'),req('red')),folders:[coll()],name:'../CON'}
  obj.requests[1].name='../../恶意:<svg>'
  const a=await pack(obj)
  assert.match(a.rows[1].path,/^requests\/[a-z0-9-]+\.json$/)
  obj.requests.reverse()
  assert.equal((await pack(obj)).rows[0].path,a.rows[1].path)
  const text='{"name":"empty","__proto__":{"pollute":1},"folders":[],"requests":[]}'
  assert.equal((await core.check((await core.split(text)).parts)).text,text)
  assert.equal({}.pollute,undefined)
})
test('missing, extra and tampered references cannot be joined', async()=>{
  const {parts,rows}=await pack(original)
  const missing=new Map(parts)
  missing.delete(rows[0].path)
  await bad(core.check(missing),'missing')
  await bad(core.check(new Map(parts).set('other','{}')),'extra')
  for (const path of ['../x','C:/x','requests/../../x','requests/a\\b','/share','requests/%2e','requests/aux.json',rows[1].path]) {
    const i=JSON.parse(parts.get('index.json'))
    i.files[0].path=path
    await bad(core.check(new Map(parts).set('index.json',JSON.stringify(i))),'path')
  }
  const index=JSON.parse(parts.get('index.json'))
  index.layout[0]+=' '
  await bad(core.check(new Map(parts).set('index.json',JSON.stringify(index))),'index')
})
test('reject malformed collections, ambiguous keys, excessive depth and broken request parts', async()=>{
  for(const text of ['','[]','{}','null','{"requests":[],"reques\\u0074s":[]}',JSON.stringify(coll(1)),
    JSON.stringify({...coll(),folders:{}}),'['.repeat(150)+']'.repeat(150)]) await assert.rejects(core.split(text))
  const p=await pack(original)
  for(const text of ['{}','null','{} , {}','[]']) await assert.rejects(core.check(new Map(p.parts).set(p.rows[0].path,text)))
})
test('credentials blocked in metadata, values, URLs, JSON bodies and edited parts', async()=>{
  for(const data of [{auth:{token:'sample'}},{apiKey:'demo'},{password:'demo'},
    {headers:[{key:'Authorization',value:'Bearer demo'}]},{headers:[{key:'X-Api-Key',value:'demo'}]},
    {endpoint:'https://test.invalid/?access_token=demo'},{endpoint:'https://guest:demo@test.invalid'},
    {variables:[{key:'secret',initialValue:'demo'}]}, {body:{body:'{"password":"demo"}'}},
    {headers:[{name:'X-Auth-Token',value:'example'}]}, {auth:'example'}, {bearer:'demo'},
    {endpoint:'https://test.invalid/?key=example'}, {query:'?api%5Fkey=example'},
    {auth:{authType:'api-key',key:'X-App',value:'demo'}}, {secretKey:'demo'}]){
    await bad(pack({...coll(),...data}),'secret')
    const p=await pack(coll(req(1)))
    await bad(core.check(new Map(p.parts).set(p.rows[0].path,JSON.stringify({...req(1),...data}))),'secret')
  }
  await pack({...coll({...req(1),name:'Basic search'}),auth:{token:'<<TOKEN>>'},headers:[{key:'Authorization',value:'Bearer {{KEY}}'}]})
})
