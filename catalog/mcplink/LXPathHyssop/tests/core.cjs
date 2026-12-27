'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const run = (...args) => require('../adapter/core.cjs').compare(...args);
const a = {platform:'posix',command:'runner',terminal:'/tools:/bin:/old',assistant:'/bin:/old',files:['/tools/runner','/old/runner','/bin/other']};
const b = {platform:'windows',command:'RUN',terminal:'"C:\\A B";D:\\bin;C:/a b/',assistant:'d:/bin;C:\\a b',files:['D:\\BIN\\run.CMD','C:\\a b\\run.cmd','C:/A B/Run.exe']};
test('a missing directory explains a one-sided hit without inventing existence',()=>{
  const r=run({...a,files:['/tools/runner']}).before;
  assert.equal(r.outcome,'terminalOnly');
  assert.equal(r.terminal.hit,'/tools/runner');
  assert.equal(r.assistant.hit,null);
  assert.equal(r.terminal.rows[0].peer,null);
  assert.match(r.explanation,/missing|absent/i);
  assert.equal(r.assistant.rows[1].peer,3);
});
test('POSIX keeps case and spaces and detects a shadowed launcher',()=>{
  const r=run({...a,assistant:'/Tools:/dir x:/old',files:[...a.files,'/dir x/runner']}).before;
  assert.equal(r.outcome,'different');
  assert.equal(r.assistant.hit,'/dir x/runner');
  assert.equal(r.terminal.rows[2].shadowed,true);
  assert.equal(r.terminal.rows[0].peer,null);
  assert.equal(r.assistant.index,2);
});
test('order reversal links displaced matches and explains why',()=>{
  const r=run({...a,assistant:'/old:/bin:/tools'}).before;
  assert.equal(r.terminal.rows[0].peer,3);
  assert.equal(r.assistant.rows[0].peer,3);
  assert.match(r.explanation,/order|first|earlier/i);
});
test('Windows reports known launchers skipped by the extension filter',()=>{
  const r=run({...b,pathext:'.EXE'}).before;
  assert.deepEqual(r.assistant.rows[0].excluded,['D:\\BIN\\run.CMD']);
  assert.match(r.notes.join(' '),/PATHEXT/);
  assert.equal(r.assistant.hit,'C:/A B/Run.exe');
  assert.doesNotMatch(JSON.stringify(run({...b,redact:true,pathext:'.EXE'})),/run\.cmd/i);
});
test('Windows orders directories before extensions, recognizes duplicate spelling',()=>{
  const r=run(b).before;
  assert.equal(r.terminal.hit,'C:/A B/Run.exe');
  assert.equal(r.assistant.hit,'D:\\BIN\\run.CMD');
  assert.equal(r.terminal.rows[2].duplicate,1);
  assert.deepEqual(r.terminal.rows[0].matches,['C:/A B/Run.exe','C:\\a b\\run.cmd']);
  assert.equal(run({...b,pathext:'.cmd;.EXE'}).before.terminal.hit,'C:\\a b\\run.cmd');
  assert.equal(run({...b,command:'run.exe',pathext:'.CMD'}).before.assistant.index,2);
});
test('quotes protect Windows semicolons and UNC paths work',()=>{
  const r=run({...b,terminal:'"C:\\A;T";D:\\b',assistant:'\\\\srv\\kit',files:['C:\\A;T\\run.cmd','\\\\srv\\kit\\run.exe']}).before;
  assert.equal(r.terminal.index,1);
  assert.equal(r.assistant.index,1);
});
test('unresolved prefixes never become certain or read environment variables',()=>{
  const r=run({...a,terminal:'$HOME/bin::./bin:/tools:/tmp/fnm_multishells/x', assistant:'~/bin:/tools'}).before;
  assert.equal(r.terminal.uncertain,true);
  assert.equal(r.terminal.index,4);
  assert.equal(r.terminal.rows[4].temporary,true);
  assert.equal(r.terminal.rows.filter(x=>x.unknown).length,3);
  assert.equal(run({...b,assistant:'%TOOLS%;D:\\bin'}).before.assistant.uncertain,true);
});
test('absent inventory, unmatched inventory and unknown prefixes are distinct',()=>{
  assert.equal(run({...a,files:[]}).before.outcome,'insufficient');
  assert.equal(run({...a,files:['/bin/runner2']}).before.outcome,'neither');
  assert.equal(run({...a,terminal:'/bin'}).before.outcome,'assistantOnly');
  assert.equal(run({...a,assistant:'/tools:$LATER'}).before.assistant.uncertain,false);
});
test('a trial retains baseline, changes the result and preserves input',()=>{
  const input={...a,trial:'/tools:/bin:/old'};
  const r=run(Object.freeze(input),'zh-CN');
  assert.equal(r.before.assistant.hit,'/old/runner');
  assert.equal(r.after.outcome,'same');
  assert.match(r.after.explanation,/[\u4e00-\u9fff]/);
});
test('masked report omits all input names including unknown, command and extension',()=>{
  const out=run({...b,trial:'%SECRETVAR%;D:/bin',pathext:'.cmd;.secret',redact:true});
  assert.doesNotMatch(JSON.stringify(out),/a b|bin|secret|RUN|D:|\.cmd/i);
  assert.equal(out.before.terminal.hit,out.after.terminal.hit);
  assert.notEqual(out.before.terminal.hit,out.before.assistant.hit);
});
test('rejects malformed or excessive cases and malformed candidates',()=>{
  for(const x of [null,[],{}, {...b,terminal:'"c:\\bad'},...[
    {command:'../run'},{platform:'auto'},{files:['x/run']},{files:[3]},{files:['/bad/../x']},
    {command:'a\nb'},{files:Array(257).fill('/a/b')},{trial:2},{redact:'yes'},{terminal:'/a:'.repeat(150)},{assistant:'a'.repeat(33000)},{env:{}},{pathext:'.exe'}
  ].map(p=>({...a,...p})),{...b,pathext:'CMD;;'}]) assert.throws(()=>run(x));
});
test('root directory and duplicate paths do not create a second executable',()=>{
  const r=run({...a,terminal:'/:/./',files:['/runner']}).before.terminal;
  assert.equal(r.hit,'/runner');
  assert.equal(r.rows[1].duplicate,1);
  assert.equal(r.rows[1].shadowed,false);
});
