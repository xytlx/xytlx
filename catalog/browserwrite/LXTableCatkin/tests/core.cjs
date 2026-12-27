const { test } = require('node:test');
const assert = require('node:assert/strict');
const lib = () => require('../extension/core.js');
const fixture = () => lib().expand({
  depth:2, rows:[
    [{text:'Code',rs:2},{text:'Qty',cs:2}],
    [{text:'Q1'},{text:'Q2'}],
    [{text:'002',rs:2},{text:'=3'},{text:'9'}],
    [{text:'x',cs:2}], [{text:'A'}]
  ]
});
test('headers follow the selected columns and repeated spans keep correspondence',()=>{
  const g=fixture();
  assert.deepEqual(g.labels,['Code','Qty / Q1','Qty / Q2']);
  assert.deepEqual(lib().pick(g,0,1,[0,2],true,true),[['Code','Qty / Q2'],['002','9'],['002','x']]);
  assert.deepEqual(lib().pick(g,1,2,[0,1,2],false,false),[['','x',''],['A','','']]);
});
test('rowspan zero stops at the section boundary',()=>{
  const g=lib().expand({depth:0,rows:[[{text:'A',rs:0}],[{text:'B'}],[{text:'C'}]],groups:[1,1,2]});
  assert.deepEqual(lib().pick(g,0,2,[0,1],true,true),[['A',''],['A','B'],['C','']]);
});
test('raw TSV/CSV escape quotes, CRLF, tabs and embedded line breaks',()=>{
  const data=[['a,b','a"b','x\ny'],['\t','0001','-5']];
  assert.equal(lib().encode(data,',',false), '\"a,b\",\"a\"\"b\",\"x\ny\"\r\n\t,0001,-5');
  assert.equal(lib().encode(data,'\t',false),'a,b\t"a""b"\t"x\ny"\r\n"\t"\t0001\t-5');
  assert.deepEqual(lib().parse(lib().encode(data,',',false),','),data);
});
test('protection covers spaced, fullwidth and control prefixes, keeps plain numbers',()=>{
  const a=['001',' +2',' \n=foo','@hi','-3','＝1','12','0','0.99','a','\tfoo'];
  const b=lib().parse(lib().encode([a],',',true),',')[0];
  assert.deepEqual(b,a.map((x,i)=>i<6||i===10?"'"+x:x));
  assert.equal(a[0],'001');
});
test('ragged TSV, BOM, quoted multiline fields and trailing blanks',()=>{
  assert.deepEqual(lib().parse('\uFEFFA\tB\r\n"a\tb"\t"c\r\nd"\r\ne\t\r\n','\t'),[['A','B'],['a\tb','c\r\nd'],['e','']]);
  assert.throws(()=>lib().parse('A,"broken',','),/quotes/);
  assert.throws(()=>lib().parse('""x,a',','),/quotes/);
  assert.throws(()=>lib().parse('',','),/empty/);
});
test('limits apply before allocating expanded rectangles',()=>{
  assert.throws(()=>lib().expand({depth:0,rows:Array.from({length:201},()=>[{text:'x',cs:200}])}),/large/);
  assert.throws(()=>lib().expand({depth:0,rows:[[{text:'x',cs:1000}]]}),/large/);
  assert.equal(lib().column(26),'AA');
});
