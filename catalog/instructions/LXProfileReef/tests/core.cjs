'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const {inspect,decode,merge} = require('../src/core.js')
const sample = 'model = "gpt-5.4"\nmodel_verbosity = "low"\n[tui]\nanimations = false\n'
test('Only approved typed leaves survive, in source order with physical line numbers', () => {
  const a = inspect('\ufeff' + sample.replaceAll('\n','\r\n'))
  assert.equal(a.ok, true)
  assert.deepEqual(a.items, [
    {key:'model', value:'gpt-5.4', line:1},
    {key:'model_verbosity',value:'low', line:2},
    {key:'tui.animations',value:false, line:4}
  ])
  assert.deepEqual(a.excluded, [])
  assert.equal(merge(a).text,sample.replace('[tui]', '\n[tui]'))
})
test('Excluded lines only retain source locations and controlled reasons', () => {
  const a = inspect([
    '# CANARY','model="CANARY"','approval_policy="CANARY"','api_key="CANARY"',
    'base_url="CANARY"','cwd="CANARY"','[projects."CANARY"]','trust_level="trusted"',
    '[mcp_servers.CANARY]', 'args=[', '"CANARY",',']','[profiles.CANARY]','model="gpt-5.4"'
  ].join('\n'))
  assert.deepEqual(a.items,[])
  assert.deepEqual(a.excluded.map(x=>[x.line,x.end,x.reason]),[
    [2,2,'value'],[3,3,'permission'],[4,4,'credential'],[5,5,'endpoint'],[6,6,'path'],
    [7,7,'trust'],[8,8,'trust'],[9,9,'mcp'],[10,12,'mcp'],[13,13,'other'],[14,14,'other']
  ])
  assert.doesNotMatch(JSON.stringify(a),/CANARY|trusted|gpt-5.4/)
  assert.equal(merge(a).text,'')
})
test('String and table boundaries prevent lookalike keys from escaping', () => {
  const a=inspect('note="""CANARY\nmodel="gpt-5.5"\n# """\n"tui.animations" = true\n'+
    'tui . "animations" = false\nmodel_verbosity="h\\u0069gh" # CANARY\n'+
    '[[hooks.exec]]\nmodel="gpt-5.4"\n[[hooks.exec]]\nargs=[{v="CANARY"}]\n')
  assert.equal(a.ok,true)
  assert.equal(merge(a).text,'model_verbosity = "high"\n\n[tui]\nanimations = false\n')
  assert.doesNotMatch(JSON.stringify(a),/CANARY|gpt-5/)
})
test('Unknown models, unsafe suffixes, arbitrary strings, wrong types and inherited properties are discarded',()=>{
  for(const x of ['model="gpt-5.4-CANARY"','model="gpt-5.4\\n"','review_model="CANARY"',
    'model_verbosity=2','model_reasoning_effort="CANARY"','tui.animations="true"',
    'tui.notifications=["CANARY"]','"toString"="CANARY"','__proto__.model="CANARY"',
    'developer_instructions="CANARY"','personality="CANARY"','tui={animations=true, extra="CANARY"}']){
    const a = inspect(x)
    assert.equal(a.ok,true)
    assert.deepEqual(a.items,[])
    assert.doesNotMatch(JSON.stringify(a),/CANARY/)
  }
})
test('Allowed interaction and model choices round trip without carrying excluded content',()=>{
  const a=inspect("model='gpt-5.3-codex'\nreview_model='gpt-5.5'\nmodel_reasoning_effort='xhigh'\n"+
    "model_reasoning_summary='concise'\nplan_mode_reasoning_effort='medium'\nmodel_verbosity='high'\n"+
    "personality='friendly'\nhide_agent_reasoning=true\ntui.alternate_screen='never'\ntui.notifications=false\ntui.animations=true")
  const s=merge(a).text
  assert.equal(a.items.length,11)
  assert.equal(merge(inspect(s)).text,s)
})
test('No partial results for malformed or unsupported input, including in excluded tables',()=>{
  for(const x of ['model="gpt-5.5"','"mod\\u0065l"="x"','model.foo=1','[model]','[a]\n[a]','x=1\nx=2',
    'a.b=2\n[a]','[a]\nx=1\n[a.x.y]','x={k=1,k=2}','x={a=1,}','x={a=1}\nx.z=2','x=012',
    'x=NaN','x=+','x=1 2','x=1_.0','x=1e','x=1\r#x','x=[1 2]','x=[1,,]','x="\\q"','x="\\uD800"',
    'x="\\U00110000"','x=1\n# bad\x00','[mcp_servers.x]\na="','[[bad]','bad key=2',
    'x="""CANARY\nmodel="gpt-5.4"','[projects.a]\nx=[1,','[a.b]\n[a]\nb.c=1','[[tui]]\nanimations=true\n[tui]']){
    const a=inspect('model="gpt-5.4"\n'+x)
    assert.equal(a.ok,false,JSON.stringify(x))
    assert.ok(a.line>=2)
    assert.equal(a.items,undefined)
    assert.equal(merge(inspect(sample),a).text,'')
    assert.doesNotMatch(JSON.stringify(a),/CANARY|gpt-5/)
  }
})
test('Table arrays must never map into ordinary approved leaves',()=>{
  assert.equal(merge(inspect('[[tui]]\nanimations=true')).text,'')
  assert.equal(merge(inspect('["tui"]\nanimations=true')).text,'[tui]\nanimations = true\n')
})
test('Conflicts require an explicit choice, omissions and B-only fields work, even false',()=>{
  const a=inspect(sample), b=inspect("model='gpt-5.5'\nmodel_verbosity='low'\npersonality='pragmatic'")
  const r=merge(a,b)
  assert.equal(r.pending,1)
  assert.equal(r.text,'')
  assert.deepEqual(r.rows.map(x=>x.kind).sort(),['a','b','diff','same'])
  const s=merge(a,b,{model:'b',personality:'skip',model_verbosity:'skip'})
  assert.equal(s.text,'model = "gpt-5.5"\n\n[tui]\nanimations = false\n')
  assert.equal(merge(a,b,{model:'skip','tui.animations':'skip'}).text,'model_verbosity = "low"\npersonality = "pragmatic"\n')
  assert.equal(merge(inspect("model='gpt-5.5'"),null,{model:'skip'}).text,'')
})
test('Serialization refuses altered state',()=>{
  const a=inspect(sample)
  a.items[0].value='CANARY'
  assert.equal(merge(a).text,'')
})
test('Invalid UTF-8, excessive bytes and nesting are blocked, comments alone stay empty',()=>{
  assert.equal(decode(Uint8Array.of(255)).error,'encoding')
  assert.equal(decode(new Uint8Array(1048577)).error,'size')
  assert.equal(inspect('x='+'['.repeat(80)+'1'+']'.repeat(80)).ok,false)
  assert.equal(merge(inspect('# comment')).text,'')
  assert.equal(decode(new TextEncoder().encode(sample)).ok,true)
})
test('Long key prefixes cannot amplify work per line',()=>{
  assert.equal(inspect('['+'a'.repeat(1025)+']\nx=3').error,'complex')
})
test('Comments and valid multiline escapes stay inert, failed quotes and control characters block',()=>{
  const s = 'x="""a\\\n    b"""\nmodel_verbosity="medium"\n# model="gpt-5.5"'
  assert.equal(merge(inspect(s)).text,'model_verbosity = "medium"\n')
  assert.equal(inspect('name="\\z"').error,'syntax')
  assert.equal(inspect('x=[1,2]\n#\x01').line,2)
})
