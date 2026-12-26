'use strict'
const {test} = require('node:test')
const assert = require('node:assert/strict')
const {read, sessions, find, markdown, limits} = require('../src/core.js')

function file(rows, name = 'log.jsonl') {
  return new File([rows.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join('\r\n')],name)
}
const meta = {type:'session_meta',payload:{id:'s',cwd:'C:\\work\\atlas',git:{repository_url:'https://example.invalid/group/atlas.git',branch:'main'},forked_from_id:'old'}}
const turn = (text,time='2026-07-01T13:00:00Z') => ({type:'response_item',timestamp:time,payload:{type:'message',role:'user',content:[{type:'input_text',text}]}})
const claude = (text,cwd='/lab/atlas') => ({type:'assistant',sessionId:'s',cwd,gitBranch:'fix',parentUuid:'prior',isSidechain:true,timestamp:1710000000,message:{content:[{type:'thinking',thinking:'ignore'},{type:'text',text}]}})

test('late metadata, out-of-order events, missing time and broken JSON',async()=>{
  const a = await read(file([turn('later'),'{',turn('first','2026-07-01T10:00:00Z'),meta,
    {type:'compacted',timestamp:'2026-07-01T12:00:00Z',payload:{message:'digest'}},turn('unknown','bad')]))
  assert.equal(a.bad,1)
  assert.deepEqual(a.lines,[2])
  const [s]=sessions([a])
  assert.equal(s.path,'C:\\work\\atlas')
  assert.equal(s.repo,'group/atlas')
  assert.equal(s.id,'s')
  assert.deepEqual(s.rows.map(x=>x.text),['first','digest','later','unknown'])
  assert.equal(s.rows[1].role,'boundary')
  assert.equal(s.rows[0].line,3)
  assert.equal(s.rows[0].fork,'old')
  assert.equal(s.rows[0].branch,'main')
})

test('same filename and session, distinct paths/providers and unknown cwd stay separate',async()=>{
  const a=await read(file([meta,turn('harbor')]))
  const b=await read(file([claude('harbor'),claude('harbor','/lab2/atlas'),{...claude('other',''),sessionId:'orphan'}]))
  const all=sessions([a,b])
  assert.equal(all.length,4)
  assert.equal(new Set(all.map(x=>x.key)).size,4)
  assert.equal(find(all,{query:'HARBOR'}).length,3)
  assert.equal(find(all,{path:'/lab/'}).length,1)
  assert.equal(find(all,{repo:'group/atlas'}).length,1)
  assert.equal(find(all,{project:''}).length,1)
  const r=b.rows[0]
  assert.equal(r.text,'harbor')
  assert.equal(r.parent,'prior')
  assert.equal(r.side,true)
  assert.equal(r.time,1710000000000)
})

test('Codex mirrored event variants collapse by count, preserve repeated turns and changed directory',async()=>{
  const mirror={type:'event_msg',payload:{type:'user_message',message:'twice'}}
  const a=await read(file([meta,mirror,turn('twice'),turn('twice'),{type:'turn_context',payload:{cwd:'/new'}},
    {type:'event_msg',payload:{type:'agent_message',message:'here'}},{type:'event_msg',payload:{type:'context_compacted'}}]))
  assert.deepEqual(a.rows.map(x=>x.text),['twice','twice','here',''])
  assert.equal(a.rows.at(-1).path,'/new')
  assert.equal(a.rows.at(-1).role,'boundary')
  assert.equal(sessions([a,a]).flatMap(s=>s.rows).length,4)
})

test('explicit Claude boundaries, summary, no tool results; overlap on extended export',async()=>{
  const rows=[{...claude('one'),uuid:'m'}, {type:'system',sessionId:'s',subtype:'compact_boundary',content:'saved'},
    {type:'user',sessionId:'s',isCompactSummary:true,message:{content:'brief'}},
    {type:'user',message:{content:[{type:'tool_result',content:'secret'}]}}]
  const a=await read(file(rows)), b=await read(file([...rows,claude('next')]))
  assert.deepEqual(a.rows.map(r=>r.role),['assistant','boundary','summary'])
  assert.equal(sessions([a,b])[0].rows.length,4)
  assert.equal(a.digest,(await read(file(rows,'copy.jsonl'))).digest)
  assert.notEqual(a.digest,b.digest)
})

test('UTF-8 split across chunks, BOM, oversized line, bad encoding and final line recovery',async()=>{
  const a=await read(new File(['\ufeff',JSON.stringify(turn('北'.repeat(100000))),'\n',new Uint8Array([255]),'\n','a'.repeat(limits.line+1),'\n',JSON.stringify(turn('end'))],'a.jsonl'))
  assert.equal(a.bad,2)
  assert.equal(a.rows[0].text.length,100000)
  assert.equal(a.rows[1].text,'end')
  await assert.rejects(read({size:limits.file+1}),/size/)
  await assert.rejects(read(file([turn('hi')]),()=>true),/cancel/)
})

test('plain text search and safe Markdown select only checked turns',async()=>{
  const a = await read(file([meta,turn('secret'),turn('```\n<img src=x>\n````\n[.*]')]))
  const [s]=sessions([a])
  assert.equal(find([s],{query:'[.*]'})[0].row,s.rows[1])
  const md=markdown([s.rows[1]],'zh-CN')
  assert.match(md,/用户/)
  assert.match(md,/`````\n/)
  assert.ok(md.includes(s.rows[1].text))
  assert.doesNotMatch(md,/secret|work|group\/atlas/)
  assert.match(markdown([s.rows[0]],'en'),/User/)
})

test('retain the detailed marker when a compacted event comes before it',async()=>{
  const a=await read(file([meta,turn('before'),{type:'event_msg',payload:{type:'context_compacted'}},
    {type:'compacted',timestamp:'2026-07-01T13:30:00Z',payload:{message:'preserved summary'}},
    turn('after','2026-07-01T15:03:00Z')]))
  assert.deepEqual(sessions([a])[0].rows.map(x=>x.text),['before','preserved summary','after'])
})

test('separate transcript forks using explicit IDs and identify sibling replies',async()=>{
  const a=await read(file([{...claude('A'),uuid:'first'}, {...claude('B'),uuid:'second'},
    {...claude('C'),uuid:'third',parentUuid:'other'},
    {type:'user',message:{content:'missing directory'},sessionId:'s'},claude('D','/other')]))
  const all=sessions([a])
  assert.equal(all.length,3)
  const s=all.find(s=>s.path==='/lab/atlas')
  assert.deepEqual(s.rows.map(r=>r.sibling||0),[1,2,0])
  assert.equal(s.rows[0].siblings,2)
})

test('treat a giant metadata field as a bad record and resume at the next line',async()=>{
  const f=await read(file([claude('a','q'.repeat(8192)),claude('b')]))
  assert.equal(f.bad,1)
  assert.deepEqual(f.rows.map(r=>r.text),['b'])
})

test('user callback and agent events without text do not invent messages',async()=>{
  const f=await read(file([meta,{type:'event_msg',payload:{type:'agent_reasoning',text:'omit'}},
    {type:'response_item',payload:{type:'function_call_output',output:'ignore'}},
    {type:'response_item',payload:{type:'message',role:'assistant',content:[{type:'output_text',text:'answer'}]}},
    {type:'event_msg',payload:{type:'agent_message',message:'answer'}}]))
  assert.deepEqual(f.rows.map(r=>r.text),['answer'])
})
