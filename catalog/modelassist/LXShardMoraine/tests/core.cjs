'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const {header,u,str,kv} = require('./fixture.cjs')
const fs = require('node:fs')
const path = require('node:path')
const src = path.join(__dirname,'../adapter/core.cjs')
test('shared inspection engine is delivered',()=>assert.ok(fs.existsSync(src)))
const {inspect,readHeader,validate,MAX_HEADER,MAX_BATCH} = fs.existsSync(src)?require(src):{}
const part = (n,total=2,stem='R') => stem+'-'+String(n).padStart(5,'0')+'-of-'+String(total).padStart(5,'0')+'.gguf'
const entry = async (n,buf) => ({name:part(n),...await readHeader(new Blob([buf]))})
test('missing and duplicate survive equal file count, sorted numerically',()=>{
  const a = inspect([part(10,10),...Array.from({length:9},(_,i)=>part(i||1,10))])
  assert.equal(a.status,'issues')
  assert.deepEqual(a.groups[0].missing,[9])
  assert.deepEqual(a.groups[0].duplicates,[1])
  assert.deepEqual(a.groups[0].rows.map(x=>x.index),[1,1,2,3,4,5,6,7,8,10])
})
test('names only cannot establish identity, preserves names and zero origin',()=>{
  let a = inspect(['雪_0_of_2.GGUF','雪_1_of_2.GGUF'])
  assert.equal(a.groups[0].base,0)
  assert.deepEqual(a.groups[0].missing,[])
  assert.ok(a.groups[0].flags.includes('zeroNames'))
  assert.equal(a.status,'unknown')
  assert.equal(a.groups[0].rows[0].name,'雪_0_of_2.GGUF')
  assert.equal(inspect([part(1),part(2)]).status,'unknown')
})
test('unrecognised, bad index, mixed stems and totals cannot fill holes',()=>{
  const a=inspect([part(1),part(2,2,'B'),part(2,3),'odd.gguf',part(4,2)])
  assert.equal(a.groups.length,4)
  assert.ok(a.flags.includes('mixed'))
  assert.ok(a.flags.includes('totals'))
  assert.deepEqual(a.groups.find(g=>g.stem==='R'&&g.total===2).missing,[2])
  assert.equal(inspect(['odd.gguf']).status,'unknown')
  assert.equal(inspect([part(1,0)]).status,'issues')
  assert.equal(inspect([part(1,99999)]).status,'issues')
})
test('strict majority locates the unusual version without deciding which is correct',()=>{
  const group=inspect(['r2','r2','r3'].map((v,i)=>({
    name:part(i+1,3),meta:{'general.version':v,'general.name':'Firn','split.no':i,'split.count':3}
  }))).groups[0]
  assert.equal(group.status,'issues')
  assert.deepEqual(group.rows.map(r=>r.flags),[['common'],['common'],['outlier']])
  assert.deepEqual(group.conflicts,['general.version'])
})
test('download copy names, duplicate unknown names and invalid partial header input',()=>{
  const a=inspect([part(1),'R-00001-of-00002 (1).gguf'])
  assert.deepEqual(a.groups[0].duplicates,[1])
  assert.equal(inspect(['file.gguf','file.gguf']).status,'issues')
  assert.equal(inspect([part(1),part(2),'garbage.gguf']).status,'unknown')
  assert.equal(inspect([{name:part(1),meta:{'split.no':0,'split.count':0}}]).status,'issues')
})
test('little endian v2/v3, array skipping, corrected name offset',async()=>{
  for(const format of [2,3]){
    const a=inspect([await entry(2,header(1,2,'r1',[kv('test.array',9,Buffer.concat([u(8),u(2,8),str('a'),str('b')]))],format)),await entry(1,header(0,2,'r1',[],format))])
    assert.equal(a.status,'aligned')
    assert.equal(a.groups[0].rows[0].meta['split.no'],0)
  }
})
test('header version, model, count and repeated split mismatches',async()=>{
  const a=inspect([await entry(1,header()),await entry(2,header(0,3,'r2'))])
  const g=a.groups[0]
  assert.equal(a.status,'issues')
  assert.ok(g.conflicts.includes('general.version'))
  assert.ok(g.rows[1].flags.includes('count'))
  assert.ok(g.rows[1].flags.includes('number'))
  assert.ok(g.rows.every(r=>r.flags.includes('repeatedHeader')))
  const b=inspect([await entry(1,header(1)),await entry(2,header(2))])
  assert.ok(b.groups[0].flags.includes('oneHeaders'))
  assert.equal(b.status,'issues')
})
test('explicit input rejects paths, excessive counts, illegal metadata and extra keys',()=>{
  for(const v of [[],['../a.gguf'],['C:a.gguf'],['\\a.gguf'],['a.gguf\n'],['a.txt'],[1],Array(257).fill('a.gguf'),
    [{name:'a.gguf',meta:{'split.count':-1}}],[{name:'a.gguf',source:'x'}],[{name:'a.gguf',meta:{'general.name':1}}]]){
    assert.throws(()=>validate(v))
  }
  const a=inspect(validate([{name:part(1),meta:{'general.name':'A'}},{name:part(2),meta:{'general.name':'B'}}]))
  assert.ok(a.groups[0].conflicts.includes('general.name'))
})
test('truncated, unsupported, duplicate key, hostile lengths are bounded',async()=>{
  for(const [b,issue] of [[Buffer.from('NOPE!'),'magic'],[header().subarray(0,23),'truncated'],
    [header(0,2,'r1',[],4),'unsupported'],[header(0,2,'r1',[kv('general.name',8,str('x'))]),'malformed'],
    [header(0,2,'r1',[kv('a',9,Buffer.concat([u(8),Buffer.alloc(8,255)]))]),'limit']]){
    assert.equal((await readHeader(new Blob([b]))).error,issue)
    assert.notEqual(inspect([await entry(1,b),await entry(2,header(1))]).status,'aligned')
  }
})
test('bounded slicing, no whole-file read even for a huge logical file',async()=>{
  let bytes=0
  const fake={size:2**39,slice(a,b){ bytes+=b-a; const data=Buffer.alloc(b-a); if(a===0)header().copy(data);return new Blob([data]) }}
  const a=await readHeader(fake)
  assert.equal(a.meta['general.name'],'Northbank')
  assert.ok(bytes<=65536)
  assert.equal(MAX_HEADER,16*1024*1024)
  assert.equal(MAX_BATCH,256*1024*1024)
  assert.equal((await readHeader(fake,0)).error,'limit')
  const long=header(0,2,'r1',[kv('unused',8,str('x'.repeat(82000)))])
  assert.equal((await readHeader(new Blob([long]))).meta['split.count'],2)
  assert.equal((await readHeader(new Blob([long]),65536)).error,'limit')
})
