'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { trace, markdown } = require('../adapter/core.cjs');
const sdl = [
  'schema { query: Library mutation: Change }',
  'directive @ref(key: String!) repeatable on FIELD_DEFINITION | OBJECT',
  'scalar ISBN', 'input Options { year: Int }', 'enum Sort { DESC ASC }',
  'interface Named { name: String! }', 'union Hit = Writer | Book',
  'type Library { books("Max results" first: Int! = 5, opt: Options): [Book!]! hit: Hit }',
  'type Change { set(id: ID!): Book }',
  '"A published title" type Book { title: String! author: Writer @ref(key:"a") }',
  'extend type Book { "Legacy key" old: ISBN @deprecated(reason: "Use id") }',
  'type Writer implements Named { """Public name""" name: String! }'
].join('\n');
test('actual types follow aliases, wrapped lists and nested arguments', () => {
  const r = trace(sdl, 'query Books($n:Int=2) { shelf: books(first:$n opt:{year:2026}) { lead: author { name } old } }');
  assert.deepEqual(r.rows.map(x => x.path), ['shelf','shelf.lead','shelf.lead.name','shelf.old']);
  const [b,w,name,old] = r.rows;
  assert.equal(b.type,'[Book!]!');
  assert.equal(b.typeDescription,'A published title');
  assert.equal(b.args[0].description,'Max results');
  assert.equal(b.args[0].defaultValue,'5');
  assert.equal(b.args[0].value,'$n');
  assert.equal(b.args[1].value,'{year:2026}');
  assert.equal(w.field,'author');
  assert.equal(w.alias,'lead');
  assert.equal(name.parent,'Writer');
  assert.equal(name.description,'Public name');
  assert.equal(old.deprecated,true);
  assert.equal(old.reason,'Use id');
  assert.match(markdown(r,'zh-CN'),/弃用/);
  assert.match(markdown(r),/shelf\.lead\.name/);
});
test('unknown fields, blocked descendants and required arguments', () => {
  const r=trace(sdl,'mutation Edit { set(bad:true) { absent { name } title } }');
  assert.deepEqual(r.rows.map(x=>x.status),['ok','missing','blocked','ok']);
  assert.deepEqual(r.rows[0].unknownArgs,['bad']);
  assert.equal(r.rows[0].args[0].missing,true);
  assert.equal(r.rows[3].type,'String!');
});
test('multiple operations, union, inline and reused named fragments',()=>{
  const r=trace(sdl,'query A { hit { __typename ... on Book { ...Fields } } } query B { books { ...Fields } } fragment Fields on Book { title @include(if:true) }');
  assert.deepEqual(r.rows.map(x=>x.type),['Hit','String!','String!','[Book!]!','String!']);
  assert.equal(r.rows[2].operation,'A');
  assert.equal(r.rows[4].operation,'B');
  assert.equal(r.rows[2].parent,'Book');
});
test('JSON envelope, bare introspection, type wrappers and field arguments',()=>{
  const nn = ofType => ({kind:'NON_NULL', ofType});
  const data = {queryType:{name:'Start'},types:[
    {name:'Start',fields:[{name:'x', type:nn({kind:'LIST',ofType:nn({name:'T'})}),args:[{name:'k',type:{name:'Int'},defaultValue:'0',description:'Count'}]}]},
    {name:'T',fields:[{name:'old',type:{name:'String'},description:'旧名',isDeprecated:true,deprecationReason:'Use newName'}]}]};
  for(const j of [{data:{__schema:data}},{__schema:data},data]){
    const [x,f]=trace(JSON.stringify(j),'{ a:x { old } }').rows;
    assert.equal(x.type,'[T!]!'); assert.equal(x.args[0].defaultValue,'0');
    assert.equal(f.reason,'Use newName'); assert.equal(f.description,'旧名');
  }
});
test('comments, escape sequences, subscription and implicit deprecation',()=>{
  const schema='type Subscription { #note\n"One \\"tick\\"" signal: Int @deprecated }';
  const f=trace(schema, 'subscription Watch {\n signal\n}').rows[0];
  assert.equal(f.line,2);assert.equal(f.description,'One "tick"');
  assert.equal(f.reason,'No longer supported');
});
test('source metadata is inert in Markdown',()=>{
  const m=markdown(trace('type Query { "<img src=x> [x](file)" unsafe: Int }','{unsafe}'));
  assert.ok(!m.includes('<img') && !m.includes('[x](file)'));
});
test('broken schemas and queries, unknown spreads and cycles fail explicitly',()=>{
  for(const [s,q] of [['','{a}'],['{}','{a}'],['type Query { a: }','{a}'],[sdl,'{'],[sdl,'{}'],[sdl,'{books(first:) {title}}'],[sdl,'{...No}'],[sdl,'{...A} fragment A on Library {...A}']]) assert.throws(()=>trace(s,q));
});
test('bounded input, depth, output and fragment amplification',()=>{
  assert.throws(()=>trace(sdl,' '.repeat(300000)+'{a}'));
  assert.throws(()=>trace(sdl,'{a'.repeat(120)+'}'.repeat(120)));
  const doc=Array.from({length:20},(_,i)=>'fragment F'+i+' on Library { '+(i?'...F'+(i-1)+' ...F'+(i-1):'hit')+' }').join(' ');
  assert.throws(()=>trace(sdl,'{ ...F19 } '+doc));
});

test('multiline aliases expose independent field offsets for source navigation',()=>{
  const s='{\n first:\n   books { title }\n}';
  const r=trace(sdl,s).rows[0];
  assert.equal(s.slice(r.fieldStart,r.end),'books');
  assert.equal(r.line,3);
  assert.equal(r.alias,'first');
});
test('unknown fragment type cannot fabricate resolved descendants',()=>{
  const [a,b]=trace(sdl,'{ absent { ... on Book { title } } }').rows;
  assert.equal(a.status,'missing');assert.equal(b.status,'blocked');
});
test('localized fallback reason does not change user-supplied schema text',()=>{
  const r=trace('type Query { foo: String @deprecated bar: String @deprecated(reason:"No longer supported") }','{foo bar}');
  const zh=markdown(r,'zh-CN');
  assert.ok(zh.includes('不再支持')&&zh.includes('No longer supported'));
});
test('multiline docs, enums, leading BOM and safe names',()=>{
  const s='\ufefftype Query { """\n  Method\n  Second line\n  """ constructor: String __proto__: Float }';
  const [a,b]=trace(s,'{ constructor __proto__ }').rows;
  assert.equal(a.description,'Method\nSecond line');assert.equal(b.type,'Float');
});
test('truncated introspection wrapper produces a helpful error',()=>{
  const j={__schema:{types:[{name:'Query',fields:[{name:'me',type:{kind:'NON_NULL'}}]}]}};
  assert.throws(()=>trace(JSON.stringify(j),'{me}'),/introspection/);
});
