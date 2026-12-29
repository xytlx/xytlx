import test from 'node:test'
import assert from 'node:assert/strict'
import { Run } from '../lib/run.mjs'
import { resolve, catalog, summary } from '../lib/catalog.mjs'
import { endpoint, Ollama } from '../lib/model.mjs'

const name='ordersorrel_compare'
const choice=(args={left:'A',right:'B'},tool=name)=>({name:tool,arguments:args})
const job={task:'Compare A with B',sources:{A:'{"x":1}',B:'{}'},model:'fixture',limit:1}
const result={equivalent:false,differences:[{pointer:'/x',left:'1',right:null}],ignored:[]}
function setup(options={}){
  const sent=[],chats=[]
  const model={async chat(req,signal,emit){
    chats.push(req)
    if(options.chat) return options.chat(req,signal,emit,chats.length)
    return req.tools?.length?{calls:[options.choice||choice()]}:{text:'One removal.'}
  }}
  const service={async call(args,signal){sent.push(args);return options.call?options.call(args,signal,sent.length):result}}
  const run=new Run(model,new Map([[name,service]]))
  return {run,sent,chats}
}
test('exact references, one decision, result returned to model',async()=>{
  const {run,sent,chats}=setup()
  await run.start(job)
  const {pending,phase}=run.view()
  assert.equal(phase,'pending')
  assert.equal(sent.length,0)
  assert.deepEqual(pending.args,{left:job.sources.A,right:'{}'})
  await assert.rejects(run.decide('stale',true))
  const operation=run.decide(pending.id,true)
  await assert.rejects(run.decide(pending.id,true))
  await operation
  assert.equal(sent.length,1)
  assert.equal(chats[1].messages.at(-1).role,'tool')
  assert.match(chats[1].messages.at(-1).content,/\/x/)
  assert.equal(run.view().answer,'One removal.')
  assert.equal(run.view().phase,'done')
})
for(const mode of ['reject','cancel'])test(mode+' invalidates approval',async()=>{
  const {run,sent}=setup()
  await run.start(job)
  const token=run.view().pending.id
  if(mode==='cancel')run.cancel()
  else await run.decide(token,false)
  await assert.rejects(run.decide(token,true))
  assert.equal(sent.length,0)
})
for(const [i,c] of [choice({}),choice({left:'A',right:'C'}),choice({left:'A',right:'B',path:'a'}),choice({},'other'),choice({left:'A',right:'A'})].entries())
  test('invalid model arguments '+i+' blocked',async()=>{
    const {run,sent}=setup({choice:c})
    await run.start(job)
    assert.equal(run.view().phase,'failed')
    assert.equal(sent.length,0)
  })
test('invalid plan, ambiguous JSON and bad template blocked',()=>{
  for(const plan of [{window:1,messages:[]},{window:4,messages:[{role:'tool',content:'x'}]},{window:2,messages:[{role:'user',content:'x',tokens:-1}]},{window:4,messages:[{role:'user',content:'x'}],requiredTurns:[2]}])
    assert.throws(()=>resolve(choice({plan:'A'},catalog[1].name),{A:JSON.stringify(plan)}))
  for(const A of ['{"a":1,"a":2}','[', ''])assert.throws(()=>resolve(choice(),{A,B:'{}'}))
  assert.throws(()=>resolve(choice({template:'A'},catalog[2].name),{A:'{{bad'}))
})
test('cancel during pending inference discards late completions',async()=>{
  let finish
  const {run,sent}=setup({chat:()=>new Promise(r=>{finish=r})})
  const wait=run.start(job)
  run.cancel()
  finish({calls:[choice()]})
  await wait
  assert.equal(run.view().phase,'stopped')
  assert.equal(sent.length,0)
})
test('failed service requires fresh approval, inference retry reuses tool result',async()=>{
  const {run,sent}=setup({call:(a,s,n)=>{if(n===1)throw Error('timeout');return result},
    chat:(r,s,e,n)=>{if(n===2)throw Error('model');return n===1?{calls:[choice()]}:{text:'ok'}}})
  await run.start(job)
  const key=run.view().pending.id
  await run.decide(key,true)
  assert.equal(run.view().phase,'failed')
  await run.retry()
  assert.equal(sent.length,1)
  assert.notEqual(run.view().pending.id,key)
  await run.decide(run.view().pending.id,true)
  assert.equal(run.view().phase,'failed')
  await run.retry()
  assert.equal(run.view().phase,'done')
  assert.equal(sent.length,2)
})
for(const limit of [1,3])test('loop bound or repeated proposal '+limit,async()=>{
  const {run,sent}=setup({chat:()=>({calls:[choice()]})})
  await run.start({...job,limit})
  await run.decide(run.view().pending.id,true)
  assert.equal(run.view().error,limit===1?'limit':'duplicate')
  assert.equal(sent.length,1)
})
test('endpoint is pinned to IPv4 loopback, cloud model refused',async()=>{
  for(const s of ['http://localhost:1','http://127.0.0.1:5@evil.com','https://example.org','http://127.0.0.1:11/path'])assert.throws(()=>endpoint(s))
  await assert.rejects(new Ollama('http://127.0.0.1:11434').check('abc:cloud'))
})

test('ignored key order stays distinct from a missing setting',async()=>{
  const {run,chats}=setup({call:()=>({...result,ignored:[{kind:'keys',pointer:''}]})})
  await run.start(job)
  await run.decide(run.view().pending.id,true)
  assert.match(chats[1].messages.at(-1).content,/keyOrder/)
})
test('denial leaves an inspectable request and no tool result',async()=>{
  const {run}=setup()
  await run.start(job)
  await run.decide(run.view().pending.id,false)
  assert.equal(run.view().last.name,name)
  assert.equal(run.view().steps.length,0)
})
test('long result is bounded and is never sent to the model',async()=>{
  const {run,chats}=setup({call:()=>({...result,differences:[{left:'a'.repeat(12000),right:null}]})})
  await run.start(job)
  await run.decide(run.view().pending.id,true)
  assert.equal(run.view().error,'large')
  assert.equal(chats.length,1)
})
test('a second distinct proposal needs a fresh decision',async()=>{
  const {run,sent}=setup({chat:(r,s,e,n)=>n===3?{text:'done'}:{calls:[n===1?choice():choice({left:'B',right:'A'})]}})
  await run.start({...job,limit:2})
  const id=run.view().pending.id
  await run.decide(id,true)
  assert.equal(sent.length,1)
  assert.notEqual(run.view().pending.id,id)
  await run.decide(run.view().pending.id,true)
  assert.equal(sent.length,2)
  assert.equal(run.view().phase,'done')
})

test('template counts in the model message match the actual positions without editing raw evidence or the reply',async()=>{
  const template='{{站点}} {{年份}}\n{{站点}}'
  const raw={names:['站点','年份'],errors:[],tokens:[
    {name:'站点',line:1,column:1,index:0,end:6},
    {name:'年份',line:1,column:8,index:7,end:13},
    {name:'站点',line:2,column:1,index:14,end:20}
  ]}
  const before=structuredClone(raw)
  const tool=catalog[2].name
  let evidence,replyPolicy
  const model={async chat(req){
    if(req.tools)return {calls:[choice({template:'A'},tool)]}
    evidence=JSON.parse(req.messages.at(-1).content)
    assert.equal(req.messages[1].content,'Available input IDs: A.\nCount placeholders in A.')
    replyPolicy=req.messages[0].content
    return {text:'An unedited model answer.'}
  }}
  const run=new Run(model,new Map([[tool,{async call(){return raw}}]]))
  await run.start({task:'Count placeholders in A.',model:'fixture',sources:{A:template}})
  await run.decide(run.view().pending.id,true)
  assert.deepEqual(evidence.byName,[
    {name:'站点',count:2,positions:[{line:1,column:1},{line:2,column:1}]},
    {name:'年份',count:1,positions:[{line:1,column:8}]}
  ])
  assert.equal(evidence.totalOccurrences,3)
  assert.match(replyPolicy,/byName.*count.*totalOccurrences/)
  assert.equal(run.view().answer,'An unedited model answer.')
  assert.deepEqual(run.view().steps[0].data,before)
  assert.deepEqual(run.view().steps[0].facts,evidence)
})

test('counts distinguish case, repeated names, ordinary object property names and an empty template',()=>{
  for(const names of [[],['toString','ID','id','ID','id','ID','toString']]){
    const tokens=names.map((name,i)=>({name,line:i+1,column:1}))
    const facts=summary(catalog[2].name,{tokens,names:[...new Set(names)]})
    assert.equal(facts.totalOccurrences,names.length)
    assert.deepEqual(facts.byName.map(x=>[x.name,x.count]),names.length?[['toString',2],['ID',3],['id',2]]:[])
    assert.equal(facts.byName.reduce((sum,x)=>sum+x.count,0),facts.totalOccurrences)
  }
})
