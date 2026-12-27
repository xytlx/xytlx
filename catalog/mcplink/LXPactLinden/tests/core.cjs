'use strict'
const {test} = require('node:test')
const a = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const core = path.join(__dirname,'../adapter/core.cjs')
const {inspect, draft} = fs.existsSync(core) ? require(core) : {}
const block = text => ({type:'text',text})
const mixed = {
  jsonrpc:'2.0', id:0, result:{
    content:[{...block('  雪\n'), _meta:{tag:'hidden'}},
      {type:'image',mimeType:'image/png',data:'secret-data'},
      {type:'resource',resource:{uri:'hidden://item',text:'sensitive'}},
      block('  雪\n'),block('')],
    isError:true, structuredContent:{n:0, flags:[true,null]},_meta:{priv:'hidden'}
  }
}
const raw = JSON.stringify(mixed)
test('ordered views include only text and object, with UTF-8 sizes and repeated blocks',()=>{
  a.equal(typeof inspect,'function')
  const r=inspect(raw)
  a.equal(r.isError,true)
  a.equal(r.sourceBytes,Buffer.byteLength(raw))
  a.deepEqual(r.blocks.map(b=>b.kind),['text','image','resource','text','text'])
  a.equal(r.blocks[0].bytes,6)
  a.equal(r.blocks[3].duplicateOf,0)
  a.equal(r.blocks[4].empty,true)
  a.equal(r.blocks[0].text,'  雪\n')
  a.deepEqual(r.views.text.kept,[0,3,4])
  a.deepEqual(r.views.text.lost,[1,2,'structuredContent'])
  a.deepEqual(r.views.structured.kept,['structuredContent'])
  a.deepEqual(r.views.both.kept,[0,3,4,'structuredContent'])
  a.equal(r.views.text.bytes,12)
  a.equal(r.views.structured.bytes,27)
  a.equal(r.views.both.bytes,39)
  a.equal(r.fallback,'missing')
  a.doesNotMatch(JSON.stringify(r),/hidden|secret-data|sensitive|_meta/)
})
test('draft public subset preserves order, envelope, literal text, error flag and structure',()=>{
  const d=draft(raw)
  a.deepEqual(d,{jsonrpc:'2.0',id:0,result:{isError:true,
    content:[block('  雪\n'),block('  雪\n'),block(''),block('{"n":0,"flags":[true,null]}')],
    structuredContent:{n:0,flags:[true,null]}}})
  a.deepEqual(draft(JSON.stringify(d)),d)
  a.equal(inspect(JSON.stringify(d)).fallback,'present')
})
test('equivalence ignores object order and spacing but respects arrays and value types',()=>{
  const src=text=>JSON.stringify({content:[block(text)],structuredContent:{x:[1,2],a:{v:null}}})
  const same=src(' { "a":{"v":null}, "x":[1,2]} ')
  a.deepEqual(draft(same),JSON.parse(same))
  for(const s of ['{"x":[2,1],"a":{"v":null}}','{"x":["1",2],"a":{"v":null}}','partial JSON']){
    a.equal(draft(src(s)).content.length,2)
  }
  const duplicate=inspect('{"content":[{"type":"text","text":"{}"},{"type":"text","text":" {}"}],"structuredContent":{}}')
  a.deepEqual(duplicate.matches,[0,1])
})
test('missing channels and empty cases have explicit diagnostics, with no invented bodies',()=>{
  a.equal(inspect('{"content":[]}').missingText,true)
  a.equal(inspect('{"content":[]}').fallback,'absent')
  a.deepEqual(draft('{"content":[{"type":"text","text":"ok"}]}'),{content:[block('ok')]})
  a.equal(inspect('{"structuredContent":{}}').missingContent,true)
  a.deepEqual(draft('{"structuredContent":{}}'),{content:[block('{}')],structuredContent:{}})
  a.throws(()=>draft('{"content":[{"type":"audio","data":"xx"}]}'),/empty/)
})
test('private nested metadata causes withholding, no schema surgery or raw media',()=>{
  const secret='{"content":[{"type":"audio","data":"secret"}],"structuredContent":{"a":[{"_meta":{"p":"secret"}}]}}'
  a.equal(inspect(secret).fallback,'withheld')
  a.doesNotMatch(JSON.stringify(inspect(secret)),/secret/)
  a.throws(()=>draft(secret),/private/)
  const spoof='{"content":[{"type":"<img src=x>","value":"secret"}]}'
  a.equal(inspect(spoof).blocks[0].kind,'other')
  a.doesNotMatch(JSON.stringify(inspect(spoof)),/img|secret/)
})
test('invalid shapes, duplicate keys, RPC errors, unsafe numbers and oversized records rejected',()=>{
  for(const s of ['{}','not JSON','[]','null','{"content":[1]}','{"content":{},"structuredContent":{}}',
    '{"content":[{"type":"text","text":1}]}','{"content":[],"isError":"yes"}',
    '{"jsonrpc":"2.0","id":4,"error":{"code":1}}','{"id":{},"jsonrpc":"2.0","result":{"content":[]}}',
    '{"content":[],"structuredContent":null}','{"structuredContent":[]}',
    '{"content":[],"c\\u006fntent":[]}','{"structuredContent":{"id":9007199254740993}}',
    '{"structuredContent":{"n":0.123456789123456789}}','{"structuredContent":{"n":1e400}}',
    '{"content":[],"x":'+'['.repeat(60)+']'.repeat(60)+'}', ' '.repeat(262145)+'{"content":[]}',
    JSON.stringify({content:Array(301).fill(block('a'))})]) a.throws(()=>inspect(s),s.slice(0,40))
})
test('preserve prototype-like keys, escapes, and embedded JSON string as data',()=>{
  const s=String.raw`{"structuredContent":{"__proto__":{"x":"\t\""},"line":"🍂\n","small":1e-9}}`
  const d=draft(s)
  a.deepEqual(JSON.parse(d.content[0].text),JSON.parse(s).structuredContent)
  a.deepEqual(draft(JSON.stringify(d)),d)
  a.equal({}.x,undefined)
})

test('a growing draft is refused before it becomes unreadable on re-import',()=>{
  const big=JSON.stringify({content:[],structuredContent:{s:'a'.repeat(150000)}})
  a.equal(inspect(big).fallback,'missing')
  a.throws(()=>draft(big),/growth/)
  a.throws(()=>draft(JSON.stringify({content:Array(300).fill(block('x')),structuredContent:{}})),/growth/)
})
test('public response with false error status and literal values survives a second export',()=>{
  for(const data of [{},{a:'a "quote" and slash\\/'},{arr:[{a:1},null,'\r\n']},{'2':'a','1':'b'}]) {
    const value={content:[block('  original\r\n')],isError:false,structuredContent:data}
    const out=draft(JSON.stringify(value))
    a.equal(out.isError,false)
    a.equal(out.content[0].text,'  original\r\n')
    a.deepEqual(JSON.parse(out.content[1].text),data)
    a.deepEqual(draft(JSON.stringify(out)),out)
  }
})
