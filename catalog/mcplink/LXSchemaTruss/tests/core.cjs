'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {audit, parse} = require('../adapter/core.cjs');
const source = (name, reported, visible=[]) => ({name, reported, visible});
const tool = (name, type='string') => ({name, inputSchema:{type:'object',properties:{term:{type}}}});
const bytes = obj => Buffer.byteLength(JSON.stringify(obj));

test('envelopes, source identity, duplicates, missing, added, ambiguous and unknown', () => {
  const a = source('a',{jsonrpc:'2.0',id:1,result:{tools:[tool('x'),tool('x'),tool('Y')]}}, {tools:['x','y']});
  const b = source('__proto__',[tool('x'),tool('z')],['x',tool('z','number')]);
  const r = audit({sources:[a,b]});
  assert.deepEqual(r.rows.map(t=>t.status),['unknown','missing','missing','added','unknown','changed']);
  assert.deepEqual(r.rows.map(t=>t.duplicate),[true,true,false,false,false,false]);
  assert.equal(r.rows[0].shared,true);
  assert.equal(r.rows[1].occurrence,2);
  assert.equal(r.summary.duplicateGroups,1);
  assert.equal(r.summary.sharedNames,1);
  assert.equal(r.summary.visible,4);
  assert.equal(r.summary.missing,2);
  assert.equal(r.rows[5].changes[0],'/inputSchema/properties/term/type');
  assert.equal(r.cause,null);
});
test('schema comparison ignores property order, distinguishes arrays and output, escapes JSON pointers',()=>{
  const x=tool('a'), y=tool('b'), z=tool('c'), w=tool('d');
  x.inputSchema.required=['a','b'];
  y.inputSchema.properties['a~/']={type:'boolean'};
  z.outputSchema={type:'object'};
  const v=structuredClone([x,y,z,w]);
  v[0].inputSchema.required.reverse();
  delete v[1].inputSchema.properties['a~/'];
  delete v[2].outputSchema;
  v[3].inputSchema={properties:w.inputSchema.properties,type:'object'};
  v[3].description='different';
  const r=audit({sources:[source('one',[x,y,z,w],v)]});
  assert.deepEqual(r.rows.map(t=>t.status),['changed','changed','changed','same']);
  assert.deepEqual(r.rows[1].changes,['/inputSchema/properties/a~0~1']);
  assert.equal(r.rows[3].descriptionChanged,true);
});
test('exact UTF-8 sum, code points, escaped characters, clipping and prefix boundary, immutable',()=>{
  const first={...tool('a'),description:'中🐋"\nxx'};
  const second={...tool('b'),description:'abc'};
  const n=bytes({...first,description:'中🐋'});
  const input={sources:[source('一',[first]),source('二',[second])],budget:n,keep:2};
  const before=structuredClone(input);
  const r=audit(input);
  assert.deepEqual(input,before);
  assert.equal(r.summary.bytes,bytes(first)+bytes(second));
  assert.equal(r.rows[0].simBytes,n);
  assert.equal(r.rows[0].fits,true);
  assert.equal(r.rows[1].fits,false);
  assert.equal(r.firstOver.name,'b');
  assert.equal(r.summary.simBytes,n+bytes({...second,description:'ab'}));
  assert.equal(r.sources[1].end,r.summary.simBytes);
  const rev=audit({...input,order:['二','一']});
  assert.equal(rev.firstOver.name,'a');
  assert.equal(rev.rows[0].name,'b');
  assert.equal(audit({...input,budget:0,keep:0}).rows[0].simBytes,bytes({...first,description:''}));
});
test('empty sources and added rows do not consume bytes',()=>{
  const r=audit({sources:[source('one',[],['x']),source('two',[])]});
  assert.equal(r.summary.bytes,0);
  assert.equal(r.firstOver,null);
  assert.equal(r.rows[0].fits,null);
});
test('reject bad input, incomplete pages, excess, unsafe depth and duplicate sources',()=>{
  const a=source('a',[tool('ok')]);
  for(const obj of [null,{}, {sources:[a,a]}, {sources:[a],path:'x'}, {sources:[a],order:['b']},
    {sources:[a],keep:-1}, {sources:[a],budget:1.5}, {sources:[source('a',{tools:[],nextCursor:'more'})]},
    {sources:[source('a',['only'])]}, {sources:[source('a',[],[' '])]}, {sources:[source('a',[{name:'x',inputSchema:1}])]},
    {sources:[source('a',[{name:'x',description:'a'.repeat(1050000)}])]},
    {sources:[source('a',Array(2001).fill({name:'x'}))]}]) assert.throws(()=>audit(obj));
  assert.throws(()=>parse('['.repeat(80)+']'.repeat(80)));
  assert.throws(()=>parse('{oops}'));
});
