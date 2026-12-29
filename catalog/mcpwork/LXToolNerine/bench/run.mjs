import { spawnSync } from 'node:child_process'
import { isDeepStrictEqual } from 'node:util'
import { createHash } from 'node:crypto'
import { join,resolve } from 'node:path'
import os from 'node:os'
import { cases } from './cases.mjs'
import { Ollama } from '../lib/model.mjs'
import { Run } from '../lib/run.mjs'
import { catalog } from '../lib/catalog.mjs'
import { open } from '../lib/mcp.mjs'

function direct(path,name,args){
  const lines=[
    {id:1,method:'initialize',params:{clientInfo:{name:'Reference',version:'1'},protocolVersion:'2025-11-25',capabilities:{}}},
    {method:'notifications/initialized'},
    {id:2,method:'tools/call',params:{name,arguments:args}}
  ].map(m=>JSON.stringify({jsonrpc:'2.0',...m})).join('\n')+'\n'
  const p=spawnSync(process.execPath,[path],{input:lines,encoding:'utf8',timeout:10000,windowsHide:true,env:{SystemRoot:process.env.SystemRoot}})
  if(p.status!==0)throw Error('reference')
  const {result}=JSON.parse(p.stdout.trim().split('\n').at(-1))
  if(!result||result.isError)throw Error('reference')
  return JSON.parse(result.content[0].text)
}
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const [base,model,url,consent]=process.argv.slice(2)
if(!base||!model||!url||consent!=='--approve-fixtures'){
  console.error('node bench/run.mjs <adapters> <model> http://127.0.0.1:11434 --approve-fixtures')
  process.exit(2)
}
const out=x=>console.log(JSON.stringify(x))
const local=new Ollama(url)
const services=new Map(), paths=new Map()
let passed=0
try{
  const meta=await local.check(model)
  const version=await local.request('version')
  out({model:meta,ollama:version.version,node:process.version,os:os.platform(),release:os.release(),cpu:os.cpus()[0].model,memoryGiB:Math.round(os.totalmem()/2**30),suite:hash(cases)})
  for(const tool of catalog){
    const path=resolve(join(base,tool.app,'main.cjs'))
    const server=await open(tool.app,path,true)
    services.set(tool.name,server)
    paths.set(tool.name,path)
  }
  for(const [index,c] of cases.entries()){
    const start=Date.now()
    const run=new Run(local,services)
    const {task,sources}=c
    const row={case:index+1,expected:c.name}
    try{
      const reference=direct(paths.get(c.name),c.name,c.expected)
      row.direct=hash(reference)
      await run.start({task,sources,model,limit:1,lang:/[\u4e00-\u9fff]/.test(task)?'zh-CN':'en'})
      const p=run.view().pending
      row.selected=p?.name
      row.selection=p?.name===c.name
      row.refs=isDeepStrictEqual(p?.refs,c.refs)
      row.arguments=isDeepStrictEqual(p?.args,c.expected)
      if(p)await run.decide(p.id,row.selection&&row.arguments&&row.refs)
      const state=run.view()
      row.phase=state.phase
      row.error=state.error
      row.toolError=!!state.error&&run.failedAt==='executing'
      row.parity=isDeepStrictEqual(state.steps[0]?.data,reference)
      row.response=state.phase==='done'&&!!state.answer.trim()
      row.pass=!!(row.selection&&row.refs&&row.arguments&&row.parity&&row.response)
      if(row.pass)passed++
    }catch{row.error='reference';row.pass=false}
    out({...row,ms:Date.now()-start})
  }
  out({passed,total:cases.length})
  if(passed<18)process.exitCode=1
}catch(e){out({error:e.message});process.exitCode=2}
finally{for(const s of services.values())s.close()}
