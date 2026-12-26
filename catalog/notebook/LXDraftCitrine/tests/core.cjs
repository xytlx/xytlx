'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const {readBook, clean, insert, contents, plan, validLang} = require('../extension/core.js')
const code = {cell_type:'code',source:['x = 4\n','x'],id:'c',metadata:{tags:['old']},execution_count:6,outputs:[{output_type:'stream',name:'stdout',text:'4'}]}
const note = {cell_type:'markdown',source:'# 数据',id:'m',metadata:{},attachments:{pic:{'text/plain':'x'}}}
const book = {cells:[note,code],metadata:{unknown:{flag:1}},nbformat:4,nbformat_minor:5}
const parse = o => readBook(JSON.stringify(o))
test('language must be explicitly supported',()=>{
  for(const value of ['zh','xx',{},null,undefined])assert.equal(validLang(value),'en')
  assert.equal(validLang('zh-CN'),'zh-CN')
})
test('round trip existing cells with outputs, arrays, metadata and attachments',()=>{
  assert.deepEqual(parse(book),book)
  assert.equal(contents(code),'x = 4\nx')
})
test('refuse malformed or unsupported imports',()=>{
  for(const obj of [null,{}, {...book,nbformat:3},{...book,cells:'x'},{...book,cells:[code,code]},
    ...[null,{...code,source:[1]}, {...code,cell_type:'html'}, {...code,outputs:3}, {...code,id:'bad id'}].map(c=>({...book,cells:[c]}))])
    assert.throws(()=>parse(obj))
  assert.throws(()=>readBook('{'))
})
test('copy as editable text without inherited execution state, metadata or ids',()=>{
  const copy=clean(code)
  assert.deepEqual(copy,{cell_type:'code',source:'x = 4\nx',outputs:[],execution_count:null,metadata:{}})
  assert.deepEqual(clean(note),{cell_type:'markdown',source:'# 数据',metadata:{}})
})
test('plan snapshots selected cells in pad order and validates position',()=>{
  const draft=[note,code,{...code,source:'print(9)'}]
  const preview=plan(draft,[2,0],1,2)
  assert.deepEqual(preview,{at:1,cells:[clean(note),clean(draft[2])]})
  draft[2].source='other'
  assert.equal(preview.cells[1].source,'print(9)')
  for(const indices of [[],[-1],[4],[1,1],[1.1]])assert.throws(()=>plan(draft,indices,0,2))
  for(const at of [NaN,'0',-1,2.5,3])assert.throws(()=>plan(draft,[1],at,2))
})
test('insert into new copy, fresh ids even on repeated promotion',()=>{
  const choice=plan([code,note],[0,1],1,2)
  const next=insert(book,choice)
  const again=insert(next,choice)
  assert.deepEqual(parse(again),again)
  assert.equal(new Set(again.cells.map(c=>c.id)).size,6)
  assert.deepEqual(again.cells.at(-1),code)
  assert.equal(again.cells[1].execution_count,null)
  assert.deepEqual(again.cells[1].outputs,[])
  assert.deepEqual(again.metadata,book.metadata)
  assert.equal(book.cells.length,2)
})
test('legacy 4.2 and raw text are preserved',()=>{
  let raw={cell_type:'raw',source:'<div>',metadata:{}}
  const empty={...book,cells:[],nbformat_minor:2}
  assert.deepEqual(parse(insert(empty,plan([raw],[0],0,0))).cells,[raw])
})
