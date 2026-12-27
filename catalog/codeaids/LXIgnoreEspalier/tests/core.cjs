'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {spawnSync} = require('node:child_process');
const core = path.resolve(__dirname, '../adapter/core.cjs');
function trace(input,lang) {
  assert.ok(fs.existsSync(core), 'The shared trace engine must be available');
  return require(core).trace(input,lang);
}
const root = text => ({file:'.gitignore',text});
const nursery = {files:[root('# sample\ncache/\n!cache/a.txt\n*.log'),{file:'cache/.gitignore',text:'!b.txt'}],
  paths:['cache/a.txt','cache/b.txt','cache/old/day.log','note.md'],target:'cache/a.txt'};

test('an excluded ancestor wins even over a deeper exception',()=>{
  const {results} = trace(nursery);
  assert.equal(results[0].blockedBy,'cache/');
  assert.equal(results[0].winner.line,2);
  assert.equal(results[0].chain.at(-1).skipped,true);
  assert.equal(results[1].chain.at(-1).file,'cache/.gitignore');
  assert.equal(results[1].chain.at(-1).skipped,true);
  assert.equal(results[3].winner,null);
  assert.equal(results[3].ignored,false);
});
test('an edit can expose multiple files and leaves source untouched',()=>{
  const before = JSON.stringify(nursery);
  const out=trace({...nursery,edits:[{file:'.gitignore',line:2,text:'cache/*'}]});
  assert.deepEqual(out.changes.map(x=>x.path),['cache/a.txt','cache/b.txt']);
  assert.equal(out.results[1].winner.file,'cache/.gitignore');
  assert.equal(out.results[0].before,true);
  assert.equal(out.results[0].ignored,false);
  assert.equal(out.proposal,null);
  assert.equal(JSON.stringify(nursery),before);
  assert.equal(trace({...nursery,edits:[{file:'.gitignore',line:2,text:''}]}).changes.length,2);
});
test('anchors, directory markers, trailing spaces, escaping and byte wildcards',()=>{
  const rules = '/top\nfolder/\n**/gen/**/x?.[ch]\n\\!a\n\\#a\nend  \nkeep\\ \n[!a]at\n中文/???';
  const paths=['top','src/top','folder/x','other/folder/','gen/x1.c','src/gen/k/xp.h','gen/x1.js','!a','#a','end','end ','keep ','bat','aat','中文/猫'];
  assert.deepEqual(trace({files:[root(rules)],paths}).results.map(r=>+r.ignored),[1,0,1,1,1,1,0,1,1,1,0,1,1,0,1]);
  assert.equal(trace({files:[root('folder/')],paths:['folder']}).results[0].ignored,false);
});
test('last matching rule wins within each layer in directory order',()=>{
  const r=trace({paths:['lib/src/a.log'],files:[
    {file:'lib/src/.gitignore',text:'!a.log'},root('*.log\n!lib/src/a.log'),{file:'lib/.gitignore',text:'/src/*.log'}]}).results[0];
  assert.deepEqual(r.chain.map(x=>x.line),[1,2,1,1]);
  assert.equal(r.ignored,false);
  assert.equal(r.winner.file,'lib/src/.gitignore');
});
test('reject unsupported syntax, traversal, impossible paths, bad edits and oversized requests',()=>{
  for(const p of ['/root','C:/X','a\\b','x/../y','./x','x//y','\0','a\nb','a'.repeat(241),'.git/config',43]){
    assert.throws(()=>trace({files:[root('*')],paths:[p]}),/path/i);
  }
  for(const text of ['[abc','[[:digit:]]','a\\','[z-a]']){
    assert.throws(()=>trace({files:[root(text)],paths:['f']}),/\.gitignore:1/);
  }
  for (const bad of [{paths:[]},{files:[]},{files:[root(''),root('#')]},{files:[{file:'../.gitignore',text:'*'}]},
    {paths:['x','x/y']},{paths:['a','a']},{paths:Array(121).fill('t')},{paths:['cache']},{target:'other'},
    {edits:[{file:'.gitignore',line:99,text:''}]},{edits:[{file:'.gitignore',line:1,text:'x\ny'}]},{extra:true}])
    assert.throws(()=>trace({...nursery,...bad}));
  assert.throws(()=>trace({files:[],paths:[]},'zh-CN'),/[\u4e00-\u9fff]/);
});
test('plain name exception is rooted and existing siblings stay excluded',()=>{
  const base = {paths:['a.log','b.log','s/a.log'],files:[root('*.log')],target:'a.log'};
  assert.deepEqual(trace(base).proposal.additions,[{file:'.gitignore',lines:['!/a.log']}]);
  assert.deepEqual(trace(base).proposal.changes,[{path:'a.log',before:true,ignored:false}]);
});

// Compare only synthetic names under a new directory. Never read an existing repository.
function compareGit(input) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'espalier-'));
  try {
    const empty=path.join(dir,'empty-config');
    fs.writeFileSync(empty,'');
    const env={...process.env,GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:empty};
    for(const k of ['GIT_DIR','GIT_WORK_TREE','GIT_INDEX_FILE','GIT_COMMON_DIR','GIT_CONFIG_COUNT']) delete env[k];
    const git=(args,stdin)=>{
      const child=spawnSync('git',['-c','core.ignorecase=false','-c','core.excludesFile='+empty,...args],
        {cwd:dir,env,input:stdin,encoding:'utf8',windowsHide:true});
      assert.ok([0,1].includes(child.status),child.stderr || String(child.error));
      return child.stdout;
    };
    git(['init','-q','--template=']);
    for(const {file,text} of input.files){
      fs.mkdirSync(path.dirname(path.join(dir,file)),{recursive:true});
      fs.writeFileSync(path.join(dir,file),text);
    }
    for(const p of input.paths)fs.mkdirSync(path.join(dir,p.endsWith('/')?p:path.dirname(p)),{recursive:true});
    // A final slash is our directory type marker. Probe the existing directory itself:
    // asking Git for "dir/" instead can match the empty child of "dir/*".
    const probes=input.paths.map(p=>p.replace(/\/$/,''));
    const records=git(['check-ignore','--no-index','-v','-n','-z','--stdin'],probes.join('\0')+'\0').split('\0');
    const out=trace(input).results;
    assert.equal(records.length,4*out.length+1);
    out.forEach((r,i)=>{
      const [file,line,pattern,p]=records.slice(i*4,i*4+4);
      assert.deepEqual([r.path.replace(/\/$/,''),r.ignored,r.winner?.file||'',r.winner?.line||0],
        [p,Boolean(file)&&!pattern.startsWith('!'),file,Number(line)],r.path+' '+pattern);
    });
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
}
test('Git parity for literal, globstar, nested, escaped and negative rules',()=>{
  compareGit(nursery);
  compareGit({files:[root('# blank\r\n\r\n*.log\r\n!a.log\r\nsub/**/test[0-9].?\r\n**/build/\r\n/out/*\r\n!/out/lib/\r\n\\!a\r\n\\#b\r\nx   \r\nfoo\\ bar\r\nnotes/**\r\np/**/w\r\n**/foo\r\nr[!x]t\r\n*.bak\r\n!keep.bak'),
    {file:'sub/.gitignore',text:'/top\n!a.bak\nsrc/**/abc\n*.tmp\n!src/hello.tmp'}],
    paths:['test0.c','sub/test1.c','sub/a/test2.x','sub/a/test7.cs','sub/top','sub/d/top','build/x','lib/build/keep.bak','out/lib/x','out/data/file','!a','#b','x','foo bar','notes/','notes/a','notes/b/c','p/w','p/q/z/w','foo','z/foo','rat','rxt','a.log','b.log','sub/a.bak','sub/src/a/abc','sub/src/hello.tmp','sub/x.tmp','sub/a.log','keep.bak']});
});
test('Git parity across generated nested paths, names and several layers',()=>{
  const files=[root('/root.log\n**/lib/**/main.[ch]\n*.tmp\n!keep.tmp\n?og\nignore/\n!src/ignore/\n*.csv\n!inputs/*.csv\nr[a-c]w\n/cache/*\n!cache/lib/\ntrace/**/detail\n**/nested/[!b]at\n\\!notice\nending  \n\\#header'),
    {file:'src/.gitignore',text:'!*.tmp\nnested/\n/lib/**\n!lib/main.c\n!important.csv'},
    {file:'cache/lib/.gitignore',text:'main.c\n!*.csv'}];
  const folders=['','src/','cache/','src/lib/','cache/lib/','inputs/','trace/','trace/old/','nested/','src/nested/','src/ignore/','more/ignore/'];
  const names=['main.c','main.h','root.log','important.csv','a.tmp','keep.tmp','dog','raw','cat','detail','!notice','ending','#header'];
  const all=folders.flatMap(f=>names.map(n=>f+n));
  for(let i=0;i<all.length;i+=100)compareGit({files,paths:all.slice(i,i+100)});
});
test('apply generated additions and verify target and siblings with real Git',()=>{
  for(const input of [nursery,{paths:['obj/a[2]/test.log','obj/a2/test.log','obj/a[2]/more.log','obj/readme','other'],
    files:[root('obj/\n*.log'),{file:'obj/a[2]/.gitignore',text:'!more.log\n*.log'}],target:'obj/a[2]/test.log'},
    {paths:['data/','data/x.md','data/y.md'],files:[root('data/')],target:'data/'}]){
    const proposal=trace(input).proposal;
    assert.deepEqual(proposal.changes.map(c=>c.path),[input.target]);
    const files=input.files.map(f=>({...f,text:f.text+'\n'+(proposal.additions.find(a=>a.file===f.file)?.lines||[]).join('\n')}));
    const applied={paths:input.paths,files};
    compareGit(applied);
    assert.deepEqual(trace(applied).results.map(r=>r.ignored),trace(input).results.map(r=>r.path===input.target?false:r.ignored));
  }
});
