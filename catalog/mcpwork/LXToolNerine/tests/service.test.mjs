import test from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { catalog } from '../lib/catalog.mjs'
import { open, Pipe } from '../lib/mcp.mjs'
import { spawn } from 'node:child_process'

const base=process.env.LX_ADAPTERS
for(const [i,tool] of catalog.entries())test(tool.app+' published adapter',{
  skip:!base && 'Set LX_ADAPTERS to a directory of extracted adapters'
},async()=>{
  const srv=await open(tool.app,join(base,tool.app,'main.cjs'),true)
  try{
    const args=[{left:'{"a":1}',right:'{}'},{window:10,messages:[{role:'user',content:'a',tokens:20},{role:'user',content:'b',tokens:5}]},{template:'{{title}}'}][i]
    const value=await srv.call(args)
    assert.equal([value.differences?.[0]?.pointer,value.omitted?.[0]?.number,value.names?.[0]][i],['/a',1,'title'][i])
  }finally{srv.close()}
})
test('fail before spawn on missing consent or unknown adapter',async()=>{
  await assert.rejects(open(catalog[0].app,import.meta.filename,false),/consent/)
  await assert.rejects(open('unknown',import.meta.filename,true))
  await assert.rejects(open(catalog[0].app,import.meta.filename,true))
})
for(const [code,reason,ms] of [
  ['process.exit(2)','exited',5000],
  ['process.stdin.resume()','timeout',200],
  ['process.stdout.write("x".repeat(1200))','large',5000],
  ['process.stdout.write("{}\\n")','protocol',5000]
])test('transport '+reason,async()=>{
  const pipe=new Pipe(spawn(process.execPath,['-e',code],{windowsHide:true}),ms,1024)
  await assert.rejects(pipe.ask('ping',{}),new RegExp(reason))
  pipe.close()
})
