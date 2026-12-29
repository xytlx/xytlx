const test = require('node:test')
const assert = require('node:assert/strict')
const api = () => require('../extension/core.js')
const r = {url:'https://example.org/user?id=1', name:'安', note:'one', next:'Ask', done:false}

test('normalize tracking variants without conflating profiles', () => {
  const {key} = api()
  assert.equal(key(' HTTPS://EXAMPLE.org:443/user/?utm_src=abc&id=1&fbclid=b#posts '), r.url)
  for (const other of ['?id=2','?id=1#/other','?id=1&lang=en']) {
    assert.notEqual(key('https://example.org/user'+other), r.url)
  }
  assert.equal(key('https://example.org/#/Alice'), 'https://example.org/#/Alice')
  assert.equal(key('https://example.org/甲'), 'https://example.org/%E7%94%B2')
  assert.equal(key('http://example.org:8080/A//b/'), 'http://example.org:8080/A//b')
  assert.equal(key(key('https://example.org/A///')), 'https://example.org/A')
})
test('reject credentials, protocol confusion and overlong links', () => {
  for(const bad of ['file:///tmp','javascript:1','data:,x','https://a:b@test','http:///a','https://host/?token=x','https://x/\\y','https://x/'+'a'.repeat(2048)]) {
    assert.throws(()=>api().key(bad),/url/)
  }
})
test('preserve literal input, find notes, next step and aliases',()=>{
  const {parse,backup,find} = api()
  const data = [{...r,note:'<b>1</b>\n  Hi  '}]
  assert.deepEqual(parse(backup(data)),data)
  for(const term of ['安','hi','ask','EXAMPLE']) assert.equal(find(data,term,false).length,1)
  assert.equal(find([{...r,done:true}],'',true).length,0)
})
test('strict backup validation is atomic',()=>{
  const {parse,backup} = api()
  for (const bad of [null,{...r,done:1},{...r,next:'',done:true},{...r,note:'x'.repeat(4001)},{...r,name:8},{...r,url:'file:///tmp'}]) {
    assert.throws(()=>parse(JSON.stringify({version:1,records:[r,bad]})))
  }
  assert.throws(()=>parse(backup([r,{...r,url:r.url+'#bio'}])),/duplicate/)
  assert.throws(()=>parse(' '.repeat(2097153)),/limit/)
  assert.throws(()=>parse(JSON.stringify({version:2,records:[]})))
  assert.throws(()=>parse(JSON.stringify({version:1,records:Array(501).fill(r)})),/limit/)
})
test('review conflicts, keep by default, replace only chosen links',()=>{
  const {review,apply} = api()
  const fresh={...r,url:'https://example.org/fresh'}
  const change={...r,note:'two'}
  const plan=review([r],[change,fresh])
  assert.deepEqual(plan.conflicts,[{local:r,incoming:change}])
  assert.deepEqual(apply([r],plan,new Set()),[r,fresh])
  assert.deepEqual(apply([r],plan,new Set([r.url])),[change,fresh])
  assert.equal(review([r],[r]).same,1)
  assert.equal(r.note,'one')
})
