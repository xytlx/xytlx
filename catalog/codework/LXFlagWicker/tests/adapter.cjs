'use strict';
const test=require('node:test');
const a=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const fs=require('node:fs');
const os=require('node:os');
const main=path.resolve(process.env.LX_CLI || path.join(__dirname,'../adapter/main.cjs'));
function run(...args){
  const p=spawnSync(process.execPath,[main,...args],{encoding:'utf8',timeout:10000});
  if(p.error)throw p.error;
  return p;
}
test('bilingual help and input errors',()=>{
  a.match(run('--help').stdout,/Usage/);
  a.match(run('--lang','zh-CN','--help').stdout,/用法/);
  a.match(run('--lang','it','--help').stdout,/Usage/);
  for(const args of [['compose'],['query','x','settings.json'],['compose','https://example.invalid/x.editorconfig'],['compose','//share/file'],['other']]){
    const r=run(...args);a.equal(r.status,2);a.equal(r.stdout,'');a.ok(r.stderr);
  }
});
test('shell-free local composition, path report, diff exit status, strict decoding',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'flagwicker-'));
  t.after(()=>{for(const f of fs.readdirSync(dir))fs.unlinkSync(path.join(dir,f));fs.rmdirSync(dir);});
  const file=(name,body)=>{const p=path.join(dir,name);fs.writeFileSync(p,body);return p;};
  const shared=file('team rules.editorconfig','root = true\n[*]\nindent_size=2\nx=Hello\n');
  const local=file('项目.editorconfig','[*.js]\nindent_size=4\nx=unset\n');
  const c=run('compose',shared,local);
  a.equal(c.status,0);a.match(c.stdout,/x=Hello/);a.match(c.stderr,/x/);
  const saved=file('.editorconfig',c.stdout);
  const q=run('query','src/app.js',shared,local);a.equal(q.status,0);
  const report=JSON.parse(q.stdout);a.deepEqual(report.values,{indent_size:'4'});
  a.equal(report.history.at(-1).source,'项目.editorconfig');
  a.deepEqual(JSON.parse(run('query','src/app.js',saved).stdout).values,report.values);
  a.equal(run('compare','a.js','b.js',saved).status,0);
  const diff=run('compare','a.js','x.md',saved);a.equal(diff.status,1);
  a.deepEqual(JSON.parse(diff.stdout).map(x=>x.key),['indent_size','x']);
  const good=run('check','a.js','root=true','indent_size=4','x=unset','--',shared,local);
  a.equal(good.status,0);a.deepEqual(JSON.parse(good.stdout),[]);
  const miss=run('check','a.js','indent_size=2','end_of_line=lf','--',shared,local);
  a.equal(miss.status,1);
  a.deepEqual(JSON.parse(miss.stdout),[{key:'indent_size',expected:'2',actual:'4'},{key:'end_of_line',expected:'lf',actual:null}]);
  a.equal(run('check','a.js','indent_size','--',saved).status,2);
  a.equal(run('check','a.js','indent_size=4',saved).status,2);
  const bad=run('--lang','zh-CN','compose',file('bad.editorconfig','[*]\ninvalid'));
  a.equal(bad.status,2);a.match(bad.stderr,/bad.editorconfig:2.*键/);a.equal(bad.stdout,'');
  a.equal(run('compose',file('broken.editorconfig',Buffer.from([255,253]))).status,2);
  a.equal(run('query','../x',saved).status,2);
  a.equal(fs.readFileSync(shared,'utf8'),'root = true\n[*]\nindent_size=2\nx=Hello\n');
});
