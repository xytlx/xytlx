const {test} = require('node:test');
const assert = require('node:assert/strict');
const {analyze} = require('../src/core.js');
const rows = (rules, ...paths) => analyze(rules, paths.join('\n')).rows;
const lines = (rules, ...paths) => rows(rules, ...paths).map(x => x.line);

test('last matching line replaces previous lists, preserves physical numbers', () => {
  const [file] = rows('\uFEFF# check\r\n* @sky\r\n\r\n*.rs @dust\n/lib/ @oak/backend @rio # pair', 'lib/beam.rs');
  assert.deepEqual(file.owners, ['@oak/backend','@rio']);
  assert.equal(file.line, 5);
  assert.deepEqual(file.trace, [2,4,5]);
  assert.equal(file.status, 'owned');
});

test('explicit reset and no match are distinct', () => {
  const [reset, other] = rows('/kit/ @birch\n/kit/cache # reset', 'kit/cache/a/b','Kit/cache/a');
  assert.equal(reset.status,'unowned');
  assert.equal(reset.line,2);
  assert.equal(reset.reason,'cleared');
  assert.deepEqual(reset.owners,[]);
  assert.equal(other.status,'unowned');
  assert.equal(other.line,null);
  assert.equal(other.reason,'none');
});

test('root, any directory, a literal basename and directory-only suffix', () => {
  assert.deepEqual(lines('icons/ @leaf\n/icons/ @twig\n/tmp/file @map',
    'icons/x/y','z/icons/q','icons','tmp/file','t/tmp/file'),[2,1,null,3,null]);
  assert.deepEqual(lines('**/scratch @owl','scratch/f','a/b/scratch/f','scratch'),[1,1,1]);
});

test('wildcards distinguish direct children, arbitrary depth and zero directories', () => {
  assert.deepEqual(lines('/* @elm\nscans/* @reed\n/private/** @jay\nx/**/q?.c @glow',
    '.config','a/z','scans/file','scans/deep/file','private','private/x/y','x/q1.c','x/y/z/q2.c','x/q22.c'),
    [1,null,2,null,1,3,4,4,null]);
  assert.deepEqual(lines('/private/** @jay','private','private/a'),[null,1]);
  assert.deepEqual(lines('*.cfg @a','a/b.cfg','a.cfg','r.CFG'),[1,1,null]);
});

test('escaped spaces, Unicode, tabs and email; exact spelling retained', () => {
  const input = '/wind\\ maps/云\\ 图.md\tgroup@example.test # anchor';
  const [match,miss] = rows(input,'wind maps/云 图.md','wind maps/云图.md');
  assert.deepEqual(match.owners,['group@example.test']);
  assert.equal(match.pattern, input.split('\t')[0]);
  assert.equal(miss.line,null);
});

test('unsupported GitHub operators are skipped with diagnostics', () => {
  const result = analyze('* @safe\n!tmp/ @off\nfile[12] @no\n\\#secret @bad', 'file1\ntmp/path\n#secret');
  assert.deepEqual(result.issues.map(x=>x.line),[2,3,4]);
  assert.deepEqual(result.rows.map(x=>x.line),[1,1,1]);
});

test('ambiguous owner syntax cannot silently assign or clear, a later certain match resolves it', () => {
  const data = analyze('* @leaf\n*.bin bad-owner\n/f.bin @oak','k.bin\nf.bin\na.cfg');
  assert.deepEqual(data.rows.map(x=>x.status),['unknown','owned','owned']);
  assert.deepEqual(data.rows[0].owners,[]);
  assert.equal(data.rows[0].line,2);
  assert.equal(data.issues[0].code,'owner');
});

test('do not silently rewrite absolute, quoted, control, directory or traversal paths', () => {
  const result = rows('* @core','/root','Q:relative','folder\\file','a/../b','./a','a//b','f/','"a b"','a\tq','a\u202ef','a ');
  assert.ok(result.every(x=>x.status==='unknown' && x.line===null));
  assert.equal(result.at(-1).path,'a ');
});

test('unknown escapes never presented as confident owners',()=>{
  assert.equal(rows('* @safe\n/a\\? @q','a?')[0].status,'unknown');
});

test('blank rows ignored, duplicates and arbitrary text retained',()=>{
  const data = analyze('', '\n=x\n=x\n<img>\n__proto__/a\n');
  assert.deepEqual(data.rows.map(x=>x.path),['=x','=x','<img>','__proto__/a']);
  assert.ok(data.rows.every(x=>x.reason==='none'));
  assert.equal(analyze('* @leaf','').rows.length,0);
});

test('bounded workloads reject excess, including pasted data',()=>{
  assert.throws(()=>analyze('a'.repeat(3000000),'f'), /ruleSize/);
  assert.throws(()=>analyze('* @r','a\n'.repeat(10001)),/manyPaths/);
  assert.throws(()=>analyze('* @r','a\0b'),/binary/);
  assert.equal(rows('a*'.repeat(160)+'b @leaf','a'.repeat(350))[0].line,null);
});

test('an unrelated question-mark rule cannot obscure a non-ASCII path',()=>{
  const [first,second,third] = rows('* @root\n/api/v?.cfg @leaf','笔记/发布.txt','api/v图.cfg','api/v2.cfg');
  assert.deepEqual([first.status,second.status,third.status],['owned','unknown','owned']);
});

test('impossible account tokens are uncertain and do not assign',()=>{
  const report=analyze('*.a @end-/team\n*.b @name--dash\n*.c @team/name/extra\n*.d @foo,','x.a\nx.b\nx.c\nx.d');
  assert.deepEqual(report.rows.map(r=>r.status),Array(4).fill('unknown'));
});

test('only matched directory glob prefixes recurse, even with globstars',()=>{
  const glob='/modules/**/lib*/ @core';
  assert.deepEqual(lines(glob,'modules/lib7/k','modules/tools/lib2/x/y','modules/lib','dir/modules/lib/file'),[1,1,null,null]);
});

test('a large valid batch retains every file and five digit line numbers',()=>{
  const data=analyze('\n'.repeat(10002)+'*.go @sky',Array.from({length:10000},(_,i)=>'q/'+i+'.go').join('\n'));
  assert.equal(data.rows.length,10000);
  assert.equal(data.rows[9999].line,10003);
});
