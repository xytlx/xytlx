'use strict'
const test = require('node:test')
const a = require('node:assert/strict')
const {plan} = require('../adapter/core.cjs')
const main = 'worktree C:/Dev/Atlas\nHEAD ' + '1'.repeat(40) + '\nbranch refs/heads/main\n'
const t = {name:'Search',root:'F:\\Atlas Labs',folder:"O'Brien",branch:'feat/query',mode:'new',base:'main'}
const reuse = {name:'Review',root:'/Volumes/Build',folder:'release',mode:'reuse',branch:'release'}
const data = (...tasks) => ({worktrees:main,branches:['main','release','dev'],tasks:tasks.length?tasks:[t]})
const bad = (v,code) => {
  const r = plan(v)
  a.equal(r.ok,false)
  a.ok(r.rows[0].issues.some(x=>x.code===code), JSON.stringify(r))
  a.equal(r.rows[0].argv,undefined)
  a.equal(r.rows[0].powershell,undefined)
  a.equal(r.rows[0].posix,undefined)
}
test('new and reuse, two roots, exact quoting, JSON replay',()=>{
  const input=data(t,reuse), copy=structuredClone(input)
  const p=plan(input)
  a.equal(p.ok,true)
  a.equal(p.ready,2)
  a.deepEqual(input,copy)
  const [x,y]=p.rows
  a.deepEqual(x.argv,['git','worktree','add','-b','feat/query',"F:/Atlas Labs/O'Brien",'refs/heads/main'])
  a.deepEqual(y.argv,['git','worktree','add','/Volumes/Build/release','release'])
  a.equal(x.powershell,"git worktree add '-b' 'feat/query' 'F:/Atlas Labs/O''Brien' 'refs/heads/main'")
  a.equal(x.posix,"git worktree add '-b' 'feat/query' 'F:/Atlas Labs/O'\\''Brien' 'refs/heads/main'")
  a.deepEqual(plan(JSON.parse(JSON.stringify(input))),p)
})
test('require exact baseline and a free existing branch',()=>{
  bad(data({...t,base:'Main'}),'base')
  bad(data({...reuse,branch:'unknown'}),'missing')
  bad(data({...reuse,branch:'main'}),'busy')
  bad(data({...t,branch:'DEV'}),'exists')
  bad(data({...t,branch:'dev/sub'}),'exists')
  bad(data({...reuse,base:'dev'}),'mode')
})
test('pairwise conflicts mark both sides and leave independent work intact',()=>{
  let p=plan(data(t,{...t,branch:'FEAT/query/x',root:"f:/atlas labs/O'Brien",folder:'child'},reuse))
  a.equal(p.ready,1)
  for(const r of p.rows.slice(0,2)){
    a.deepEqual(r.issues.map(i=>i.code).sort(),['directory','duplicate'])
    a.equal(r.argv,undefined)
  }
  bad(data(t,{...t,folder:'other'}),'duplicate')
  bad(data(t,{...t,branch:'other',folder:"o'brien"}),'directory')
  a.ok(plan(data(t,{...t,branch:'feat/query2',folder:"O'Brien2"})).ok)
})
test('existing paths, drive and POSIX roots, NFC, occupied directories',()=>{
  bad(data({...t,root:'c:/DEV',folder:'atlas'}),'worktree')
  bad(data({...t,root:'C:/Dev/Atlas'}),'worktree')
  bad(data({...t,root:'C:/',folder:'Dev'}),'worktree')
  bad({...data({...t,root:'/',folder:'Café'}),occupied:['/Cafe\u0301/old']},'occupied')
  a.equal(plan(data({...t,root:'Z:\\',folder:'修复 1'})).rows[0].path,'Z:/修复 1')
})
test('reject traversal, options, shell syntax, controls and ambiguous refs',()=>{
  for(const branch of ['@','HEAD','x..y','x/.b','bad.lock','a//b','-b','a/','~x','a:b','A B','a\\b','a\n','x^y','x?','x[','a*','x@{2}','r.','refs/heads/x','a|dir','$(id)','x;echo','x’echo','x\u202e','con','\ud800'])bad(data({...t,branch}),'ref')
  for(const folder of ['.','..','../x','a/b','\\foo','D:foo','.git','NUL.txt','t.',' x','x ','x\t','x\nfoo','x|dir','x;ls','x&ls','x$(id)','x\u2019','x\0','测'.repeat(86)])bad(data({...t,folder}),'folder')
  for(const root of ['D:','../','./x','~/w','//srv/x','X:/../test','C:/Work/.GIT/objects','/a\\b','E:/CON/a','/tmp;echo'])bad(data({...t,root}),'root')
  bad(data({...t,name:'x\nwhoami'}),'name')
})
test('porcelain parses CRLF, detached, bare, prunable and locked, rejects truncation',()=>{
  const add = '\nworktree /data/图\nHEAD '+'2'.repeat(64)+'\ndetached\nlocked read only\n\nworktree /src\nbare\n\nworktree /old\nHEAD '+'3'.repeat(40)+'\nbranch refs/heads/dev\nprunable gone\n'
  const input={...data({...reuse,branch:'dev'}),worktrees:(main+add).replaceAll('\n','\r\n')}
  bad(input,'busy')
  a.equal(plan(input).trees.length,4)
  for(const worktrees of ['','worktree /x\n','worktree ../x\nbare','foo',main+'unknown\n',main+'branch refs/heads/x\n',main+'detached\n',main.replace('main','../hack'),main.replace('HEAD','BAD'),main+'\0',main+main])a.throws(()=>plan({...data(),worktrees}))
})
test('invalid shape, caps, and localized errors',()=>{
  for(const input of [null,{},[],{...data(),other:1},{...data(),occupied:[12]},{...data(),branches:[]},{...data(),branches:['dev','DEV']},{...data(),tasks:Array(101).fill(t)},data({...t,folder:'a'.repeat(256)}),data({...t,branch:{}}),data({...t,root:'a'.repeat(1025)}),{...data(),worktrees:'x'.repeat(262145)}])a.throws(()=>plan(input))
  const v=data({...t,branch:'--all'})
  a.match(plan(v,'zh-CN').rows[0].issues[0].message,/分支/)
  a.match(plan(v,'bad').rows[0].issues[0].message,/branch/i)
})
test('occupied branch reports its worktree and folder byte limit covers refs',()=>{
 const r=plan(data({...t,branch:'main'})).rows[0]
 a.ok(r.issues.some(x=>x.code==='busy'&&x.detail==='C:/Dev/Atlas'))
 bad(data({...t,branch:'测'.repeat(86)}),'ref')
})
test('fail closed for an unavailable base commit and ambiguous inventories',()=>{
 a.throws(()=>plan({...data(),worktrees:main.replace('1'.repeat(40),'0'.repeat(40))}))
 a.throws(()=>plan({...data(),branches:['main','main/sub']}))
 a.throws(()=>plan({...data(),branches:['MAIN','dev']}))
 a.throws(()=>plan({...data(),worktrees:main+'\nworktree /src\nHEAD '+'2'.repeat(40)+'\nbranch refs/heads/MAIN\n'}))
})
