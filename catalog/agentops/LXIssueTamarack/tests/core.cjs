const {test}=require('node:test')
const assert=require('node:assert/strict')
const {existsSync}=require('node:fs')
const core=existsSync(require('node:path').join(__dirname,'../adapter/core.cjs'))?require('../adapter/core.cjs'):{}
const row={repo:'Sun/api',number:7,state:'open',title:'Fix <b>bad</b> [x](abc)',milestone:'Beta'}
const input=[{...row,repo:'sun/api',state:'closed',updated_at:'2026-01-01'}, {...row,updated_at:'2026-02-01'},
  {...row,repo:'sun/ui',state:'closed'}, {...row,number:8,milestone:null}, {...row,number:9,pull_request:{}}]
test('same number across repos, latest snapshot, reopened, scope and no PR inflation',()=>{
  assert.equal(typeof core.parse,'function')
  const w=core.parse(input.reverse()),r=core.report(w)
  assert.deepEqual([r.total,r.open,r.closed,r.prs.length,r.out.length,r.duplicates],[2,1,1,1,1,1])
  assert.equal(r.gaps[0].key,'sun/api#7')
  assert.equal(r.gaps[0].reopened,true)
  assert.equal(r.events.length,1)
  assert.equal(r.repos.length,2)
  w.target.exclude=['sun/api#7']
  w.target.include=['sun/api#8']
  assert.deepEqual(core.report(core.parse(JSON.stringify(w))).gaps.map(x=>x.key),['sun/api#8'])
})
test('REST arrays + gh projection + separate milestone, due dates and conflict',()=>{
  const w=core.parse({issues:[
    {...row,repo:undefined,repository_url:'https://api.github.com/repos/sun/api',milestone:{title:'Beta',due_on:'2026-09-18T07:00:00Z'}},
    {url:'https://github.com/sun/ui/issues/10',number:10,state:'OPEN',title:'Layout',milestone:{title:'v2'}}]})
  const m=core.parse([{number:2,title:'v2',open_issues:5,closed_issues:1,state:'open',due_on:'2026-09-21'}],'sun/ui')
  const merged=core.merge([w,m])
  const r=core.report(merged)
  assert.equal(r.conflict,true)
  assert.deepEqual(r.dates,['2026-09-18','2026-09-21'])
  assert.equal(r.events.length,0)
  assert.equal(r.total,2)
  assert.equal(r.gaps[1].deadline,'2026-09-21')
  assert.equal(core.report(m).percent,null)
})
test('CSV handles BOM, quoted comma, escaped quotes, newline, CRLF, PR and no milestones',()=>{
  const r=core.report(core.parse('\ufeffrepo,number,title,state,type\r\na/b,1,"a, ""b""\nc",OPEN,issue\r\na/b,2,tmp,closed,pr'))
  assert.equal(r.gaps[0].title,'a, "b"\nc')
  assert.equal(r.total,1)
  assert.equal(r.prs.length,1)
})
test('single issue, mapping selection, date override, safe Markdown',()=>{
  const w=core.parse(row)
  w.target.due='2027-06-01'
  const md=core.markdown(core.report(w),'zh-CN')
  assert.match(md,/未结/)
  assert.match(md,/2027-06-01/)
  assert.doesNotMatch(md,/<b>|\[x\]\(/)
  w.target.selected=[]
  assert.equal(core.report(w).total,0)
})
test('bad inputs are rejected, including oversized and invalid calendar dates',()=>{
  for(const data of [null,{},'[]','{','repo,title\nx,"bad', [{...row,repo:'../x'}],
    {...row,number:0},{...row,state:'done'},{...row,due:'2026-02-30'},{...row,title:'x'.repeat(513)},
    {issues:[row],target:{selected:'beta'}},Array(10001).fill(row)]) assert.throws(()=>core.parse(data))
})
test('ties choose last, dated wins, no invented transitions, data minimization',()=>{
  const w=core.parse([row,{...row,state:'closed',body:'sensitive'}])
  const r=core.report(w)
  assert.equal(r.closed,1)
  assert.equal(r.events.length,0)
  assert(!JSON.stringify(w).includes('sensitive'))
})

test('observed trend is scoped, dated and separates close and reopen',()=>{
  const records=[{...row,state:'closed',updated_at:'2025-01-01'},{...row,updated_at:'2025-01-03'},
    {...row,updated_at:'2025-01-05'},{...row,number:8,updated_at:'2025-01-01'},
    {...row,number:8,state:'closed',updated_at:'2025-01-03'}]
  const r=core.report(core.parse(records))
  assert.deepEqual(r.trend,[{day:'2025-01-03',closed:1,reopened:1,net:0}])
  assert.equal(r.gaps[0].reopened,true)
})
test('moving the last issue from a linked milestone keeps the mapping on append',()=>{
  const w=core.parse([{...row,updated_at:'2025-01-01'}])
  const next=core.parse([{...row,updated_at:'2025-01-02',milestone:'Other'}])
  const r=core.report(core.merge([w,next],true))
  assert.equal(r.total,0)
  assert.equal(r.out.length,1)
})
test('milestone-only data is identified and cannot imply a finished release',()=>{
  const m=core.parse({repo:'demo/web',milestones:[{title:'A',due_on:'2027-01-21'}]})
  assert.equal(core.report(m).hasIssues,false)
})

test('progress cannot round up to completion with one remaining issue',()=>{
  const records=Array.from({length:250},(_,i)=>({...row,number:i+1,state:i?'closed':'open'}))
  const r=core.report(core.parse(records))
  assert(r.percent<100)
})
test('different snapshots of a standalone milestone do not inflate progress',()=>{
  const w=core.parse({issues:[row],milestones:[{repo:'sun/api',title:'Beta',due_on:'2027-01-11'},{repo:'sun/api',title:'Beta',due_on:'2027-01-13'}]})
  assert.deepEqual(core.report(w).dates,['2027-01-11','2027-01-13'])
  assert.equal(core.report(w).total,1)
})
