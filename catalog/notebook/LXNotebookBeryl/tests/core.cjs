'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const run = (...args) => require('../adapter/core.cjs').convert(...args)
const parse = (s, map, clear) => run('note.py', s, map, clear).notebook
const code = (id, source) => ({id, source, cell_type:'code', metadata:{tags:['test']},
  execution_count:2, outputs:[{output_type:'stream', name:'stdout', text:'3\n'}]})
const note = (...cells) => ({nbformat:4, nbformat_minor:5, metadata:{title:'中文'}, cells})
const md = {cell_type:'markdown', metadata:{}, id:'intro', source:['# 小站\r\n','%% not a cell\n','  中文\n'],
  attachments:{'plot.png':{'image/png':['iVBORw0KGgo=']}}}
const sample = note(md, code('a','x = 3'), code('b','y = x'), code('c','print(y)'))
const emit = nb => run('a.ipynb',JSON.stringify(nb))
test('physical markers, empty cells, markdown headings, prelude, Chinese and CRLF',()=>{
  const n=parse('\ufeffx=0\r\n#%% [markdown]\r\n# # 你好\r\n#\r\n#   word\r\n# %%\r\n# %%\r\n')
  assert.deepEqual(n.cells.map(c=>[c.cell_type,c.source]),[
    ['code','x=0'],['markdown','# 你好\n\n  word'],['code',''],['code','']])
  assert.equal(n.nbformat,4)
  assert.equal(new Set(n.cells.map(c=>c.id)).size,4)
  assert.equal(parse('').cells.length,0)
})
test('markers in literals, inline comments and escaped quotes never split cells',()=>{
  for(const q of ['"""',"'''"]){
    const body='x = fr'+q+'title\n# %% [markdown]\n'+q+'\nprint("# %%") # '+q
    const n=parse('# %%\n'+body+'\n# %% real title\n3')
    assert.deepEqual(n.cells.map(c=>c.source),[body,'3'])
  }
  const src='s = "abc\\\n# %%\\\nend"\n# ordinary """\n# %%% subheading'
  assert.equal(parse(src+'\n# %%\nx').cells[0].source,src)
})
test('mapped return restores source chunks, metadata, stable ids, attachments and results',()=>{
  const r=emit(sample)
  assert.match(r.text,/^# %% \[markdown\]/)
  assert.deepEqual(parse(r.text.replaceAll('\n','\r\n'),r.map),sample)
  assert.deepEqual(parse(r.text).cells[0].attachments,undefined)
  assert.equal(parse(r.text).cells[1].outputs.length,0)
  assert.equal(parse(r.text,r.map,true).cells[1].execution_count,null)
})
test('change, insertion, deletion and reordering invalidate the affected code suffix',()=>{
  const {text,map,rows}=emit(sample)
  const n=parse(text.replace('y = x','y = 0'),map)
  assert.deepEqual(n.cells.map(c=>c.id),['intro','a','b','c'])
  assert.deepEqual(n.cells.slice(1).map(c=>c.outputs.length),[1,0,0])
  assert.equal(n.cells[2].execution_count,null)
  assert.deepEqual(n.cells[2].metadata,{})
  const lines=rows.map(r=>r.script)
  for(const input of [[lines[0],lines[2]], [lines[2],lines[1]], ['# %%\nz=1',...lines]]){
    assert.ok(parse(input.join('\n'),map).cells.every(c=>!c.outputs?.length))
  }
  const m=parse(text.replace('小站','新站'),map)
  assert.equal(m.cells[0].attachments,undefined)
  assert.equal(m.cells[3].outputs.length,1)
})
test('literal delimiter comments, raw cells, blank endings, no final newline and reserved escapes',()=>{
  for(const source of ['', '\n', '\n\n', '  ', 'x\n\n','# %%\nz','#|lx|# %%','%%','"""ok"""']){
    for(const c of [code('a',source),{...md,source},{...md,cell_type:'raw',source}]){
      const {text}=emit(note(c,code('b','')))
      assert.deepEqual(parse(text).cells.map(v=>v.source),[source,''])
    }
  }
  assert.equal(parse('print(5)').cells[0].source,'print(5)')
})
test('bad inputs never silently turn into notebooks or stale data',()=>{
  const {text,map}=emit(sample)
  for(const attachments of [[],{'a':{}},{'a':{'image/png':'!bad!'}},{'a':{'text/plain':7}},null]){
    assert.throws(()=>emit(note({...md,attachments})),/attachment/i)
  }
  assert.throws(()=>emit(note(md,md)))
  assert.throws(()=>emit({...sample,nbformat:3}))
  assert.throws(()=>emit(note({...code('a',''),outputs:[{}]})))
  assert.throws(()=>parse('x=1',map))
  assert.throws(()=>parse(text,'{"map":true}'))
  assert.throws(()=>parse('# %% [markdown]\nprint(5)'))
  assert.throws(()=>parse('x = """\n# %%'))
  assert.throws(()=>run('note.txt','1'))
  assert.throws(()=>run('note.ipynb','{'))
})
test('older notebooks get distinct valid ids and an empty notebook round-trips',()=>{
  const old={...note(code(undefined,'x'),code(undefined,'x')),nbformat_minor:2}
  const r=emit(old)
  const [a,b]=parse(r.text,r.map).cells
  assert.notEqual(a.id,b.id)
  assert.match(a.id,/^[\w-]{1,64}$/)
  assert.deepEqual(parse('',emit(note()).map),note())
})
test('recover rich data but stop invalid attachments in a supplied map',()=>{
  const c=code('rich','3')
  c.outputs=[{output_type:'display_data',data:{'text/html':'<b>inert</b>','application/json':{n:3}},metadata:{}},
    {output_type:'execute_result',data:{'text/plain':['3']},metadata:{},execution_count:2},
    {output_type:'error',ename:'Example',evalue:'x',traceback:['trace']}]
  const {text,map}=emit(note(md,c))
  assert.deepEqual(parse(text,map).cells[1],c)
  assert.throws(()=>parse(text,map.replace('iVBORw0KGgo=','?')),/attachment/)
  assert.throws(()=>parse(text.replace('id="rich"','id="intro"'),map),/id/)
})
test('flag external marker options and titles that do not become metadata',()=>{
  assert.equal(run('f.py','# %% Heading [markdown] tags=["label"]\n# 中文\n# %%\n').ignored,1)
  assert.equal(run('f.py',emit(sample).text).ignored,0)
})
test('line and cell limits fail before expanding an excessive number of objects',()=>{
  assert.throws(()=>parse('# %%\n'.repeat(5001)),/many/)
  assert.throws(()=>parse('\n'.repeat(200001)),/lines/)
  assert.throws(()=>emit(note(code('n','\n'.repeat(200001)))),/lines/)
})
test('unclosed triple quote and escaped terminator are handled without splitting a literal',()=>{
  const s='s = r"""a\\"""\n# %%\nend"""'
  assert.deepEqual(parse(s+'\n# %%\nx = 1').cells.map(c=>c.source),[s,'x = 1'])
  assert.throws(()=>emit(note(code('broken','s = """bad'))))
})
