'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {align, parseJSON, parseDoc} = require('../adapter/core.cjs');
const tool = {name:'lookup',description:'Search',inputSchema:{type:'object',required:['topic'],
  properties:{topic:{type:'string',enum:['moon']},pages:{type:'integer',description:' '},
    format:{type:'string',description:'Original'},tags:{items:{type:'string'},type:'array'}},
  additionalProperties:false},'x-extra':{nested:[true,42,null]}};
const docstring = '"""Find notes.\n\nArgs:\n    topic (str): Article subject.\n        Include aliases.\n    limit: Number of pages.\n    format: Override me.\n    tags: A\n    tags: B\nReturns:\n    ignored: field\n"""';
test('Google source lines, orphan, conflicts, missing and duplicates without mutation',()=>{
  const result=align({docstring,tool});
  assert.deepEqual(result.suggestions.map(r=>r.status),['ready','missing','conflict','duplicate']);
  assert.equal(result.entries[0].text,'Article subject. Include aliases.');
  assert.equal(result.entries.length,5);
  assert.equal(result.suggestions[0].line,4);
  assert.ok(result.unresolved.some(x=>x.reason==='unknown' && x.name==='limit'));
  assert.equal(result.tool,undefined);
  assert.deepEqual(result.changes,[]);
});
test('only approved changes, manual rename, explicit duplicate, exact JSON Pointer',()=>{
  const expect=structuredClone(tool),original=structuredClone(tool);
  const r=align({docstring,tool,accept:[{line:6,target:'pages'},{line:9,target:'tags'}]});
  expect.inputSchema.properties.pages.description='Number of pages.';
  expect.inputSchema.properties.tags.description='B';
  assert.deepEqual(r.tool,expect);
  assert.deepEqual(tool,original);
  assert.equal(r.changes[0].before,' ');
  assert.equal(r.changes[0].path,'/inputSchema/properties/pages/description');
  assert.ok(r.unresolved.some(x=>x.reason==='duplicate'&&x.line===8));
  assert.ok(!r.unresolved.some(x=>x.name==='limit'));
});
test('reST typed params, stars, multiline, non-param boundaries and a literal code string',()=>{
  const rows=parseDoc(':param list[str] keys: First line\n    and another\n:type keys: list\n:param **kwargs: <img onerror="x">\n:return: no');
  assert.deepEqual(rows.map(x=>[x.name,x.text]),[['keys','First line and another'],['kwargs','<img onerror="x">']]);
});
test('NumPy types excluded, wrapped description, empty text and end of section',()=>{
  const rows=parseDoc('Parameters\r\n----------\r\ncity : str\r\n    City.\r\n    Include region.\r\ncount : int\r\nReturns\r\n-------\r\nresult : int');
  assert.deepEqual(rows.map(x=>[x.name,x.text]),[['city','City. Include region.'],['count','']]);
});
test('invalid, locked and repeated decisions fail atomically',()=>{
  for (const accept of [[{line:4,target:'format'}],[{line:55,target:'tags'}],[{line:4,target:'unknown'}],
    [{line:4,target:'tags'},{line:6,target:'tags'}],[{line:4,target:'topic'},{line:4,target:'pages'}],
    [{line:'4',target:'topic'}],null]) assert.throws(()=>align({docstring,tool,accept}));
  assert.throws(()=>align({docstring,tool,accept:[],execute:true}));
});
test('keeps literal property names safe and marks unchanged text',()=>{
  const t=parseJSON('{"name":"t","inputSchema":{"type":"object","properties":{"__proto__":{},"a/b~":{},"constructor":{"description":"OK"}}}}');
  const r=align({tool:t,docstring:':param __proto__: My data\n:param other: Renamed\n:param constructor: OK',
    accept:[{target:'__proto__',line:1},{target:'a/b~',line:2}]});
  assert.equal(r.tool.inputSchema.properties.__proto__.description,'My data');
  assert.equal({}.description,undefined);
  assert.equal(r.changes[1].path,'/inputSchema/properties/a~1b~0/description');
  assert.equal(r.suggestions[2].status,'same');
});
test('malformed JSON, duplicate escaped keys, number loss and nesting rejected',()=>{
  for(const s of ['{','{"x":1,"\\u0078":2}','1e400','9007199254740993','0.1234567890123456789','['.repeat(50)+']'.repeat(50)])assert.throws(()=>parseJSON(s));
  assert.deepEqual(parseJSON('{"x":1.2e-3,"a":{"x":"\\\""},"b":1.2000}'),{x:0.0012,a:{x:'"'},b:1.2});
});
test('bounded grammar and tool shape validation, unsupported markup stays inert',()=>{
  for(const bad of [[],null,{name:'a',inputSchema:{properties:[]}}, {name:'x',inputSchema:{type:'string',properties:{}}}])
    assert.throws(()=>align({docstring,tool:bad}));
  for(const s of ['','x'.repeat(65537),'Args:\n'+Array.from({length:257},(_,i)=>'    p'+i+': t').join('\n')])
    assert.throws(()=>align({docstring:s,tool}));
  assert.equal(align({docstring:'Just a sentence.',tool}).entries.length,0);
  assert.deepEqual(parseDoc('Args:\n    x: A\n        if: value\n    y: B\nRaises:\n    Error: msg').map(x=>x.text),['A if: value','B']);
});
test('Google and numpy with triple quotes and indentation; source lines preserved',()=>{
  assert.equal(parseDoc('    """Args:\n        start: Begin.\n    """')[0].line,2);
  assert.equal(parseDoc('"""Parameters\n    -----------\n    值 : str\n        说明。\n    """')[0].name,'值');
});

test('rejects malformed field types and keeps nested opaque data intact',()=>{
  for(const type of [{toString:42},['string',false],null]) {
    const altered=structuredClone(tool);
    altered.inputSchema.properties.topic.type=type;
    assert.throws(()=>align({tool:altered,docstring}),/field/);
  }
  const extended=structuredClone(tool);
  extended.inputSchema.properties.topic={type:['string','null'],anyOf:[{type:'string',description:'old'}]};
  const edit=align({tool:extended,docstring,accept:[{target:'topic',line:4}]});
  assert.deepEqual(edit.tool.inputSchema.properties.topic.anyOf,extended.inputSchema.properties.topic.anyOf);
});
test('ambiguous unmapped targets remain visible even if both source lines were reassigned',()=>{
  const r=align({tool,docstring,accept:[{target:'topic',line:8},{target:'pages',line:9}]});
  assert.ok(r.unresolved.some(x=>x.name==='tags' && x.reason==='missing'));
});
test('empty source, continuation, unicode name, no accidental section parsing',()=>{
  const doc='Args:\n    key (dict[str, int]):\n        Key with a colon: accepted.\n    空: 文档\n\nExamples:\n    fake: not a field';
  assert.deepEqual(parseDoc(doc).map(x=>x.text),['Key with a colon: accepted.','文档']);
  assert.equal(parseDoc(':param      : invalid').length,0);
  assert.equal(parseDoc('Args:\n    value: examples\n        :class:\u0060Widget\u0060 and units.')[0].text,'examples :class:\u0060Widget\u0060 and units.');
});
test('one explicit decision never implies other choices across a generated family',()=>{
  for(let n=1;n<=40;n++){
    const properties={},lines=[];
    for(let i=0;i<n;i++){
      properties['v'+i]={type:'integer',minimum:i,'x-meta':{fields:[i,n]}};
      lines.push(':param v'+i+': Field '+i);
    }
    const tool={name:'generated',inputSchema:{type:'object',required:Object.keys(properties),properties}};
    const expected=structuredClone(tool);
    expected.inputSchema.properties['v'+(n-1)].description='Field '+(n-1);
    const result=align({tool,docstring:lines.join('\n'),accept:[{line:n,target:'v'+(n-1)}]});
    assert.deepEqual(result.tool,expected);
    assert.equal(result.unresolved.length,n-1);
  }
});
