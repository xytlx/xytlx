'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {plan} = require('../adapter/core.cjs');

const root = {directory:'.', base:'tsconfig.json', output:'tsconfig.check.json'};
const web = {directory:'apps/web', base:'apps/web/tsconfig.app.json', output:'.check/web.json'};
const build = (changes, projects) => plan(projects ? {changes, projects} : {changes});
const fails = (input, code) => assert.throws(() => plan(input), e => e.code === code);

test('simple change narrows inherited globs and explicitly suppresses emit', () => {
  assert.deepEqual(build('M src/a.ts').groups, [{...root,config:{
    extends:'./tsconfig.json',compilerOptions:{noEmit:true},files:['./src/a.ts'],include:[]
  }}]);
});
test('deepest folder wins independent of order and sibling prefixes', () => {
  const local={directory:'apps/web/lib',base:'shared/options.json',output:'apps/web/lib/checks/lib.json'};
  const out = build('apps/web/lib/a.ts\napps/web-2/a.ts\napps/web/b.tsx\napps/web/lib/c.mts', [web,root,local]);
  assert.deepEqual(out.groups.map(g=>[g.output,g.config.extends,g.config.files]), [
    ['.check/web.json','../apps/web/tsconfig.app.json',['../apps/web/b.tsx']],
    ['tsconfig.check.json','./tsconfig.json',['./apps/web-2/a.ts']],
    ['apps/web/lib/checks/lib.json','../../../../shared/options.json',['../a.ts','../c.mts']]
  ]);
  assert.equal(out.count,4);
});
test('quotes, spaces, apostrophes, declaration files and Windows separators survive', () => {
  const result = build(" M \"src\\new file.ts\"\r\n?? './src/图.d.ts'\nA\tteam's/module.cts\n\nsrc\\[slug]\\index.ts");
  assert.deepEqual(result.groups[0].config.files, ['./src/new file.ts','./src/图.d.ts',"./team's/module.cts",'./src/[slug]/index.ts']);
});
test('deletions override selection, renames choose destination and duplicates are accounted for', () => {
  const out = build('src/gone.ts\nD\tsrc/gone.ts\nR100\told.ts\tsrc/new.ts\nR  "old name.ts" -> "new name.ts"\n./src/new.ts\nREADME.md\nMD src/z.ts');
  assert.deepEqual(out.groups[0].config.files,['./src/new.ts','./new name.ts']);
  assert.deepEqual(out.skipped.map(s=>s.reason),['deleted','deleted','duplicate','unsupported','deleted']);
  assert.deepEqual(out.skipped.map(s=>s.line),[1,2,5,6,7]);
});
test('case mistakes, traversals, control characters, absolute and shell-like text fail closed', () => {
  for(const changes of ['../a.ts','a/../a.ts','"../a.ts"','\\top.ts','C:\\x.ts','a.ts:stream','//host/a.ts',
    'file:///x.ts','x//a.ts','z/CON.ts','x\tsecret.ts','"src/abc.ts','a"b.ts','x\0.ts','a\u202e.ts',
    'run; echo x.ts','$(tool).ts','src/**.ts','\ud800.ts','R100\t../old.ts\tnew.ts','D ../gone.ts','"src/\\346\\260\\264.ts"'])
    fails({changes:'ok.ts\n'+changes},'path');
  fails({changes:'A.ts\na.ts'},'case');
  fails({changes:'Apps/web/a.ts',projects:[root,web]},'case');
});
test('reject ambiguous projects, duplicate destinations and overwriting any base', () => {
  for (const project of [{...web,base:'../base.json'}, {...web,output:'C:/foo.json'}, {...web,directory:'/bad'},
    {...web,output:'out.js'},{...web,base:'x.txt'},{...web,directory:'apps/../web'}])
    fails({changes:'x.ts',projects:[root,project]},'path');
  for(const projects of [[web],[root,root],[root,{...web,output:'TSCONFIG.json'}],[root,{...web,output:root.output}],
    [root,{...web,base:root.output}],[root,{...web,output:'apps/web/tsconfig.app.json'}]])
    fails({changes:'ok.ts',projects},'conflict');
});
test('typed limits and empty plans', () => {
  for (const input of [null,[],{}, {changes:1},{changes:'x.ts', projects:null},{changes:'x.ts', projects:[]},
    {changes:'x.ts', extra:true},{changes:'x.ts',projects:[{...root,foo:2}]}]) fails(input,'input');
  for(const changes of ['','  \n','D old.ts\nx.js','readme.md']) fails({changes},'empty');
  for(const changes of ['a'.repeat(520)+'.ts','x.ts\n'.repeat(2001),'a'.repeat(65537)]) fails({changes},'limit');
});
test('renamed and copied paths, quoted status-like filenames and omitted empty groups', () => {
  const result=build('C090\ta.ts\tapps/web/a.ts\n"apps/web/M notes.ts"\nMM apps/web/y.ts', [root,web]);
  assert.equal(result.groups.length,1);
  assert.deepEqual(result.groups[0].config.files,['../apps/web/a.ts','../apps/web/M notes.ts','../apps/web/y.ts']);
});
test('reject unresolved status lines and paths that make a file its own parent folder', () => {
  for(const mark of ['UU','AA','UD','DU','AU','UA','DD']) fails({changes:mark+' src/a.ts'},'path');
  fails({changes:'ok.ts',projects:[{...root,output:'tsconfig.json/child.json'}]},'conflict');
  fails({changes:'nested.ts/config.ts',projects:[{...root,output:'nested.ts/new.json',base:'nested.ts/new.json/base.json'}]},'conflict');
});
