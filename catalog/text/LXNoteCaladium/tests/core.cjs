'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { analyze, apply } = require('../adapter/core.cjs');

test('occurrences stay attached to the first cited label, not the first definition', () => {
  const md = 'River[^r], shore[^s], river[^r], bay[^b].\n[^s]: Shore\n[^b]: Water\n[^r]: Water\n';
  const a = analyze(md);
  assert.equal(a.references, 4);
  assert.equal(a.groups.length, 1);
  assert.deepEqual(a.groups[0].labels, ['r','b']);
  assert.equal(apply(md).markdown, md);
  const r = apply(md, {merge:[a.groups[0].id], renumber:true});
  assert.equal(r.markdown, 'River[^1], shore[^2], river[^1], bay[^1].\n[^2]: Shore\n[^1]: Water\n');
  assert.equal(r.mapping.find(x => x.from === 'b').to,'1');
  assert.deepEqual(r.mapping.find(x => x.from === 'r').referenceLines,[1,1]);
  assert.equal(apply(r.markdown,{merge:'all',renumber:true}).markdown,r.markdown);
});

test('selection only merges requested groups, including repeated definitions of a single label', () => {
  const md = '[^a][^b][^c]\n[^a]: x\n[^b]: x\n[^c]: y\n[^c]: y';
  const a = analyze(md);
  assert.equal(a.groups.length,2);
  assert.equal(apply(md,{merge:[a.groups[1].id]}).markdown,md.slice(0,-7));
  assert.throws(() => apply(md,{merge:['not-found']}),/selection/);
});

test('reserve numeric gaps and keep conflicting definitions, orphans and missing references intact', () => {
  const md = '[^v] [^1] [^3] [^w]\n[^2]: spare\n[^3]: a\n[^3]: b\n[^v]: a\n[^w]: c';
  const a=analyze(md);
  assert.deepEqual(a.issues.map(i=>i.kind).sort(),['conflict','missing','orphan']);
  assert.equal(a.groups.length,0);
  assert.equal(apply(md,{merge:'all',renumber:true}).markdown,md.replaceAll('[^v]','[^4]').replaceAll('[^w]','[^5]'));
});

test('code spans across lines, escaped brackets, long fences, indentation and unclosed fences', () => {
  const md = ['[^a] \\[^a] `[^a]` `` ` [^a] ` ``','`one','[^a]`',
    '````md','```','[^a]: code','````','   ~~~js','[^a]','~~~',
    '    [^a]','[^a]: good','```','[^a]'].join('\n');
  assert.equal(analyze(md).references,1);
  assert.equal(apply(md,{renumber:true}).markdown, md.replace('[^a]','[^1]').replace('[^a]: good','[^1]: good'));
});

test('multi-paragraph notes are atomic and significant whitespace stays distinct', () => {
  const body='x  \r\n    y\r\n\r\n\tz';
  const md='\uFEFF[^甲][^乙][^丙]\r\n[^甲]: '+body+'\r\n[^乙]: '+body+'\r\n[^丙]: '+body.trim().replace('x  ','x');
  const out=apply(md,{merge:'all'});
  assert.equal(out.markdown,md.replace('[^乙]','[^甲]').replace('[^乙]: '+body+'\r\n',''));
  assert.equal(out.removed,1);
});
test('nested references stay consistent',()=>{
  const md='[^aa] [^bb]\n[^aa]: see [^bb]\n    also [^bb] and `[^aa]`\n[^bb]: two';
  assert.equal(apply(md,{renumber:true}).markdown,md.replaceAll('[^bb]','[^2]').replace('[^aa]','[^1]').replace('[^aa]:','[^1]:'));
});
test('permutation of labels around two protected numeric IDs is stable',()=>{
  for (let i=0;i<30;i++) {
    const ids=Array.from({length:12},(_,n)=>String((n*7+i)%12+3));
    const first=ids.map(id=>'[^'+id+']').join(' ');
    const body=ids.slice().reverse().map(id=>'[^'+id+']: item '+Number(id)%4).join('\n');
    const md=first+' [^1]\n[^2]: do not change\n'+body;
    const result=apply(md,{merge:'all',renumber:true});
    assert.equal(result.removed,8);
    assert.equal(result.markdown,apply(result.markdown,{merge:'all',renumber:true}).markdown);
    assert.equal(analyze(result.markdown).references,13);
    assert.equal(analyze(result.markdown).definitions,5);
    assert.ok(result.markdown.startsWith('[^3] [^4] [^5] [^6] [^3]'));
    assert.equal(apply(md).markdown,md);
  }
});
test('indented fences in notes are code, empty notes and case variants stay distinct',()=>{
  const code='    ~~~\n    [^fake]: x [^A]\n    ~~~';
  const md='[^A] [^a] [^0]\n[^A]: Cap\n'+code+'\n[^a]: Low\n[^0]:';
  assert.deepEqual(analyze(md).issues,[{label:'0',kind:'empty',lines:[7]}]);
  assert.equal(apply(md,{renumber:true}).markdown,'[^1] [^2] [^0]\n[^1]: Cap\n'+code+'\n[^2]: Low\n[^0]:');
});
test('strict input, adversarial keys and limits',()=>{
  assert.equal(apply('[^__proto__]\n[^__proto__]: ok',{renumber:true}).markdown,'[^1]\n[^1]: ok');
  assert.equal(analyze('').references,0);
  for (const value of [12,null,'\0','a'.repeat(1000001),'[^a]'.repeat(30000)]) assert.throws(()=>analyze(value));
  for (const opt of [{renumber:'yes'},{merge:true},{path:'x'}]) assert.throws(()=>apply('a',opt));
});
