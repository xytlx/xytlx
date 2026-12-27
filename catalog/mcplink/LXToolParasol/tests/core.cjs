'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const {evaluate, parseFields, checkBook, parseJSON} = require('../adapter/core.cjs')
const base = {server:'papers-2',tools:['find','Find','note.add'],current:{}}
const run = (current,edits) => evaluate({...base,current},edits)

test('exact raw names, empty list, gate and overlapping lists', () => {
  assert.deepEqual(run({}).visible, base.tools)
  assert.deepEqual(run({enabled_tools:[]}).visible, [])
  const r = run({enabled:false,enabled_tools:['find','note.add','gone'],disabled_tools:['find']})
  assert.deepEqual(r.visible, [])
  assert.deepEqual(r.eligible,['note.add'])
  assert.deepEqual(r.issues,{overlap:['find'],unknown:['gone']})
  assert.deepEqual(run(r.policy,{enabled:true}).visible,['note.add'])
  assert.equal(run(r.policy,{enabled:true}).snippet,'enabled = true')
})
test('minimal replacement inside existing table and exact round trip', () => {
  const current = {enabled_tools:['find','note.add','gone'],disabled_tools:['find','old']}
  const r = run(current,{show:['find','Find'],hide:['note.add']})
  assert.deepEqual(r.changes,{shown:['find','Find'],hidden:['note.add']})
  assert.equal(r.snippet,'enabled_tools = ["find", "gone", "Find"]\ndisabled_tools = ["old"]')
  assert.deepEqual({...current,...parseFields(r.snippet,base.server)}, r.policy)
  assert.equal(run(current,{hide:['Find'],show:['note.add']}).snippet,'')
  assert.equal(run({}, {hide:['Find']}).snippet,'disabled_tools = ["Find"]')
  assert.equal(run({disabled_tools:['Find']},{show:['Find']}).snippet,'disabled_tools = []')
  assert.equal(run({enabled_tools:[]},{show:['Find']}).snippet,'enabled_tools = ["Find"]')
  assert.equal(run({}, {enabled:true}).snippet,'')
  assert.equal(run({enabled_tools:['find'],disabled_tools:['find']},{hide:['find']}).snippet,'enabled_tools = []')
})
test('exhaustive three-tool allow/deny permutations, changed settings replay', () => {
  const list = bits => base.tools.filter((_,i) => bits & (1<<i))
  for(let a=-1;a<8;a++) for(let b=0;b<8;b++) for(let t=0;t<8;t++) {
    const current = {disabled_tools:list(b)}
    if(a>=0) current.enabled_tools=list(a)
    const r = run(current,{show:list(t),hide:list(~t)})
    assert.deepEqual(r.visible,list(t))
    assert.deepEqual(run({...current,...parseFields(r.snippet,base.server)}).visible,list(t))
  }
})
test('explicit TOML subset only', () => {
  assert.deepEqual(parseFields('[mcp_servers.papers-2]\r\nenabled = false # paused\nenabled_tools=["find"]',base.server), {enabled:false,enabled_tools:['find']})
  for(const x of ['[mcp_servers.other]', 'enabled=true\nenabled=false','enabled_tools = [\n"find"\n]','url="https://example.org"', 'enabled_tools=["f\\u0069nd"]','enabled = "yes"','[x]', 'enabled_tools=["find",]','enabled_tools=["*"]','enabled_tools=["find","find"]','enabled=true\renabled=false']) {
    assert.throws(()=>parseFields(x,base.server))
  }
})
test('inputs, limits, unknown names, no executable or path settings', () => {
  for(const patch of [{tools:[]},{server:'a.b'},{server:'../x'},{tools:['A','A']},{tools:['..']},{tools:['x/a']},{tools:['<a>']},{tools:Array.from({length:129},(_,i)=>String(i))},{current:{args:[]}},{current:{enabled:1}},{current:null},{current:{enabled_tools:'find'}},{command:'x'}]) assert.throws(()=>evaluate({...base,...patch}))
  for (const edit of [{show:['gone']},{hide:['Find'],show:['Find']},{enabled:null},{value:1}]) assert.throws(()=>run({},edit))
  assert.throws(()=>parseJSON('{"a":1,"\\u0061":2}'))
  assert.throws(()=>parseJSON('['.repeat(50)+'0'+']'.repeat(50)))
})
test('workspace roundtrip rejects malformed mode files', () => {
  const b = {version:1,...base, modes:[{name:'整理', edits:{hide:['Find']}}],active:0}
  assert.deepEqual(checkBook(parseJSON(JSON.stringify(b))),b)
  for (const patch of [{version:2},{modes:[]},{modes:[...b.modes,...b.modes]},{active:-1},{approved:true},{modes:[{name:'  ',edits:{}}]}]) assert.throws(()=>checkBook({...b,...patch}))
})

test('a second mode must undo keys introduced by the first one',()=>{
  const {between}=require('../adapter/core.cjs')
  const a={enabled:false,hide:['find']}, b={}
  const r=between(base,a,b)
  assert.equal(r.snippet,'enabled = true\ndisabled_tools = []')
  assert.deepEqual(r.before.visible,[])
  assert.deepEqual(r.visible,base.tools)
  const current={enabled_tools:['Find','find'], disabled_tools:['Find','old']}
  for (const from of [a,b,{show:['Find']},{hide:['find'],show:['note.add']}]) {
    for(const to of [a,b,{show:['Find']},{hide:['find'],show:['note.add']}]){
      const delta=between({...base,current},from,to)
      const replay=run({...run(current,from).policy,...parseFields(delta.snippet,base.server)})
      assert.deepEqual(replay.visible,run(current,to).visible)
      assert.deepEqual(replay.eligible,run(current,to).eligible)
      assert.deepEqual(replay.issues,run(current,to).issues)
    }
  }
})
