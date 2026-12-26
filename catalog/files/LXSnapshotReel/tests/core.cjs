const test = require('node:test')
const assert = require('node:assert/strict')
const { readBatch, timeline, review, csv, demo, instant } = require('../src/core.js')

const path = '/Drafts/atlas.pdf'
const header = 'snapshot,time,path,size,mtime,sha256,coverage\n'
const day = d => '2026-03-' + String(d).padStart(2, '0')
const file = (d, rows) => ({ name: 'source-' + d + '.csv', text: header +
  rows.map(r => 's' + d + ',' + day(d) + ',' + r).join('\n') })
const record = (hash = '', size = 42) => [path, size, day(1), hash.repeat(64), 'complete'].join(',')
const ten = [
  record('a'), record('b'), record('b'), ',,,,missing', record(),
  record('', 80), '/Other/atlas.pdf,80,,,complete', ',,,,partial', record('a'), ',,,,complete'
].map((r,i) => file(i+1,[r])).reverse()

test('ten independent lists, same-name replacement, move, gap and return', () => {
  const batch = readBatch(ten)
  const h = timeline(batch,path)
  assert.deepEqual(h.map(row => row.event), [
    'appeared','changed','match','missing','metadataSame','metadataChanged',
    'disappeared','unknown','returned','disappeared'
  ])
  assert.equal(h[4].compared,'s3')
  assert.equal(h[8].compared,'s7')
  assert.equal(h[6].source,'source-7.csv')
  assert.equal(timeline(batch,'/Other/atlas.pdf')[6].event,'appeared')
  assert.equal(timeline(batch,path,true)[3].event,'missing')
  assert.equal(h[1].file.sha256,'b'.repeat(64))
  assert.equal(review(h, path, 'en', false).rows.length,10)
})
test('restic header variants, index, skipped directories and per-file evidence', () => {
  const snap = d => ({time:day(d)+'T00:00:00.0000001Z',id:'id'+d,hostname:'demo',paths:['/']})
  const list = (d,kind,rows) => ({name:d+'.jsonl',text:[
    {[kind]:'snapshot',...snap(d)}, ...rows.map(r=>({[kind]:'node',...r}))
  ].map(r=>JSON.stringify(r)).join('\r\n')})
  const inputs = [
    list(1,'struct_type',[{path,type:'file',size:0,mtime:day(1)}]),
    {name:'all.json',text:JSON.stringify([snap(1),snap(2),snap(3)])},
    list(3,'message_type',[{type:'dir',path:'/Drafts'}])
  ]
  const data=readBatch(inputs)
  assert.deepEqual(data.paths,[path])
  const h = timeline(data,path)
  assert.equal(h[0].file.size,0)
  assert.equal(h[0].index,'all.json')
  assert.equal(h[0].file.sha256,'')
  assert.deepEqual(h.map(r=>r.event),['appeared','missing','unknown'])
  assert.equal(timeline(data,path,true)[2].event,'disappeared')
  assert.equal(timeline(data,path,true)[1].event,'missing')
  assert.throws(()=>readBatch(inputs.concat(inputs[0])),/duplicate/)
  assert.throws(()=>readBatch([list(2,'message_type',[{type:'file'}])]),/path/)
  assert.throws(()=>readBatch([{name:'x',text:inputs[0].text+'\n{'}]),/json/)
})
test('CSV keeps case, whitespace, quotes, commas, line breaks, slashes and zero sizes',()=>{
  const p=' =1,"x"\n新\\a '
  const text='\ufeff'+csv([['snapshot','time','path','size'],['a',day(1),p,0],['a',day(1),p.toUpperCase(),2]])
  const d=readBatch([{name:'x',text}])
  assert.ok(d.paths.includes(p))
  assert.equal(d.paths.length,2)
  const h = timeline(d,p)
  assert.equal(h[0].file.size,0)
  assert.equal(review(h,p,'zh-CN',false).path,p)
})
test('CSV multiple snapshots, optional fields, exact timestamp order and comparison',()=>{
  const d=readBatch([{name:'m.csv',text:'snapshot,time,path\nC,2026-03-01T01:00:00.000000002+01:00,x\nB,2026-03-01T00:00:00.000000001Z,x'}])
  const h=timeline(d,'x')
  assert.deepEqual(h.map(r=>r.id),['B','C'])
  assert.equal(h[1].event,'present')
  assert.equal(instant('2026-03-01T08:00:00+08:00'),instant(day(1)))
})
test('bad input rejected atomically with specific reason',()=>{
  for (const [source,code] of [
    [{text:'',name:'zero'},/empty/], [file(1,[record(),record()]),/duplicate/],
    [file(1,['x,-1,,,complete']),/size/],[file(1,['x,9007199254740992,,,complete']),/size/],
    [file(1,['x,23,,xxx,complete']),/hash/], [file(1,[record().replace('complete','missing')]),/coverage/],
    [file(1,[record(),'y,,,,partial']),/coverage/], [file(1,['"unclosed']),/csv/],
    [file(1,['x,1']),/csv/],[file(1,[',,,,complete',record()]),/coverage/],
    [{text:'path,size\nx,1',name:'bad'},/header/], [{text:'[]',name:'index'},/empty/]
  ]) assert.throws(()=>readBatch([source]),code)
  for(const t of ['2026-02-29','2025-04-31','bad','2025-10-31T12:23:43','2026-04-02T23:14:00+26:00'])
    assert.throws(()=>instant(t),/time/)
  assert.throws(()=>readBatch([file(1,[record()]),file(1,[record('b')])]),/duplicate/)
  assert.throws(()=>readBatch([{name:'bad',text:'snapshot,time,path\na,2025-01-01,x\nb,2025-01-01,y'}]),/tie/)
})
test('equal digest plus different size signals conflicting evidence',()=>{
  const d=readBatch([file(1,[record('f')]),file(2,[record('F',90)])])
  assert.equal(timeline(d,path)[1].event,'conflict')
})
test('matching hashes still report a timestamp change and keep original casing',()=>{
  const d=readBatch([file(1,[record('f')]),file(2,[record('F').replace(day(1),day(2))])])
  const r=timeline(d,path)[1]
  assert.equal(r.event,'match')
  assert.equal(r.file.sha256,'F'.repeat(64))
  assert.deepEqual(r.fields,['mtime'])
})
test('demo uses import path, ten snapshots, multiple choices and missing list',()=>{
  const d=readBatch(demo())
  assert.ok(d.paths.length>1)
  assert.equal(d.snapshots.length,10)
  assert.ok(timeline(d,d.paths[0]).some(r=>r.event==='missing'))
})
test('confirmed restic never overrides CSV coverage or a missing list',()=>{
  const data=readBatch(ten)
  assert.equal(timeline(data,path,true)[7].event,'unknown')
  assert.equal(timeline(data,path,true)[3].event,'missing')
})
test('snapshot limits and invalid headers do not silently truncate',()=>{
  const records=Array.from({length:501},(_,i)=>'snap'+i+','+new Date(i*1000).toISOString()+',x')
  const batch=n=>[{name:'batch',text:'snapshot,time,path\n'+records.slice(0,n).join('\n')}]
  assert.equal(readBatch(batch(500)).snapshots.length,500)
  assert.throws(()=>readBatch(batch(501)),/limit/)
  assert.throws(()=>readBatch(Array(251).fill(ten[0])),/limit/)
  assert.throws(()=>readBatch([{name:'list',text:'snapshot,time,path,path\nx,2025-09-15,x,y'}]),/header/)
  assert.throws(()=>readBatch([{name:'list',text:'snapshot,time,path\nx,2025-09-15,'+'a'.repeat(8193)}]),/path/)
})
