'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const {convert,restore,restoreCall,parse} = require('../adapter/core.cjs')
const schema = parse('{"type":"object","$defs":{"p":{"enum":["a",2,false]}},"properties":{"__proto__":{"$ref":"#/$defs/p"},"q":{"oneOf":[{"type":"null"},{"type":"integer","minimum":0}]}},"required":["q"],"additionalProperties":false}')
const fn = name => ({type:'function',name,description:'<synthetic>',parameters:schema,strict:false})
const ns = (name,tools) => ({type:'namespace',name,tools,description:'Group'})
const defs = {
  responses:[fn('pick')],
  chat:[{type:'function',function:{name:'pick',parameters:schema,strict:true}}],
  mcp:{tools:[{name:'pick',inputSchema:schema,title:'Sample',annotations:{readOnlyHint:true}}]}
}
for(const source of Object.keys(defs)) for(const target of Object.keys(defs)) {
  if(source===target) continue
  test(source+' to '+target+' preserves JSON Schema and reverses',()=>{
    const input = {source,target,definitions:structuredClone(defs[source])}
    const out = convert(input)
    assert.ok(out.definitions)
    const tool = ({chat:out.definitions[0]?.function,responses:out.definitions[0],mcp:out.definitions.tools?.[0]})[target]
    assert.deepEqual(tool.inputSchema??tool.parameters,schema)
    assert.equal(tool.name,'pick')
    if(source==='chat'&&target==='responses') assert.equal(tool.strict,true)
    if(source==='mcp'||target==='mcp') assert.ok(out.warnings.length)
    assert.deepEqual(restore({map:out.map,definitions:out.definitions}),defs[source])
    assert.deepEqual(input.definitions,defs[source])
  })
}
const nested=[ns('lab',[ns('sky',[fn('trace.v1'),fn('trace v1'),fn('trace.v1')])]),fn('lab__sky__trace_v1'),fn('温度'),fn('a'.repeat(100))]
const request={source:'responses',target:'chat',definitions:nested}
test('map stays independent of editable results and rejects a modified schema',()=>{
  const r=convert(request)
  r.definitions[0].function.parameters.required=[]
  assert.deepEqual(r.map.original,nested)
  assert.throws(()=>restore(r))
  assert.throws(()=>restore({definitions:r.definitions,map:r.map}))
})
test('leave nesting headroom for maps and protocol envelopes',()=>{
  let obj={}
  for(let i=0;i<49;i++) obj={not:obj}
  assert.throws(()=>convert({...request,definitions:[{...fn('deep'),parameters:{type:'object',...obj}}]}))
})
test('reject oversized inputs and pagination, preserve literal special names',()=>{
  for(const name of ['__proto__','constructor','toString','__','-']) {
    const r=convert({...request,definitions:[fn(name)]})
    assert.equal(r.map.entries[0].flat,name)
  }
  assert.throws(()=>convert({...request,definitions:[{...fn('a'),description:'x'.repeat(262144)}]}))
  assert.throws(()=>convert({...request,definitions:Array(129).fill(fn('a'))}))
})
test('nested qualifiers, repeated originals and normalization collisions',()=>{
  const result=convert(request)
  const names=result.definitions.map(x=>x.function.name)
  assert.equal(names[0],'lab__sky__trace_v1')
  assert.equal(new Set(names).size,nested.length+2)
  assert.ok(names.every(x=>/^[\w-]{1,64}$/.test(x)))
  assert.deepEqual(result,convert(request))
  const copy=parse(JSON.stringify(result.map))
  const call={id:'id1',type:'function',function:{name:names[2],arguments:'{"q": 7}'}}
  const back=restoreCall({map:copy,call})
  assert.deepEqual(back.path,['lab','sky','trace.v1'])
  assert.deepEqual(back.indices,[0,0,2])
  assert.deepEqual(back.call,{...call,function:{name:'trace.v1',arguments:'{"q": 7}'}})
  assert.deepEqual(restore({map:copy,definitions:result.definitions}),nested)
  assert.equal(call.function.name,names[2])
})
test('short limits with repeated long prefixes, delimiter and suffix collisions',()=>{
  const definitions=Array.from({length:128},(_,i)=>fn(i===10?'aaaaaa_2':'a'.repeat(66)))
  const {map}=convert({...request,definitions,limit:8})
  assert.equal(new Set(map.entries.map(e=>e.flat)).size,128)
  assert.ok(map.entries.every(e=>e.flat.length<=8))
})
test('MCP envelope and Responses call, MCP call and exact input positions',()=>{
  const definitions={jsonrpc:'2.0',id:0,result:defs.mcp}
  const r=convert({definitions,source:'mcp',target:'responses'})
  assert.equal(r.definitions[0].type,'function')
  assert.deepEqual(restore({map:r.map,definitions:r.definitions}),definitions)
  const response={type:'function_call',call_id:'c',name:'pick',arguments:'{}'}
  assert.deepEqual(restoreCall({map:r.map,call:response}).call,response)
  const m=convert({...request,target:'mcp'})
  const x=restoreCall({map:m.map,call:{name:m.map.entries[1].flat,arguments:{q:7}}})
  assert.deepEqual(x.call,{name:'trace v1',arguments:{q:7}})
  assert.deepEqual(x.indices,[0,0,1])
})
test('reject missing fields, non-object schema, unknown types and options',()=>{
  for(const definitions of [[{}],[{...fn('x'),parameters:{type:'array'}}],[{...fn('x'),strict:1}],[fn(' ')],[{...fn('a'),defer_loading:true}],[ns('x',[])],[{type:'custom'}],[]])
    assert.throws(()=>convert({...request,definitions}))
  for(const patch of [{limit:65},{limit:0},{source:'auto'},{target:'other'},{execute:true}])
    assert.throws(()=>convert({...request,...patch}))
  assert.throws(()=>convert({source:'mcp',target:'chat',definitions:{...defs.mcp,nextCursor:'more'}}))
})
test('unknown call, incompatible input, mismatched and damaged maps fail closed',()=>{
  const {map,definitions}=convert(request)
  for(const call of [{name:'missing'},{type:'function',function:{name:'unknown',arguments:'{}'}},{method:'tools/call'}, {type:'function',function:{name:map.entries[0].flat,arguments:'null'}}])
    assert.throws(()=>restoreCall({map,call}))
  assert.throws(()=>restore({map,definitions:definitions.slice(1)}))
  map.entries[0].flat='wrong'
  assert.throws(()=>restore({map,definitions}))
})
test('reject duplicate JSON keys, unsafe numbers and excessive depth without resolving refs',()=>{
  for(const s of ['{"a":1,"\\u0061":2}','1e400','9007199254740993','0.1234567890123456789','['.repeat(100)+'0'+']'.repeat(100)]) assert.throws(()=>parse(s))
  assert.deepEqual(parse('{"text":"[] 1e400","n":0.01}'),{text:'[] 1e400',n:0.01})
})
test('support wrapped function lists and flatten to plain Responses',()=>{
  const definitions={tools:nested}
  const r=convert({...request,target:'responses',definitions})
  assert.equal(r.definitions[0].name,'lab__sky__trace_v1')
  assert.deepEqual(restore({map:r.map,definitions:r.definitions}),definitions)
})
