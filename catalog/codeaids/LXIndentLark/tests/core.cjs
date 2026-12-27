'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { matchIndent } = require('../adapter/core.cjs');
const sample = { target: 'def run():\n  setup()\n  stop()', line: 2, snippet: 'if ok:\n    go()' };
const run = change => matchIndent({ ...sample, ...change });
test('four spaces to two at line two', () => {
  const r = run();
  assert.equal(r.code, '  if ok:\n    go()');
  assert.equal(r.analysis.target.step, 2);
  assert.equal(r.analysis.source.step, 4);
  assert.equal(r.analysis.changed, 1);
  assert.equal(r.analysis.level, 1);
  assert.equal(r.protected, false);
});
test('common margin, CRLF, LF, CR, blank lines, trailing spaces and Unicode', () => {
  const snippet = '    if α:  \r\n        work("  鱼🐟")\r   \n    done()\r\n';
  const r = run({ snippet, target: 'x\n\ty\n\t\tz', line: 3 });
  assert.equal(r.code, '\t\tif α:  \r\n\t\t\twork("  鱼🐟")\r   \n\t\tdone()\r\n');
  assert.equal(r.analysis.target.style, 'tabs');
});
test('tab source, absolute level and custom step', () => {
  const r = run({ level: 0, step: 3, snippet: '\tgo\n\t\tin\n\tout' });
  assert.equal(r.code, 'go\n   in\nout');
  assert.equal(run({style:'tabs',level:3}).code, '\t\t\tif ok:\n\t\t\t\tgo()');
  assert.equal(run({sourceStep:2}).code,'  if ok:\n      go()');
});
test('blank anchor inherits previous indentation, explicit whitespace anchor wins', () => {
  assert.equal(run({ target: 'a\n  b\n\nc', line: 3 }).analysis.level, 1);
  assert.equal(run({ target: 'a\n  b\n    \nc', line: 3 }).analysis.level, 2);
  assert.equal(run({ target: '\n  a\nb', line: 1 }).analysis.level, 1);
});
test('uncertain mixed destination respects exact anchor, explicit style resolves it', () => {
  const r=run({target:'a\n\tb\n  c'});
  assert.ok(r.warnings.includes('mixedTarget'));
  assert.equal(r.code, '\tif ok:\n\t\tgo()');
  assert.equal(run({target:'a\n\tb\n  c', style:'spaces', step:2}).code,'  if ok:\n    go()');
});
test('unusual anchor does not round off', () => {
  const r=run({target:'a\n   b\n    c',step:2});
  assert.ok(r.warnings.includes('partialAnchor'));
  assert.equal(r.code,'   if ok:\n     go()');
});
test('no target evidence uses source and warns, manual mapping still possible', () => {
  const r=run({target:'',line:1});
  assert.equal(r.code,sample.snippet);
  assert.ok(r.warnings.includes('noTarget'));
  assert.equal(run({target:'  \n\t',line:1, level:2,step:3,style:'spaces'}).code,'      if ok:\n         go()');
});
test('risky blocks stay byte-identical', () => {
  for (const [snippet, warning, extra] of [
    ['','empty'],[' \n\t','empty'],['a\n  b\n\tc','mixedSource'],
    ['a\n   b','partialSource',{sourceStep:2}],['a\n    b\n       c','partialSource'],
    ['s = """abc\n    xyz\n"""','literal'],["s = '''\n a\n'''",'literal'],
    ['const s = '+String.fromCharCode(96)+'a\n b'+String.fromCharCode(96),'literal'],
    ['cat <<EOF\n content\nEOF','literal'],['key: |\n  text','literal'],['x\n\u00a0y','unusual']
  ]) {
    const r=run({snippet,...extra});
    assert.equal(r.code,snippet);
    assert.equal(r.protected,true);
    assert.ok(r.warnings.includes(warning),warning);
  }
});
test('invalid arguments fail early, never coerce or accept path keys', () => {
  for (const diff of [{line:0},{line:4},{step:9},{level:-1},{sourceStep:1.2},{style:'auto'},
    {snippet:null},{target:'\0'},{path:'unknown'},{target:'a'.repeat(65537)},{snippet:'\n'.repeat(2000)},
    {level:33},{line:'2'},{step:null},{snippet:'\ud800'}]) assert.throws(()=>run(diff));
});
test('bounded expansion and excessively deep input rejected', () => {
  assert.throws(()=>run({level:32,step:8,snippet:'a\n'.repeat(1800)}));
  assert.throws(()=>run({snippet:'x\n'+' '.repeat(8192)+'y'}));
});
test('deterministic invariant sweep across levels, units and separators', () => {
  for(const sourceStep of [1,2,3,4,8]) for(const step of [1,2,4,8])
    for(const level of [0,1,3]) for(const sep of ['\r','\n','\r\n']) {
      const render=(width,base)=>[0,1,2,1,0].map(i=>' '.repeat(width*i+base)+'f( "a  b" )  ').join(sep);
      assert.equal(run({snippet:render(sourceStep,3),sourceStep,step,level}).code,render(step,step*level));
    }
});
test('literal context cannot silently receive an inserted block',()=>{
  for(const delim of ['"""',String.fromCharCode(96)]) {
    const target='x = '+delim+'text\n  value\n'+delim+'\n  safe()';
    const r=run({target,line:2});
    assert.equal(r.protected,true);
    assert.ok(r.warnings.includes('literalTarget'));
    assert.equal(r.code,sample.snippet);
    assert.equal(run({target,line:4}).protected,false);
  }
  for(const snippet of ['s = "first\nsecond"','let sql = $query$\n  select id\n$query$','/*\n  comment\n*/']) {
    assert.equal(run({snippet}).protected,true);
  }
  assert.equal(run({snippet:'msg = "done"\nprint(msg)'}).protected,false);
});
test('mixed prefixes never treat a tab as a space when no output style is given',()=>{
  const r=run({target:'x\n\t  y'});
  assert.equal(r.analysis.level,null);
  assert.equal(r.code,'\t  if ok:\n\t  \tgo()');
  assert.ok(r.warnings.includes('partialAnchor'));
});
