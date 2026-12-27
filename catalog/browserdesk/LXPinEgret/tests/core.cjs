const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const E = fs.existsSync(__dirname + '/../extension/core.js') ? require('../extension/core.js') : {}
const a = {name:'Maps', url:'https://test.invalid/map'}
const b = {name:'Read', url:'http://test.invalid/read'}
function book() {
  return {version:1, shared:[], groups:[
    {id:'one', name:'Field', color:'green', links:[a,b]},
    {id:'two', name:'Field', color:'blue', links:[b]}
  ]}
}
test('portable, canonical, independent copy', () => {
  assert.equal(typeof E.validate, 'function', 'shelf schema missing')
  const v = book()
  const data = E.validate(v)
  assert.deepEqual(data, v)
  assert.notEqual(data.groups[0],v.groups[0])
  assert.equal(E.address('HTTPS://Host.INVALID:443'),'https://host.invalid/')
  assert.equal(E.address('https://host.invalid/A?q=1#Part'),'https://host.invalid/A?q=1#Part')
})
test('reject unsafe or ambivalent destinations, private and moving tabs', () => {
  assert.equal(typeof E.allowed,'function')
  for(const url of ['https://u:p@x/', 'chrome://settings','data:,x','file:///x','javascript:alert(1)',
    'https://chromewebstore.google.com/', 'https://chrome.google.com/webstore/new',
    'https://microsoftedge.microsoft.com/addons/', 'edge://newtab/', 'https:/x','ftp://x', 'https://x\\@y', 'https://x/\nq', 'https://x/'+'x'.repeat(2100)]) {
    assert.throws(()=>E.address(url))
    assert.equal(E.allowed({url}),false)
  }
  assert.equal(E.allowed({...a,incognito:true}),false)
  assert.equal(E.allowed({...a,pendingUrl:b.url}),false)
  assert.equal(E.allowed(a),true)
})
test('fail closed on malformed imports and duplicates', () => {
  assert.equal(typeof E.validate,'function')
  for(const change of [
    x=>x.version=2, x=>x.groups[1].id='one', x=>x.groups[0].links.push(a),
    x=>x.shared.push({...a,url:'about:blank'}), x=>x.shared.push({...b,name:''}),
    x=>x.groups[1].color='unknown', x=>x.groups[0].id='__proto__',
    x=>x.groups[0].name='a'.repeat(81), x=>x.groups=Array(101).fill(x.groups[0]),
    x=>x.shared=Array.from({length:101},(_,i)=>({...a,url:a.url+i})),
    x=>x.shared.push({url:a.url,name:null})
  ]) { const x=book(); change(x); assert.throws(()=>E.validate(x)) }
})
test('reorder and move across shared boundary with no data loss', () => {
  assert.equal(typeof E.change,'function')
  const x=book(), r=E.change(x,'one',0,'one',1)
  assert.deepEqual(r.groups[0].links,[b,a])
  assert.deepEqual(x,book())
  const up=E.change(r,'one',0,'shared')
  assert.deepEqual(up.shared,[b])
  assert.throws(()=>E.change(up,'shared',0,'two'))
  assert.deepEqual(up.shared,[b])
  assert.deepEqual(E.change(up,'shared',0,'one'),x)
  assert.throws(()=>E.change(x,'one',0,'one',-1))
})
test('session identity beats title; collisions, missing and stale bindings require consent', () => {
  assert.equal(typeof E.match,'function')
  const g={id:23,title:'Field'}
  const d=book()
  assert.equal(E.match(d,g,[g],{}),null)
  assert.equal(E.match(d,g,[g],{23:'two'}),'two')
  d.groups.pop()
  assert.equal(E.match(d,g,[g],{}),'one')
  assert.equal(E.match(d,g,[g,{...g,id:5}],{}),null)
  assert.equal(E.match(d,g,[g],{23:'gone'}),null)
  assert.equal(E.match(d,g,[g,{id:11,title:'Winter'}],{11:'one'}),null)
  assert.equal(E.match(d,{id:23,title:'Renamed'},[],{23:'one'}),'one')
  assert.equal(E.match(d,null,[],{}),null)
})
test('focus only exact, safe same-window, same-group matches',()=>{
  assert.equal(typeof E.existing,'function')
  const tab={id:1,windowId:2,groupId:9,...a}
  const others=[{...tab,windowId:3},{...tab,groupId:7},{...tab,incognito:true},{...tab,url:a.url+'#x'}]
  assert.equal(E.existing(others,a.url,2,9),undefined)
  assert.equal(E.existing([...others,tab],a.url,2,9),1)
})
