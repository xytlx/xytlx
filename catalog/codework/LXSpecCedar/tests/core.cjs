'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../src/core.js');
const {parse, compare, selectFile, filter, markdown} = core;
const base = (contributes = {}, extra = {}) => ({
  name: 'pad', publisher: 'demo', version: '1.0.0', engines: {vscode: '^1.75.0'}, contributes, ...extra
});
const read = data => parse(JSON.stringify(data));
const diff = (a,b) => compare(read(a),read(b));
const cmd = (command,title = 'Run') => ({command,title});
const key = (key,when = 'edit') => ({command:'pad.run', key, when});
const config = value => ({configuration:{properties:{'pad.mode':value}}});
test('public comparison contract is present', () => {
  for (const fn of ['parse','compare','filter','selectFile','markdown']) assert.equal(typeof core[fn], 'function', fn);
});
test('compare all seven areas and retain both entry points', () => {
  const d = diff(base(), base({commands:[cmd('pad.a')], ...config({default:false}),
    keybindings:[key('f2')], menus:{'editor/title':[{command:'pad.a'}]}},
    {activationEvents:['onStartupFinished'], engines:{vscode:'^1.80.0'}, main:'a.js', browser:'b.js'}));
  assert.deepEqual(d.rows.map(r=>r.group).sort(), ['activation','commands','engines','entries','entries','keys','menus','settings']);
  assert.equal(d.rows.filter(r=>r.kind==='added').length,7);
  assert.equal(filter(d.rows,{visible:true}).length,4);
  assert.equal(filter(d.rows,{kind:'changed',group:'engines',q:'1.80'}).length,1);
});
test('same command can lose a key and change another without losing exact matches', () => {
  const d=diff(base({keybindings:[key('f1'),key('f2','other'),key('f3','view')]}),
    base({keybindings:[key('f3','view'),key('f4')]}));
  assert.deepEqual(d.rows.map(r=>r.kind).sort(),['changed','removed']);
  const r=d.rows.find(r=>r.kind==='changed');
  assert.equal(r.before.key,'f1');
  assert.equal(r.after.key,'f4');
  assert.ok(d.notes.includes('multi'));
});
test('retains repeated identical shortcuts',()=>{
  const d=diff(base({keybindings:[key('f2'),key('f2')]}),base({keybindings:key('f2')}));
  assert.deepEqual(d.rows.map(r=>r.kind),['removed']);
});
test('pure list and map reordering is called out, never counted as edits',()=>{
  const a=base({commands:[cmd('a'),cmd('b')],keybindings:[key('x'),key('y')],...config({default:{a:1,b:2}})},
    {activationEvents:['a','b']});
  const b=base({commands:[cmd('b'),cmd('a')],keybindings:[key('y'),key('x')],...config({default:{b:2,a:1}})},
    {activationEvents:['b','a']});
  const d=diff(a,b);
  assert.equal(d.rows.length,0);
  assert.ok(d.notes.includes('order'));
});
test('setting groups and nested defaults preserve meaningful array order',()=>{
  const d=diff(base(config({default:[1,2]})),base({configuration:[config({default:[2,1]}).configuration]}));
  assert.equal(d.rows.length,1);
  assert.deepEqual(d.rows[0].fields,['default']);
});
test('missing is different from null, false, empty string and zero',()=>{
  for(const value of [null,false,'',0]){
    const d=diff(base(config({})),base(config({default:value})));
    assert.deepEqual(d.rows[0].fields,['default']);
    assert.equal(d.rows[0].after.default,value);
  }
});
test('overrides are distinguished from settings including language-specific objects',()=>{
  const d=diff(base(config({default:true})),base({...config({default:true}),configurationDefaults:{'[text]':{'pad.mode':false}}}));
  assert.equal(d.rows[0].key,'[text]');
  assert.equal(d.rows[0].kind,'added');
});
test('menu locations keep repeated commands and submenu identity',()=>{
  const a=base({menus:{x:[{command:'a',when:'ready'},{command:'a',when:'busy'}],y:[{submenu:'a'}]}});
  const b=base({menus:{x:[{command:'a',when:'busy'},{command:'a',when:'ready',group:'g'}],z:[{submenu:'a'}]}});
  assert.deepEqual(diff(a,b).rows.map(r=>r.kind).sort(),['added','changed','removed']);
});
test('warn on differing extension, missing publisher and lower prerelease',()=>{
  const a=base({},{version:'2.10.0-beta.11'});
  const b=base({},{version:'2.10.0-beta.2',publisher:'different'});
  assert.ok(diff(a,b).notes.includes('mismatch'));
  assert.ok(diff(a,b).notes.includes('lower'));
  assert.ok(diff(base(),base({},{publisher:undefined})).notes.includes('identity'));
  assert.ok(diff(base(),base({},{version:'1.0.0-rc.1'})).notes.includes('lower'));
  assert.ok(!diff(base(),base({},{version:'1.0.0+test'})).notes.includes('lower'));
  assert.ok(diff(base(),base({},{version:'next'})).notes.includes('version'));
});
test('bad input and malformed lists cannot silently produce an empty comparison',()=>{
  for(const raw of ['{','{}','null','[]',JSON.stringify(base({commands:[{}]})),JSON.stringify(base({keybindings:123})), JSON.stringify(base({configuration:{properties:{bad:null}}}))])
    assert.throws(()=>parse(raw),/json|manifest|schema/);
  assert.throws(()=>parse(' '.repeat(2097153)),/size/);
  assert.throws(()=>read(base(config({default:JSON.parse('['.repeat(80)+'1'+']'.repeat(80))}))),/size/);
  assert.equal(parse('\ufeff'+JSON.stringify(base())).id,'demo.pad');
});
test('only root or extracted extension package is read, ambiguity fails closed',()=>{
  const files = (...paths)=>paths.map(webkitRelativePath=>({webkitRelativePath,name:'package.json'}));
  const root=files('demo/node_modules/x/package.json','demo/package.json');
  assert.equal(selectFile(root,true),root[1]);
  const sub=files('demo/extension/package.json');
  assert.equal(selectFile(sub,true),sub[0]);
  assert.throws(()=>selectFile([...root,...sub],true),/folder/);
  assert.throws(()=>selectFile(root.slice(0,1),true),/folder/);
});
test('summary scopes rows, reports limitations, escapes Markdown and keeps identifiers',()=>{
  const d=diff(base(),base({commands:[cmd('pad.run','中文 <img> `x`\n# title')],...config({default:true})},{version:'0.9.0'}));
  const rows=filter(d.rows,{group:'commands'});
  const en=markdown(d,rows,'en'), zh=markdown(d,rows,'zh-CN');
  assert.match(en,/Added/); assert.match(zh,/新增/);
  for(const out of [en,zh]){
    assert.ok(out.includes('demo.pad') && out.includes('pad.run') && out.includes('中文'));
    assert.ok(!out.includes('pad.mode') && !out.includes('\n# title'));
  }
  assert.match(en,/lower/i); assert.match(en,/runtime/i);
});
test('literal special property names remain data',()=>{
  const a=base(config({default:JSON.parse('{"__proto__":1,"constructor":0}')}));
  const b=base(config({default:JSON.parse('{"__proto__":2,"constructor":0}')}));
  assert.equal(diff(a,b).rows.length,1);
});
test('reordered shortcuts sharing a condition match by chord before pairing platform edits',()=>{
  const keyMap = (k,mac)=>({...key(k),mac});
  const a=base({keybindings:[keyMap('f1','cmd+1'),keyMap('f2','cmd+2')]});
  const b=base({keybindings:[keyMap('f2','cmd+b'),keyMap('f1','cmd+a')]});
  const result=diff(a,b);
  for (const r of result.rows) assert.deepEqual(r.fields,['mac']);
});
test('a setting group title change is visible without duplicating the unchanged default',()=>{
  const group=title=>base({configuration:{id:'format',title,properties:{'pad.value':{default:0}}}});
  const result=diff(group('Options'),group('Formatting'));
  assert.equal(result.rows.length,1);
  assert.deepEqual(result.rows[0].fields,['title']);
  assert.equal(result.rows[0].group,'settings');
});
test('report leads with changed values and keeps unchanged schema out of the summary',()=>{
  const result=diff(base(config({type:'boolean',default:false})),base(config({type:'boolean',default:true})));
  const report=markdown(result,result.rows,'en');
  assert.ok(report.indexOf('pad.mode')<report.indexOf('Runtime'));
  assert.ok(report.includes('false') && report.includes('true') && !report.includes('boolean'));
});
test('menu reordering with an unrelated new command still raises an order note',()=>{
  const group=(x,y)=>({menus:{x:[{command:x},{command:y}]}});
  const d=diff(base(group('b','a')),base({...group('a','b'),commands:[cmd('a')]}));
  assert.ok(d.notes.includes('order'));
  assert.equal(d.rows.length,1);
});
