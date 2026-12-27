'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const entry = path.join(__dirname, '../adapter/core.cjs');
const {generate, parse, listPaths} = fs.existsSync(entry) ? require(entry) : {};
const rows = '{"agents":[{"mode":"ask","io":{"web":true}},{"mode":"run","io":{"disk":false}},{"mode":"ask","quota":null}]}';
test('a path yields just the distinct observed literals in first-seen order', () => {
  assert.equal(typeof generate,'function');
  const x=generate({json:rows,path:'$.agents[*].mode'});
  assert.equal(x.selected,'export type SelectedValue = "ask" | "run";');
  assert.equal(x.wide,'string');
  assert.equal(x.count,3);
  assert.match(x.root,/readonly agents: readonly \[/);
  assert.equal(generate({json:rows,path:'$.agents[1].mode'}).literal,'"run"');
});
test('arrays merge nested records and mark missing fields optional', () => {
  const x=generate({json:rows,mode:'array',path:'$.agents[*].quota'});
  assert.equal(x.literal,'null');
  assert.match(x.root,/ReadonlyArray<\{/);
  assert.match(x.root,/readonly mode: "ask" \| "run";/);
  for (const key of ['quota','io','web','disk']) assert.ok(x.root.includes('readonly '+key+'?:'));
  assert.ok(!x.broad.includes('ask'));
  assert.ok(x.broad.includes('readonly web?: boolean;'));
});
test('empty arrays, mixed values and nested arrays are well-defined',()=>{
  assert.equal(generate({json:'[]'}).literal,'readonly []');
  assert.equal(generate({json:'[]',mode:'array'}).literal,'ReadonlyArray<never>');
  assert.equal(generate({json:'[]',path:'$[*]'}).literal,'never');
  const mixed=generate({json:'[["1",1],[true,null,false,1]]',path:'$[*][*]'});
  assert.equal(mixed.literal,'"1" | 1 | true | null | false');
  assert.equal(mixed.wide,'string | number | boolean | null');
  assert.equal(generate({json:'[1,2,1]',mode:'array'}).literal,'ReadonlyArray<1 | 2>');
});
test('untrusted text, tricky keys and selectors stay data',()=>{
  const json=String.raw`{"__proto__":{"x.y":["a\"b\n\\c\u2028"]},"bad-key":null,"":{"*":-2},"constructor":true}`;
  const p='$.__proto__["x.y"][*]';
  const x=generate({json,path:p});
  assert.ok(x.root.includes('readonly "bad-key": null'));
  assert.ok(x.literal.includes('\\u2028'));
  assert.equal(JSON.parse(x.literal),'a"b\n\\c\u2028');
  assert.equal(generate({json,path:'$[""]["*"]'}).literal,'-2');
  assert.ok(listPaths(parse(json)).some(r=>r.path===p));
  assert.equal(generate({json:'"() => 1"'}).literal,'"() => 1"');
  for(const path of ['$.toString','$.constructor.x','../data','$..x','$.x[?(@)]','$.constructor[0]','$','$.x'.repeat(1025)].filter(p=>p!=='$'))
    assert.throws(()=>generate({json,path}),{code:'path'});
  for (const name of ['Config {}','string','ReadonlyArray','SelectedValue','Object;']) assert.throws(()=>generate({json,name}),{code:'name'});
});
test('strict JSON errors are positioned, including escaped duplicates',()=>{
  for(const s of ['','[0,]','{"a":1,}','// hi\n{}','null 0','{a:1}','(1+2)','01','"a\nb"','[1 2]','[.1]','\ufeff{}'])
    assert.throws(()=>parse(s),e=>e.code==='syntax' && e.line>0 && e.column>0,s);
  assert.throws(()=>parse('{\n"x":1,"\\u0078":2}'),e=>e.code==='duplicate' && e.line===2);
  assert.throws(()=>parse('{"a":{"__proto__":0,"__proto__":1}}'),{code:'duplicate'});
});
test('rejects unsafe integers and silent decimal rounding, including exponents',()=>{
  for(const s of ['9007199254740992','-9007199254740993','1e20','1e999','1e-999','0.10000000000000001','1.9999999999999999','9007199254740990.9'])
    assert.throws(()=>parse(s),{code:'precision'},s);
  for(const s of ['0.10','0.0000025','1e-7','1.200e+2','-9007199254740991','-0','0e100']) assert.equal(parse(s),Number(s));
});
test('bounds on input, node count, depth, and options',()=>{
  for(const s of [' '.repeat(262145),'['+'1,'.repeat(10001)+'2]'])assert.throws(()=>parse(s),{code:'limit'});
  assert.throws(()=>parse('['.repeat(45)+'0'+']'.repeat(45)),{code:'depth'});
  for(const args of [{json:[]},{json:'1',path:2},{json:'1',mode:'bad'},{json:'1',file:'x'}])assert.throws(()=>generate(args));
});
test('optional strict compiler checks acceptance and expected failures', {skip:!process.env.TYPESCRIPT_JS},()=>{
  const ts=require(process.env.TYPESCRIPT_JS);
  const config=generate({json:rows,mode:'array',path:'$.agents[*].mode'});
  const exotic=generate({json:String.raw`{"\": never; //":"x\u2028\\","__proto__":true,"new":1,"":null,"a":[-1.9,1e-7,{},[]]}`,name:'Exotic'});
  const source=[config.root,config.selected,exotic.root,
    'const good: Config = '+rows+';',
    'const mode: SelectedValue = "ask";',
    '// @ts-expect-error outside the observed union',
    'const bad: SelectedValue = "guess";',
    '// @ts-expect-error wrong field type',
    'const broken: Config = { agents: [{mode:"run",quota:42}] };',
    '// @ts-expect-error immutable',
    'good.agents[0].mode="ask";',
    'const sample: Exotic = '+String.raw`{"\": never; //":"x\u2028\\","__proto__":true,"new":1,"":null,"a":[-1.9,1e-7,{},[]]}`+';'].join('\n');
  const options={strict:true,noEmit:true,types:[],target:ts.ScriptTarget.ES2022};
  const host=ts.createCompilerHost(options), get=host.getSourceFile.bind(host);
  host.getSourceFile=(p,...a)=>p==='check.ts'?ts.createSourceFile(p,source,options.target,true):get(p,...a);
  const program=ts.createProgram(['check.ts'],options,host);
  assert.deepEqual(ts.getPreEmitDiagnostics(program).map(d=>ts.flattenDiagnosticMessageText(d.messageText,'\n')),[]);
});
test('long decimals with a final nonzero digit are rejected without blocking the process',()=>{
  const time=performance.now();
  assert.throws(()=>parse('1.'+'0'.repeat(48000)+'1'),{code:'precision'});
  assert.ok(performance.now()-time<1500,'Checking one long number exceeded 1.5 seconds');
});
