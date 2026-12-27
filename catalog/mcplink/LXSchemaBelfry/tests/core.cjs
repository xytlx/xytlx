'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { analyze } = require('../adapter/core.cjs');
const doc = (name,content) => ({name,content});
const ref = $ref => ({$ref});
const root = content => doc('root.json',content);
const run = (...documents) => analyze({documents});
const states = data => data.links.map(x=>x.status);

test('relative paths, percent decoding before RFC 6901 unescaping, literal + and false',()=>{
  const r = run(doc('dir/a',ref('../B%20b.json#%2F$defs/a~1b~0%20%2B/oneOf/0')),
    doc('B b.json',{$defs:{'a/b~ +':{oneOf:[false]}}}));
  assert.deepEqual(states(r),['ok']);
  assert.equal(r.links[0].to,'B b.json#/$defs/a~1b~0 +/oneOf/0');
});
test('exact own keys, empty tokens, no double decoding or malformed indices',()=>{
  const links = ['#/x/00','#/x/0','#/%252F','#/constructor','#/a~2','#/%ZZ','#/','#/x/length','#/~01'];
  const r=run(root({allOf:links.map(ref),x:[true],'%2F':true,'':{},'~1':true}));
  assert.deepEqual(states(r),['missing','ok','ok','missing','invalid','invalid','ok','missing','ok']);
});
test('target limits branches, via identifies the previous hop and anchors stay in resource',()=>{
  const documents=[root({$defs:{A:ref('lib/a#unit'),B:ref('missing')}}),
    doc('lib/a',{$defs:{U:{$anchor:'unit',...ref('b#part')}}}),
    doc('lib/b',{$defs:{Part:{$anchor:'part'}}})];
  const r=analyze({documents,target:'root.json#/$defs/A'});
  assert.deepEqual(states(r),['ok','ok']);
  assert.equal(r.links[1].via,0);
  assert.equal(r.links[1].to,'lib/b#/$defs/Part');
  assert.throws(()=>analyze({documents,target:'root.json#no'}));
});
test('embedded base, anchors and scoped pointers, no accidental file fallback',()=>{
  const r=run(root({$id:'https://docs.invalid/v/root', $defs:{
    inner:{$id:'sub/inner',$defs:{x:{$anchor:'p'}},allOf:[ref('#p'),ref('#/$defs/x'),ref('../other')]},
    elsewhere:ref('orphan.json')}}),doc('other',{$id:'https://docs.invalid/v/other'}),doc('orphan.json',{}));
  assert.deepEqual(states(r),['ok','ok','ok','blocked']);
  assert.equal(r.links[0].to,'root.json#/$defs/inner/$defs/x');
  assert.equal(r.links[2].to,'other#');
});
test('duplicates do not silently win',()=>{
  const r=run(root({allOf:[ref('id'),ref('#a')],$defs:{x:{$anchor:'a'},y:{$anchor:'a'}}}),
    doc('b',{$id:'id'}),doc('c',{$id:'id'}));
  assert.deepEqual(states(r),['ambiguous','ambiguous']);
  assert.ok(r.notes.some(x=>x.kind==='duplicate'));
  assert.throws(()=>run(root({}),root(true)));
});
test('direct and structural recursion incl mutual files are informational; shared leaves are not cycles',()=>{
  const r=run(root({properties:{a:ref('b'),b:ref('leaf'),c:ref('leaf')},$defs:{unused:ref('#')}}),
    doc('b',ref('root.json')),doc('leaf',true));
  assert.deepEqual(states(r),['cycle','ok','ok','ok','cycle']);
  assert.equal(r.tasks.length,0);
  assert.deepEqual(states(run(root(ref('#')))),['cycle']);
});
test('limitations, OpenAPI versions, custom meta-schema and blocked remotes',()=>{
  const r=run(root({openapi:'3.0.3',components:{schemas:{A:ref('api#/components/schemas/B')}}}),
    doc('api',{openapi:'3.1.0',jsonSchemaDialect:'https://example.invalid/custom',
      components:{schemas:{B:{allOf:[{$dynamicRef:'#y'},{$recursiveRef:'#'},ref('https://example.invalid/no'),ref('file:///secret')]}}}}));
  assert.deepEqual(states(r),['ok','dynamic','dynamic','blocked','blocked']);
  assert.ok(r.links[0].boundary);
  assert.ok(r.notes.some(x=>x.kind==='custom'));
  assert.match(r.documents[0].dialect,/3.0.3/);
  assert.ok(r.tasks.length>=5);
});
test('examples and property names are data; standard dialect is recognized',()=>{
  const r=run(root({$schema:'https://json-schema.org/draft/2020-12/schema',properties:{
    '$ref':{type:'object'},example:ref('#/properties/$ref')},examples:[ref('bad')],default:ref('bad'),const:ref('bad')}));
  assert.deepEqual(states(r),['ok']);
  assert.equal(r.notes.length,0);
});
test('bad names, limits, invalid types and paths, no disk/network access',()=>{
  for(const name of ['../bad','a/../b','C:/x','/x','a\\b','','a#b','x'.repeat(241)])
    assert.throws(()=>run(doc(name,{})));
  for(const value of [null,[],45,'x']) assert.throws(()=>run(root(value)));
  assert.throws(()=>run(root({a:'a'.repeat(1100000)})));
  assert.throws(()=>run(root({allOf:Array(3000).fill(ref('#'))})));
  const a=run(root({allOf:[ref('../b'),ref('%2e%2e/b'),ref('//host/file'),ref('a%2fb'),ref('C:\\file'),ref(123),ref('bad')]}));
  assert.deepEqual(states(a),['blocked','blocked','blocked','blocked','blocked','invalid','missing']);
  assert.match(analyze({documents:[root(ref('bad'))]},'zh-CN').tasks[0].action,/\p{Script=Han}/u);
});
test('missing targets report the failed step and suggest only supplied anchors',()=>{
  const r=run(root({allOf:[ref('none'),ref('lib#/unknown'),ref('lib#notHere')]}),
    doc('lib',{$defs:{x:{$anchor:'here'},y:{$id:'other',$anchor:'different'}}}));
  assert.deepEqual(r.links.map(e=>e.missing),['document','pointer','anchor']);
  assert.deepEqual(r.links[2].availableAnchors,['here']);
  assert.equal(r.links[2].resource,'lib#');
  assert.match(r.tasks[2].action,/anchor/);
  assert.ok(new Set(r.tasks.map(x=>x.action)).size===3);
});
test('static ref can use a dynamic anchor but dynamic selection remains out of scope',()=>{
  const r=run(root({$defs:{a:{$dynamicAnchor:'node'}},allOf:[ref('#node'),{$dynamicRef:'#node'}]}));
  assert.deepEqual(states(r),['ok','dynamic']);
});
test('OpenAPI schema map names and $ref in parameter maps are not keywords',()=>{
  const r=run(root({openapi:'3.1.0',components:{schemas:{example:ref('#/components/schemas/next'),next:{}},
    parameters:{'$ref':{name:'key',in:'query',schema:ref('#/components/schemas/next')}}}}));
  assert.deepEqual(states(r),['ok','ok']);
});
test('deep ref chains are iterative and traces retain exact source paths',()=>{
  const defs={};
  for(let i=0;i<900;i++)defs[i]=ref('#/$defs/'+((i+1)%900));
  const r=analyze({documents:[root({$defs:defs})],target:'root.json#/$defs/0'});
  assert.equal(r.links.length,900);
  assert.ok(r.links.every(e=>e.status==='cycle'));
  assert.equal(r.links.at(-1).via,898);
});
test('trace exposes embedded version declarations with locations',()=>{
  const r=run(root({$defs:{v:{$id:'nested',$schema:'https://json-schema.org/draft/2019-09/schema'}}}));
  assert.deepEqual(r.declarations,[{at:'root.json#/$defs/v',keyword:'$schema',value:'https://json-schema.org/draft/2019-09/schema'}]);
});
test('target follows local definition chains without scanning disconnected definitions',()=>{
  const documents=[root({$ref:'#/$defs/start',$defs:{
    start:ref('#/$defs/finish'),finish:ref('not-found'),unrelated:ref('other')
  }})];
  const r=analyze({documents,target:'root.json#'});
  assert.deepEqual(r.links.map(x=>x.via),[null,0,1]);
  assert.equal(r.tasks.length,1);
  assert.equal(analyze({documents}).links.length,4);
});
