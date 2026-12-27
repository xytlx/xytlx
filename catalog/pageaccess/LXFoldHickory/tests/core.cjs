const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const core = fs.existsSync('reader/core.js') ? require('../reader/core.js') : {}
const source = 'Ada: Read\n  Bo: yes\n    C: child\n      D: deep\n  F: next\n~~~js\na\n b\n~~~\nZ: End'
test('indentation makes siblings and counts all nested replies, excluding code', () => {
  assert.equal(typeof core.parse, 'function')
  const view = core.parse(source)
  assert.deepEqual(view.nodes.map(n=>n.parent),[-1,0,1,2,0,0,-1])
  assert.equal(view.nodes[0].count,4)
  assert.equal(view.nodes[5].text,'a\n b')
  assert.equal(view.nodes[5].lines,2)
})
test('depth is inclusive and line threshold independent', () => {
  assert.equal(typeof core.fold, 'function')
  const {nodes} = core.parse(source)
  assert.deepEqual(core.fold(nodes,2,2),[1,2,5])
  assert.deepEqual(core.fold(nodes,1,3),[0,1,2])
  assert.deepEqual(core.fold(nodes,0,0),[])
})
test('reveal leaves target and unrelated folds intact', () => {
  assert.equal(typeof core.reveal, 'function')
  assert.deepEqual(core.reveal(core.parse(source).nodes,[0,1,2,5],2),[2,5])
})
test('view round trip keeps original bytes, language independent and untrusted strings inert', () => {
  assert.equal(typeof core.load, 'function')
  const raw = '林: <img src=x>\r\n  - B: c\r\n```html\r\n  <div>\r\n\r\n```'
  const a = core.parse(raw)
  const value = core.save(a,[0,2],1,2)
  const b = core.load(value)
  assert.equal(b.source,raw)
  assert.deepEqual(b.closed,[0,2])
  assert.equal(b.nodes[2].lines,2)
  assert.equal(b.nodes[2].text,'  <div>\n')
  assert.deepEqual([b.depth,b.lines],[1,2])
})
test('raw code and nested text remain separate even at large line counts',()=>{
  const view=core.parse('Main\n  Child\n  ~~~txt\n'+'line\n'.repeat(20000)+'  ~~~')
  assert.equal(view.nodes[2].lines,20000)
  assert.equal(view.nodes[2].parent,1)
  assert.deepEqual(core.fold(view.nodes,0,10),[2])
})
test('invalid structure and bad saved states rejected', () => {
  assert.equal(typeof core.parse,'function')
  for(const s of ['','x\n    jump','a\n~~~\ncode','x'.repeat(500001),'x\n'.repeat(1501),'\0']){
    assert.throws(()=>core.parse(s),Error)
  }
  assert.throws(()=>core.load('{"format":"LXFoldHickory/1","source":"a","closed":[-3],"depth":1,"lines":2}'))
})
test('only two languages, invalid preferences fall back', () => {
  assert.equal(typeof core.language,'function')
  assert.deepEqual(['zh-CN','en',null,'auto'].map(core.language),['zh-CN','en','en','en'])
})
