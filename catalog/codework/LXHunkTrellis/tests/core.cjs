'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs'), os = require('node:os'), path = require('node:path')
const {execFileSync} = require('node:child_process')
const core = fs.existsSync(path.join(__dirname, '../core.js')) ? require('../core.js') : {}
const header = '--- a/day plan.txt\t\n+++ b/day plan.txt\t\n'
const patch = header + '@@ -1,3 +1,5 @@ first\n a\n b\n+1\n+2\n c\n' +
 '@@ -6,3 +8,2 @@ middle\n f\n-g\n h\n@@ -10,3 +11,3 @@ last\n j\n-k\n+K\n l\n'
const fixture = patch +
 'diff --git a/add me.txt b/add me.txt\nnew file mode 100644\n--- /dev/null\n+++ b/add me.txt\t\n@@ -0,0 +1 @@\n+hello\n\\ No newline at end of file\n' +
 'diff --git a/drop b/drop\ndeleted file mode 100644\n--- a/drop\n+++ /dev/null\n@@ -1 +0,0 @@\n-old\n'
function repo(t) {
 const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'trellis-'))
 t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}))
 const run = (args,input)=>execFileSync('git',['-c','core.autocrlf=false','-c','core.whitespace=cr-at-eol',...args],
   {cwd,input,encoding:'utf8',env:{...process.env,GIT_CONFIG_GLOBAL:path.join(cwd,'empty.gitconfig'),GIT_CONFIG_NOSYSTEM:'1'}})
 run(['init','-q'])
 const write = (name,data)=>fs.writeFileSync(path.join(cwd,name),data)
 const read = name=>fs.readFileSync(path.join(cwd,name),'utf8')
 return {write,read,run,cwd}
}
test('subset offsets use only preceding kept hunks',()=>{
 assert.equal(typeof core.parse,'function')
 const doc=core.parse(fixture)
 assert.equal(doc.length,3)
 assert.match(core.exportPatch(doc,[2]),/@@ -10,3 \+10,3 @@ last/)
 assert.match(core.exportPatch(doc,[1,2]),/@@ -10,3 \+9,3 @@ last/)
 assert.equal(core.exportPatch(doc,[]),'')
})
test('git apply --check for all 31 subsets, then verify actual synthetic bytes',t=>{
 const doc=core.parse(fixture), {write,read,run,cwd}=repo(t)
 const base='abcdefghijkl'.split('').join('\n')+'\n'
 write('day plan.txt',base); write('drop','old\n')
 for(let mask=1;mask<32;mask++){
   const out=core.exportPatch(doc,[0,1,2,3,4].filter(i=>mask & 1<<i))
   run(['apply','--check','-'],out)
 }
 const out=core.exportPatch(doc,[1,2,3,4])
 run(['apply','-'],out)
 assert.equal(read('day plan.txt'),base.replace('g\n','').replace('k','K'))
 assert.equal(read('add me.txt'),'hello')
 assert.equal(fs.existsSync(path.join(cwd,'drop')),false)
})
test('transport CRLF, plain paths, zero counts and no-final-newline markers',()=>{
 const s='--- notes\n+++ notes\n@@ -0,0 +1 @@\n+hi\n@@ -3 +3,0 @@\n-last\n\\ No newline at end of file'
 const out=core.exportPatch(core.parse('\ufeff'+s.replaceAll('\n','\r\n')),[1])
 assert.match(out,/@@ -3,1 \+2,0 @@\n-last\n\\ No newline at end of file\n$/)
})
test('native Git patch retains CR in payload, and old and new EOF markers',t=>{
 const {run,read,write}=repo(t)
 write('one two','a\r\nb\r\nc'); run(['add','one two'])
 write('one two','a\r\nB\r\nC')
 const diff=run(['diff'])
 const out=core.exportPatch(core.parse(diff),[0])
 write('one two','a\r\nb\r\nc')
 run(['apply','--check','-'],out);run(['apply','-'],out)
 assert.equal(read('one two'),'a\r\nB\r\nC')
})
test('reject malformed or ambiguous input as a whole',()=>{
 assert.equal(typeof core.parse,'function')
 for(const name of ['../x','a/../z','\\x','C:/a','/abs','.GiT/config','.git./x','a//b','con.txt','nul','git~1/config','x:y','abc\u202e.txt','file.','./a','x\tbad']){
   assert.throws(()=>core.parse(patch.replaceAll('day plan.txt',name)),undefined,name)
 }
 for(const bad of ['',patch+patch,'diff --git a/x b/y\nrename from x\nrename to y\n',
  'GIT binary patch\n','Binary files a/m and b/m differ',patch+'\0',patch+'+x\n',patch.slice(0,-3),
  patch.replace('+8,2','+9,2'),patch.replace('a/day','a/dog'),patch.replace('-6,3','-3,3'),
  'diff --git a/../a b/../a\n'+patch,patch.replace(' c\n',' c\n\\ No newline at end of file\n'),
  patch.replace(' a\n','\\ No newline at end of file\n'),patch.replace('+11,3','+11,30'),
  patch.replace(' b\n',' b\n\\ Not a marker\n'),patch.replace('-1,3','-0,3')]){
   assert.throws(()=>core.parse(bad),undefined,bad)
 }
})
test('one destination cannot also be a directory and old/new ranges must not overlap',()=>{
 const changed=name=>'--- a/'+name+'\n+++ b/'+name+'\n@@ -1 +1 @@\n-x\n+y\n'
 assert.throws(()=>core.parse(changed('dir')+changed('DIR/item')))
 assert.throws(()=>core.parse(changed('dir/item')+changed('dir')))
 assert.throws(()=>core.parse(changed('name')+'@@ -1 +1 @@\n-a\n+b\n'))
 assert.equal(core.parse(changed('x')+'@@ -2 +2 @@\n+new\n-old\n')[0].hunks.length,2)
})
test('handles a Git deletion and a new file with spaces and CRLF bytes',t=>{
 const {run,write,read,cwd}=repo(t)
 write('drop me','one\r\ntwo\r\n')
 run(['add','drop me'])
 fs.unlinkSync(path.join(cwd,'drop me'))
 write('take me','first\r\nsecond')
 run(['add','-N','take me'])
 const diff=run(['diff'])
 const out=core.exportPatch(core.parse(diff),[0,1])
 fs.unlinkSync(path.join(cwd,'take me'))
 write('drop me','one\r\ntwo\r\n')
 run(['apply','--check','-'],out)
 run(['apply','-'],out)
 assert.equal(read('take me'),'first\r\nsecond')
 assert.equal(fs.existsSync(path.join(cwd,'drop me')),false)
})
test('the preview example applies after deferring the first route change',t=>{
 const {run,write,read,cwd}=repo(t)
 const model=core.parse(fs.readFileSync(path.join(__dirname,'../sample.patch'),'utf8'))
 const prefix=Array.from({length:30},(_,i)=>'// context '+i).join('\n')+'\n'
 const original=prefix+'export function arrivalTime(route: Route, start: Date) {\n  const minutes = estimateMinutes(route)\n  const duration = minutes * 60000\n  return new Date(start.getTime() + duration)\n}\n\n'
 fs.mkdirSync(path.join(cwd,'src','routing'),{recursive:true})
 const src='src/routing/estimate.ts'
 write(src,original)
 const out=core.exportPatch(model,[1])
 assert.match(out,/@@ -31,6 \+31,8 @@/)
 run(['apply','--check','-'],out)
 run(['apply','-'],out)
 assert.equal(read(src),original.replace('  const duration = minutes * 60000\n',
   '  const buffer = route.stops.length * STOP_MINUTES\n  const duration = (minutes + buffer) * 60_000\n\n'))
})
