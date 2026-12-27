'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {split, reconstruct} = require('../adapter/core.cjs');

function check(args) {
  const source = args.markdown ?? args.sections.map(x => x.text).join('');
  const {passages, verified} = split(args);
  assert.equal(verified, true);
  let cursor = 0;
  for (const [i,p] of passages.entries()) {
    const [a,b] = p.range.utf16;
    assert.equal(p.index, i);
    assert.equal(p.text,source.slice(a,b));
    assert.equal(a + p.overlap.utf16, cursor);
    assert.ok(b > cursor);
    assert.deepEqual(p.range.bytes,[a,b].map(n=>Buffer.byteLength(source.slice(0,n))));
    assert.deepEqual(p.range.chars,[a,b].map(n=>Array.from(source.slice(0,n)).length));
    const size = s => args.unit === 'bytes' ? Buffer.byteLength(s) : Array.from(s).length;
    assert.ok(size(p.text) <= (args.limit ?? 320));
    assert.equal(size(source.slice(a,cursor)), p.overlap[args.unit ?? 'chars']);
    assert.ok(p.overlap[args.unit ?? 'chars'] <= (args.overlap ?? 0));
    if (passages[i-1]?.section !== p.section) assert.equal(a,cursor);
    assert.doesNotMatch(p.text,/[\uD800-\uDFFF]/u);
    cursor=b;
  }
  assert.equal(reconstruct(passages),source);
  return passages;
}

test('paths distinguish repeated siblings, skipped levels, BOM and CRLF',()=>{
  const markdown='\uFEFF# Atlas ##\r\nIntro\r\n\r\nValley\r\n---\r\n### Site\nA\n### Site\nB\n## North\n#### Pine\n🌲';
  const p=check({markdown});
  assert.deepEqual(p.map(x=>x.path),[['Atlas'],['Atlas','Valley'],['Atlas','Valley','Site'],
    ['Atlas','Valley','Site'],['Atlas','North'],['Atlas','North','Pine']]);
  assert.equal(p[2].parent,p[1].section);
  assert.notEqual(p[2].section,p[3].section);
  assert.equal(p[5].parent,p[4].section);
  assert.equal(p[0].parent,null);
  assert.deepEqual(p[1].range.lines,[4,5]);
});
test('fences, indented code, tables and lists do not become headings',()=>{
  const markdown='preface\n\nNotes\n===\n~~~~md\n# fake\n~~~\n## ghost\n~~~~\n    # indented\n- one\n- two\n\n|A|B|\n|---|---|\n|a|b|\n\n## Real\n\x60\x60\x60js\n# not a title\n';
  const p=check({markdown});
  assert.deepEqual(p.map(x=>x.path),[[],['Notes'],['Notes','Real']]);
  assert.deepEqual(p[1].blocks,['heading','code','list','space','table']);
});
test('whole protected blocks take priority over overlap and oversize ones carry flags',()=>{
  for(const [kind,block] of [['code','~~~\n# quote\n~~~\n'],['list','- one\n- two\n- three\n'],['table','a|b\n---|---\nc|d\n']]){
    const markdown='A paragraph.\n\n'+block;
    const p=check({markdown,limit:21,overlap:12});
    assert.ok(p.some(x=>x.text.endsWith(block)));
    assert.ok(p.every(x=>!x.splitBlocks.length));
    const small=check({markdown,limit:9,overlap:2});
    assert.ok(small.filter(x=>x.blocks.includes(kind)).every(x=>x.splitBlocks.includes(kind)));
  }
});
test('overlap repeats an exact suffix within a section only',()=>{
  const p=check({markdown:'abcdefghijklmno',limit:6,overlap:2});
  assert.deepEqual(p.map(x=>x.text),['abcdef','efghij','ijklmn','mno']);
  assert.throws(()=>reconstruct([...p].reverse()));
});
test('structured text is literal and addresses the original record',()=>{
  const sections=[{level:1,title:'A',text:'## literal\r\n'},{level:4,title:'A',text:'树🌳木'}];
  const p=check({sections,limit:7,unit:'bytes',overlap:3});
  assert.deepEqual(p.at(-1).path,['A','A']);
  assert.equal(p.at(-1).record,1);
  assert.equal(p.at(-1).range.bytes[1],22);
});
test('no stranded separator between full and oversized paragraphs when there is room',()=>{
  const p=check({markdown:'123456789\n\nabcdefghijklmnop',limit:10});
  assert.ok(p.every(x=>x.text.trim()));
});
test('trim ATX closing syntax without counting trailing whitespace toward the title',()=>{
  const p=check({markdown:'# Leaf      ###      \n# Oak  #value  \n# Twig'+ ' '.repeat(2500)+'\r\n',limit:4000});
  assert.deepEqual(p.map(x=>x.path[0]),['Leaf','Oak  #value','Twig']);
});
test('deterministic Unicode boundary sweep',()=>{
  let seed=92;
  const rnd=n=> (seed=(seed*16807)%2147483647)%n;
  for(let i=0;i<80;i++){
    const limit=4+rnd(40);
    const markdown=Array.from({length:70},()=>['松','\r\n','\n','æ','👩‍🔬','\t','a','# Hi\n','é',' ','~~~\n'][rnd(11)]).join('');
    check({markdown,limit,overlap:rnd(limit),unit:i%2?'chars':'bytes'});
  }
});
test('reject invalid shapes, malformed text, unsupported reads and resource amplification',()=>{
  for(const bad of [{},{markdown:' '},{markdown:'a',sections:[]},{markdown:'a',file:'x'},
    {markdown:'a',unit:'token'},{markdown:'a',limit:'42'},{markdown:'a',limit:8,overlap:8},
    {markdown:'a',overlap:-1},{markdown:'a',limit:3},{markdown:'a',limit:65537},
    {markdown:'\uD800'},{markdown:'x\0y'},{sections:[{level:0,title:'Bad',text:'x'}]},
    {sections:[{level:1,title:'x',text:'y',url:'x'}]},{sections:[]},
    {markdown:'x'.repeat(1048577)},{markdown:'# A\n'.repeat(1025)},
    {markdown:'a'.repeat(18000),limit:4}]) assert.throws(()=>split(bad));
});
