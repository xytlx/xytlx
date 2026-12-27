'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const engine='../adapter/core.cjs';
const convert=(...args)=>{
  assert.ok(fs.existsSync(require('node:path').resolve(__dirname,engine)),'Conversion engine must exist');
  return require(engine).convert(...args);
};
function check(text,expected) {
  const r=convert('yaml',text);
  assert.equal(r.verified,true);
  assert.deepEqual(JSON.parse(r.output),expected);
  const back=convert('json',r.output);
  assert.deepEqual(JSON.parse(convert('yaml',back.output).output),expected);
  return r;
}
test('nested sequences, objects, quoted numbers and inline notes keep their paths',()=>{
 const r=check('agent:\n  steps:\n    - id: "001"\n      run: false # keep\n      tags:\n        - arc\n        - null\n    - id: "true"\n      run: true\n  ratio: 1.25e-2',
 {agent:{steps:[{id:'001',run:false,tags:['arc',null]},{id:'true',run:true}],ratio:.0125}});
 const t=r.types.find(x=>x.path==='$.agent.steps[0].run');
 assert.deepEqual([t.type,t.line,t.column],['boolean',4,12]);
 assert.equal(r.warnings.find(w=>w.code==='comment').line,4);
 assert.ok(r.warnings.some(w=>w.code==='quoted' && w.path.endsWith('[0].id')));
});
test('hash characters, escaped Unicode and quoted keys are literal',()=>{
 check(String.raw`"a: b": "a\n\u4e2d \"#\""
link: https://example.invalid/#anchor
title: 'it''s #1'
empty: []
box: {}
flags: [true, "0", null]`,{'a: b':'a\n中 "#"',link:'https://example.invalid/#anchor',title:"it's #1",empty:[],box:{},flags:[true,'0',null]});
});
test('literal, folded, clip, keep and strip account for physical final line breaks',()=>{
 let r=check('body: |-\r\n  hello  \r\n  # data\r\nfold: >\r\n  a\r\n  b\r\n\r\n  c\r\nkeep: |+\r\n  x\r\n\r\nlast: |\r\n  z',
 {body:'hello  \n# data',fold:'a b\nc\n',keep:'x\n\n',last:'z'});
 assert.equal(r.warnings.filter(w=>w.code==='comment').length,0);
 check('- |\n  hello\n- >-\n  next\n  step\n',['hello\n','next step']);
});
test('JSON to YAML quotes unsafe keys and values and round-trips a scalar root',()=>{
 for(const v of [null,false,'','01','yes','on','a\nb','😀','a\tb',3.14,{},[],[{'on':'off','a.b':'#x','a:b':null,'0':1},[[],{}]]]) {
   const r=convert('json',JSON.stringify(v));
   assert.equal(r.verified,true);
   assert.deepEqual(JSON.parse(convert('yaml',r.output).output),v);
 }
 const s=convert('json','{\n  "flag": "false"\n}');
 assert.match(s.output,/"false"/);
 assert.ok(s.types.some(t=>t.path==='$.flag'&&t.line===2&&t.column===11&&t.type==='string'));
});
function fails(from,text,code,line,col){
 assert.throws(()=>convert(from,text),e=>e.code===code&&e.line>0&&e.column>0&&(!line||line===e.line)&&(!col||col===e.column));
}
test('duplicate decoded keys rejected at second occurrence',()=>{
 fails('yaml','a: 1\n"a": 2','duplicate',2,1);
 fails('json','{"id":1,\n "\\u0069d":2}','duplicate',2,2);
 fails('yaml','- id: 1\n  id: 2','duplicate',2,3);
});
test('dangerous keys blocked everywhere',()=>{
 for(const k of ['__proto__','constructor','prototype','<<']) {
   fails('yaml','a:\n  '+k+': 2','key');
   fails('json','[{"'+k+'":0}]','key');
 }
 assert.equal(Object.prototype.polluted,undefined);
});
test('ambiguous booleans, dates, mixed syntax, numeric formats and imprecise values stop',()=>{
 for(const v of ['yes','ON','False','NULL','~','01','2026-12-01','1:20','0xff','1_000','.inf','-.NaN','+12','.25','1.','-0','1e999','1e-400','1.0000000000000001','9007199254740993']) {
   assert.throws(()=>convert('yaml','mode: '+v),e=>e.line===1&&e.column===7, v);
 }
 for(const v of ['9007199254740992','1.234567890123456789','1e+400','-0','1e-324'])fails('json',v,'precision');
});
test('bad syntax is located and rejected, never silently concatenated',()=>{
 for(const s of ['---\na: 1','a: 2\n...','x: !!int "2"','x: &id 1','x: *id','name: a: b','true: x','x:\n\tbad: x','x:','x: "bad','a: b\n  c: d','- a\nb: 2','[a, b]','x: |2\n  text\n','%YAML 1.2','- - a','"a": b\n  bad','# comment','','a: "\\uD800"'])assert.throws(()=>convert('yaml',s),e=>e.line>0&&e.column>0,s);
 for(const s of ['{"a":1,}','null true','[01]','{"a":NaN}','"\\ud800"','{"a":', '/*ok*/1','"a\nb"','[true,]'])assert.throws(()=>convert('json',s),e=>e.line>0&&e.column>0,s);
 fails('json','{\n  "id": ]\n}','syntax',2,9);
});
test('depth, nodes and text are bounded before work escalates',()=>{
 fails('json','['.repeat(34)+'null'+']'.repeat(34),'depth');
 fails('yaml',Array.from({length:35},(_,i)=>' '.repeat(i)+'a:').join('\n')+'\n                                    1','depth');
 fails('yaml','- 1\n'.repeat(2001),'limit');
 fails('yaml','a'.repeat(65537),'limit');
 assert.throws(()=>convert('toml','x'));
 assert.throws(()=>convert('yaml',{}));
});
test('generated nested JSON values survive both conversions',()=>{
 for(let i=0;i<75;i++){
   const v={steps:[{set:[i,'00'+i,i%2===1,null,{word:'line\n"'+i+'"\n'}]},[],{}],['key: '+i]:'✨ #'+i};
   const y=convert('json',JSON.stringify(v));
   assert.deepEqual(JSON.parse(convert('yaml',y.output).output),v);
 }
});
test('a quote inside plain text cannot swallow a real comment',()=>{
 const r=check("note: don't say 'hi # comment\n", {note:"don't say 'hi"});
 assert.equal(r.warnings[0].code,'comment');
});
test('bare reserved indicators and implicit complex keys are not data',()=>{
 for(const s of ['- &id name: text','a: =','a: ?','x: ---','x: "bad" extra','tag: !foo value','a: ^\u0000','a: \uD800 # invalid'])assert.throws(()=>convert('yaml',s),e=>e.line===1,s);
});
test('an inline comment names the owning field, while standalone notes use the root',()=>{
 const r=check('# start\njobs:\n  - id: "1" # run\n    publish: true # end\n',{jobs:[{id:'1',publish:true}]});
 assert.deepEqual(r.warnings.filter(x=>x.code==='comment').map(x=>x.path),['$','$.jobs[0].id','$.jobs[0].publish']);
});
test('structure rejection does not leak state to a later document',()=>{
 fails('yaml','items:\n  - __proto__: []','key',2,5);
 const r=check('items:\n  - text: "01"\n    ok: false',{items:[{text:'01',ok:false}]});
 assert.equal(r.warnings.length,1);
});
test('deep but legal documents and paths just outside limits',()=>{
 const json='['.repeat(32)+'0'+']'.repeat(32);
 assert.equal(convert('json',json).types.length,33);
 fails('yaml','a'.repeat(1024)+': true','limit');
 assert.equal(convert('json','{"a":"'+'a'.repeat(65528)+'"}').verified,true);
 fails('json','{"a":"'+ 'a'.repeat(65529) +'"}','limit');
});
test('scientific YAML output includes a decimal point for older readers',()=>{
 const r=convert('json','{"scale":1e-7,"floor":-3e-11}');
 assert.equal(r.output,'scale: 1.0e-7\nfloor: -3.0e-11');
 assert.deepEqual(r.warnings.map(x=>x.path),['$.scale','$.floor']);
 assert.deepEqual(JSON.parse(convert('yaml',r.output).output),{scale:1e-7,floor:-3e-11});
});
