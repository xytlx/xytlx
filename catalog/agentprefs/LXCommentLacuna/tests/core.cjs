'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const core = fs.existsSync(__dirname + '/../adapter/core.cjs') ? require('../adapter/core.cjs') : {};
const src = '\uFEFF// policy\r\n{ "a.b" : [ /* keep */ "中文 // /* */ \\"!", \r\n' +
  '\t -0.40e+01, ], "id":900719925474099312345,\n "":true,\r"\\u4e2d":null, }\r\n';
test('US1: one range only, even for mixed endings, BOM, escaped keys and comments', () => {
  assert.equal(typeof core.edit, 'function');
  const r = core.edit(src, '$["a.b"][1]', '12345678901234567891');
  assert.equal(r.jsonc, src.replace('-0.40e+01','12345678901234567891'));
  assert.equal(r.change.before, '-0.40e+01');
  assert.equal(src.slice(r.change.start,r.change.end),r.change.before);
  assert.equal(r.change.after,'12345678901234567891');
  assert.equal(JSON.parse(r.json)['a.b'][0], '中文 // /* */ "!');
  assert.match(r.json,/900719925474099312345/);
  assert.match(r.json,/12345678901234567891/);
  assert.equal(core.parse(src).comments,2);
  assert.equal(core.edit(src,'$[""]','false').jsonc, src.replace('true','false'));
  assert.equal(core.edit(src,'$["中"]','"甲"').jsonc,src.replace('null','"甲"'));
});
test('typed paths, no property traversal, root scalar, escapes', () => {
  const s='{"__proto__":{"0":[7]},"k\\".z":0,"foo":{"bar":1}}';
  assert.equal(core.edit(s,'$.__proto__["0"][0]','3').jsonc,s.replace('7','3'));
  assert.equal(core.edit(s,'$["k\\".z"]','4').jsonc,s.replace(':0',':4'));
  assert.equal(core.edit(s,'foo.bar','false').change.path,'$.foo.bar');
  assert.equal(core.edit(' /*x*/ true // end','$','null').jsonc,' /*x*/ null // end');
  for (const path of ['$.__proto__[0]', '$.foo', '$.constructor', '$..foo','', '../foo', '$[00]',null, 'a'.repeat(4097)])
    assert.throws(()=>core.edit(s,path,'0'),{code:'path'});
});
test('strict output is parseable with adjacent trivia, ordered raw tokens',()=>{
  const {json} = core.parse('/*1*/{"5"/*2*/:1e-7, "1":[-0,0.0100,], "url":"http://x/*",}//');
  assert.deepEqual(JSON.parse(json),{'5':1e-7,'1':[-0,0.01],url:'http://x/*'});
  assert.match(json,/"5".*1e-7[\s\S]*"1"[\s\S]*-0[\s\S]*0\.0100/);
  for(const raw of ['{}','[]','null','"string"','false','[{},[],true]'])
    assert.deepEqual(JSON.parse(core.parse(raw).json), JSON.parse(raw));
});
test('reject malformed JSONC and report location including duplicate decoded key',()=>{
  assert.throws(()=>core.parse('{\r\n"a":3,\r\n"\\u0061":4}'),{code:'duplicate',line:3,column:1});
  for (const s of ['','//','/*x','[1,,]','[,]', '{,}', '[0 2]','{a:0}', '1e999', '-Infinity','NaN',
    '[1/*x*/2]', '1.', '00', '01.0', '+1', 'truefalse', '"\\x"', '"\n"', '"a', '1 /x', '/*a*/ */0',
    '{"a":1,"a":1}', '[[[[', '1\u00a0', '"\ud800"', '[3]{}','["abc",/*'])
    assert.throws(()=>core.parse(s), e=>e.line>=1 && e.column>=1,JSON.stringify(s));
});
test('only valid scalar replacement text',()=>{
  for(const v of ['/*x*/5', '1//', ' 1', 'true ', '1e999','null,','', '{}','[]','-01', '"bad',null,2,{}])
    assert.throws(()=>core.edit('1','$',v),{code:'scalar'});
});
test('bounded document, depth, node count, paths and replacement result',()=>{
  for(const s of [' '.repeat(262144)+'1','['.repeat(65)+'0'+']'.repeat(65),'['+'1,'.repeat(10000)+']','{"'+'a'.repeat(4096)+'":1}'])
    assert.throws(()=>core.parse(s),{code:'limit'});
  assert.throws(()=>core.edit(' '.repeat(262143)+'1','$','10'),{code:'limit'});
});
test('hundreds of edits across arrays and mixed line breaks',()=>{
  const s='[\r\n'+Array.from({length:200},(_,i)=>'{"a.a":'+i+',}, // '+i+'\n').join('')+']';
  const {leaves}=core.parse(s);
  assert.equal(leaves.length,200);
  for (const [i,l] of leaves.entries()) {
    const r=core.edit(s,l.path,'"改"');
    assert.equal(r.jsonc,s.slice(0,l.start)+'"改"'+s.slice(l.end));
    assert.equal(JSON.parse(r.json)[i]['a.a'],'改');
  }
});
