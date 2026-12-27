'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { resolve } = require('../adapter/core.cjs');
const inc = p => '!include "' + p + '"';
const run = (files, policy='once', entry='root.md') => resolve({files,entry,policy});
const fail = (fn, code) => assert.throws(fn, e => e.code === code);
const team = {
  'root.md':'Intro\r\n' + inc('./team/dev.md') + '\r\n' + inc('base.md') + '\r\nEnd\r\n',
  'team/dev.md':'Build\n'+inc('../base.md')+'\nTest',
  'base.md':'Shared\n\nText\n'
};
test('depth first, LF, ordered edges, inclusive ranges and exact provenance', () => {
  const result=run(team);
  assert.equal(result.markdown,'Intro\nBuild\nShared\n\nText\nTest\nEnd\n');
  assert.deepEqual(result.map.edges.map(e=>[e.parent,e.line,e.to,e.status]),
    [[0,2,'team/dev.md','included'],[1,2,'base.md','included'],[0,3,'base.md','skipped']]);
  assert.deepEqual(result.map.ranges[2], {file:'base.md',via:2,source:[1,3],output:[3,5]});
  assert.equal(result.map.lines,7);
  for(const policy of ['once','repeat']){
    const {map,markdown}=run(team,policy);
    const lines=[];
    for(const r of map.ranges){
      assert.equal(r.output[0],lines.length+1);
      lines.push(...team[r.file].split(/\r?\n/).slice(r.source[0]-1,r.source[1]));
      assert.equal(r.output[1],lines.length);
    }
    assert.equal(lines.join('\n')+'\n',markdown);
  }
});
test('repeat and strict policies, cycle takes precedence over deduplication',()=>{
  assert.equal(run(team,'repeat').markdown,'Intro\nBuild\nShared\n\nText\nTest\nShared\n\nText\nEnd\n');
  fail(()=>run(team,'error'),'duplicate');
  for (const policy of ['once','repeat','error']) {
    assert.throws(()=>run({...team,'base.md':inc('root.md')},policy),e=>
      e.code==='cycle' && e.trace.map(t=>t.file+':'+t.line).join('/')==='root.md:2/team/dev.md:2/base.md:1' && e.target==='root.md');
  }
});
test('standalone only, protected backtick and tilde blocks including longer fences',()=>{
  const ref=inc('missing.md');
  const literal=['Pre '+ref,'    '+ref,'  ````md',ref,'```',ref,'````','~~~js',ref,'~~~','```',ref].join('\n');
  assert.equal(run({'root.md':literal}).markdown,literal);
  assert.equal(run({'root.md':'   '+inc('中文 规则.md')+'  ','中文 规则.md':'OK'}).markdown,'OK');
  fail(()=>run({'root.md':'!include no-quotes'}),'syntax');
});
test('empty files, BOM, retained blank lines and raw markup',()=>{
  const file={'root.md':'\uFEFF'+inc('x.txt')+'\n\n<script>untrusted()</script>','x.txt':''};
  assert.equal(run(file).markdown,'\n<script>untrusted()</script>');
  assert.equal(run({'root.md':''}).map.lines,0);
  assert.equal(run({'root.md':inc('x.md')+'\n','x.md':''}).markdown,'');
});
test('missing files identify the responsible line, unknown entry is rejected',()=>{
  assert.throws(()=>run({'root.md':'Hi\n'+inc('none.md')}),e=>e.code==='missing'&&e.trace[0].line===2&&e.target==='none.md');
  fail(()=>run({'else.md':'ok'}),'missing');
});
test('virtual root, no URLs, machine paths, aliases or control characters',()=>{
  for(const name of ['/usr/a.md','\\\\server\\x.md','C:/x.md','http://x.md','file:a.md','//x.md',
    '../x.md','../../a.md','x/../../a.md','~/a.md','x\\a.md','%2e%2e/a.md','x\u202e.md','a//b.md','con.md','a/..','./','a.js']){
    fail(()=>run({'root.md':inc(name)}),'path');
    fail(()=>run({'root.md':'x',[name]:'x'}),'path');
  }
  fail(()=>run({'root.md':'x','ROOT.md':'y'}),'conflict');
  fail(()=>run({'root.md':'x','./root.md':'x'}),'path');
});
test('strict object shape, text and policy',()=>{
  for(const data of [null,{},[],{files:[],entry:'x.md'},{files:{'root.md':3},entry:'root.md'},
    {files:team,entry:5},{files:team,entry:'root.md',extra:true},{files:team,entry:'root.md',policy:null}]){
    fail(()=>resolve(data),'input');
  }
  for(const text of ['x\0a','\uD800']) fail(()=>run({'root.md':text}),'input');
  fail(()=>run(team,'ignore'),'input');
});
test('bounded files, UTF-8 input and expanded bytes, lines, depth and visits',()=>{
  const many=n=>Object.fromEntries(Array.from({length:n},(_,i)=>[i+'.md',inc(i+1+'.md')]));
  fail(()=>run(many(81)),'limit');
  fail(()=>run(many(34),'once','0.md'),'limit');
  fail(()=>run({'root.md':'界'.repeat(44000)}),'limit');
  fail(()=>run({'root.md':'\n'.repeat(10001)}),'limit');
  const refs=n=>({'root.md':Array(n).fill(inc('x.md')).join('\n'),'x.md':''});
  fail(()=>run(refs(2049)),'limit');
  fail(()=>run({...refs(10),'x.md':'a'.repeat(60000)},'repeat'),'limit');
  fail(()=>run({...refs(101),'x.md':'a\n'.repeat(100)},'repeat'),'limit');
  fail(()=>run(Object.fromEntries(Array.from({length:6},(_,i)=>[i+'.md','a'.repeat(100000)])),'once','0.md'),'limit');
});
