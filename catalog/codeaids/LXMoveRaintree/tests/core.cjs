'use strict'
const {test}=require('node:test')
const a=require('node:assert/strict')
const {review,lines,diff,csv}=require('../adapter/core.cjs')
const f=(path,text='alpha')=>({path,text})
const base={old:[f('a'),f('b','north\nsouth\nwest')],new:[f('x'),f('e','north\nsouth\neast')]}
const accept=(from,to)=>({from,to,action:'accept'})
test('at capacity repeated text never becomes an inferred assignment',()=>{
 const inputs=prefix=>Array.from({length:60},(_,i)=>f(prefix+'/'+i+'.md','shared text'))
 const result=review({old:inputs('before'),new:inputs('after')})
 a.equal(result.candidates.length,3600)
 a.ok(result.candidates.every(c=>c.status==='ambiguous'))
 a.equal(result.pairs.length,0)
})
test('the two 160k budgets are independent',()=>{
 const pack=Array.from({length:8},(_,i)=>f(String(i),'a'.repeat(20000)))
 a.equal(review({old:pack,new:pack}).pairs.length,8)
 a.throws(()=>review({old:[...pack,f('extra','b')],new:[]}),/size/)
})
test('rejected edges do not reappear after settling a different target',()=>{
 const decisions=[{from:'a',to:'b',action:'reject'},accept('a','c')]
 const result=review({old:[f('a')],new:[f('b'),f('c')],decisions})
 a.deepEqual(result.unpaired,{old:[],new:['b']})
 a.equal(result.pairs[0].to,'c')
 a.throws(()=>review({old:[f('a')],new:[f('b')],decisions:[decisions[0],accept('a','b')]}))
})
test('a short edit in one line is recognized as fragment overlap without shared lines',()=>{
 const x=review({old:[f('a.txt','a long line of ordinary text')],new:[f('b.txt','a long line of ordinary text!')],threshold:45})
 a.equal(x.candidates[0].shared,0)
 a.ok(x.candidates[0].fragments>90)
})
test('same path reserves endpoints even for replaced text',()=>{
 const x=review({old:[f('same'),f('old','other')],new:[f('same','other'),f('moved')]})
 a.equal(x.pairs[0].kind,'same');a.equal(x.pairs[0].from,'same')
 a.deepEqual(x.unpaired,{old:['old'],new:['moved']});a.equal(x.candidates.length,0)
})
test('even exact moves require acceptance, threshold gates partial overlap',()=>{
 const x=review({...base,threshold:40})
 a.equal(x.pairs.length,0); a.equal(x.candidates[0].score,100)
 a.equal(x.candidates[0].status,'suggested')
 a.equal(x.candidates[1].shared,2)
 a.equal(review({...base,threshold:100}).candidates.length,1)
})
test('accepted pair survives threshold with real changed lines',()=>{
 const x=review({...base,threshold:100,decisions:[accept('b','e')]})
 a.deepEqual(x.pairs[0].changes,[{op:'-',line:3,text:'west'},{op:'+',line:3,text:'east'}])
 a.deepEqual(x.unpaired,{old:['a'],new:['x']})
})
test('duplicate ambiguity, whitespace, competing claims and manual choice',()=>{
 const input={old:[f('a'),f('b'),f('z',' ')],new:[f('c'),f('d',' ')]}
 const x=review(input);a.equal(x.candidates.length,2)
 a.ok(x.candidates.every(c=>c.status==='ambiguous'&&c.duplicate))
 const y=review({...input,decisions:[accept('b','c'),accept('z','d')]})
 a.equal(y.pairs.length,2);a.deepEqual(y.unpaired,{old:['a'],new:[]})
 a.throws(()=>review({...input,decisions:[accept('a','c'),accept('b','c')]}),/conflict/)
})
test('reject is edge-specific and never becomes an accepted move',()=>{
 const x=review({...base,decisions:[{from:'a',to:'x',action:'reject'}]})
 a.ok(!x.candidates.some(c=>c.from==='a'&&c.to==='x'));a.equal(x.pairs.length,0)
})
test('path evidence breaks ties but cannot create a match',()=>{
 const x=review({old:[f('x/name.js','alpha beta')],new:[f('y/name.js','alpha zeta'),f('z/other.css','alpha zeta')],threshold:10})
 a.ok(x.candidates[0].pathScore>x.candidates[1].pathScore)
 a.equal(review({old:[f('x/n')],new:[f('y/n','zzz')],threshold:1}).candidates.length,0)
})
test('line endings, repeats and empty files round-trip without normalization',()=>{
 a.deepEqual(lines('a\r\nb\rc\n'),['a\r\n','b\r','c\n'])
 for(const old of ['','中\r\na\n\n','a\nb\na\n','\n','a']){
  for(const next of ['b\na\n','中\na\n\n','a\n','']){
   const ops=diff(old,next)
   a.equal(ops.filter(o=>o.op!=='+').map(o=>o.text).join(''),old)
   a.equal(ops.filter(o=>o.op!=='-').map(o=>o.text).join(''),next)
  }
 }
})
test('strict shape and safe relative paths, caps and collision detection',()=>{
 for(const path of ['/tmp','D:/bad','..','a/../b','a//b','a\\b','\u202eexe','./c','', 'a\nb','a'.repeat(241)]){
  a.throws(()=>review({old:[f(path)],new:[]}),/path/)
 }
 for(const patch of [{extra:true},{old:null},{new:[f('x'),f('x')]},{old:[f('a','a\0')]},{old:[f('a',4)]},{threshold:0},{threshold:101},{threshold:'50'},{old:[f('a','y'.repeat(24001))]},{new:[f('q','\n'.repeat(301))]},{decisions:[accept('unknown','x')]},{decisions:[accept('a','x'),accept('a','e')]},{new:Array.from({length:61},(_,i)=>f(String(i)))}])a.throws(()=>review({...base,...patch}))
})
test('safe CSV protects formulas, quotes, commas and excludes pending edges',()=>{
 const x=review({old:[f('=run'),f('z')],new:[f('x,"y"')],decisions:[accept('=run','x,"y"')]})
 const s=csv(x,'pairs')
 a.ok(s.includes('"\u0027=run"'));a.ok(s.includes('"x,""y"""'));a.ok(!s.includes('"z"'))
 a.ok(csv(x,'unpaired').includes('"z"'))
})
test('each proposed link has unique endpoints, independent of input order',()=>{
 const input={old:[f('a','abcde'),f('b','abcd')],new:[f('c','abcde')],threshold:5}
 const x=review(input).candidates
 a.equal(x.filter(c=>c.status==='suggested').length,1)
 a.deepEqual(x,review({...input,old:input.old.reverse()}).candidates)
})
