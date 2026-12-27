'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const rule = (from,to,options={})=>({from,to,...options})
const api = () => require('../adapter/core.cjs')
const scan = (text,...rules) => api().analyze({text,rules}).matches
const all = (text,...rules) => api().revise({text,rules,accept:scan(text,...rules).map(x=>x.id)}).text
const old = rule('old','new')

test('single occurrence with original location and casing',()=>{
  const [m]=scan('a\r\n  OLD!',old)
  assert.deepEqual([m.from,m.to,m.line,m.column,m.start,m.end],['OLD','new',2,3,5,8])
  assert.equal(all('old OLD', {...old,caseSensitive:true}), 'new OLD')
  assert.equal(all('pdf PDF',rule('pdf','PDF')), 'PDF PDF')
  assert.equal(scan('PDF',rule('pdf','PDF')).length,0)
})
test('whole word, Unicode, exclusions and punctuation',()=>{
  assert.equal(all('old gold old_ old3 éold old!',{...old,wholeWord:true}),'new gold old_ old3 éold new!')
  assert.equal(all('old town, OLD TOWN, old', {...old,exceptions:['Old Town']}),'old town, OLD TOWN, new')
  assert.equal(all('很棒棒棒棒！',rule('棒棒','好')),'很好好！')
  assert.equal(all('【旧】旧版旧',rule('旧','新',{exceptions:['旧版']})),'【新】旧版新')
  assert.equal(all('a+b.*',rule('a+b.*','$&')),'$&')
})
test('overlaps start left, prefer longest, never cascade',()=>{
  assert.equal(all('old town oldnew',old,rule('old town','village'),rule('new','fresh')),'village newfresh')
  assert.equal(all('aaaa',rule('a','x'),rule('aaa','y'),rule('aa','z')),'yx')
  assert.equal(all('ababa',rule('aba','x')),'xba')
})
test('inline code, fences, unmatched open fence, quoted fence',()=>{
  const s='`old` and ``x` old``\n~~~js\nold\n~~~\n> ```\n> old\n> ```\n```js\nold'
  assert.equal(all('old '+s,old),'new '+s)
  assert.equal(all('`old\nold` old',old),'`old\nold` new')
  assert.equal(all('` unfinished old',old),'` unfinished new')
  assert.equal(all('a `old` x',rule('a `old` x','oops')),'a `old` x')
})
test('link labels reviewed, destinations, references and URLs protected',()=>{
  const s='[old](../old_(old) "old") [old][old]\n[old]: /old\nhttps://old.example/old <old@old.io> www.old.org old'
  assert.equal(all(s,old),'[new](../old_(old) "old") [new][old]\n[old]: /old\nhttps://old.example/old <old@old.io> www.old.org new')
})
test('explicit selection, exact line endings, stale and repeated choices',()=>{
  const a={text:'old\r\nold',rules:[old]}
  const id=api().analyze(a).matches[1].id
  assert.deepEqual(api().revise({...a,accept:[id]}),{text:'old\r\nnew',applied:1})
  assert.equal(api().revise({...a,accept:[]}).text,a.text)
  for (const x of [a,{...a,accept:['x']},{...a,accept:[id,id]},{...a,text:'old old',accept:[id]},{...a,rules:[rule('old','X')],accept:[id]}])
    assert.throws(()=>api().revise(x))
})
test('invalid, excessive and ambiguous rules or input fail safely',()=>{
  for (const x of [null,[],{text:4,rules:[old]},{text:'a'.repeat(60001),rules:[old]},{text:'old',rules:[old],path:'x'},...[
    [rule(' ','x')],[{...old,wholeWord:1}],[old,old],[{...old,exceptions:['']}],[{...old,x:true}],[rule('x','x')],[rule('x','')],Array(121).fill(old)
  ].map(rules=>({text:'x',rules}))]) assert.throws(()=>api().analyze(x))
  assert.throws(()=>scan('x'.repeat(1001),rule('x','y')))
  assert.equal(scan('abc').length,0)
})
test('preserve link destinations at CJK boundaries, including www and reference continuation',()=>{
  const s='参见https://old.test/path。访问www.old.test。old\n[docs]:\n  /old\nold'
  assert.equal(all(s,old),'参见https://old.test/path。访问www.old.test。new\n[docs]:\n  /old\nnew')
})
test('literal selections match original slices after emoji and mixed line endings',()=>{
  const text='🐦old\rold\nold\r\nold'
  const matches=scan(text,old)
  assert.deepEqual(matches.map(m=>m.line),[1,2,3,4])
  for(const m of matches)assert.equal(text.slice(m.start,m.end),m.from)
  assert.equal(all(text,old),'🐦new\rnew\nnew\r\nnew')
})
