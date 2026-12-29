'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {check} = require('../adapter/core.cjs');
const scan = (template,runtime={},compare) => check({template,runtime,...(compare ? {compare} : {})});
const pairs = report => report.references.map(r => r.kind + '/' + r.name);

test('positions, raw, whitespace control, comments, escapes and embedded closers', () => {
  const code = '{# {{ x|no }} #}\r\n{%- raw -%}{{ y|no }}{% endraw %}\r\n' +
    '{% if items is not sequence %}\n{{ "a \\" }} | no is bad()" | safe }}\n{% endif %}';
  const out = scan(code, {filters:[]},{tests:['sequence'],filters:['safe']});
  assert.deepEqual(pairs(out),['test/sequence','filter/safe']);
  assert.deepEqual(out.references.map(r=>[r.line,r.column,r.a,r.b]),[[3,20,'unknown','supported'],[4,code.split('\n')[3].indexOf('safe')+1,'missing','supported']]);
  for (const r of out.references) assert.equal(code.slice(r.offset,r.offset+r.name.length),r.name);
  assert.deepEqual(out.diagnostics,[]);
});
test('macros bind across the file, repeated references survive, requirements round-trip', () => {
  const code = '{{ label(name|trim) }}\n{% macro label(n=fn()) %}{{ n|trim }}{% endmacro %}\n{% call ui.box() %}{{ label(x) }}{% endcall %}';
  const a=scan(code,{macros:['fn'],filters:[]},{filters:['trim']});
  assert.deepEqual(pairs(a),['call/label','filter/trim','definition/label','call/fn','filter/trim','call/ui.box','call/label']);
  assert.deepEqual(a.requirements,{filters:['trim'],tests:[],macros:['fn','ui.box']});
  assert.equal(a.references[0].definitionLine,2);
  assert.deepEqual(a.summary.a,{local:3,supported:1,missing:3,unknown:0});
  assert.equal(a.summary.b.unknown,2);
  assert.equal(scan(code,a.requirements).summary.a.supported,4);
});
test('filter blocks, nested calls, namespaces, named tests, dictionaries and dotted tests',()=>{
  const out=scan('{% filter clean.trim | upper %}{{ f({"x": "|oops"}) | fmt(g()) }}{% endfilter %}'+
    '{% if (v is not has.size(3)) and (v is defined) %}{% endif %}{{ {"x":1}}}');
  assert.deepEqual(pairs(out),['filter/clean.trim','filter/upper','call/f','filter/fmt','call/g','test/has.size','test/defined']);
  assert.equal(out.summary.b,undefined);
});
test('indirect references handle literal selectors and flag dynamic names',()=>{
  const out=scan("{{ xs|map('trim')|selectattr('kind','equalto','x')|select(which)|map(attribute='v') }}");
  assert.deepEqual(pairs(out),['filter/map','filter/trim','filter/selectattr','test/equalto','filter/select','test/?','filter/map']);
  assert.deepEqual(out.requirements,{filters:['map','select','selectattr','trim'],tests:['equalto'],macros:[]});
  assert.equal(out.references[5].a,'unknown');
});
test('non-execution, Unicode, case, no false positives in text or literals',()=>{
  const out=scan("a|no bad() {{ 'is no | fake()' }} {{ 输入|格式 }} {{ x|Safe }} {{ constructor() }}",{filters:['safe','格式']});
  assert.deepEqual(pairs(out),['filter/格式','filter/Safe','call/constructor']);
  assert.equal(out.references[1].a,'missing');
  assert.equal(out.references[2].a,'unknown');
  assert.deepEqual(scan('plain text').references,[]);
});
test('malformed syntax has location, unsound input fails explicitly',()=>{
  for (const s of ['{{ "unfinished','{# oops','{% raw %}xx','{% macro f() %}','{{ x | }}','{% endmacro %}'])
    assert.equal(scan(s).diagnostics[0].line,1);
  for (const bad of [null,[],{filter:['x']},{filters:[3]},{tests:'a'},{tests:['a','a']},{tests:['x y']},{macros:['f()']},{filters:['x'.repeat(129)]}])
    assert.throws(()=>scan('hello',bad));
  assert.throws(()=>scan(' '.repeat(3)));
  assert.throws(()=>scan('a'.repeat(100001)));
  assert.throws(()=>scan('{{x|t}}'.repeat(2001)));
  assert.throws(()=>scan('{{x|'+'a'.repeat(129)+'}}'));
});
test('input limits also allow the exact maximum and large literal regions',()=>{
  assert.equal(scan('x'.repeat(100000)).references.length,0);
  assert.equal(scan('{{x|t}}'.repeat(2000)).references.length,2000);
  assert.equal(scan('{% raw %}'+'{{'.repeat(45000)+'{% endraw %}').references.length,0);
});

test('spaced dotted names preserve selection ranges and avoid false missing calls',()=>{
  const tpl='{{ ui . chat . render(x) | custom . trim }} {% if user is not ns . blocked %}{% endif %}';
  const out=scan(tpl,{macros:['ui.chat.render'],filters:['custom.trim'],tests:['ns.blocked']});
  assert.deepEqual(pairs(out),['call/ui.chat.render','filter/custom.trim','test/ns.blocked']);
  assert.deepEqual(out.references.map(r=>tpl.slice(r.offset,r.offset+r.length)),
    ['ui . chat . render','custom . trim','ns . blocked']);
  assert.equal(out.summary.a.supported,3);
});

test('bracketed call targets stay unknown without exposing quoted method names',()=>{
  const out=scan("{{ lib['secret'](title|escape) }}{{ fn().get('x') }}",{macros:[]});
  assert.deepEqual(pairs(out),['call/?','filter/escape','call/fn','call/?']);
  assert.equal(out.summary.a.unknown,3);
  assert.ok(!JSON.stringify(out).includes('secret'));
});

test('a repeated name cannot produce a silent profile overflow',()=>{
  const list=Array.from({length:513},(_,i)=>'f'+i);
  assert.throws(()=>scan('template',{tests:list}));
  assert.throws(()=>scan('{{ x|'+list.join('|')+' }}'));
  assert.equal(scan('{{ x|'+list.slice(0,512).join('|')+' }}').requirements.filters.length,512);
});
