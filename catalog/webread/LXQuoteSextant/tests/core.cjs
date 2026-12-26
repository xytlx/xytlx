const test = require('node:test');
const assert = require('node:assert/strict');
const {base, fragment, extract, matches, merge, pack} = require('../extension/core.js')();
const url = 'https://notes.invalid/field';
const item = {...extract('By noon the red door was shut.', 12, 20), url, note:'同行', context:true};
test('only HTTP origins and paths, never parameters or credentials', () => {
  assert.equal(base(url+'?mode=draft#place'),url);
  for(const value of ['file:///tmp','javascript:1','https://a:b@notes.invalid/','https:bad','',url+'\\draft']) {
    assert.throws(()=>base(value));
  }
});
test('UTF-8 fragment, literal punctuation and minus signs are data', () => {
  assert.equal(fragment({...item,quote:'海-a,b & 50%#',before:'A-',after:'B!'}),
    url+'#:~:text=A%2D-,%E6%B5%B7%2Da%2Cb%20%26%2050%25%23,-B%21');
  assert.equal(fragment({...item,context:false}),url+'#:~:text=red%20door');
  assert.equal(fragment({...item,quote:'First line\nmiddle\nlast line',context:false}),url+'#:~:text=First%20line,last%20line');
});
test('visible words and bounded adjacent context',()=>{
  assert.equal(item.quote,'red door');
  assert.equal(item.before,'By noon the');
  assert.equal(item.after,'was shut.');
  assert.equal(extract('  text   here   ',0,16).quote,'text here');
  assert.throws(()=>extract('  ',0,2));
  assert.throws(()=>extract('🚩',1,2));
  assert.throws(()=>extract('a'.repeat(1201),0,1201));
});
test('detect repeated quotes, preserve context to distinguish, refuse unresolved ties',()=>{
  const s='The red door opened.\nBy noon the RED   DOOR was shut.';
  assert.equal(matches(s,item).length,2);
  assert.equal(matches(s,item).filter(m=>m.exact).length,1);
  assert.equal(matches(s+s,item).filter(m=>m.exact).length,2);
  assert.equal(matches('aaA',{quote:'aa'}).length,2);
  assert.equal(matches('a.b [1]',{quote:'a.b [1]'}).length,1);
});
test('round trip and merge only complete, well-formed local archives',()=>{
  const bundle=pack([item,{...item,note:'two'}]);
  assert.deepEqual(merge([item],bundle),[item,{...item,note:'two'}]);
  for(const bad of ['{','{}',pack([item,{...item,url:url+'?a'}]),pack([{...item,note:4}]),pack([{...item,quote:''}]),pack([{...item,context:'yes'}])]) {
    assert.throws(()=>merge([item],bad));
  }
  assert.equal(merge([],pack([{...item,note:'<b>text</b>',html:'ignored'}]))[0].html,undefined);
});
