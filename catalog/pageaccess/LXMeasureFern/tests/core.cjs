const {test} = require('node:test');
const assert = require('node:assert/strict');
test('only normalized numeric layout fields enter a profile',()=>{
  const F = require('../extension/layout.js');
  const s = {length:72,cap:800,spacing:1.65};
  assert.deepEqual(F.settings({...s,raw:'sensitive'}),s);
  for (const bad of [null,{}, {...s,length:0}, {...s,cap:'850'}, {...s,spacing:Infinity}, {...s,cap:5400}])
    assert.throws(()=>F.settings(bad));
  assert.equal(F.locale('zh-CN'),'zh-CN');
  for(const l of ['zh','fr',null,'',true]) assert.equal(F.locale(l),'en');
});
test('JSON messages and plain text keep raw code and roles',()=>{
  const P = require('../web/parse.js');
  const data=[{role:'Élodie',content:'<script> plain text </script>\n你好'}];
  assert.deepEqual(P.read(JSON.stringify({messages:data}),'json'),data);
  assert.deepEqual(P.read(JSON.stringify(data),'json'),data);
  const md='User: question\nAssistant: answer\n```js\nUser: inside code\n```';
  const turns=P.read(md,'text');
  assert.equal(turns.length,2);
  assert.ok(turns[1].content.includes('User: inside code'));
  assert.deepEqual(P.read('  untouched  ','text'),[{role:'',content:'  untouched  '}]);
  assert.equal(P.read('用户：你好\n助手：再见','text').length,2);
});
test('reject bad transcripts and resource spikes',()=>{
  const P = require('../web/parse.js');
  for(const source of ['{}','[1]','{"messages":[]}', '[{"role":"a","content":42}]','[{"content":""}]'])
    assert.throws(()=>P.read(source,'json'));
  for(const input of [' ', 'a'.repeat(2100000),'User: hi\n'.repeat(3000),'a\0b']) assert.throws(()=>P.read(input,'text'));
});
test('code and pipe tables are protected, never evaluated',()=>{
  const P=require('../web/parse.js');
  const parts=P.blocks('Hello\n\n|Key|Data|\n|---|---|\n|A|B|\n\n```html\n<img>\n```');
  assert.deepEqual(parts.map(x=>x.type),['text','table','code']);
  assert.equal(parts[2].value,'<img>');
});
test('extension is only triggered on user request',()=>{
  const m=require('../extension/manifest.json');
  assert.deepEqual(m.permissions.sort(),['activeTab','scripting','storage']);
  assert.equal(m.manifest_version,3);
  for (const k of ['host_permissions','content_scripts','optional_host_permissions']) assert.ok(!m[k]);
});
