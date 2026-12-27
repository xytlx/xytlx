'use strict';
const {test} = require('node:test');
const a = require('node:assert/strict');
const {parse, focus, group} = require('../adapter/core.cjs');
const file = 'D:\\工具 (2)\\odd:name.ts';
const log = '\x1b[96m'+file+'\x1b[0m(3,2): error TS2322: 顶层\r\n  A\r    B\n  C\n    D\n';
const source = {file,text:'before\r\nsecond\nABC\nfourth\nprivate'};
test('ANSI, mixed breaks, Windows, siblings, tabs, raw round-trip',()=>{
  const r = parse(log+log);
  a.equal(r.raw,log+log);
  a.equal(r.roots.length,2);
  const x = r.roots[0];
  a.deepEqual([x.file,x.line,x.column,x.code,x.message],[file,3,2,2322,'顶层']);
  a.equal(x.children[1].children[0].message,'D');
  a.equal(parse(log.replaceAll('  ','\t')).roots[0].children[0].children[0].message,'B');
  a.equal(group(r.roots,'file')[0].items[0].count,2);
  a.equal(group(r.roots,'code','D')[0].key,'TS2322');
  a.equal(group(r.roots,'file','missing').length,0);
});
test('only requested branch, matching source, exact radius',()=>{
  const r = parse(log,source);
  const x = focus(r,'1.2.1',1);
  a.deepEqual(x.path.map(y=>y.message),['顶层','C','D']);
  a.deepEqual(x.excerpt.map(y=>y.text),['second','ABC','fourth']);
  a.ok(!JSON.stringify(x).includes('private'));
  a.deepEqual(focus(parse(log,{...source,file:'name.ts'}),'1').excerpt,[]);
  a.equal(focus(r,'1',0).excerpt.length,1);
  a.throws(()=>focus(r,'1.3'));
  a.throws(()=>focus(r,'1',-1));
});
test('pretty tsc output: do not treat source lines or related notes as branches',()=>{
  const t = file+':3:2 - error TS2769: Bad call.\n  First overload\n    Bad arg\n\n3  abc\n   ~~~\n\n  types(2).ts:4:9\n    4   foo\n        ~~~\n    Declared here.\n\nFound 1 error in file\n';
  const x=parse(t).roots[0];
  a.equal(x.file,file);
  a.equal(x.children.length,1);
  a.equal(x.children[0].children[0].message,'Bad arg');
  a.equal(x.related[0].file,'types(2).ts');
  a.equal(x.related[0].message,'Declared here.');
  a.equal(x.length,3);
});
test('public chain, branches, related info and UTF-16 offsets',()=>{
  const d={file:{fileName:file},start:5,length:2,category:1,code:2345,
    messageText:{messageText:'Bad',code:2345,next:[{messageText:'Left',code:111},{messageText:'Right',code:222}]},
    relatedInformation:[{file:'other.ts',start:9,length:3,code:6500,messageText:'see'}]};
  const r=parse(JSON.stringify([d]),{file,text:'🌱\r\nxyz'});
  const x=r.roots[0];
  a.deepEqual([x.line,x.column,x.endLine,x.endColumn],[2,2,2,4]);
  a.equal(x.related[0].start,9);
  a.equal(x.related[0].line,undefined);
  a.equal(x.children[1].code,222);
  a.ok(!JSON.stringify(focus(r,'1.2')).includes('Left'));
  a.equal(parse(d.messageText).roots[0].children.length,2);
  a.equal(parse({diagnostics:[d]}).roots[0].start,5);
});
test('unknown, unpositioned and preamble retained without invented locations',()=>{
  const t='a warning\n  unclear\n    ?';
  a.equal(parse(t).roots[0].message,t);
  a.equal(parse(t).roots[0].children.length,0);
  const r=parse('before\nerror TS18003: Nothing\n'+log);
  a.equal(r.roots[0].message,'before');
  a.equal(r.roots[1].code,18003);
  a.equal(r.roots[1].line,undefined);
  a.equal(parse('a.ts(1,1): 错误 TS1234: 无效').roots[0].message,'无效');
});
test('bounds and invalid structure fail without a partial result',()=>{
  for(const t of ['', ' '.repeat(3), 'x'.repeat(262145),[],{messageText:'x',next:3},
    {messageText:'x',start:-2}, {messageText:'x',file:'a\nb'}, {messageText:[]},'{"messageText":']) a.throws(()=>parse(t));
  a.throws(()=>parse(log,{file,text:23}));
  a.throws(()=>parse('error TS1: x\n'+'  a\n'.repeat(3000)));
  a.throws(()=>parse('error TS1: x\n'+Array.from({length:80},(_,i)=>' '.repeat(i+1)+'x').join('\n')));
});
test('stable IDs, no conflation of same code with different detail or site',()=>{
  const r=parse(log+log.replace('    D','    DIFFERENT')+log.replace('3,2','4,2'));
  a.equal(group(r.roots,'code')[0].items.length,3);
  a.equal(focus(r,'2.2.1').path.at(-1).message,'DIFFERENT');
  a.equal(group(r.roots,'code','different')[0].items.length,1);
});
test('search file, code and literal message values only, including nested TS codes',()=>{
 const r=parse({file:'abc.ts',code:1000,messageText:{messageText:'Top',next:[{messageText:'Value "XYZ"',code:2772}]}});
 a.equal(group(r.roots,'file','TS2772').length,1);
 a.equal(group(r.roots,'file','children').length,0);
 a.equal(group(r.roots,'code','value "xyz"').length,1);
});
test('do not misidentify generic TypeScript summaries as actionable diagnostics',()=>{
 const r=parse('a.ts:3:2 - error TS100: Summary\n  first\n\nFound 1 error in a.ts:3\n');
 a.equal(r.roots.length,1);
 a.ok(r.raw.includes('Found 1 error'));
});
test('unstructured text with brackets, control sequences and a cut-off span',()=>{
 const r=parse('[build] deferred\nsomething');
 a.equal(r.roots[0].message,r.raw);
 const d=parse({file,start:7,length:10,messageText:'end'},{file,text:'ok'});
 a.equal(d.roots[0].line,undefined); a.deepEqual(focus(d,'1').excerpt,[]);
});
test('related notes and source frame remain separate across a multiline highlight',()=>{
 const r=parse('f.ts:8:1 - error TS1: Oops\n\n 8 const x =\n   ~~~~~~~~~\n 9   1;\n   ~~~\n  q.ts:2:1\n    2 abc\n      ~\n    On q');
 a.equal(r.roots[0].children.length,0);
 a.equal(r.roots[0].related[0].message,'On q');
 a.equal(r.roots[0].endLine,9);
 a.equal(r.roots[0].endColumn,4);
});
