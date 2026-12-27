const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const core = fs.existsSync('extension/core.js') ? require('../extension/core.js') : {};
const rule = {v:1,scope:'match',keywords:[],markers:true};
const cut = (text,keywords=[],mods={}) => core.ranges(text,{...rule,keywords,...mods}).map(([i,j])=>text.slice(i,j));

test('both paired markers, multiline, missing and empty pairs',()=>{
  assert.equal(typeof core.ranges,'function');
  assert.deepEqual(cut('>!a\nb!< or ||谜底|| >!unpaired'),['>!a\nb!<','||谜底||']);
  assert.deepEqual(cut('>!!< || ||'),[]);
  assert.deepEqual(cut('>!key!< ||no||',['key'],{markers:false}),['key']);
});
test('literal case folding, punctuation, inline breaks and original offsets',()=>{
  assert.deepEqual(cut('İ 🔑 a.B\nDAY aXb [x] 终章',['A.b day','[X]','终章']),['a.B\nDAY','[x]','终章']);
});
test('overlap union, adjacent controls stay independent',()=>{
  assert.deepEqual(cut('ababa>!bob!<',['aba','bob']),['ababa','>!bob!<']);
  assert.deepEqual(cut('aab',['a']),['a','a']);
});
test('paragraph scope, blank lines separate, no match stays intact',()=>{
  assert.deepEqual(cut('  red moon after rain  ',['moon'],{scope:'paragraph'}),['  red moon after rain  ']);
  assert.deepEqual(cut('sky',['moon'],{scope:'paragraph'}),[]);
  assert.deepEqual(core.paragraphs('a\nb\n \nc\r\n\r\nd'),['a\nb','c','d']);
});
test('versioned round trip, bounded and type-checked, no arbitrary fields',()=>{
  assert.deepEqual(core.rule({...rule,keywords:['  Blue ','Blue','云']}),{...rule,keywords:['Blue','云']});
  for(const bad of [null,{}, {...rule,text:'leak'}, {...rule,v:0},{...rule,markers:'1'},{...rule,scope:'all'},
    {...rule,keywords:[1]}, {...rule,keywords:['a\nb']},{...rule,keywords:['a'.repeat(121)]},
    {...rule,keywords:Array(81).fill('a')},{...rule,markers:false}]) assert.throws(()=>core.rule(bad),/rules/);
  assert.throws(()=>cut('x'.repeat(401),['x']),/limit/);
});
test('English fallback, denied storage and manual selection only',()=>{
  assert.equal(core.language('zh-CN'),'zh-CN');
  for(const x of ['fr','zh','',null,undefined]) assert.equal(core.language(x),'en');
  assert.equal(core.read('lang'),null);
  assert.equal(core.write('lang','zh-CN'),false);
});
