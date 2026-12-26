'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const {read, emit} = require('../core.js')
const json = mcpServers => read(JSON.stringify({mcpServers}))
const throws = (input,code) => assert.throws(()=>read(input),e=>e.code===code && e.line>=1 && e.column>=1)
const back = data => JSON.parse(emit(read(emit(data)))).mcpServers

test('stdio round trip keeps literal backslashes, quotes, spaces, arrays and dotted names',()=>{
  const entry = {type:'stdio',command:'C:\\Test Bin\\tool.exe',args:['a b', 'a"b', '\\', '\t', 'a\nb', '', '#[]', '中文 🌎']}
  const data=json({'demo.a':entry})
  assert.match(emit(data),/\[mcp_servers\."demo\.a"\]/)
  assert.deepEqual(back(data),{'demo.a':entry})
})
test('TOML comments, quoted table keys, literal strings, multiline arrays, nested tables',()=>{
  const data=read("[mcp_servers.'x.y'] # t\ncommand='C:\\Example Folder\\a'\nargs = [\n ' # ', # hi\n \"\\U0001F680\",] \n[mcp_servers.'x.y'.env]\nPATH='private'")
  const out=JSON.parse(emit(data)).mcpServers['x.y']
  assert.equal(out.command,'C:\\Example Folder\\a')
  assert.deepEqual(out.args,[' # ','🚀'])
  assert.equal(out.env.PATH,'<REPLACE_ME>')
  assert.equal(data.servers[0].fields.find(f=>f.from==='env.PATH').state,'masked')
})
test('HTTP is explicit in JSON and inferred in TOML, headers are placeholders',()=>{
  const data=json({remote:{type:'streamable-http',url:'https://example.invalid/mcp',headers:{Authorization:'synthetic','X-Id':'private'}}})
  assert.match(emit(data),/http_headers/)
  assert.doesNotMatch(emit(data),/synthetic|private/)
  assert.deepEqual(back(data).remote,{type:'http',url:'https://example.invalid/mcp',headers:{Authorization:'<REPLACE_ME>','X-Id':'<REPLACE_ME>'}})
})
test('no secret values in audit, command arguments, URL, headers or generated output',()=>{
  const data=json({a:{command:'runner',args:['--token','PRIVATE','--api-key=PRIVATE','Authorization: Bearer PRIVATE','https://site.invalid/?ticket=PRIVATE','-H','X-auth: PRIVATE'],env:{SOMETHING:'PRIVATE'},token:'PRIVATE'},b:{type:'http',url:'https://some:PRIVATE@example.invalid/t/PRIVATE?code=PRIVATE',headers:{Cookie:'PRIVATE'}}})
  assert.doesNotMatch(emit(data)+JSON.stringify(data),/PRIVATE/)
  assert.match(emit(data),/<REPLACE_ME>/)
  assert.ok(data.servers[0].fields.some(f=>f.from==='token'&&f.state==='omitted'))
})
test('report every omitted field including nested options and disconnected root fields',()=>{
  const data=read('{"options":true,"mcpServers":{"one":{"command":"serve","timeout":3,"custom":{"a":"v","b":false}}}}')
  assert.deepEqual(data.extra,['options'])
  assert.deepEqual(data.servers[0].fields.filter(f=>f.state==='omitted').map(f=>f.from),['timeout','custom.a','custom.b'])
  assert.doesNotMatch(emit(data),/timeout|custom|options/)
})
test('project selection, disabled by default, no empty copied fragment',()=>{
  const data=read('[mcp_servers.a]\ncommand="run"\nenabled=false\n[mcp_servers.b]\nurl="https://example.invalid/mcp"')
  assert.deepEqual(Object.keys(JSON.parse(emit(data)).mcpServers),['b'])
  assert.deepEqual(Object.keys(JSON.parse(emit(data,new Set(['a']))).mcpServers),['a'])
  assert.equal(emit(data,new Set()),'')
})
test('reject conflicting and malformed entries, keep other servers',()=>{
  for(const bad of [{type:'sse',url:'https://example.invalid'}, {type:'http',command:'a'}, {url:'https://example.invalid'}, {command:'x',transport:'stdio'}, {command:'x',url:'https://example.invalid'}, {command:'x',args:[true]}, {command:'x',env:{a:2}}, {type:'http',url:'file:///bad'}, {type:'http',url:'http://example.invalid',args:[]}, {command:' '}, {command:'x',headers:{}},null,{}]){
    const d=json({bad,good:{command:'run'}})
    assert.equal(d.servers[0].blocked,true,JSON.stringify(bad))
    assert.match(emit(d),/good/)
    assert.doesNotMatch(emit(d),/bad/)
  }
  assert.equal(emit(read('[mcp_servers.local]\ntype="http"\ncommand="x"')),'')
})
test('duplicate keys, including escaped names, nested field and table redefinition',()=>{
  for(const input of ['{"mcpServers":{"a":{},"\\u0061":{}}}','{"mcpServers":{"a":{"args":[],"args":[]}}}','[mcp_servers.demo]\ncommand="a"\n[mcp_servers.demo]','[mcp_servers.demo]\ncommand="a"\ncommand="b"'])throws(input,'duplicate')
})
test('safe keys and distinct header names, no prototype mutation',()=>{
  const d=read('{"mcpServers":{"__proto__":{"command":"ok"},"constructor":{"command":"ok"}}}')
  assert.equal(back(d).__proto__.command,'ok')
  assert.equal({}.command,undefined)
  assert.equal(emit(json({x:{type:'http',url:'https://example.invalid',headers:{Auth:'v',auth:'v2'}}})),'')
})
test('syntax, wrong root and unsupported syntax fail with location, without input echo',()=>{
  for(const s of ['','{"mcpServers":{}','{ "mcpServers": {}, }','[mcp_servers.a]\nargs=[1 2]','[mcp_servers.x]\ncommand="\\q"','[mcp_servers.x]\nx=1\njunk','[mcp_servers.a]\nx="""abc"""','[mcp_servers.a]\nx={a=1,}','[mcp_servers.x]\ncommand="hi"\nurl = PRIVATE'])
    assert.throws(()=>read(s),e=>e.line>=1&&e.column>=1&&!String(e).includes('PRIVATE'))
  throws('{"servers":{}}','root')
  throws('{"mcpServers":[]}','root')
  assert.equal(read('{"mcpServers":{}}').servers.length,0)
  throws(' '.repeat(300000),'limit')
})
test('guard joined command flags and split credentials without masking paths with spaces',()=>{
  const d=json({a:{command:'run --token SYNTHETIC_HIDDEN'},b:{command:'run',args:['Bearer','SYNTHETIC_HIDDEN','--headers','custom: SYNTHETIC_HIDDEN','./folder/file with space.js']}})
  assert.doesNotMatch(emit(d)+JSON.stringify(d),/SYNTHETIC_HIDDEN/)
  assert.match(emit(d),/file with space/)
})
test('explicit opt-outs remain off and contradictory enable flags are blocked',()=>{
  const d=json({off:{disabled:true,command:'run'},bad:{enabled:true,disabled:true,command:'run'}})
  assert.equal(emit(d),'')
  assert.equal(d.servers[1].blocked,true)
  assert.match(emit(d,new Set(['off'])),/mcp_servers.off/)
})
test('masked URLs, empty inline maps and typed array shape',()=>{
  const d=read('[mcp_servers.http]\nurl="https://example.invalid/mcp?secret=HIDDEN"\nhttp_headers={}\n[mcp_servers.cli]\ncommand="tool"\nargs=[]\nenv={}')
  assert.doesNotMatch(emit(d),/HIDDEN/)
  assert.deepEqual(JSON.parse(emit(d)).mcpServers.cli,{type:'stdio',command:'tool',args:[],env:{}})
})
test('a conflicted transport cannot also appear as mapped',()=>{
  const mixed=read('[mcp_servers.both]\ncommand="run"\nurl="https://example.invalid"').servers[0]
  assert.equal(mixed.fields.some(f=>f.state==='mapped'),false)
  assert.equal(mixed.fields.filter(f=>f.state==='blocked').length,2)
})
